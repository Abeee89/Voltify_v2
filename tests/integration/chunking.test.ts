// I-204/I-205 (M02 TEST-PLAN §1.2; ADR-0006): publication writes exactly one chunk set, archiving
// removes it, and a republication replaces rather than duplicating it. The suite self-skips without
// a Neon branch, exactly like the other integration suites in this checkout.
//
// I-205 is asserted from both sides: a draft with content has no rows, and an archive leaves no
// rows, so `material_chunks` never serves unpublished material.

import { asc, eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashCredential } from '@/platform/auth/credential-hash';
import {
  academicYears,
  accounts,
  cpMappings,
  learningModules,
  materialChunks,
  moduleObjectives,
  moduleSections,
  subjects,
  users,
} from '@/platform/db/schema';
import type { Auth } from '@/platform/auth/server';
import type { Db } from '@/platform/db/client';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
  .toString(36)
  .padStart(3, '0')}`;

type PublishModule = (
  headers: Headers,
  input: unknown,
) => Promise<{
  readonly module_id: string;
  readonly published_at: Date;
  readonly chunk_count: number;
}>;
type ArchiveModule = (headers: Headers, input: unknown) => Promise<{ readonly ok: true }>;

interface Harness {
  readonly db: Db;
  readonly auth: Auth;
  readonly publishModule: PublishModule;
  readonly archiveModule: ArchiveModule;
}

let harness: Harness;

async function sessionHeaders(email: string, secret: string): Promise<Headers> {
  const signedIn = await harness.auth.api.signInEmail({
    body: { email, password: secret },
    returnHeaders: true,
  });
  const raw = signedIn.headers?.get('set-cookie');
  if (!raw) throw new Error('the sign-in returned no session cookie');
  return new Headers({ cookie: raw.split(';')[0] ?? '' });
}

suite('Chunk lifecycle: publish, archive, republish (needs a Neon DATABASE_URL)', () => {
  const email = `guru-chunk-${RUN}@example.test`;
  const secret = 'rahasia-chunk-c0205';
  let headers: Headers;
  let userId = '';
  let subjectId = '';
  let academicYearId = '';
  let publishedModuleId = '';
  let draftModuleId = '';
  let publishedAt: Date;
  let firstChunkCount = 0;

  beforeAll(async () => {
    const [{ db }, { auth }, learning] = await Promise.all([
      import('@/platform/db/client'),
      import('@/platform/auth/server'),
      import('@/modules/learning/service'),
    ]);
    harness = {
      db,
      auth,
      publishModule: learning.publishModule,
      archiveModule: learning.archiveModule,
    };

    const [teacher] = await db
      .insert(users)
      .values({ name: 'Guru Chunk C02-05', email, role: 'teacher', status: 'active' })
      .returning({ id: users.id });
    userId = teacher?.id ?? '';
    await db.insert(accounts).values({
      user_id: userId,
      provider_id: 'credential',
      account_id: userId,
      password_hash: await hashCredential(secret),
      password_updated_at: new Date(),
    });

    const [subject] = await db
      .insert(subjects)
      .values({ code: `C0205${RUN}`.toUpperCase(), name: `Dasar Listrik C02-05 ${RUN}` })
      .returning({ id: subjects.id });
    subjectId = subject?.id ?? '';
    const [year] = await db
      .insert(academicYears)
      .values({
        name: `TA C02-05 ${RUN}`,
        starts_on: new Date('2026-07-01'),
        ends_on: new Date('2027-06-30'),
      })
      .returning({ id: academicYears.id });
    academicYearId = year?.id ?? '';
    const [cpRow] = await db
      .insert(cpMappings)
      .values({
        subject_id: subjectId,
        cp_code: 'CP-DDTK-04',
        element: 'Rangkaian listrik arus searah',
        statement: 'Hukum Ohm dan Hukum Kirchhoff.',
        validation_status: 'provisional',
      })
      .returning({ id: cpMappings.id });
    const cpMappingId = cpRow?.id ?? '';

    const [published] = await db
      .insert(learningModules)
      .values({
        subject_id: subjectId,
        cp_mapping_id: cpMappingId,
        title: `Modul Chunk ${RUN}`,
        summary: 'Fixture I-204/I-205',
        order_index: 1,
        status: 'draft',
        author_id: userId,
      })
      .returning({ id: learningModules.id });
    publishedModuleId = published?.id ?? '';
    await db.insert(moduleObjectives).values({
      module_id: publishedModuleId,
      code: 'TP-01',
      statement: 'Menghitung arus pada rangkaian seri.',
      cognitive_level: 'c3',
      order_index: 1,
    });
    await db.insert(moduleSections).values([
      {
        module_id: publishedModuleId,
        order_index: 1,
        heading: 'Hukum Ohm',
        content_markdown: 'Tegangan dan arus dihubungkan oleh hambatan.\n\nV = I x R.',
        content_type: 'text',
      },
      {
        module_id: publishedModuleId,
        order_index: 2,
        heading: 'Rangkaian Seri',
        content_markdown:
          'Arus yang sama mengalir melalui setiap hambatan.\n\n'.repeat(30).trim(),
        content_type: 'text',
      },
    ]);

    const [draft] = await db
      .insert(learningModules)
      .values({
        subject_id: subjectId,
        cp_mapping_id: cpMappingId,
        title: `Draf Chunk ${RUN}`,
        summary: 'Fixture I-205',
        order_index: 2,
        status: 'draft',
        author_id: userId,
      })
      .returning({ id: learningModules.id });
    draftModuleId = draft?.id ?? '';
    await db.insert(moduleObjectives).values({
      module_id: draftModuleId,
      code: 'TP-01',
      statement: 'Menjelaskan rangkaian paralel.',
      cognitive_level: 'c2',
      order_index: 1,
    });
    await db.insert(moduleSections).values({
      module_id: draftModuleId,
      order_index: 1,
      heading: 'Rangkaian Paralel',
      content_markdown: 'Tegangan setiap cabang sama besar.',
      content_type: 'text',
    });

    headers = await sessionHeaders(email, secret);
  });

  afterAll(async () => {
    if (harness === undefined) return;
    await harness.db
      .delete(learningModules)
      .where(inArray(learningModules.id, [publishedModuleId, draftModuleId]));
    await harness.db.delete(cpMappings).where(eq(cpMappings.subject_id, subjectId));
    await harness.db.delete(subjects).where(eq(subjects.id, subjectId));
    await harness.db.delete(academicYears).where(eq(academicYears.id, academicYearId));
    await harness.db.delete(users).where(eq(users.id, userId));
  });

  it('I-205: a draft with content has no chunk rows', async () => {
    const rows = await harness.db
      .select({ id: materialChunks.id })
      .from(materialChunks)
      .where(eq(materialChunks.module_id, draftModuleId));
    expect(rows).toEqual([]);
  });

  it('I-204: publication inserts one chunk set with the CP topic', async () => {
    const result = await harness.publishModule(headers, { module_id: publishedModuleId });
    publishedAt = result.published_at;
    firstChunkCount = result.chunk_count;
    expect(firstChunkCount).toBeGreaterThan(1);

    const rows = await harness.db
      .select({
        section_id: materialChunks.section_id,
        chunk_index: materialChunks.chunk_index,
        heading_path: materialChunks.heading_path,
        topic_tag: materialChunks.topic_tag,
      })
      .from(materialChunks)
      .where(eq(materialChunks.module_id, publishedModuleId))
      .orderBy(asc(materialChunks.section_id), asc(materialChunks.chunk_index));
    expect(rows).toHaveLength(firstChunkCount);
    expect(new Set(rows.map((row) => `${row.section_id}:${row.chunk_index}`)).size).toBe(
      firstChunkCount,
    );
    expect(rows.every((row) => row.topic_tag === 'rangkaian')).toBe(true);
    expect(rows.map((row) => row.heading_path)).toEqual(
      expect.arrayContaining(['Hukum Ohm', 'Rangkaian Seri']),
    );
  });

  it('I-205: archive deletes every chunk', async () => {
    await harness.archiveModule(headers, { module_id: publishedModuleId });
    const rows = await harness.db
      .select({ id: materialChunks.id })
      .from(materialChunks)
      .where(eq(materialChunks.module_id, publishedModuleId));
    expect(rows).toEqual([]);
  });

  it('I-204: republication replaces the set exactly once', async () => {
    const result = await harness.publishModule(headers, { module_id: publishedModuleId });
    expect(result.chunk_count).toBe(firstChunkCount);
    expect(result.published_at.getTime()).toBe(publishedAt.getTime());

    const rows = await harness.db
      .select({
        section_id: materialChunks.section_id,
        chunk_index: materialChunks.chunk_index,
      })
      .from(materialChunks)
      .where(eq(materialChunks.module_id, publishedModuleId));
    expect(rows).toHaveLength(firstChunkCount);
    expect(new Set(rows.map((row) => `${row.section_id}:${row.chunk_index}`)).size).toBe(
      firstChunkCount,
    );
  });

  it('I-204: pressing publish again is idempotent and keeps the rows', async () => {
    const before = await harness.db
      .select({ id: materialChunks.id })
      .from(materialChunks)
      .where(eq(materialChunks.module_id, publishedModuleId));
    const result = await harness.publishModule(headers, { module_id: publishedModuleId });
    const after = await harness.db
      .select({ id: materialChunks.id })
      .from(materialChunks)
      .where(eq(materialChunks.module_id, publishedModuleId));
    expect(result.chunk_count).toBe(firstChunkCount);
    expect(after.map((row) => row.id)).toEqual(before.map((row) => row.id));
  });
});