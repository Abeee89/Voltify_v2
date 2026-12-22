/*
 * Fixtures for the `tests/integration/tutor` suites (M07 C07-01).
 *
 * The parent tables (`users`, `subjects`, `classes`, `learning_modules`, `module_sections`,
 * `assessments`, `assessment_attempts`, `simulations`) are created here because M07 files never
 * write a foreign table — they are foreign-key targets only (`CHAPTER-MAP.md` §3). Every id is
 * suffixed with the run token so a rerun on the same branch never collides.
 *
 * The four ports are fakes over those rows (the same seam M06 injects): `LearningPort` reads the
 * module and its sections, `AssessmentPort` reads the attempt, `ProgressPort` returns a fixed list,
 * and `AiCorePort` records what the pipeline asked for and streams a deterministic answer.
 */

import { eq } from 'drizzle-orm';
import {
  academicYears,
  assessmentAttempts,
  assessments,
  chatSessions,
  classEnrollments,
  classes,
  learningModules,
  moduleSections,
  moduleSimulationLinks,
  simulations,
  subjects,
  users,
} from '@/platform/db/schema';
import type { Db } from '@/platform/db/client';
import type { Actor } from '@/modules/identity';
import type {
  AiCorePort,
  AssessmentPort,
  LearningPort,
  ProgressPort,
  TutorDeps,
  TutorProviderEvent,
  TutorUsage,
} from '@/modules/ai-tutor/ports';

export interface TutorFixture {
  readonly teacherId: string;
  readonly studentId: string;
  readonly otherStudentId: string;
  readonly subjectId: string;
  readonly yearId: string;
  readonly classId: string;
  readonly moduleId: string;
  readonly otherModuleId: string;
  readonly draftModuleId: string;
  readonly simulationKey: string;
  readonly simulationId: string;
  readonly assessmentId: string;
  readonly questionId: string;
  readonly optionLabels: readonly string[];
  readonly actors: {
    readonly student: Actor;
    readonly otherStudent: Actor;
    readonly teacher: Actor;
  };
}

const USAGE: TutorUsage = { provider: 'stub', model: 'stub-1', inputTokens: 100, outputTokens: 20 };

export const ANSWER = 'Tegangan dan arus berbanding lurus. Bagaimana jika hambatan dinaikkan?';

/** Creates one teacher, two students, a class, three modules, a simulation and an assessment. */
export async function seedTutorFixture(db: Db, run: string): Promise<TutorFixture> {
  const userRows = await db
    .insert(users)
    .values([
      { name: `Guru M07 ${run}`, email: `guru-m07-${run}@example.test`, role: 'teacher' },
      { name: `Siswa M07 ${run}`, username_nisn: `M7${run}`.slice(0, 20), role: 'student' },
      { name: `Siswa lain M07 ${run}`, username_nisn: `M8${run}`.slice(0, 20), role: 'student' },
    ])
    .returning({ id: users.id });
  const [teacher, student, otherStudent] = userRows.map((row) => row.id) as [string, string, string];

  const [subject] = await db
    .insert(subjects)
    .values({ code: `M07${run}`.toUpperCase().slice(0, 20), name: `Dasar Listrik ${run}` })
    .returning({ id: subjects.id });
  const [year] = await db
    .insert(academicYears)
    .values({
      name: `TA M07 ${run}`,
      starts_on: new Date('2026-07-01'),
      ends_on: new Date('2027-06-30'),
    })
    .returning({ id: academicYears.id });
  const [klass] = await db
    .insert(classes)
    .values({
      name: `X M07 ${run}`,
      subject_id: subject?.id ?? '',
      academic_year_id: year?.id ?? '',
      teacher_id: teacher,
    })
    .returning({ id: classes.id });
  const classId = klass?.id ?? '';
  await db.insert(classEnrollments).values({ class_id: classId, student_id: student });

  const moduleRows = await db
    .insert(learningModules)
    .values([
      {
        subject_id: subject?.id ?? '',
        title: `Hukum Ohm ${run}`,
        summary: 'Hubungan tegangan, arus dan hambatan.',
        order_index: 1,
        status: 'published' as const,
        published_at: new Date('2026-12-01T00:00:00.000Z'),
        author_id: teacher,
      },
      {
        subject_id: subject?.id ?? '',
        title: `Rangkaian Seri ${run}`,
        summary: 'Rangkaian seri dan paralel.',
        order_index: 2,
        status: 'published' as const,
        published_at: new Date('2026-12-01T00:00:00.000Z'),
        author_id: teacher,
      },
      {
        subject_id: subject?.id ?? '',
        title: `Draf ${run}`,
        summary: 'Belum terbit.',
        order_index: 3,
        status: 'draft' as const,
        author_id: teacher,
      },
    ])
    .returning({ id: learningModules.id });
  const [moduleId, otherModuleId, draftModuleId] = moduleRows.map((row) => row.id) as [
    string,
    string,
    string,
  ];

  await db.insert(moduleSections).values([
    {
      module_id: moduleId,
      order_index: 1,
      heading: 'Pengertian',
      content_markdown: 'Tegangan dibagi hambatan menghasilkan arus.',
    },
    {
      module_id: otherModuleId,
      order_index: 1,
      heading: 'Seri',
      content_markdown: 'Arus yang sama mengalir di setiap komponen seri.',
    },
  ]);

  const simulationKey = 'ohm-law';
  const [simulation] = await db
    .insert(simulations)
    .values({
      key: simulationKey,
      name: `Hukum Ohm ${run}`,
      engine_version: '1.0.0',
      topic_tag: 'hukum-ohm',
      description: 'Simulasi hukum Ohm.',
    })
    .onConflictDoNothing({ target: simulations.key })
    .returning({ id: simulations.id });
  const simulationId =
    simulation?.id ??
    (
      await db
        .select({ id: simulations.id })
        .from(simulations)
        .where(eq(simulations.key, simulationKey))
        .limit(1)
    )[0]?.id ??
    '';

  await db.insert(moduleSimulationLinks).values({
    module_id: moduleId,
    simulation_id: simulationId,
    order_index: 1,
  });

  const now = Date.now();
  const [assessment] = await db
    .insert(assessments)
    .values({
      class_id: classId,
      type: 'quiz',
      title: `Kuis M07 ${run}`,
      opens_at: new Date(now - 3_600_000),
      closes_at: new Date(now + 3_600_000),
      status: 'published',
      published_at: new Date(now - 3_600_000),
      created_by: teacher,
    })
    .returning({ id: assessments.id });
  const assessmentId = assessment?.id ?? '';

  return {
    teacherId: teacher,
    studentId: student,
    otherStudentId: otherStudent,
    subjectId: subject?.id ?? '',
    yearId: year?.id ?? '',
    classId,
    moduleId,
    otherModuleId,
    draftModuleId,
    simulationKey,
    simulationId,
    assessmentId,
    questionId: '',
    optionLabels: ['10 V', '20 V'],
    actors: {
      student: { userId: student, role: 'student', status: 'active' },
      otherStudent: { userId: otherStudent, role: 'student', status: 'active' },
      teacher: { userId: teacher, role: 'teacher', status: 'active' },
    },
  };
}

