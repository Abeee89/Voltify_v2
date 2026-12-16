// I-206 of `M02 TEST-PLAN` section 1.2: "CP mapping `CONFLICT` on duplicate `(subject_id, cp_code)`;
// audited - duplicate returns `CONFLICT`; a `validated` transition writes an `audit_logs` row".
//
// The duplicate half runs here. The audited half cannot: no milestone has created `audit_logs`
// (`DATABASE-DESIGN.md` section 8 owns it, F-134), so this suite asserts the opposite of a silent
// lie - the operation writes no audit row and the table still does not exist - and the clause stays
// `NOT RUN (no audit_logs table)` in the chapter report.
//
// BLOCKED in this checkout without a database: `TEST-PLAN.md` section 2 runs integration against a
// disposable Neon branch. The suite self-skips and says so in its name; with `DATABASE_URL` and
// `AUTH_SECRET` set, `npm run test:integration` executes every scenario. Fixtures carry a per-run
// suffix and are deleted afterwards, so the branch is left as it was found.
//
// Not asserted here: the transition rule (unit-tested in `tests/unit/admin/cp-mapping-schema.test.ts`,
// U-201) and the absence of a rate limit on OP-ADMIN-06 (the operation has none in `API-SPEC.md`
// section 12, and no counter exists - F-124/F-141).

