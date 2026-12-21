/*
 * The five injected seams of `modules/ai-feedback` (`IMPLEMENTATION-PLAN.md` M06 decision 5).
 *
 * `ai-feedback` never imports another module's internals or a foreign table. The orchestration
 * service receives the assessment, AI-core, learning, notification and audit capabilities through
 * these contracts; tests inject fakes (including throwing notification/audit fakes).
 */

import type { Actor } from '@/modules/identity';
import type { Db } from '@/platform/db/client';
import type { RemedialStatus } from './policy';

/** Transaction handle passed to transaction-scoped notification and audit writers. */
export type FeedbackTransaction = Parameters<Parameters<Db['transaction']>[0]>[0];

export type FeedbackAttemptStatus = 'in_progress' | 'submitted' | 'expired' | 'voided';

export interface FeedbackAttempt {
  readonly attemptId: string;
  readonly studentId: string;
  readonly classId: string;
  readonly assessmentId: string;
  readonly assessmentTitle: string;
  readonly status: FeedbackAttemptStatus;
  readonly submittedAt: Date | null;
  readonly teacherId?: string;
  readonly classTeacherId?: string;
}

/**
 * One remedial set as the lifecycle and serving paths need it. `attemptId` is the attempt the
 * set's evaluation belongs to (the approval notification's dedupe key), and
 * `teacherId`/`classTeacherId` is the owner of the set's student's class.
 */
export interface RemedialSetTarget {
  readonly setId: string;
  readonly evaluationId: string;
  readonly attemptId: string;
  readonly studentId: string;
  readonly classId: string;
  readonly topicTag: string;
  readonly status: RemedialStatus;
  readonly approvedAt: Date | null;
  readonly completedAt: Date | null;
  readonly teacherId?: string;
  readonly classTeacherId?: string;
}

export interface AttemptResultFigures {
  readonly score: number;
  readonly maxScore: number;
  readonly percentage: number;
  readonly correctCount: number;
  readonly totalCount: number;
}

export interface ItemOutcome {
  readonly questionId: string;
  readonly orderIndex: number;
  readonly topicTag: string;
  readonly isCorrect: boolean;
  readonly selectedOptionLabel?: string;
  readonly diagnosis?: string;
}

export interface TopicBankQuestion {
  readonly questionId: string;
  readonly topicTag: string;
  readonly assessmentId?: string;
  readonly classId?: string;
}

export interface TopicTargets {
  readonly moduleId: string;
  readonly simulationId?: string;
}

export interface MisconceptionRow {
  readonly topic_tag: string;
  readonly misconception: string;
  readonly evidence: string;
}

export type RecommendationKind = 'module' | 'simulation' | 'remedial';

export interface Recommendation {
  readonly kind: RecommendationKind;
  readonly target_id: string;
  readonly reason: string;
}

export interface RemedialOffer {
  readonly topic_tag: string;
  readonly item_count: number;
}

/** The four mandatory components of `FR-AI-005` in their persisted JSON shape. */
export interface FeedbackPayload {
  readonly summary: string;
  readonly misconception_map: readonly MisconceptionRow[];
  readonly weak_topics: readonly string[];
  readonly recommendations: readonly Recommendation[];
  readonly remedial_offer: RemedialOffer;
}

/**
 * The input record of M06 decision 7. Extra orchestration context (`weakestTopic`, resolved
 * targets, proposed set id) is optional so the fallback builder can be unit-tested directly
 * from the minimal record.
 */
export interface FeedbackEvaluationInput {
  readonly attemptId: string;
  readonly studentId: string;
  readonly classId: string;
  readonly assessmentId: string;
  readonly assessmentTitle: string;
  readonly submittedAt: Date | null;
  readonly score: number;
  readonly maxScore: number;
  readonly percentage: number;
  readonly correctCount: number;
  readonly totalCount: number;
  readonly items?: readonly ItemOutcome[];
  readonly itemOutcomes?: readonly ItemOutcome[];
  readonly weakTopics?: readonly string[];
  readonly weakestTopic?: string | null;
  readonly targets?: TopicTargets | null;
  readonly moduleId?: string;
  readonly simulationId?: string;
  readonly remedialSetId?: string;
  readonly remedialItemCount?: number;
}

