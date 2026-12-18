// I-208 of chapter C02-04: the completion write of `FR-LEARN-005` against a database.
//
// The frozen `M02 TEST-PLAN.md` section 1.2 lists I-201..I-206; the reading surface of C02-04 adds
// this identifier, recorded in `docs/13-reports/C02-04-STUDENT-READING-REPORT.md`. The pure rule
// is U-205; this file is the half only a real database can show:
//   1. an enrolled student can read the published module, with its sections and simulation links;
//   2. a completion from the last section inserts exactly one `student_progress` row and one
//      `module_complete` event;
//   3. a second completion reports `first: false`, keeps the timestamp and writes no second event;
//   4. the service refuses a non-last section with `CONFLICT` and a section the student cannot
//      reach with `NOT_FOUND`.
//
// BLOCKED in this checkout without a database: the suite self-skips and says so in its name. With
// `DATABASE_URL` and `AUTH_SECRET`, the fixtures are deleted afterwards in foreign-key order.

import { and, eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashCredential } from '@/platform/auth/credential-hash';
import {
  academicYears,
  accounts,
  classEnrollments,
  classes,
  learningEvents,
  learningModules,
  moduleSections,
  studentProgress,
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

type CompleteModule = (
  headers: Headers,
  input: unknown,
) => Promise<{
  readonly module_id: string;
  readonly completed_at: string;
  readonly first: boolean;
}>;
type GetModuleProgress = (
  headers: Headers,
  moduleId: string,
) => Promise<{
  readonly module_id: string;
  readonly status: 'not_started' | 'in_progress' | 'completed';
  readonly first_opened_at: Date | null;
  readonly completed_at: Date | null;
} | null>;
type GetModuleForStudent = (
  headers: Headers,
  moduleId: string,
) => Promise<{
  readonly module_id: string;
  readonly sections: readonly { readonly section_id: string }[];
  readonly simulations: readonly { readonly simulation_id: string }[];
}>;

interface Harness {
  readonly db: Db;
  readonly auth: Auth;
  readonly completeModule: CompleteModule;
  readonly getModuleProgress: GetModuleProgress;
  readonly getModuleForStudent: GetModuleForStudent;
}

let harness: Harness;
let fixtures: {
  readonly teacherEmail: string;
  readonly teacherSecret: string;
  readonly studentEmail: string;
  readonly studentSecret: string;
  readonly userIds: readonly string[];
  readonly studentId: string;
  readonly subjectId: string;
  readonly academicYearId: string;
  readonly classId: string;
  readonly moduleId: string;
  readonly firstSectionId: string;
  readonly lastSectionId: string;
};

/** The signed-in session cookie of an account, read exactly as M01's suite reads it. */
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
  'Student reading integration: completion once, last section only (needs a Neon DATABASE_URL)',
  () => {
    let studentHeaders: Headers;
    let eventsForModule: () => Promise<readonly { readonly event_type: string }[]> = async () => [];

    beforeAll(async () => {
      const [{ db }, { auth }, analytics, learning] = await Promise.all([
        import('@/platform/db/client'),
        import('@/platform/auth/server'),
        import('@/modules/analytics/service'),
        import('@/modules/learning/service'),
      ]);
      harness = {
        db,
        auth,
        completeModule: analytics.completeModule,
        getModuleProgress: analytics.getModuleProgress,
        getModuleForStudent: learning.getModuleForStudent,
      };
      eventsForModule = async () =>
        db
          .select({ event_type: learningEvents.event_type })
          .from(learningEvents)
          .where(
            and(
              eq(learningEvents.student_id, fixtures.studentId),
              eq(learningEvents.module_id, fixtures.moduleId),
            ),
          );

      const teacherEmail = `guru-i208-${RUN}@example.test`;
      const studentEmail = `siswa-i208-${RUN}@example.test`;
      const teacherSecret = 'rahasia-guru-i208';
      const studentSecret = 'rahasia-siswa-i208';

      const insertedUsers = await db
        .insert(users)
        .values([
          { name: 'Guru I-208', email: teacherEmail, role: 'teacher', status: 'active' },
          { name: 'Siswa I-208', email: studentEmail, role: 'student', status: 'active' },
        ])
        .returning({ id: users.id });
      const userIds = insertedUsers.map((row) => row.id);
      const hashes = await Promise.all(
        [teacherSecret, studentSecret].map((secret) => hashCredential(secret)),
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

      const [subject] = await db
        .insert(subjects)
        .values({ code: `C0204I${RUN}`.toUpperCase(), name: `Dasar Listrik I-208 ${RUN}` })
        .returning({ id: subjects.id });
      const subjectId = subject?.id ?? '';

      const [year] = await db
        .insert(academicYears)
        .values({
          name: `TA I-208 ${RUN}`,
          starts_on: new Date('2026-07-01'),
          ends_on: new Date('2027-06-30'),
        })
        .returning({ id: academicYears.id });
      const academicYearId = year?.id ?? '';

      const [ownedClass] = await db
        .insert(classes)
        .values({
          name: `X I-208 ${RUN}`,
          subject_id: subjectId,
          academic_year_id: academicYearId,
          teacher_id: userIds[0] ?? '',
        })
        .returning({ id: classes.id });
      const classId = ownedClass?.id ?? '';

      const studentId = userIds[1] ?? '';
      await db.insert(classEnrollments).values({ class_id: classId, student_id: studentId });

      const [module] = await db
        .insert(learningModules)
        .values({
          subject_id: subjectId,
          title: `Modul I-208 ${RUN}`,
          summary: 'Modul untuk uji penyelesaian.',
          order_index: 1,
          status: 'published',
          published_at: new Date('2026-01-01T00:00:00.000Z'),
          author_id: userIds[0] ?? '',
        })
        .returning({ id: learningModules.id });
      const moduleId = module?.id ?? '';

      const sections = await db
        .insert(moduleSections)
        .values([
          {
            module_id: moduleId,
            order_index: 1,
            heading: 'Hukum Ohm',
            content_markdown: 'Tegangan sebanding dengan arus.',
            content_type: 'text',
          },
          {
            module_id: moduleId,
            order_index: 2,
            heading: 'Contoh soal',
            content_markdown: '$$V = I \\times R$$',
            content_type: 'formula',
          },
        ])
        .returning({ id: moduleSections.id });

      fixtures = {
        teacherEmail,
        teacherSecret,
        studentEmail,
        studentSecret,
        userIds,
        studentId,
        subjectId,
        academicYearId,
        classId,
        moduleId,
        firstSectionId: sections[0]?.id ?? '',
        lastSectionId: sections[1]?.id ?? '',
      };

      studentHeaders = await sessionHeaders(studentEmail, studentSecret);
    });

    afterAll(async () => {
      if (!harness || !fixtures) return;
      await harness.db
        .delete(learningEvents)
        .where(eq(learningEvents.student_id, fixtures.studentId));
      await harness.db
        .delete(studentProgress)
        .where(eq(studentProgress.student_id, fixtures.studentId));
      await harness.db
        .delete(moduleSections)
        .where(eq(moduleSections.module_id, fixtures.moduleId));
      await harness.db.delete(learningModules).where(eq(learningModules.id, fixtures.moduleId));
      await harness.db
        .delete(classEnrollments)
        .where(eq(classEnrollments.class_id, fixtures.classId));
      await harness.db.delete(classes).where(eq(classes.id, fixtures.classId));
      await harness.db.delete(academicYears).where(eq(academicYears.id, fixtures.academicYearId));
      await harness.db.delete(users).where(inArray(users.id, [...fixtures.userIds]));
      await harness.db.delete(subjects).where(eq(subjects.id, fixtures.subjectId));
    });

    it('serves the published module to an enrolled student', async () => {
      const detail = await harness.getModuleForStudent(studentHeaders, fixtures.moduleId);
      expect(detail.sections.map((row) => row.section_id)).toEqual([
        fixtures.firstSectionId,
        fixtures.lastSectionId,
      ]);
      expect(detail.simulations).toEqual([]);
    });

    it('refuses to complete from a section that is not the last one', async () => {
      const error = await refusalOf(() =>
        harness.completeModule(studentHeaders, {
          module_id: fixtures.moduleId,
          section_id: fixtures.firstSectionId,
        }),
      );
      expect(error.code).toBe('CONFLICT');
      expect(Object.keys(error.fields)).toEqual(['section_id']);
      expect(await harness.getModuleProgress(studentHeaders, fixtures.moduleId)).toBeNull();
      expect(await eventsForModule()).toHaveLength(0);
    });

    it('completes once and writes one module_complete event', async () => {
      const result = await harness.completeModule(studentHeaders, {
        module_id: fixtures.moduleId,
        section_id: fixtures.lastSectionId,
      });
      expect(result.first).toBe(true);
      expect(result.module_id).toBe(fixtures.moduleId);
      expect(Number.isNaN(Date.parse(result.completed_at))).toBe(false);

      const progress = await harness.getModuleProgress(studentHeaders, fixtures.moduleId);
      expect(progress?.status).toBe('completed');
      expect(progress?.completed_at?.toISOString()).toBe(result.completed_at);
      expect(progress?.first_opened_at).not.toBeNull();

      const rows = await harness.db
        .select()
        .from(studentProgress)
        .where(eq(studentProgress.student_id, fixtures.studentId));
      expect(rows).toHaveLength(1);

      const events = await harness.db
        .select()
        .from(learningEvents)
        .where(
          and(
            eq(learningEvents.student_id, fixtures.studentId),
            eq(learningEvents.module_id, fixtures.moduleId),
          ),
        );
      expect(events).toHaveLength(1);
      expect(events[0]?.event_type).toBe('module_complete');
      expect(events[0]?.payload).toEqual({ section_id: fixtures.lastSectionId });
    });

    it('answers a second completion with the original timestamp and no second event', async () => {
      const first = await harness.completeModule(studentHeaders, {
        module_id: fixtures.moduleId,
        section_id: fixtures.lastSectionId,
      });
      const second = await harness.completeModule(studentHeaders, {
        module_id: fixtures.moduleId,
        section_id: fixtures.lastSectionId,
      });
      expect(second.first).toBe(false);
      expect(second.completed_at).toBe(first.completed_at);
      expect(await eventsForModule()).toHaveLength(1);
    });

    it('answers a section that does not belong to a reachable module with NOT_FOUND', async () => {
      const error = await refusalOf(() =>
        harness.completeModule(studentHeaders, {
          module_id: fixtures.moduleId,
          section_id: '00000000-0000-4000-8000-000000000000',
        }),
      );
      expect(error.code).toBe('NOT_FOUND');
    });
  },
);