/** Opens an `in_progress` attempt for the student and returns its id. */
export async function openAttempt(db: Db, fixture: TutorFixture): Promise<string> {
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
  return attempt?.id ?? '';
}

export interface TutorCalls {
  readonly quota: Array<{ studentId: string; classId: string }>;
  readonly retrieved: Array<{ moduleId: string; topicTags: readonly string[]; query: string }>;
  readonly stream: Array<{ promptKey: string; promptVersion: number; context: string }>;
  readonly recorded: Array<Record<string, unknown>>;
  readonly page: Array<{ moduleId: string }>;
  readonly weakTopics: Array<{ studentId: string; classId: string }>;
}

export interface TutorHarness {
  readonly deps: TutorDeps;
  readonly calls: TutorCalls;
}

export interface TutorDepsOptions {
  readonly openAttemptId?: string;
  readonly weakTopics?: readonly string[];
  readonly chunks?: readonly { id: string; headingPath: string; text: string }[];
  readonly answer?: string;
  readonly quotaRefused?: boolean;
  readonly providerFails?: boolean;
  readonly pageForbidden?: boolean;
  /** A provider stream that fails after it emitted this many deltas (before the rest). */
  readonly failAfterDeltas?: number;
  /** Overrides the provider event list; used to feed token-level or multi-sentence output. */
  readonly deltas?: readonly string[];
  /** Stops the provider after it emitted this many deltas, leaving the stream open to abort. */
  readonly hangAfterDeltas?: boolean;
  /** Returns the page with no section text, so a retrieval-empty turn has nothing to ground on. */
  readonly pageWithoutSections?: boolean;
}


/**
 * The four ports over the fixture rows. `LearningPort` answers the published module of an enrolled
 * student and refuses anything else, which is the real rule the module will implement in C07-02.
 */
