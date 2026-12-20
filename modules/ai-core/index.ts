/*
 * AI Core module (`MODULE-MAP.md` §3): public surface for AI services.
 *
 * - `generateFeedback` and `streamTutorReply` run the quota → retrieval → prompt → provider →
 *   validation → fallback pipelines in `service.ts`;
 * - `retrieveChunks` exposes the pgvector retriever;
 * - `checkQuota` and `recordCall` are the persisted guard and the append-only call log;
 * - `initAiProvider`/`getAiProvider` keep the configured adapter in one place.
 *
 * The pipeline accepts a complete `AiCoreDeps` object for the contract suite; production
 * callers omit it and this module binds the database-backed implementations.
 *
 * All functions are server-side only; no client imports allowed.
 *
 * @see docs/02-architecture/MODULE-MAP.md §3
 * @see docs/02-architecture/SDD.md §8
 */

import { getEnv } from '@/platform/config/env';
import { getPrompt as getPromptRow } from '@/platform/ai/prompt-registry';
import {
  retrieveChunks as retrieveFromCorpus,
} from '@/platform/ai/retriever';
import { resolveProvider } from '@/platform/ai/registry';
import type { Provider } from '@/platform/ai/types';
import { recordCall as persistCall } from './call-log';
import {
  accountQuotaTokens,
  checkQuota as checkQuotaGuard,
} from './quota';
import {
  generateFeedback as runFeedback,
  streamTutorReply as runTutor,
  type AiCoreDeps,
  type FeedbackPipelineInput,
  type FeedbackPipelineResult,
  type TutorFrame,
  type TutorPipelineInput,
} from './service';
import type { AiActor, RetrievedChunk } from './types';

export type {
  AiActor,
  PromptTemplate,
  QuotaFeature,
  RetrievedChunk,
} from './types';
export type { CheckQuotaInput, AccountTokensInput } from './quota';
export type {
  AiCoreDeps,
  FeedbackPipelineInput,
  FeedbackPipelineResult,
  TutorFrame,
  TutorPipelineInput,
} from './service';
export type { CallLogInput } from '@/platform/ai/call-log';
export type { QuotaDecision } from '@/platform/ai/quota';

// --- Provider singleton -------------------------------------------------------

let provider: Provider | null = null;

/** Resolve the configured provider once. Unknown names are a startup error. */
export function initAiProvider(): void {
  if (provider) {
    return;
  }
  provider = resolveProvider();
}

/** @throws Error when `initAiProvider` has not run */
export function getAiProvider(): Provider {
  if (!provider) {
    throw new Error('AI provider not initialized. Call initAiProvider() first.');
  }
  return provider;
}

// --- Dependency binding -------------------------------------------------------

const REQUIRED_DEPS = [
  'provider',
  'providerName',
  'model',
  'now',
  'getPrompt',
  'retrieveChunks',
  'checkQuota',
  'accountTokens',
  'recordCall',
] as const;

function isCompleteDeps(overrides: Partial<AiCoreDeps>): overrides is AiCoreDeps {
  return REQUIRED_DEPS.every((key) => overrides[key] !== undefined);
}

function resolveDeps(overrides?: Partial<AiCoreDeps>): AiCoreDeps {
  if (overrides && isCompleteDeps(overrides)) {
    return overrides;
  }

  initAiProvider();
  const env = getEnv();
  return {
    provider: overrides?.provider ?? getAiProvider(),
    providerName: overrides?.providerName ?? env.AI_PROVIDER_ACTIVE,
    model: overrides?.model ?? env.AI_MODEL,
    now: overrides?.now ?? (() => new Date()),
    getPrompt:
      overrides?.getPrompt ??
      (async (key) => {
        const row = await getPromptRow(key);
        return row
          ? { key: row.key, version: row.version, template: row.template }
          : null;
      }),
    retrieveChunks:
      overrides?.retrieveChunks ??
      (async (actor, options) => retrieveFromCorpus({ userId: actor.userId }, options)),
    checkQuota: overrides?.checkQuota ?? checkQuotaGuard,
    accountTokens: overrides?.accountTokens ?? accountQuotaTokens,
    recordCall: overrides?.recordCall ?? persistCall,
  };
}

// --- Public AI operations -----------------------------------------------------

/**
 * Generate diagnostic feedback through the full pipeline.
 *
 * @param actor - authenticated caller; a student may only use their own quota
 * @param input - attempt data and the readable targets
 * @param deps - complete dependency set for the contract suite; production omits it
 */
export async function generateFeedback(
  actor: AiActor,
  input: FeedbackPipelineInput,
  deps?: Partial<AiCoreDeps>,
): Promise<FeedbackPipelineResult> {
  return runFeedback(actor, input, resolveDeps(deps));
}

/**
 * Stream a tutor reply through the full pipeline.
 *
 * @param actor - authenticated caller; a student may only use their own quota
 * @param input - question, enrollment scope and guard mode
 * @param deps - complete dependency set for the contract suite; production omits it
 */
export function streamTutorReply(
  actor: AiActor,
  input: TutorPipelineInput,
  deps?: Partial<AiCoreDeps>,
): AsyncIterable<TutorFrame> {
  return runTutor(actor, input, resolveDeps(deps));
}

/** Retrieve up to five approved chunks inside the caller's enrollment scope. */
export function retrieveChunks(
  actor: AiActor,
  input: { moduleIds: readonly string[]; queryText: string; topic?: string },
): Promise<RetrievedChunk[]> {
  return retrieveFromCorpus(
    { userId: actor.userId },
    {
      enrolledModuleIds: [...input.moduleIds],
      queryText: input.queryText,
      topic: input.topic,
    },
  );
}

export { checkQuota, accountQuotaTokens } from './quota';
export { recordCall } from './call-log';