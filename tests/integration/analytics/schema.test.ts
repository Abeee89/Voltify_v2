/*
 * C08-01 integration coverage: I-801 (schema audit) and I-815 (FK delete rules).
 *
 * Self-skips when `DATABASE_URL`/`AUTH_SECRET` are absent (KI-2). The audit reads the live
 * catalogue so it proves what migration `0004_square_satana` created rather than what the schema
 * file says; the migration runner is invoked twice to prove the idempotent re-run.
 */

import { eq, sql, type SQL } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/neon-serverless/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  classEnrollments,
  classes,
  learningEvents,
  learningModules,
  studentProgress,
} from '@/platform/db/schema';
import type { Db } from '@/platform/db/client';
import {
  cleanupAnalyticsFixture,
  seedAnalyticsFixture,
  type AnalyticsFixture,
} from './fixtures';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;
const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
  .toString(36)
  .padStart(3, '0')}`;

let db: Db;
let fixture: AnalyticsFixture;

async function rows<Row extends Record<string, unknown>>(query: SQL): Promise<Row[]> {
  const result = await db.execute(query);
  return result.rows as Row[];
}

beforeAll(async () => {
  const client = await import('@/platform/db/client');
  db = client.db;
  fixture = await seedAnalyticsFixture(db, RUN);
});

afterAll(async () => {
  if (!db || !fixture) return;
  await cleanupAnalyticsFixture(db, fixture);
});

suite('C08-01 analytics schema integration', () => {
  it('I-801 declares both enums, both tables, three checks, unique key, FKs, indexes and migrates twice', async () => {
    const enumRows = await rows<{ typname: string; label: string }>(sql`
      SELECT t.typname, e.enumlabel AS label
      FROM pg_enum e
      JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typname IN ('progress_status', 'event_type')
      ORDER BY t.typname, e.enumsortorder
    `);
    const labelsOf = (name: string): string[] =>
      enumRows.filter((row) => row.typname === name).map((row) => row.label);
    expect(labelsOf('progress_status')).toEqual(['not_started', 'in_progress', 'completed']);
    expect(labelsOf('event_type')).toEqual([
      'module_open',
      'section_view',
      'module_complete',
      'simulation_interaction',
      'tutor_question',
      'assessment_start',
      'assessment_submit',
      'flashcard_review',
    ]);

    const columns = await rows<{ table_name: string; column_name: string }>(sql`
      SELECT table_name, column_name
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name IN ('student_progress', 'learning_events')
      ORDER BY table_name, ordinal_position
    `);
    const columnsOf = (table: string): string[] =>
      columns.filter((row) => row.table_name === table).map((row) => row.column_name);
    expect(columnsOf('student_progress')).toEqual([
      'id',
      'student_id',
      'module_id',
      'status',
      'reading_seconds',
      'first_opened_at',
      'completed_at',
    ]);
    expect(columnsOf('learning_events')).toEqual([
      'id',
      'student_id',
      'class_id',
      'module_id',
      'simulation_key',
      'event_type',
      'duration_seconds',
      'payload',
      'occurred_at',
    ]);

    const checkRows = await rows<{ conname: string }>(sql`
      SELECT conname FROM pg_constraint
      WHERE conrelid IN ('student_progress'::regclass, 'learning_events'::regclass)
        AND contype = 'c'
      ORDER BY conname
    `);
    expect(checkRows.map((row) => row.conname)).toEqual(
      expect.arrayContaining([
        'student_progress_non_negative_reading',
        'student_progress_completed_carries_date',
        'learning_events_non_negative_duration',
      ]),
    );

    const indexRows = await rows<{ indexname: string; indexdef: string }>(sql`
      SELECT indexname, indexdef FROM pg_indexes
      WHERE tablename IN ('student_progress', 'learning_events')
      ORDER BY indexname
    `);
    const indexNames = indexRows.map((row) => row.indexname);
    for (const expected of [
      'student_progress_key',
      'progress_student_idx',
      'progress_module_idx',
      'events_student_time_idx',
      'events_class_type_idx',
      'events_purge_idx',
    ]) {
      expect(indexNames).toContain(expected);
    }
    const progressKey = indexRows.find((row) => row.indexname === 'student_progress_key');
    expect(progressKey?.indexdef).toContain('UNIQUE');
    expect(progressKey?.indexdef).toContain('student_id');
    expect(progressKey?.indexdef).toContain('module_id');

    const fkRows = await rows<{ conname: string; confdeltype: string; target: string }>(sql`
      SELECT c.conname, c.confdeltype, t.relname AS target
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.confrelid
      WHERE c.conrelid IN ('student_progress'::regclass, 'learning_events'::regclass)
        AND c.contype = 'f'
      ORDER BY c.conname
    `);
    const deleteRule = new Map(fkRows.map((row) => [row.conname, row.confdeltype]));
    expect(deleteRule.get('student_progress_student_id_fkey')).toBe('c');
    expect(deleteRule.get('student_progress_module_id_fkey')).toBe('c');
    expect(deleteRule.get('learning_events_student_id_fkey')).toBe('c');
    expect(deleteRule.get('learning_events_class_id_fkey')).toBe('n');
    expect(deleteRule.get('learning_events_module_id_fkey')).toBe('n');

    // No foreign table gained an analytics column.
    const foreignColumns = await rows<{ table_name: string; column_name: string }>(sql`
      SELECT table_name, column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name IN ('users', 'classes', 'learning_modules')
        AND column_name IN ('reading_seconds', 'event_type', 'duration_seconds', 'occurred_at')
    `);
    expect(foreignColumns).toEqual([]);

    await migrate(db, { migrationsFolder: 'platform/db/migrations' });
    await migrate(db, { migrationsFolder: 'platform/db/migrations' });
  });

  it('I-815 cascades student rows, nulls learning_events.class_id and cascades/updates on module delete', async () => {
    await db.insert(studentProgress).values([
      {
        student_id: fixture.studentId,
        module_id: fixture.moduleId,
        status: 'in_progress',
        reading_seconds: 10,
        first_opened_at: new Date('2026-12-20T08:00:00.000Z'),
      },
      {
        student_id: fixture.otherStudentId,
        module_id: fixture.moduleId,
        status: 'in_progress',
        reading_seconds: 5,
        first_opened_at: new Date('2026-12-20T08:00:00.000Z'),
      },
    ]);
    await db.insert(learningEvents).values([
      {
        student_id: fixture.studentId,
        class_id: fixture.classId,
        module_id: fixture.moduleId,
        event_type: 'module_open',
        payload: {},
      },
      {
        student_id: fixture.otherStudentId,
        class_id: fixture.classId,
        module_id: fixture.moduleId,
        event_type: 'module_open',
        payload: {},
      },
    ]);

    // Deleting a student cascades both of the student's rows.
    await db.execute(sql`DELETE FROM users WHERE id = ${fixture.studentId}::uuid`);
    const studentProgressRows = await db
      .select({ id: studentProgress.id })
      .from(studentProgress)
      .where(eq(studentProgress.student_id, fixture.studentId));
    expect(studentProgressRows).toEqual([]);
    const studentEventRows = await rows<{ id: string }>(sql`
      SELECT id FROM learning_events WHERE student_id = ${fixture.studentId}::uuid
    `);
    expect(studentEventRows).toEqual([]);

    // Deleting a class nulls learning_events.class_id (enrollment is removed first by restrict).
    await db.delete(classEnrollments).where(eq(classEnrollments.class_id, fixture.classId));
    await db.delete(classes).where(eq(classes.id, fixture.classId));
    const eventAfterClassDelete = await rows<{ class_id: string | null; module_id: string | null }>(
      sql`SELECT class_id, module_id FROM learning_events WHERE student_id = ${fixture.otherStudentId}::uuid`,
    );
    expect(eventAfterClassDelete[0]?.class_id).toBeNull();
    expect(eventAfterClassDelete[0]?.module_id).toBe(fixture.moduleId);

    // Deleting a module cascades student_progress and nulls learning_events.module_id.
    await db.delete(learningModules).where(eq(learningModules.id, fixture.moduleId));
    const progressAfterModuleDelete = await db
      .select({ id: studentProgress.id })
      .from(studentProgress)
      .where(eq(studentProgress.module_id, fixture.moduleId));
    expect(progressAfterModuleDelete).toEqual([]);
    const eventAfterModuleDelete = await rows<{ class_id: string | null; module_id: string | null }>(
      sql`SELECT class_id, module_id FROM learning_events WHERE student_id = ${fixture.otherStudentId}::uuid`,
    );
    expect(eventAfterModuleDelete[0]?.module_id).toBeNull();
  });
});
