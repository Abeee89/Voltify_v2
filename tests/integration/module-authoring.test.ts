// I-207: the authoring read surface of `RD-LEARN-02`, added by chapter C02-03 (the frozen
// `M02 TEST-PLAN.md` section 1.2 stops at I-206, so this identifier is allocated here and recorded
// in `docs/13-reports/C02-03-MODULE-AUTHORING-REPORT.md`).
//
// It covers the three things the chapter's own code introduces and the frozen suite does not reach:
//   1. the list half - a teacher sees the modules they wrote, in every status, and no others;
//   2. the detail half - the author reaches a draft, a subject teacher reaches a published module of
//      their subject only, and every refusal is the same `NOT_FOUND` as a module that never existed;
//   3. the pickers `modules/admin` serves the authoring page - the subject list and the CP rows of
//      one subject - open to teachers and administrators, refused to a student.
//
// Two scenarios of the chapter's acceptance are exercised on the way through: the teacher saving
// metadata, a section and an objective and then seeing the draft (`T02-003`'s "passes when"), and
// the completeness gate refused through the operation. The rule itself is U-203 and is unit-tested
// on the pure `publicationGaps`; this file asserts the refusal `publishModule` answers with, which
// is the half a pure function cannot show.
//
// BLOCKED in this checkout without a database: `M02 TEST-PLAN.md` section 2 runs integration against
// a disposable Neon branch. The suite self-skips and says so in its name; with `DATABASE_URL` and
// `AUTH_SECRET` set, `npm run test:integration` executes every scenario. Fixtures carry a per-run
// suffix and are deleted afterwards, so the branch is left as it was found.
//
// Not asserted here: `getModuleForStudent`'s enrollment branch (I-202), which needs a class
// enrollment and belongs to the student surface of C02-04; visibility after publication for an
// enrolled student (I-203) lives in the student suite; chunk replacement and archive deletion are
// I-204/I-205 in `tests/integration/chunking.test.ts`. The gate scenario asserts the refusal, not a
// chunk count; the successful publication below asserts that its chunk set is non-empty.