export type FeedbackOutcome =
  | 'success'
  | 'invalid_output'
  | 'provider_error'
  | 'quota_blocked'
  | 'fallback';

export interface FeedbackQuotaDecision {
  readonly allowed: boolean;
  readonly scope?: 'student' | 'class';
  readonly retryAfterSeconds?: number;
}

export interface GenerateFeedbackInput {
  readonly promptKey: 'diagnostic-feedback';
  readonly input: FeedbackEvaluationInput;
  readonly fallbackBuilder: (input: FeedbackEvaluationInput) => FeedbackPayload;
}

export interface GeneratedFeedback {
  readonly payload: unknown;
  readonly generatedWithoutAi: boolean;
  readonly promptKey: string;
  readonly promptVersion: number;
  readonly model: string;
  readonly chunkIds: readonly string[];
  readonly retrievedModules: readonly string[];
  readonly outcome: FeedbackOutcome;
}

/** Key-free micro-quiz option (`RD-AI-02`, `R-607`): label and text only, never a key. */
export interface QuizOption {
  readonly label: string;
  readonly textMarkdown: string;
}

/**
 * Key-free micro-quiz question. The type has no correctness or diagnosis field, so a projection
 * built from it cannot leak `is_correct` or `distractor_diagnosis` (`SEC-DATA-01`, `A-10`).
 */
export interface QuizQuestion {
  readonly questionId: string;
  readonly stemMarkdown: string;
  readonly options: readonly QuizOption[];
}

export interface AssessmentPort {
  /** Returns the attempt identity or `null` when it does not exist or the actor is not permitted. */
  getAttemptForFeedback(
    actor: Actor,
    input: { readonly attemptId: string },
  ): Promise<FeedbackAttempt | null>;
  getResultForAttempt(attemptId: string): Promise<AttemptResultFigures | null>;
  getItemOutcomes(attemptId: string): Promise<readonly ItemOutcome[]>;
  listTopicBankQuestions(input: {
    readonly classId: string;
    readonly topicTag: string;
  }): Promise<readonly TopicBankQuestion[]>;

  /**
   * The remedial-set identity plus the class ownership the decision and the quiz read need.
   * `remedial_sets` carries `student_id` but no `class_id`, so the class of the set's student is
   * resolved by the assessment module; `null` means missing **or** not permitted.
   */
  getRemedialSetForActor(
    actor: Actor,
    input: { readonly setId: string },
  ): Promise<RemedialSetTarget | null>;

  /**
   * The stored questions of one set in `remedial_items.order_index` order, projected to the
   * key-free `QuizQuestion` shape. Never returns `is_correct` or `distractor_diagnosis`.
   */
  getRemedialQuizItems(input: {
    readonly setId: string;
  }): Promise<readonly QuizQuestion[]>;
}

export interface AiCorePort {
  checkQuota(
    actor: Actor,
    input: {
      readonly studentId: string;
      readonly classId: string;
      readonly feature: 'feedback';
    },
  ): Promise<FeedbackQuotaDecision>;
  generateFeedback(actor: Actor, input: GenerateFeedbackInput): Promise<GeneratedFeedback>;
}

export interface LearningPort {
  resolveTopicTargets(
    actor: Actor,
    input: { readonly classId: string; readonly topicTag: string },
  ): Promise<TopicTargets | null>;
  getModuleForStudent(actor: Actor, moduleId: string): Promise<unknown | null>;
}

export interface NotificationsPort {
  notifyFeedbackReady(
    tx: FeedbackTransaction,
    input: { readonly studentId: string; readonly attemptId: string },
  ): Promise<unknown>;
}

export interface AuditPort {
  record(
    tx: FeedbackTransaction,
    input: {
      readonly actorUserId: string;
      readonly action: 'remedial.decide';
      readonly entity: 'remedial_set';
      readonly entityId: string;
      readonly metadata: { readonly decision: 'approved' | 'rejected'; readonly reason?: string };
    },
  ): Promise<unknown>;
}

export interface FeedbackDeps {
  readonly assessment: AssessmentPort;
  readonly aiCore: AiCorePort;
  readonly notifications: NotificationsPort;
  readonly learning?: LearningPort;
  readonly audit?: AuditPort;
}
