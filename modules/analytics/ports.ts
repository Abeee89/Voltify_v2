/*
 * The seven injected seams of `modules/analytics` (`IMPLEMENTATION-PLAN.md` M08 decision 7,
 * §5 step 2).
 *
 * `analytics` never imports another module's internals and never runs SQL against a foreign
 * table (`MODULE-MAP.md` §4.1, §4.2). Every read of `classes`, `assessment`, `learning`,
 * `ai-feedback`, `ai-tutor` and `ai-core` crosses one of these contracts; tests inject the
 * recording fakes below (or a throwing variant for a refusal leg). The production adapters over
 * the owning modules' exported functions land with the surfaces that wire them (decision 18
 * defers every `app/**` adapter); until then the contracts are the published module boundary.
 */

import type { Db } from '@/platform/db/client';
import type { Actor } from '@/modules/identity';
import type { StoredEvaluation } from '@/modules/ai-feedback';

/** Transaction handle passed to transaction-scoped writers. */
export type AnalyticsTransaction = Parameters<Parameters<Db['transaction']>[0]>[0];

// --- Decision 7.1: classes ---------------------------------------------------

export interface EnrollmentRef {
  readonly classId: string;
  readonly className: string;
}

export interface ClassScope {
  readonly classId: string;
  readonly className: string;
  readonly teacherId: string;
}

export interface ClassesPort {
  /** The caller's live enrollments (`RD-CLASS-02`); a removed enrollment is never returned. */
  getEnrollments(actor: Actor): Promise<readonly EnrollmentRef[]>;
  /**
   * Teacher owner or admin; an unknown class and a foreign class both answer the uniform
   * `FORBIDDEN` (A-11).
   */
  getClassScope(actor: Actor, classId: string): Promise<ClassScope>;
}

// --- Decision 7.2: assessment ------------------------------------------------

export type AttemptStatusName = 'in_progress' | 'submitted' | 'expired' | 'voided';
export type AssessmentTypeName = 'pretest' | 'quiz' | 'posttest';

export interface ItemFact {
  readonly questionId: string;
  readonly orderIndex: number;
  readonly topicTag: string;
  readonly indicatorCodes: readonly string[];
  readonly indicatorTexts: readonly string[];
  readonly stemMarkdown: string;
  readonly selectedLabel: string | null;
  readonly isCorrect: boolean | null;
  readonly distractorDiagnosis: string | null;
  readonly optionLabels: readonly string[];
}

export interface AttemptFact {
  readonly attemptId: string;
  readonly studentId: string;
  readonly assessmentId: string;
  readonly assessmentType: AssessmentTypeName;
  readonly assessmentTitle: string;
  readonly attemptNumber: number;
  readonly status: AttemptStatusName;
  readonly startedAt: Date;
  readonly expiresAt: Date;
  readonly submittedAt: Date | null;
  readonly assessmentClosed: boolean;
  readonly score: number;
  readonly maxScore: number;
  readonly percentage: number;
  readonly correctCount: number;
  readonly totalCount: number;
  readonly items: readonly ItemFact[];
}

export interface AttemptFactsQuery {
  readonly classId: string;
  readonly from?: Date;
  readonly to?: Date;
  readonly studentId?: string;
  readonly assessmentType?: AssessmentTypeName;
  readonly statuses?: readonly AttemptStatusName[];
  readonly closedOnly?: boolean;
}

export interface AssessmentPort {
  getClassAttemptFacts(
    actor: Actor,
    query: AttemptFactsQuery,
  ): Promise<{ readonly attempts: readonly AttemptFact[] }>;
}

// --- Decision 7.3: learning --------------------------------------------------

export type ModuleStatusName = 'draft' | 'published' | 'archived';

export interface StudentModuleFact {
  readonly moduleId: string;
  readonly title: string;
  readonly orderIndex: number;
  readonly status: ModuleStatusName;
}

export interface LearningPort {
  listModulesForStudent(
    actor: Actor,
    classId: string,
  ): Promise<readonly StudentModuleFact[]>;
}

// --- Decision 7.4: ai-feedback -----------------------------------------------