export function makeTutorDeps(db: Db, fixture: TutorFixture, options: TutorDepsOptions = {}): TutorHarness {
  const calls: TutorCalls = {
    quota: [],
    retrieved: [],
    stream: [],
    recorded: [],
    page: [],
    weakTopics: [],
  };

  const learning: LearningPort = {
    async getPageContext(actor, input) {
      calls.page.push({ moduleId: input.moduleId });
      if (options.pageForbidden) return { ok: false, code: 'FORBIDDEN' };

      const [row] = await db
        .select({
          id: learningModules.id,
          title: learningModules.title,
          status: learningModules.status,
        })
        .from(learningModules)
        .where(eq(learningModules.id, input.moduleId))
        .limit(1);
      if (row === undefined || row.status !== 'published') return { ok: false, code: 'NOT_FOUND' };

      const [enrolled] = await db
        .select({ id: classEnrollments.id })
        .from(classEnrollments)
        .where(eq(classEnrollments.student_id, actor.userId))
        .limit(1);
      if (enrolled === undefined) return { ok: false, code: 'FORBIDDEN' };

      const sections = await db
        .select({ heading: moduleSections.heading, body: moduleSections.content_markdown })
        .from(moduleSections)
        .where(eq(moduleSections.module_id, row.id));
      const [link] = await db
        .select({ id: moduleSimulationLinks.id })
        .from(moduleSimulationLinks)
        .where(eq(moduleSimulationLinks.module_id, row.id))
        .limit(1);

      return {
        ok: true,
        value: {
          classId: fixture.classId,
          moduleId: row.id,
          title: row.title,
          objectives: ['Menjelaskan hubungan tegangan, arus dan hambatan'],
          sections: options.pageWithoutSections
            ? []
            : sections.map((section) => ({
                headingPath: section.heading,
                text: section.body,
              })),
          simulationLinked: link !== undefined,
        },
      };
    },
  };

  const assessment: AssessmentPort = {
    async getOpenAttempt(actor) {
      if (options.openAttemptId === undefined) return null;
      const [row] = await db
        .select({ id: assessmentAttempts.id, classId: assessmentAttempts.class_id })
        .from(assessmentAttempts)
        .where(eq(assessmentAttempts.id, options.openAttemptId))
        .limit(1);
      if (row === undefined || actor.userId !== fixture.studentId) return null;
      return { attemptId: row.id, assessmentId: fixture.assessmentId, classId: row.classId };
    },
    async getGuardedOptionLabels() {
      return [...fixture.optionLabels];
    },
  };

  const aiCore: AiCorePort = {
    async checkQuota(_actor, input) {
      calls.quota.push({ studentId: input.studentId, classId: input.classId });
      return options.quotaRefused === true
        ? { allowed: false, retryAfterSeconds: 1_500 }
        : { allowed: true };
    },
    async retrieveChunks(_actor, input) {
      calls.retrieved.push({
        moduleId: input.moduleId,
        topicTags: input.topicTags,
        query: input.query,
      });
      return (
        options.chunks ?? [{ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', headingPath: 'Rumus', text: 'I = V / R.' }]
      );
    },
    streamTutorReply(_actor, input) {
      calls.stream.push({ ...input });
      const answer = options.answer ?? ANSWER;
      const pieces = options.deltas ?? [answer];
      const events: TutorProviderEvent[] = [
        ...pieces.map((value): TutorProviderEvent => ({ type: 'delta', value })),
        { type: 'usage', value: USAGE },
      ];
      return (async function* generate() {
        for (let index = 0; index < events.length; index += 1) {
          if (options.providerFails === true && index === 0) throw new Error('provider down');
          if (options.failAfterDeltas !== undefined && index === options.failAfterDeltas) {
            throw new Error('provider failed mid-stream');
          }
          if (options.hangAfterDeltas === true && index === 1) {
            await new Promise<void>(() => {});
          }
          const event = events[index];
          if (event === undefined) return;
          yield event;
        }
      })();
    },
    async recordCall(_actor, input) {
      calls.recorded.push({ ...input });
      return undefined;
    },
  };

  const progress: ProgressPort = {
    async getWeakTopics(_actor, input) {
      calls.weakTopics.push({ studentId: input.studentId, classId: input.classId });
      return (options.weakTopics ?? []).map((tag) => ({ tag, masteryPercent: 40 }));
    },
  };

  return { deps: { assessment, aiCore, learning, progress }, calls };
}

/**
 * Removes every row `seedTutorFixture` created, children first. A teardown must delete the modules
 * before their author because `learning_modules.author_id` restricts, and the assessments before
 * their class for the same reason.
 */
export async function deleteTutorFixture(db: Db, fixture: TutorFixture): Promise<void> {
  await db.delete(chatSessions).where(eq(chatSessions.student_id, fixture.studentId));
  await db.delete(chatSessions).where(eq(chatSessions.student_id, fixture.otherStudentId));
  await db
    .delete(assessmentAttempts)
    .where(eq(assessmentAttempts.assessment_id, fixture.assessmentId));
  await db.delete(assessments).where(eq(assessments.id, fixture.assessmentId));
  await db.delete(classEnrollments).where(eq(classEnrollments.class_id, fixture.classId));
  await db.delete(classes).where(eq(classes.id, fixture.classId));
  await db.delete(learningModules).where(eq(learningModules.subject_id, fixture.subjectId));
  await db.delete(academicYears).where(eq(academicYears.id, fixture.yearId));
  await db.delete(subjects).where(eq(subjects.id, fixture.subjectId));
  await db.delete(users).where(eq(users.id, fixture.teacherId));
  await db.delete(users).where(eq(users.id, fixture.studentId));
  await db.delete(users).where(eq(users.id, fixture.otherStudentId));
}