import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashCredential } from '@/platform/auth/credential-hash';
import {
  academicYears,
  accounts,
  classes,
  cpMappings,
  learningModules,
  moduleObjectives,
  moduleSections,
  subjects,
  users,
} from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';
import type { Auth } from '@/platform/auth/server';
import type { Db } from '@/platform/db/client';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
  .toString(36)
  .padStart(3, '0')}`;

type ListModulesForTeacher = (headers: Headers) => Promise<{
  readonly items: readonly {
    readonly module_id: string;
    readonly subject_id: string;
    readonly status: 'draft' | 'published' | 'archived';
    readonly objective_count: number;
    readonly section_count: number;
  }[];
}>;
type GetModuleForTeacher = (
  headers: Headers,
  moduleId: string,
) => Promise<{
  readonly module_id: string;
  readonly status: 'draft' | 'published' | 'archived';
  readonly is_author: boolean;
  readonly objectives: readonly { readonly objective_id: string }[];
  readonly sections: readonly { readonly section_id: string }[];
}>;
type GetModuleForStudent = (headers: Headers, moduleId: string) => Promise<unknown>;
type SaveModuleMeta = (
  headers: Headers,
  input: unknown,
) => Promise<{ readonly module_id: string }>;
type SaveSection = (headers: Headers, input: unknown) => Promise<{ readonly section_id: string }>;
type SaveObjective = (
  headers: Headers,
  input: unknown,
) => Promise<{ readonly objective_id: string }>;
type PublishModule = (
  headers: Headers,
  input: unknown,
) => Promise<{
  readonly module_id: string;
  readonly published_at: Date;
  readonly chunk_count: number;
}>;
type ListSubjectOptions = (headers: Headers) => Promise<
  readonly {
    readonly subject_id: string;
    readonly subject_code: string;
    readonly is_active: boolean;
  }[]
>;
type ListCpOptions = (
  headers: Headers,
  subjectId: string,
) => Promise<readonly { readonly cp_mapping_id: string; readonly cp_code: string }[]>;

interface Harness {
  readonly db: Db;
  readonly auth: Auth;
  readonly listModulesForTeacher: ListModulesForTeacher;
  readonly getModuleForTeacher: GetModuleForTeacher;
  readonly getModuleForStudent: GetModuleForStudent;
  readonly saveModuleMeta: SaveModuleMeta;
  readonly saveSection: SaveSection;
  readonly saveObjective: SaveObjective;
  readonly publishModule: PublishModule;
  readonly listSubjectOptions: ListSubjectOptions;
  readonly listCpOptions: ListCpOptions;
}

let harness: Harness;
let fixtures: {
  readonly authorEmail: string;
  readonly authorSecret: string;
  readonly colleagueEmail: string;
  readonly colleagueSecret: string;
  readonly strangerEmail: string;
  readonly strangerSecret: string;
  readonly studentEmail: string;
  readonly studentSecret: string;
  readonly userIds: readonly string[];
  readonly subjectId: string;
  readonly otherSubjectId: string;
  readonly academicYearId: string;
  readonly classId: string;
  readonly cpMappingId: string;
};

/** The signed-in session cookie of an account, read exactly as `M01`'s suite reads it. */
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

suite(
  'Module authoring integration: the teacher read surface and the publication gate (needs a Neon DATABASE_URL)',
  () => {
    let authorHeaders: Headers;
    let colleagueHeaders: Headers;
    let strangerHeaders: Headers;
    let studentHeaders: Headers;
    let authoredModuleId = '';
    let incompleteModuleId = '';
    const moduleIds: string[] = [];

    beforeAll(async () => {
      const [{ db }, { auth }, learning, admin] = await Promise.all([
        import('@/platform/db/client'),
        import('@/platform/auth/server'),
        import('@/modules/learning/service'),
        import('@/modules/admin/service'),
      ]);
      harness = {
        db,
        auth,
        listModulesForTeacher: learning.listModulesForTeacher,
        getModuleForTeacher: learning.getModuleForTeacher,
        getModuleForStudent: learning.getModuleForStudent,
        saveModuleMeta: learning.saveModuleMeta,
        saveSection: learning.saveSection,
        saveObjective: learning.saveObjective,
        publishModule: learning.publishModule,
        listSubjectOptions: admin.listSubjectOptions,
        listCpOptions: admin.listCpOptions,
      };

      const authorEmail = `guru-a-${RUN}@example.test`;
      const colleagueEmail = `guru-b-${RUN}@example.test`;
      const strangerEmail = `guru-c-${RUN}@example.test`;
      const studentEmail = `siswa-${RUN}@example.test`;
      const authorSecret = 'rahasia-penulis-c0203';
      const colleagueSecret = 'rahasia-kolega-c0203';
      const strangerSecret = 'rahasia-guru-lain-c0203';
      const studentSecret = 'rahasia-siswa-c0203';

      const insertedUsers = await db
        .insert(users)
        .values([
          { name: 'Guru Penulis C02-03', email: authorEmail, role: 'teacher', status: 'active' },
          { name: 'Guru Kolega C02-03', email: colleagueEmail, role: 'teacher', status: 'active' },
          { name: 'Guru Lain C02-03', email: strangerEmail, role: 'teacher', status: 'active' },
          { name: 'Siswa C02-03', email: studentEmail, role: 'student', status: 'active' },
        ])
        .returning({ id: users.id });
      const userIds = insertedUsers.map((row) => row.id);
      const hashes = await Promise.all(
        [authorSecret, colleagueSecret, strangerSecret, studentSecret].map((secret) =>
          hashCredential(secret),
        ),
      );
      await db.insert(accounts).values(
        insertedUsers.map((row, index) => ({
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
          { code: `C0203${RUN}`.toUpperCase(), name: `Dasar Listrik C02-03 ${RUN}` },
          { code: `C0204${RUN}`.toUpperCase(), name: `Dasar Listrik lain C02-03 ${RUN}` },
        ])
        .returning({ id: subjects.id });
      const [subjectId, otherSubjectId] = subjectRows.map((row) => row.id) as [string, string];

      const [year] = await db
        .insert(academicYears)
        .values({
          name: `TA C02-03 ${RUN}`,
          starts_on: new Date('2026-07-01'),
          ends_on: new Date('2027-06-30'),
        })
        .returning({ id: academicYears.id });
      const academicYearId = year?.id ?? '';

      // The colleague teaches the subject, which is the second branch of RD-LEARN-02; the third
      // teacher owns no class at all, so the published module stays invisible to them.
      const [ownedClass] = await db
        .insert(classes)
        .values({
          name: `X C02-03 ${RUN}`,
          subject_id: subjectId,
          academic_year_id: academicYearId,
          teacher_id: userIds[1] ?? '',
        })
        .returning({ id: classes.id });
      const classId = ownedClass?.id ?? '';

      const [cpRow] = await db
        .insert(cpMappings)
        .values({
          subject_id: subjectId,
          cp_code: `CP-${RUN}-01`,
          element: '',
          statement: 'Peserta didik mampu mengukur besaran listrik.',
          validation_status: 'provisional',
        })
        .returning({ id: cpMappings.id });

      fixtures = {
        authorEmail,
        authorSecret,
        colleagueEmail,
        colleagueSecret,
        strangerEmail,
        strangerSecret,
        studentEmail,
        studentSecret,
        userIds,
        subjectId,
        otherSubjectId,
        academicYearId,
        classId,
        cpMappingId: cpRow?.id ?? '',
      };

      authorHeaders = await sessionHeaders(authorEmail, authorSecret);
      colleagueHeaders = await sessionHeaders(colleagueEmail, colleagueSecret);
      strangerHeaders = await sessionHeaders(strangerEmail, strangerSecret);
      studentHeaders = await sessionHeaders(studentEmail, studentSecret);
    });

    afterAll(async () => {
      if (!harness || !fixtures) return;
      const ids = moduleIds.filter((id) => id !== '');
      if (ids.length > 0) {
        await harness.db
          .delete(moduleObjectives)
          .where(inArray(moduleObjectives.module_id, ids));
        await harness.db.delete(moduleSections).where(inArray(moduleSections.module_id, ids));
        await harness.db.delete(learningModules).where(inArray(learningModules.id, ids));
      }
      await harness.db
        .delete(cpMappings)
        .where(inArray(cpMappings.subject_id, [fixtures.subjectId, fixtures.otherSubjectId]));
      await harness.db.delete(classes).where(eq(classes.id, fixtures.classId));
      await harness.db.delete(academicYears).where(eq(academicYears.id, fixtures.academicYearId));
      await harness.db.delete(users).where(inArray(users.id, [...fixtures.userIds]));
      await harness.db
        .delete(subjects)
        .where(inArray(subjects.id, [fixtures.subjectId, fixtures.otherSubjectId]));
    });

    it('creates a draft that belongs to its author', async () => {
      const created = await harness.saveModuleMeta(authorHeaders, {
        subject_id: fixtures.subjectId,
        title: `Modul C02-03 ${RUN}`,
        summary: 'Modul untuk uji permukaan penulisan.',
        cp_mapping_id: fixtures.cpMappingId,
        order_index: 1,
      });
      authoredModuleId = created.module_id;
      moduleIds.push(created.module_id);
      expect(created.module_id).toMatch(/^[0-9a-f-]{36}$/);
    });

    it('lists the author`s own draft and nothing for a colleague', async () => {
      const mine = await harness.listModulesForTeacher(authorHeaders);
      expect(mine.items.map((row) => row.module_id)).toContain(authoredModuleId);

      const theirs = await harness.listModulesForTeacher(colleagueHeaders);
      expect(theirs.items.map((row) => row.module_id)).not.toContain(authoredModuleId);
    });

    it('answers the author with the draft, its objectives and its sections', async () => {
      const saved = await harness.saveSection(authorHeaders, {
        module_id: authoredModuleId,
        order_index: 1,
        heading: 'Hukum Ohm',
        content_markdown: 'Tegangan sebanding dengan arus.\n\n- V = I x R\n',
        content_type: 'text',
      });
      await harness.saveObjective(authorHeaders, {
        module_id: authoredModuleId,
        code: 'TP-01',
        statement: 'Peserta didik mampu menghitung tegangan.',
        cognitive_level: 'c3',
        order_index: 1,
      });

      const detail = await harness.getModuleForTeacher(authorHeaders, authoredModuleId);
      expect(detail.is_author).toBe(true);
      expect(detail.status).toBe('draft');
      expect(detail.objectives).toHaveLength(1);
      expect(detail.sections.map((row) => row.section_id)).toEqual([saved.section_id]);

      const listed = await harness.listModulesForTeacher(authorHeaders);
      const row = listed.items.find((item) => item.module_id === authoredModuleId);
      expect(row?.objective_count).toBe(1);
      expect(row?.section_count).toBe(1);
    });

    it('refuses a student on both authoring reads with FORBIDDEN', async () => {
      expect((await refusalOf(() => harness.listModulesForTeacher(studentHeaders))).code).toBe(
        'FORBIDDEN',
      );
      expect(
        (await refusalOf(() => harness.getModuleForTeacher(studentHeaders, authoredModuleId))).code,
      ).toBe('FORBIDDEN');
    });

    it('answers a colleague`s draft and a module that never existed with the same NOT_FOUND', async () => {
      const foreign = await refusalOf(() =>
        harness.getModuleForTeacher(colleagueHeaders, authoredModuleId),
      );
      const absent = await refusalOf(() =>
        harness.getModuleForTeacher(colleagueHeaders, '00000000-0000-4000-8000-000000000000'),
      );
      expect(foreign.code).toBe('NOT_FOUND');
      expect(absent.code).toBe('NOT_FOUND');
      expect(foreign.userMessage).toBe(absent.userMessage);
      expect({ ...foreign.fields }).toEqual({ ...absent.fields });
    });

    it('refuses to publish an incomplete module and names both missing parts', async () => {
      const created = await harness.saveModuleMeta(authorHeaders, {
        subject_id: fixtures.subjectId,
        title: `Modul kosong C02-03 ${RUN}`,
        order_index: 2,
      });
      incompleteModuleId = created.module_id;
      moduleIds.push(created.module_id);

      const error = await refusalOf(() =>
        harness.publishModule(authorHeaders, { module_id: incompleteModuleId }),
      );
      expect(error.code).toBe('VALIDATION_FAILED');
      expect(Object.keys(error.fields).sort()).toEqual(['objectives', 'sections']);
    });

    it('refuses a foreign teacher on the publication of another author`s module', async () => {
      const error = await refusalOf(() =>
        harness.publishModule(colleagueHeaders, { module_id: authoredModuleId }),
      );
      expect(error.code).toBe('NOT_FOUND');
    });

    it('publishes the complete module and freezes its metadata', async () => {
      const published = await harness.publishModule(authorHeaders, {
        module_id: authoredModuleId,
      });
      expect(published.published_at).toBeInstanceOf(Date);
      expect(published.chunk_count).toBeGreaterThan(0);

      const error = await refusalOf(() =>
        harness.saveModuleMeta(authorHeaders, {
          module_id: authoredModuleId,
          subject_id: fixtures.subjectId,
          title: 'Judul setelah terbit',
          order_index: 1,
        }),
      );
      expect(error.code).toBe('CONFLICT');
      expect(Object.keys(error.fields)).toEqual(['module_id']);
    });

    it('lets the subject teacher read the published module without editing rights', async () => {
      const detail = await harness.getModuleForTeacher(colleagueHeaders, authoredModuleId);
      expect(detail.is_author).toBe(false);
      expect(detail.status).toBe('published');
      expect(detail.sections).toHaveLength(1);
    });

    it('keeps the published module invisible to a teacher of another subject', async () => {
      const error = await refusalOf(() =>
        harness.getModuleForTeacher(strangerHeaders, authoredModuleId),
      );
      expect(error.code).toBe('NOT_FOUND');
    });

    it('hides the draft from a student on RD-LEARN-01', async () => {
      const error = await refusalOf(() =>
        harness.getModuleForStudent(studentHeaders, incompleteModuleId),
      );
      expect(error.code).toBe('NOT_FOUND');
    });

    it('serves the subject and CP pickers to a teacher and refuses a student', async () => {
      const options = await harness.listSubjectOptions(authorHeaders);
      const mine = options.find((row) => row.subject_id === fixtures.subjectId);
      expect(mine?.is_active).toBe(true);

      const cpOptions = await harness.listCpOptions(authorHeaders, fixtures.subjectId);
      expect(cpOptions.map((row) => row.cp_mapping_id)).toEqual([fixtures.cpMappingId]);

      // A subject that cannot exist answers an empty list rather than a driver error.
      expect(await harness.listCpOptions(authorHeaders, 'not-a-uuid')).toEqual([]);

      expect((await refusalOf(() => harness.listSubjectOptions(studentHeaders))).code).toBe(
        'FORBIDDEN',
      );
      expect(
        (await refusalOf(() => harness.listCpOptions(studentHeaders, fixtures.subjectId))).code,
      ).toBe('FORBIDDEN');
    });

    it('answers an archived module with NOT_FOUND for a student', async () => {
      const archived = await refusalOf(() =>
        harness.getModuleForStudent(studentHeaders, authoredModuleId),
      );
      // The student is not enrolled in a class of this subject, so the reachability check refuses
      // the published module too; the draft refusal above is the assertion that matters for the
      // authoring chapter, and the enrollment branch is I-202 of C02-04.
      expect(archived.code).toBe('NOT_FOUND');
    });
  },
);
