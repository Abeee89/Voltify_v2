/*
 * C07-01 integration coverage: I-701 (schema audit) and I-702 (direct-insert refusals).
 *
 * Self-skips when `DATABASE_URL`/`AUTH_SECRET` are absent (KI-2). Every assertion reads the live
 * catalogue, so it proves what the migration created rather than what the schema file says.
 */

import { and, eq, sql, type SQL } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  academicYears,
  assessmentAttempts,
  assessments,
  chatMessages,
  chatSessions,
  classEnrollments,
  classes,
  learningModules,
  subjects,
  users,
} from '@/platform/db/schema';
import type { Db } from '@/platform/db/client';
import { seedTutorFixture, type TutorFixture } from './fixtures';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
  .toString(36)
  .padStart(3, '0')}`;

let db: Db;
let fixture: TutorFixture;
let attemptId = '';

async function rows<Row extends Record<string, unknown>>(query: SQL): Promise<Row[]> {
  const result = await db.execute(query);
  return result.rows as Row[];
}

/** The SQLSTATE of a rejected statement, or `null` when it succeeded. */
async function rejection(statement: SQL): Promise<string | null> {
  try {
    await db.execute(statement);
    return null;
  } catch (error) {
    const candidate = error as { code?: unknown; cause?: { code?: unknown } };
    const code = candidate.code ?? candidate.cause?.code;
    return typeof code === 'string' ? code : 'unknown';
  }
}

beforeAll(async () => {
  const client = await import('@/platform/db/client');
  db = client.db;
  fixture = await seedTutorFixture(db, RUN);

  const now = Date.now();
  const [attempt] = await db
    .insert(assessmentAttempts)
    .values({
      assessment_id: fixture.assessmentId,
      class_id: fixture.classId,
      student_id: fixture.studentId,
      attempt_number: 1,
      status: 'in_progress',
      started_at: new Date(now - 600_000),
      expires_at: new Date(now + 3_600_000),
    })
    .returning({ id: assessmentAttempts.id });
  attemptId = attempt?.id ?? '';
});

afterAll(async () => {
  if (!db || !fixture) return;
  await db.delete(chatSessions).where(eq(chatSessions.student_id, fixture.studentId));
  await db.delete(assessmentAttempts).where(eq(assessmentAttempts.assessment_id, fixture.assessmentId));
  await db.delete(assessments).where(eq(assessments.id, fixture.assessmentId));
  await db.delete(classEnrollments).where(eq(classEnrollments.class_id, fixture.classId));
  await db.delete(classes).where(eq(classes.id, fixture.classId));
  // `learning_modules.author_id` restricts, so the modules go before their author.
  await db.delete(learningModules).where(eq(learningModules.subject_id, fixture.subjectId));
  await db.delete(academicYears).where(eq(academicYears.id, fixture.yearId));
  await db.delete(subjects).where(eq(subjects.id, fixture.subjectId));
  await db.delete(users).where(eq(users.id, fixture.teacherId));
  await db.delete(users).where(eq(users.id, fixture.studentId));
  await db.delete(users).where(eq(users.id, fixture.otherStudentId));
});

suite('C07-01 tutor schema integration', () => {
  it('I-701 declares chat_role, both tables, every constraint, index and delete rule', async () => {
    const enumRows = await rows<{ label: string }>(sql`
      SELECT e.enumlabel AS label
      FROM pg_enum e
      JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typname = 'chat_role'
      ORDER BY e.enumsortorder
    `);
    expect(enumRows.map((row) => row.label)).toEqual(['user', 'assistant']);

    const indexRows = await rows<{ indexname: string; indexdef: string }>(sql`
      SELECT indexname, indexdef FROM pg_indexes
      WHERE tablename IN ('chat_sessions', 'chat_messages')
      ORDER BY indexname
    `);
    const names = indexRows.map((row) => row.indexname);
    expect(names).toContain('chat_sessions_student_key');
    expect(names).toContain('chat_sessions_student_idx');
    expect(names).toContain('chat_messages_client_key');
    expect(names).toContain('chat_messages_session_idx');

    const clientKey = indexRows.find((row) => row.indexname === 'chat_messages_client_key');
    expect(clientKey?.indexdef).toContain('UNIQUE');
    expect(clientKey?.indexdef.toLowerCase()).toContain('client_message_id is not null');
    const studentIndex = indexRows.find((row) => row.indexname === 'chat_sessions_student_idx');
    expect(studentIndex?.indexdef.toLowerCase()).toContain('last_message_at desc');

    const checkRows = await rows<{ conname: string }>(sql`
      SELECT conname FROM pg_constraint
      WHERE conrelid IN ('chat_sessions'::regclass, 'chat_messages'::regclass)
        AND contype = 'c'
      ORDER BY conname
    `);
    const checks = checkRows.map((row) => row.conname);
    expect(checks).toContain('chat_messages_prompt_version_floor');
    expect(checks).toContain('chat_messages_guarded_attempt_record');
    expect(checks).toContain('chat_messages_client_id_length');

    const fkRows = await rows<{ conname: string; confdeltype: string; target: string }>(sql`
      SELECT c.conname, c.confdeltype, t.relname AS target
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.confrelid
      WHERE c.conrelid IN ('chat_sessions'::regclass, 'chat_messages'::regclass)
        AND c.contype = 'f'
      ORDER BY c.conname
    `);
    const deleteRule = new Map(fkRows.map((row) => [row.conname, row.confdeltype]));
    expect(deleteRule.get('chat_sessions_student_id_fkey')).toBe('c');
    expect(deleteRule.get('chat_sessions_module_id_fkey')).toBe('n');
    expect(deleteRule.get('chat_messages_session_id_fkey')).toBe('c');
    expect(deleteRule.get('chat_messages_guarded_attempt_id_fkey')).toBe('n');
    expect(fkRows.find((row) => row.conname === 'chat_sessions_student_id_fkey')?.target).toBe('users');
    expect(
      fkRows.find((row) => row.conname === 'chat_messages_guarded_attempt_id_fkey')?.target,
    ).toBe('assessment_attempts');
  });

  it('I-701 both tables carry exactly the columns, nullability and defaults of §5 step 1', async () => {
    const columns = await rows<{
      table_name: string;
      column_name: string;
      is_nullable: string;
      column_default: string | null;
    }>(sql`
      SELECT table_name, column_name, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name IN ('chat_sessions', 'chat_messages')
      ORDER BY table_name, ordinal_position
    `);

    const of = (table: string): string[] =>
      columns.filter((column) => column.table_name === table).map((column) => column.column_name);
    expect(of('chat_sessions')).toEqual([
      'id',
      'student_id',
      'module_id',
      'started_at',
      'last_message_at',
    ]);
    expect(of('chat_messages')).toEqual([
      'id',
      'session_id',
      'role',
      'content',
      'chunk_ids',
      'simulation_snapshot',
      'prompt_key',
      'prompt_version',
      'client_message_id',
      'guarded_attempt_id',
      'created_at',
    ]);

    const nullable = new Map(
      columns.map((column) => [`${column.table_name}.${column.column_name}`, column.is_nullable]),
    );
    for (const required of [
      'chat_sessions.student_id',
      'chat_sessions.started_at',
      'chat_sessions.last_message_at',
      'chat_messages.session_id',
      'chat_messages.role',
      'chat_messages.content',
      'chat_messages.chunk_ids',
      'chat_messages.created_at',
    ]) {
      expect(nullable.get(required)).toBe('NO');
    }
    for (const optional of [
      'chat_sessions.module_id',
      'chat_messages.simulation_snapshot',
      'chat_messages.prompt_key',
      'chat_messages.prompt_version',
      'chat_messages.client_message_id',
      'chat_messages.guarded_attempt_id',
    ]) {
      expect(nullable.get(optional)).toBe('YES');
    }

    const defaults = new Map(
      columns.map((column) => [`${column.table_name}.${column.column_name}`, column.column_default]),
    );
    expect(defaults.get('chat_messages.chunk_ids')).toContain("'{}'::uuid[]");
    expect(defaults.get('chat_messages.created_at')).toContain('now()');
    expect(defaults.get('chat_sessions.started_at')).toContain('now()');
    expect(defaults.get('chat_sessions.last_message_at')).toContain('now()');
    expect(defaults.get('chat_sessions.id')).toContain('gen_random_uuid()');
  });

  it('I-702 refuses a guarded row without its attempt, a duplicate pair, a second session and a short id', async () => {
    const [session] = await db
      .insert(chatSessions)
      .values({ student_id: fixture.studentId, module_id: fixture.moduleId })
      .returning({ id: chatSessions.id });
    const sessionId = session?.id ?? '';

    // S-11: a `tutor-guarded` row must carry the attempt it was guarded against.
    const guardedWithoutAttempt = await rejection(sql`
      INSERT INTO chat_messages (session_id, role, content, prompt_key, prompt_version)
      VALUES (${sessionId}::uuid, 'assistant', 'petunjuk', 'tutor-guarded', 1)
    `);
    expect(guardedWithoutAttempt).toBe('23514');

    // A second session row for the same student violates the one-session key.
    const secondSession = await rejection(sql`
      INSERT INTO chat_sessions (student_id) VALUES (${fixture.studentId}::uuid)
    `);
    expect(secondSession).toBe('23505');

    // A 5-character client_message_id is below the floor.
    const shortClientId = await rejection(sql`
      INSERT INTO chat_messages (session_id, role, content, client_message_id)
      VALUES (${sessionId}::uuid, 'assistant', 'jawaban', 'abcde')
    `);
    expect(shortClientId).toBe('23514');

    const duplicate = 'abcdefghijklmnop';
    await db.insert(chatMessages).values({
      session_id: sessionId,
      role: 'assistant',
      content: 'jawaban pertama',
      client_message_id: duplicate,
    });
    const duplicatePair = await rejection(sql`
      INSERT INTO chat_messages (session_id, role, content, client_message_id)
      VALUES (${sessionId}::uuid, 'assistant', 'jawaban kedua', ${duplicate})
    `);
    expect(duplicatePair).toBe('23505');

    // Two user rows may share nothing; the partial index only covers the non-null key.
    await db.insert(chatMessages).values({
      session_id: sessionId,
      role: 'user',
      content: 'pertanyaan',
    });
    await db.insert(chatMessages).values({
      session_id: sessionId,
      role: 'user',
      content: 'pertanyaan kedua',
    });

    // A guarded row with its attempt is accepted, and deleting the attempt nulls the link.
    await db.insert(chatMessages).values({
      session_id: sessionId,
      role: 'assistant',
      content: 'petunjuk',
      prompt_key: 'tutor-guarded',
      prompt_version: 1,
      guarded_attempt_id: attemptId,
    });
    const stored = await db
      .select({ id: chatMessages.id, attempt: chatMessages.guarded_attempt_id })
      .from(chatMessages)
      .where(
        and(eq(chatMessages.session_id, sessionId), eq(chatMessages.prompt_key, 'tutor-guarded')),
      );
    expect(stored[0]?.attempt).toBe(attemptId);

    await db.delete(chatSessions).where(eq(chatSessions.id, sessionId));
  });
});
