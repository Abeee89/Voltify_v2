/*
 * AI Core module (`MODULE-MAP.md` §3): public surface for AI services.
 *
 * This module provides the domain functions that features consume:
 * - `generateFeedback`: generates diagnostic feedback for assessments
 * - `streamTutorReply`: streams tutor responses for student queries
 * - `retrieveChunks`: retrieves relevant material chunks via pgvector
 * - `checkQuota`: enforces per-student and per-class AI quota limits
 * - `recordCall`: logs AI calls with metadata
 *
 * The implementation is split across chapters:
 * - C04-01: provider registry and adapters (this file provides the public surface)
 * - C04-02: prompt registry and versioning
 * - C04-03: RAG retrieval (pgvector)
 * - C04-04: schema validation and sanitization
 * - C04-05: quota, rate limits, and call logging
 *
 * All functions are server-side only; no client imports allowed.
 *
 * @see docs/02-architecture/MODULE-MAP.md §3
 * @see docs/02-architecture/SDD.md §8
 */

import { resolveProvider } from '@/platform/ai/registry';
import type { Provider } from '@/platform/ai/types';

// Lazy import to avoid circular dependencies
let provider: Provider | null = null;

/**
 * Initialize the AI provider (singleton pattern).
 *
 * This function resolves the provider from configuration and caches it.
 * It should be called once at application startup.
 *
 * @throws Error if the provider cannot be resolved (unknown provider name)
 */
export function initAiProvider(): void {
  if (provider) {
    return;
  }
  provider = resolveProvider();
}

/**
 * Get the current AI provider instance.
 *
 * @throws Error if the provider has not been initialized
 */
export function getAiProvider(): Provider {
  if (!provider) {
    throw new Error('AI provider not initialized. Call initAiProvider() first.');
  }
  return provider;
}

/**
 * Generate diagnostic feedback for an assessment attempt.
 *
 * This function orchestrates the feedback generation pipeline:
 * 1. Check quota (C04-05)
 * 2. Retrieve relevant chunks (C04-03)
 * 3. Resolve prompt template (C04-02)
 * 4. Call provider via adapter (C04-01)
 * 5. Validate output (C04-04)
 * 6. Log call (C04-05)
 *
 * @param input - Assessment input with score, per-item correctness, and diagnosis
 * @returns Generated feedback result
 *
 * @see docs/06-ai/AI-ARCHITECTURE.md §3
 */
export async function generateFeedback(
  input: {
    score: number;
    perItemCorrectness: boolean[];
    diagnoses: string[];
    moduleIds: string[];
  }
): Promise<{
  feedbackText: string;
  generatedWithoutAi: boolean;
}> {
  // Initialize provider if not already done
  initAiProvider();

  // TODO: Implement C04-02 (prompt registry) and C04-03 (retrieval)
  // For now, return a simple stub response

  // TODO: Implement C04-04 (validation) and C04-05 (call logging)
  // For now, return a placeholder

  // TODO: Call provider via generateObject (C04-01)
  // For now, return a simple response

  return {
    feedbackText: 'Feedback generation not yet implemented.',
    generatedWithoutAi: true,
  };
}

/**
 * Stream a tutor reply for a student query.
 *
 * This function orchestrates the tutor streaming pipeline:
 * 1. Check quota (C04-05)
 * 2. Retrieve relevant chunks (C04-03)
 * 3. Resolve prompt template (C04-02)
 * 4. Call provider via streamText (C04-01)
 * 5. Validate each delta (C04-04)
 * 6. Log call (C04-05)
 *
 * @param input - Tutor query with context and topic
 * @returns Async iterable of text deltas
 *
 * @see docs/06-ai/AI-ARCHITECTURE.md §4
 */
export async function* streamTutorReply(
  input: {
    queryText: string;
    moduleIds: string[];
    topic?: string;
  }
): AsyncIterable<{ type: 'chunk' | 'done'; value: string }> {
  // Initialize provider if not already done
  initAiProvider();

  // TODO: Implement C04-02 (prompt registry) and C04-03 (retrieval)
  // For now, yield a simple response

  // TODO: Implement C04-04 (validation) and C04-05 (call logging)
  // For now, yield a placeholder

  // TODO: Call provider via streamText (C04-01)
  // For now, yield a simple response

  yield { type: 'chunk', value: 'Tutor streaming not yet implemented.' };
  yield { type: 'done', value: '' };
}

/**
 * Retrieve relevant material chunks for a query.
 *
 * This function performs pgvector retrieval restricted to enrolled approved content:
 * 1. Embed the query text (via provider)
 * 2. Search material_chunks table with cosine distance
 * 3. Filter by module scope and topic tag
 * 4. Return top 5 chunks
 *
 * @param input - Query parameters with module IDs and optional topic
 * @returns Retrieved chunks with content and metadata
 *
 * @see docs/06-ai/RAG-ARCHITECTURE.md §4
 */
export async function retrieveChunks(
  input: {
    moduleIds: string[];
    queryText: string;
    topic?: string;
  }
): Promise<Array<{
  id: string;
  sectionId: string;
  headingPath: string;
  topicTag: string;
  content: string;
}>> {
  // Initialize provider if not already done
  initAiProvider();

  // TODO: Implement C04-03 (retrieval) and C04-01 (embedding)
  // For now, return an empty array

  return [];
}

/**
 * Check AI quota for a student and class.
 *
 * This function enforces per-student and per-class AI quota limits:
 * 1. Check student window (requests and tokens)
 * 2. Check class window (requests and tokens)
 * 3. Return refusal if either window is exhausted
 * 4. Return retry_after_seconds if refusal
 *
 * @param input - Scope parameters with student ID, class ID, and period
 * @returns Quota status with retry_after_seconds if refused
 *
 * @see docs/06-ai/AI-COST-AND-RATE-LIMIT.md §2
 */
export async function checkQuota(
  input: {
    studentId: string;
    classId: string;
    periodStart?: string;
  }
): Promise<{
  allowed: boolean;
  retryAfterSeconds?: number;
}> {
  // TODO: Implement C04-05 (quota guard)
  // For now, always allow

  return {
    allowed: true,
  };
}

/**
 * Record an AI call for logging and analytics.
 *
 * This function logs AI calls with metadata:
 * 1. Record provider, model, prompt version
 * 2. Record token usage and latency
 * 3. Record outcome (success, fallback, quota_blocked, etc.)
 * 4. Store in ai_calls table
 *
 * @param input - Call metadata
 *
 * @see docs/06-ai/AI-EVALUATION-PLAN.md §2
 */
export async function recordCall(
  input: {
    feature: string;
    userId?: string;
    provider: string;
    model: string;
    promptKey?: string;
    promptVersion?: number;
    inputTokens?: number;
    outputTokens?: number;
    latencyMs?: number;
    outcome: string;
    errorCode?: string;
  }
): Promise<void> {
  // TODO: Implement C04-05 (call logging)
  // For now, do nothing

  // This will be implemented in C04-05 when we create the ai_calls table
}
