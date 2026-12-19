/*
 * AI provider contract (`ADR-0005`): provider-independent interface for LLM interactions.
 *
 * This contract defines the three capabilities that every provider adapter must implement:
 * `generateObject` (structured output), `streamText` (text streaming), and `embed`
 * (text embedding). Features never import provider SDKs directly; they call through this
 * interface via the registry (`platform/ai/registry.ts`).
 *
 * All types are server-side only; no `NEXT_PUBLIC_` variable exists in the bundle.
 *
 * @see docs/02-architecture/adr/ADR-0005
 * @see docs/02-architecture/SDD.md §8
 */

import { z } from 'zod';

// --- Types --------------------------------------------------------------------

/**
 * Input for generating structured objects from an LLM.
 */
export interface ObjectRequest<T extends z.ZodTypeAny> {
  /** The Zod schema that the LLM must conform to. */
  schema: T;
  /** The prompt to send to the LLM. */
  prompt: Prompt;
  /** Optional temperature override (default from config). */
  temperature?: number;
}

/**
 * Result from generating structured objects.
 */
export interface ObjectResult<T extends z.ZodTypeAny> {
  /** The parsed object from the LLM, guaranteed to conform to `schema`. */
  data: z.infer<T>;
  /** Token usage statistics for the call. */
  usage: {
    /** Number of tokens in the input prompt. */
    inputTokens: number;
    /** Number of tokens in the generated output. */
    outputTokens: number;
  };
}

/**
 * Input for streaming text from an LLM.
 */
export interface StreamRequest {
  /** The prompt to send to the LLM. */
  prompt: Prompt;
  /** Optional temperature override (default from config). */
  temperature?: number;
}

/**
 * A text delta returned by `streamText`.
 */
export type TextDelta =
  | { type: 'chunk'; value: string }
  | { type: 'done' };

/**
 * Input for embedding text into vectors.
 */
export interface EmbedRequest {
  /** The text to embed. */
  text: string;
  /** The embedding model to use (default from config). */
  model?: string;
}

/**
 * Result from embedding text.
 */
export type Embedding = number[];

/**
 * Result from embedding multiple texts.
 */
export type EmbedResult = Embedding[];

/**
 * A prompt template with version information.
 */
export interface Prompt {
  /** The key of the prompt template (e.g., 'diagnostic-feedback'). */
  key: string;
  /** The version of the template (e.g., 1). */
  version: number;
  /** The prompt text to send to the LLM (after variable substitution). */
  text: string;
  /** Optional temperature override for this prompt. */
  temperature?: number;
}

/**
 * Provider configuration loaded from `platform/config/env.ts`.
 */
export interface ProviderConfig {
  /** The provider name (e.g., 'stub', 'openai'). */
  name: string;
  /** The model name to use (e.g., 'gpt-4'). */
  model: string;
  /** API key (server-side only, never in bundle). */
  apiKey: string;
  /** Base URL for the provider (for compatibility or custom endpoints). */
  baseURL?: string;
}

/**
 * Provider metadata for registry resolution.
 */
export interface ProviderMetadata {
  /** The provider name. */
  name: string;
  /** The adapter class to instantiate. */
  Adapter: new (config: ProviderConfig) => Provider;
}

/**
 * Base class for all provider adapters.
 */
export abstract class Provider {
  constructor(protected config: ProviderConfig) {}

  /**
   * Generate structured output from an LLM.
   * @throws ProviderError on timeout or 5xx errors.
   */
  abstract generateObject<T extends z.ZodTypeAny>(
    req: ObjectRequest<T>
  ): Promise<ObjectResult<T>>;

  /**
   * Stream text from an LLM.
   * @throws ProviderError on timeout or 5xx errors.
   */
  abstract streamText(req: StreamRequest): AsyncIterable<TextDelta>;

  /**
   * Embed text into a vector.
   * @throws ProviderError on timeout or 5xx errors.
   */
  abstract embed(req: EmbedRequest): Promise<EmbedResult>;
}