export interface AiFeedbackPort {
  listEvaluationsForStudent(
    actor: Actor,
    input: { readonly studentId: string; readonly limit: number },
  ): Promise<readonly StoredEvaluation[]>;
  getEvaluationForAttempt(
    actor: Actor,
    input: { readonly attemptId: string },
  ): Promise<StoredEvaluation | null>;
}

// --- Decision 7.5: ai-tutor --------------------------------------------------

export interface ConsultationCount {
  readonly moduleId: string | null;
  readonly questions: number;
}

export interface AiTutorPort {
  /** Reads `chat_sessions.module_id` and `chat_messages` (`M07/DEPENDENCY-MAP.md` §1). */
  getConsultationCounts(
    actor: Actor,
    input: { readonly studentId: string; readonly classId: string },
  ): Promise<readonly ConsultationCount[]>;
}

// --- Decision 7.6: ai-core ---------------------------------------------------

export interface ProviderUsage {
  readonly provider: string;
  readonly requests: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly failures: number;
  readonly quotaBlocked: number;
}

export interface QuotaRow {
  readonly scope: 'student' | 'class';
  readonly scopeId: string;
  readonly periodStart: string;
  readonly requestsUsed: number;
  readonly tokensUsed: number;
  readonly requestsLimit: number;
  readonly tokensLimit: number;
}

export interface UsageSummary {
  readonly providers: readonly ProviderUsage[];
  readonly quotas: readonly QuotaRow[];
}

export interface AiCorePort {
  getUsageSummary(actor: Actor, input: { readonly from: Date; readonly to: Date }): Promise<UsageSummary>;
}

// --- Decision 7.7: rate limit -------------------------------------------------

export type RateLimitBucket = 'event_ingestion' | 'export';

export interface RateLimitRequest {
  readonly bucket: RateLimitBucket;
  readonly limit: number;
  readonly windowSeconds: number;
}

export type RateLimitDecision =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly retryAfterSeconds: number };

export interface RateLimitPort {
  consume(actor: Actor, request: RateLimitRequest): Promise<RateLimitDecision>;
}

// --- The dependency bundle every C08-01 function receives --------------------

export interface AnalyticsDeps {
  readonly classes: ClassesPort;
  readonly assessment: AssessmentPort;
  readonly learning: LearningPort;
  readonly aiFeedback: AiFeedbackPort;
  readonly aiTutor: AiTutorPort;
  readonly aiCore: AiCorePort;
  readonly rateLimit: RateLimitPort;
  /** Clock seam; defaults to `() => new Date()`. */
  readonly now?: () => Date;
}

export interface AnalyticsPortCalls {
  readonly enrollments: unknown[];
  readonly classScope: unknown[];
  readonly attemptFacts: unknown[];
  readonly modules: unknown[];
  readonly evaluations: unknown[];
  readonly evaluationForAttempt: unknown[];
  readonly consultations: unknown[];
  readonly usage: unknown[];
  readonly rateLimit: unknown[];
}

export interface RecordingAnalyticsDeps extends AnalyticsDeps {
  readonly calls: AnalyticsPortCalls;
}

export interface RecordingOverrides {
  readonly getEnrollments?: ClassesPort['getEnrollments'];
  readonly getClassScope?: ClassesPort['getClassScope'];
  readonly getClassAttemptFacts?: AssessmentPort['getClassAttemptFacts'];
  readonly listModulesForStudent?: LearningPort['listModulesForStudent'];
  readonly listEvaluationsForStudent?: AiFeedbackPort['listEvaluationsForStudent'];
  readonly getEvaluationForAttempt?: AiFeedbackPort['getEvaluationForAttempt'];
  readonly getConsultationCounts?: AiTutorPort['getConsultationCounts'];
  readonly getUsageSummary?: AiCorePort['getUsageSummary'];
  readonly consume?: RateLimitPort['consume'];
}

/**
 * Recording fakes for the unit suites. Every call is appended to `calls` so a test can assert
 * which port was asked, with which actor and input, and how many times. Overrides replace one
 * method while keeping the recording wrapper.
 */
