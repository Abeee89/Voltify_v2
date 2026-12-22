/*
 * The four injected seams of `modules/ai-tutor` (`IMPLEMENTATION-PLAN.md` M07 decision 6, §5 step 2).
 *
 * `ai-tutor` never imports another module's internals and never runs SQL against a foreign table
 * (`MODULE-MAP.md` §4.1, §4.2). The service receives the assessment, AI-core, learning and
 * progress capabilities through these contracts; tests inject fakes, including a throwing
 * implementation per port. The one direct module import of M07 is the leaf
 * `modules/simulation/index.ts` inside `snapshot.ts`.
 */

import type { Actor } from '@/modules/identity';
import type { Db } from '@/platform/db/client';

/** Transaction handle passed to transaction-scoped writers. */
export type TutorTransaction = Parameters<Parameters<Db['transaction']>[0]>[0];

/** The attempt the student currently has open, student-scoped (`R-704`). */
export interface OpenAttempt {
  readonly attemptId: string;
  readonly assessmentId: string;
  readonly classId: string;
}

export interface AssessmentPort {
  /** The open attempt of this student, or `null`. A just-submitted attempt is not open. */
  getOpenAttempt(actor: Actor): Promise<OpenAttempt | null>;
  /**
   * The option labels of one attempt — labels only, never item text and never a key, so the set
   * can be used both as the guarded-answer blocklist and as the assembly exclusion set.
   */
  getGuardedOptionLabels(actor: Actor, input: { readonly attemptId: string }): Promise<string[]>;
}

export type QuotaDecision =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly retryAfterSeconds: number };

export interface RetrievedTutorChunk {
  readonly id: string;
  readonly headingPath: string;
  readonly text: string;
}

/** The usage figures the provider reports when the stream ends (`NFR-OBS-001`). */
export interface TutorUsage {
  readonly provider: string;
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
}

export type TutorProviderEvent =
  | { readonly type: 'delta'; readonly value: string }
  | { readonly type: 'usage'; readonly value: TutorUsage };

export type TutorCallOutcome =
  | 'success'
  | 'invalid_output'
  | 'provider_error'
  | 'quota_blocked'
  | 'fallback';

export interface RecordTutorCallInput {
  readonly feature: 'tutor';
  readonly promptKey: string;
  readonly promptVersion: number;
  readonly provider: string;
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly latencyMs: number;
  readonly outcome: TutorCallOutcome;
  readonly errorCode?: string;
}

export interface AiCorePort {
  checkQuota(
    actor: Actor,
    input: {
      readonly studentId: string;
      readonly classId: string;
      readonly feature: 'tutor';
    },
  ): Promise<QuotaDecision>;
  /** At most five chunks of ≤ 300 tokens each (`AI-ARCHITECTURE.md` §6). */
  retrieveChunks(
    actor: Actor,
    input: {
      readonly moduleId: string;
      readonly topicTags: readonly string[];
      readonly query: string;
    },
  ): Promise<readonly RetrievedTutorChunk[]>;
  /** Sentence deltas, then one `usage` event; a provider failure throws. */
  streamTutorReply(
    actor: Actor,
    input: {
      readonly promptKey: string;
      readonly promptVersion: number;
      readonly context: string;
    },
  ): AsyncIterable<TutorProviderEvent>;
  recordCall(actor: Actor, input: RecordTutorCallInput): Promise<unknown>;
}

export interface PageSection {
  readonly headingPath: string;
  readonly text: string;
}

/** The page the student is reading (`LearningPort`), already scoped to the caller's enrollment. */
export interface PageContext {
  readonly classId: string;
  readonly moduleId: string;
  readonly title: string;
  readonly objectives: readonly string[];
  readonly sections: readonly PageSection[];
  readonly simulationLinked: boolean;
}

export type PageContextResult =
  | { readonly ok: true; readonly value: PageContext }
  | { readonly ok: false; readonly code: 'FORBIDDEN' | 'NOT_FOUND' };

export interface LearningPort {
  getPageContext(
    actor: Actor,
    input: { readonly moduleId: string },
  ): Promise<PageContextResult>;
}

export interface WeakTopic {
  readonly tag: string;
  readonly masteryPercent: number;
}

export interface ProgressPort {
  getWeakTopics(
    actor: Actor,
    input: { readonly studentId: string; readonly classId: string },
  ): Promise<readonly WeakTopic[]>;
}

export interface TutorDeps {
  readonly assessment: AssessmentPort;
  readonly aiCore: AiCorePort;
  readonly learning: LearningPort;
  readonly progress: ProgressPort;
}
