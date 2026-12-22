/*
 * `modules/ai-tutor` public entry (`MODULE-MAP.md` §3, M07 C07-01 / C07-02 / C07-03 / C07-04).
 *
 * The contract functions are `askTutor`, `getConversation` and `appendMessage`; `streamTutor`
 * plus the `frames.ts` surface (`checkTransport`, frame builders, `encodeFrame`,
 * `TutorSentenceSplitter`) is the streaming contract of C07-02; the `guardrail.ts` surface
 * (`scanGuardedAnswer`, `classifyTutorQuestion`, the fixed refusal text) is the assessment
 * guardrail of C07-03; the panel read surface is `getTutorPanelState` (C07-04) and
 * `acceptSnapshot` is the only path from a client simulation payload to a stored snapshot. Policy,
 * context and port helpers are exported so the pure unit suites can exercise them without a seam.
 *
 * The barrel carries no `server-only` marker: `service.ts` carries it, so a client component that
 * imports an operation still fails the build, while a form that only needs the caps imports the
 * pure policy module directly.
 */

export {
  appendMessage,
  askTutor,
  currentMode,
  getConversation,
  getTutorPanelState,
  listSessionMessages,
  streamTutor,
  type AppendMessageInput,
  type AskTutorInput,
  type StoredTurn,
  type StreamTutorInput,
  type TutorConversation,
  type TutorPanelQuota,
  type TutorPanelState,
  type TutorRefusalResult,
  type TutorTurnResult,
} from './service';

export {
  TUTOR_REQUEST_MEDIA_TYPE,
  TUTOR_STREAM_MEDIA_TYPE,
  TutorSentenceSplitter,
  checkTransport,
  deltaFrame,
  doneFrame,
  encodeFrame,
  isErrorFrame,
  rateLimitedFrame,
  unavailableFrame,
  type DeltaFrame,
  type DoneFrame,
  type RateLimitedFrame,
  type TransportInput,
  type TransportRefusal,
  type TransportVerdict,
  type TutorFrame,
  type TutorFrameStream,
  type TutorStreamOutcome,
  type UnavailableFrame,
} from './frames';

export {
  GUARDED_HINT,
  GUARDED_REFUSAL,
  classifyTutorQuestion,
  guardedRefusalAnswer,
  refusalAnswer,
  scanGuardedAnswer,
  type GuardedScan,
  type QuestionClassification,
  type TutorRefusalClass,
} from './guardrail';
export {
  CONTEXT_CAPS,
  PROMPT_KEYS,
  PROMPT_VERSION,
  TUTOR_LIMITS,
  TUTOR_REFUSAL_REASONS,
  TUTOR_REFUSAL_STRINGS,
  deriveSuggestions,
  isUuid,
  promptKeyFor,
  sanitizeQuestion,
  tutorModeFor,
  tutorRefusal,
  validateTutorQuestion,
  type PromptKey,
  type QuestionRejection,
  type QuestionValidation,
  type TutorMode,
  type TutorRefusalReason,
} from './policy';

export {
  BLOCK_ORDER,
  REDACTED_LABEL,
  assembleContext,
  capTokens,
  redactLabels,
  windowHistory,
  type AssembledContext,
  type AssemblyInput,
  type BlockName,
  type ContextBlock,
  type HistoryTurn,
  type PageBlockInput,
} from './context';

export {
  SNAPSHOT_LIMITS,
  SIMULATION_KEY_VOCABULARY,
  acceptSnapshot,
  type SnapshotAcceptance,
  type SnapshotRejection,
} from './snapshot';

export type {
  AiCorePort,
  AssessmentPort,
  LearningPort,
  OpenAttempt,
  PageContext,
  PageContextResult,
  ProgressPort,
  QuotaDecision,
  RecordTutorCallInput,
  RetrievedTutorChunk,
  TutorCallOutcome,
  TutorDeps,
  TutorProviderEvent,
  TutorTransaction,
  TutorUsage,
  WeakTopic,
} from './ports';