export function makeRecordingDeps(overrides: RecordingOverrides = {}): RecordingAnalyticsDeps {
  const calls: AnalyticsPortCalls = {
    enrollments: [],
    classScope: [],
    attemptFacts: [],
    modules: [],
    evaluations: [],
    evaluationForAttempt: [],
    consultations: [],
    usage: [],
    rateLimit: [],
  };

  const classes: ClassesPort = {
    getEnrollments: async (actor) => {
      calls.enrollments.push(actor);
      return overrides.getEnrollments ? overrides.getEnrollments(actor) : [];
    },
    getClassScope: async (actor, classId) => {
      calls.classScope.push({ actor, classId });
      if (overrides.getClassScope) return overrides.getClassScope(actor, classId);
      return { classId, className: 'Kelas', teacherId: actor.userId };
    },
  };

  const assessment: AssessmentPort = {
    getClassAttemptFacts: async (actor, query) => {
      calls.attemptFacts.push({ actor, query });
      return overrides.getClassAttemptFacts
        ? overrides.getClassAttemptFacts(actor, query)
        : { attempts: [] };
    },
  };

  const learning: LearningPort = {
    listModulesForStudent: async (actor, classId) => {
      calls.modules.push({ actor, classId });
      return overrides.listModulesForStudent
        ? overrides.listModulesForStudent(actor, classId)
        : [];
    },
  };

  const aiFeedback: AiFeedbackPort = {
    listEvaluationsForStudent: async (actor, input) => {
      calls.evaluations.push({ actor, input });
      return overrides.listEvaluationsForStudent
        ? overrides.listEvaluationsForStudent(actor, input)
        : [];
    },
    getEvaluationForAttempt: async (actor, input) => {
      calls.evaluationForAttempt.push({ actor, input });
      return overrides.getEvaluationForAttempt
        ? overrides.getEvaluationForAttempt(actor, input)
        : null;
    },
  };

  const aiTutor: AiTutorPort = {
    getConsultationCounts: async (actor, input) => {
      calls.consultations.push({ actor, input });
      return overrides.getConsultationCounts ? overrides.getConsultationCounts(actor, input) : [];
    },
  };

  const aiCore: AiCorePort = {
    getUsageSummary: async (actor, input) => {
      calls.usage.push({ actor, input });
      return overrides.getUsageSummary
        ? overrides.getUsageSummary(actor, input)
        : { providers: [], quotas: [] };
    },
  };

  const rateLimit: RateLimitPort = {
    consume: async (actor, request) => {
      calls.rateLimit.push({ actor, request });
      return overrides.consume ? overrides.consume(actor, request) : { allowed: true };
    },
  };

  return { classes, assessment, learning, aiFeedback, aiTutor, aiCore, rateLimit, calls };
}

/** The refusal message every throwing variant uses; a test asserts the leg never reached it. */
export const THROWING_PORT_MESSAGE = 'port_touched';

function unavailable(): never {
  throw new Error(THROWING_PORT_MESSAGE);
}

export function throwingClassesPort(): ClassesPort {
  return {
    getEnrollments: async () => unavailable(),
    getClassScope: async () => unavailable(),
  };
}

export function throwingAssessmentPort(): AssessmentPort {
  return { getClassAttemptFacts: async () => unavailable() };
}

export function throwingLearningPort(): LearningPort {
  return { listModulesForStudent: async () => unavailable() };
}

export function throwingAiFeedbackPort(): AiFeedbackPort {
  return {
    listEvaluationsForStudent: async () => unavailable(),
    getEvaluationForAttempt: async () => unavailable(),
  };
}

export function throwingAiTutorPort(): AiTutorPort {
  return { getConsultationCounts: async () => unavailable() };
}

export function throwingAiCorePort(): AiCorePort {
  return { getUsageSummary: async () => unavailable() };
}

export function throwingRateLimitPort(): RateLimitPort {
  return { consume: async () => unavailable() };
}

/** Every port throws, for the refusal legs that must not touch any port. */
export function throwingDeps(): AnalyticsDeps {
  return {
    classes: throwingClassesPort(),
    assessment: throwingAssessmentPort(),
    learning: throwingLearningPort(),
    aiFeedback: throwingAiFeedbackPort(),
    aiTutor: throwingAiTutorPort(),
    aiCore: throwingAiCorePort(),
    rateLimit: throwingRateLimitPort(),
  };
}