import { eq, inArray, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashCredential } from '@/platform/auth/credential-hash';
import { accounts, cpMappings, subjects, users } from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';
import type { Auth } from '@/platform/auth/server';
import type { Db } from '@/platform/db/client';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
  .toString(36)
  .padStart(3, '0')}`;

type UpsertCpMapping = (
  headers: Headers,
  input: unknown,
) => Promise<{ readonly id: string }>;
type ListCpMappings = (
  headers: Headers,
) => Promise<
  readonly {
    readonly subject_id: string;
    readonly subject_code: string;
    readonly subject_name: string;
    readonly mappings: readonly {
      readonly id: string;
      readonly cp_code: string;
      readonly element: string;
      readonly statement: string;
      readonly validation_status: 'provisional' | 'validated';
    }[];
  }[]
>;
interface Harness {
  readonly db: Db;
  readonly auth: Auth;
  readonly upsertCpMapping: UpsertCpMapping;
  readonly listCpMappings: ListCpMappings;
}

let harness: Harness;
let fixtures: {
  readonly adminEmail: string;
  readonly adminSecret: string;
  readonly teacherEmail: string;
  readonly teacherSecret: string;
  readonly adminId: string;
  readonly teacherId: string;
  readonly subjectId: string;
  readonly otherSubjectId: string;
};

/** The signed-in session cookie of a staff account, read exactly as `M01`'s suite reads it. */
async function sessionHeaders(email: string, secret: string): Promise<Headers> {
  const signedIn = await harness.auth.api.signInEmail({
    body: { email, password: secret },
    returnHeaders: true,
  });
  const raw = signedIn.headers?.get('set-cookie');
  if (!raw) throw new Error('the sign-in returned no session cookie');
  return new Headers({ cookie: raw.split(';')[0] ?? '' });
}

/** The `AppError` a call raised, or a failure when it raised none. */
async function refusalOf(run: () => Promise<unknown>): Promise<AppError> {
  try {
    await run();
  } catch (error) {
    if (error instanceof AppError) return error;
    throw error;
  }
  throw new Error('the call was expected to be refused');
}

suite('CP mapping integration: duplicates, references and the read surface (needs a Neon DATABASE_URL)', () => {
  let adminHeaders: Headers;

  beforeAll(async () => {
    const [{ db }, { auth }, adminService] = await Promise.all([
      import('@/platform/db/client'),
      import('@/platform/auth/server'),
      import('@/modules/admin/service'),
    ]);
    harness = {
      db,
      auth,
      upsertCpMapping: adminService.upsertCpMapping,
      listCpMappings: adminService.listCpMappings,
    };

    const adminEmail = `admin-cp-${RUN}@example.test`;
    const teacherEmail = `guru-cp-${RUN}@example.test`;
    const adminSecret = 'rahasia-admin-cp-2026';
    const teacherSecret = 'rahasia-guru-cp-2026';
    const inserted = await db
      .insert(users)
      .values([
        { name: 'Admin C02-02', email: adminEmail, role: 'admin', status: 'active' },
        { name: 'Guru C02-02', email: teacherEmail, role: 'teacher', status: 'active' },
      ])
      .returning({ id: users.id });
    const [adminId, teacherId] = inserted.map((row) => row.id) as [string, string];
    const hashes = await Promise.all([hashCredential(adminSecret), hashCredential(teacherSecret)]);
    await db.insert(accounts).values(
      inserted.map((row, index) => ({
        user_id: row.id,
        provider_id: 'credential',
        account_id: row.id,
        password_hash: hashes[index] ?? '',
        password_updated_at: new Date(),
      })),
    );

    const subjectRows = await db
      .insert(subjects)
      .values([
        { code: `CP02${RUN}`.toUpperCase(), name: `Dasar Teknik CP ${RUN}` },
        { code: `CP03${RUN}`.toUpperCase(), name: `Dasar Teknik CP lain ${RUN}` },
      ])
      .returning({ id: subjects.id });
    const [subjectId, otherSubjectId] = subjectRows.map((row) => row.id) as [string, string];

    fixtures = {
      adminEmail,
      adminSecret,
      teacherEmail,
      teacherSecret,
      subjectId,
      otherSubjectId,
      adminId,
      teacherId,
    };

    adminHeaders = await sessionHeaders(adminEmail, adminSecret);
  });

  afterAll(async () => {
    if (!harness || !fixtures) return;
    const subjectIds = [fixtures.subjectId, fixtures.otherSubjectId];
    await harness.db.delete(cpMappings).where(inArray(cpMappings.subject_id, subjectIds));
    await harness.db.delete(users).where(inArray(users.id, [fixtures.adminId, fixtures.teacherId]));
    await harness.db.delete(subjects).where(inArray(subjects.id, subjectIds));
  });

  it('creates a provisional row and answers its identifier', async () => {
    const created = await harness.upsertCpMapping(adminHeaders, {
      subject_id: fixtures.subjectId,
      cp_code: `CP-${RUN}-01`,
      element: '',
      statement: 'Peserta didik mampu mengukur tegangan listrik.',
      validation_status: 'provisional',
    });
    expect(created.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('refuses a duplicate code of the same subject with CONFLICT, and names the field', async () => {
    const error = await refusalOf(() =>
      harness.upsertCpMapping(adminHeaders, {
        subject_id: fixtures.subjectId,
        cp_code: `CP-${RUN}-01`,
        element: 'Elemen lain',
        statement: 'Rumusan kedua dengan kode yang sama.',
        validation_status: 'provisional',
      }),
    );
    expect(error.code).toBe('CONFLICT');
    expect(Object.keys(error.fields)).toEqual(['cp_code']);
  });

  it('accepts the same code under another subject', async () => {
    const created = await harness.upsertCpMapping(adminHeaders, {
      subject_id: fixtures.otherSubjectId,
      cp_code: `CP-${RUN}-01`,
      element: '',
      statement: 'Rumusan yang sama pada mata pelajaran lain.',
      validation_status: 'provisional',
    });
    expect(created.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('replaces a row by its identifier, including the transition to validated', async () => {
    const [row] = await harness.db
      .select({ id: cpMappings.id })
      .from(cpMappings)
      .where(eq(cpMappings.subject_id, fixtures.subjectId))
      .limit(1);
    if (row === undefined) throw new Error('the fixture row is missing');

    const saved = await harness.upsertCpMapping(adminHeaders, {
      id: row.id,
      subject_id: fixtures.subjectId,
      cp_code: `CP-${RUN}-01`,
      element: 'Keputusan Kepala Sekolah No. 12/2026',
      statement: 'Peserta didik mampu mengukur tegangan listrik.',
      validation_status: 'validated',
    });
    expect(saved.id).toBe(row.id);

    const [stored] = await harness.db
      .select({ element: cpMappings.element, status: cpMappings.validation_status })
      .from(cpMappings)
      .where(eq(cpMappings.id, row.id));
    expect(stored).toEqual({
      element: 'Keputusan Kepala Sekolah No. 12/2026',
      status: 'validated',
    });
  });

  it('refuses an identifier that matches no row, and a subject that does not exist', async () => {
    const missingRow = await refusalOf(() =>
      harness.upsertCpMapping(adminHeaders, {
        id: '00000000-0000-4000-8000-000000000000',
        subject_id: fixtures.subjectId,
        cp_code: `CP-${RUN}-09`,
        element: '',
        statement: 'Rumusan tanpa baris sasaran.',
        validation_status: 'provisional',
      }),
    );
    expect(missingRow.code).toBe('VALIDATION_FAILED');
    expect(Object.keys(missingRow.fields)).toEqual(['id']);

    const missingSubject = await refusalOf(() =>
      harness.upsertCpMapping(adminHeaders, {
        subject_id: '00000000-0000-4000-8000-000000000001',
        cp_code: `CP-${RUN}-10`,
        element: '',
        statement: 'Rumusan tanpa mata pelajaran.',
        validation_status: 'provisional',
      }),
    );
    expect(missingSubject.code).toBe('VALIDATION_FAILED');
    expect(Object.keys(missingSubject.fields)).toEqual(['subject_id']);
  });

  it('refuses a teacher: OP-ADMIN-06 belongs to the administrator', async () => {
    const teacherHeaders = await sessionHeaders(fixtures.teacherEmail, fixtures.teacherSecret);
    const error = await refusalOf(() =>
      harness.upsertCpMapping(teacherHeaders, {
        subject_id: fixtures.subjectId,
        cp_code: `CP-${RUN}-11`,
        element: '',
        statement: 'Rumusan yang diajukan guru.',
        validation_status: 'provisional',
      }),
    );
    expect(error.code).toBe('FORBIDDEN');
  });

  it('leaves no `audit_logs` row unanswered by the schema itself (F-134)', async () => {
    // The assertion is about the schema rather than about a write: the table is absent, which is
    // what makes the "audited" clause of OP-ADMIN-06 `NOT RUN` instead of faked.
    const result = await harness.db.execute(sql`select to_regclass('public.audit_logs') as name`);
    const rows = (result as unknown as { rows?: { name: string | null }[] }).rows ?? [];
    expect(rows[0]?.name ?? null).toBeNull();
  });

  it('lists the subject with its rows, ordered by code, and the marker state of each', async () => {
    const listed = await harness.listCpMappings(adminHeaders);
    const subject = listed.find((row) => row.subject_id === fixtures.subjectId);
    if (subject === undefined) throw new Error('the fixture subject is missing from the read');
    expect(subject.mappings.map((row) => row.cp_code)).toEqual([`CP-${RUN}-01`]);
    expect(subject.mappings[0]?.validation_status).toBe('validated');
  });
});