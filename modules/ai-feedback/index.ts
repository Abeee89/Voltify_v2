/*
 * `modules/ai-feedback` public entry (`MODULE-MAP.md` §3, M06 C06-01).
 *
 * Route-facing operations and the transaction-scoped proposal function are the only write
 * paths; policy, fallback and selection helpers are exported for pure tests. Internal
 * normalization helpers stay private to `service.ts`.
 */

export {
  approveRemedialSet,
  evaluateAttempt,
  getEvaluationForAttempt,
  getRemedialQuiz,
  proposeRemedialSet,
  rejectRemedialSet,
  submitRemedialQuiz,
  type AttemptEvaluationResult,
  type EvaluateAttemptInput,
  type ProposeRemedialSetInput,
  type ProposeRemedialSetResult,
  type RemedialDecisionResult,
  type RemedialProposalItems,
  type RemedialQuiz,
  type RemedialQuizSet,
  type StoredEvaluation,
  type SubmitRemedialQuizResult,
} from './service';

export {
  buildFallbackEvaluation,
  FALLBACK_NOTICE,
  type FallbackEvaluation,
} from './fallback';

export {
  MASTERY_THRESHOLD_PERCENT,
  REVISION_MAX,
  REGENERATION_MAX,
  REMEDIAL_ITEM_MIN,
  REMEDIAL_ITEM_MAX,
  deriveWeakTopics,
  weakestTopic,
  canComplete,
  canDecide,
  canDecideRemedialSet,
  canRegenerate,
  canRegenerateEvaluation,
  canViewEvaluation,
  canViewRemedialQuiz,
  nextRevision,
  type EvaluationAccessTarget,
  type FeedbackActor,
  type RemedialStatus,
  type TopicOutcome,
} from './policy';

export { selectRemedialItems } from './selection';
export {
  EVALUATION_VALIDATION_ORDER,
  VALIDATION_LIMITS,
  estimatedTokens,
  validateEvaluationPayload,
  type ValidationOptions,
  type ValidationReason,
  type ValidationResult,
} from './validators';

export type {
  AssessmentPort,
  AiCorePort,
  LearningPort,
  NotificationsPort,
  AuditPort,
  FeedbackDeps,
  FeedbackTransaction,
  FeedbackAttempt,
  FeedbackAttemptStatus,
  AttemptResultFigures,
  ItemOutcome,
  QuizOption,
  QuizQuestion,
  RemedialSetTarget,
  TopicBankQuestion,
  TopicTargets,
  MisconceptionRow,
  Recommendation,
  RecommendationKind,
  RemedialOffer,
  FeedbackPayload,
  FeedbackEvaluationInput,
  FeedbackOutcome,
  FeedbackQuotaDecision,
  GenerateFeedbackInput,
  GeneratedFeedback,
} from './ports';
