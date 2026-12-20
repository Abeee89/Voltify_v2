/*
 * AI call-log contract (`NFR-OBS-001`, `AI-EVALUATION-PLAN.md` §2).
 *
 * The six completeness fields are `provider`, `model`, `prompt_key`, `prompt_version`,
 * `input_tokens` + `output_tokens`, and `latency_ms`. `buildCallLogRow` is the only constructor
 * of an `ai_calls` row, so a caller cannot persist a partial one:
 *
 * - `feature = 'embedding'` carries no prompt identity (the one permitted null case);
 * - `outcome = 'quota_blocked'` never reached a provider, so it carries no usage numbers;
 *   prompt identity is optional because the refusal happens before prompt resolution;
 * - every other outcome must carry prompt identity, both token counts and a latency.
 *
 * Prompt bodies, answer text and chat content are not part of the input schema: `.strict()`
 * rejects unknown keys, so adding one is a test failure rather than a silent log
 * (`AI-SAFETY-GUARDRAILS.md` §7).
 *
 * This module is pure: no DB, env or provider import, so U-410 runs without a database. The
 * insert lives in `modules/ai-core/call-log.ts`.
 *
 * @see docs/06-ai/AI-EVALUATION-PLAN.md §2, §6, §8
 * @see docs/11-quality/AI-QUALITY-TEST.md
 */

import { z } from 'zod';

export const aiFeatureSchema = z.enum(['feedback', 'tutor', 'embedding', 'remedial']);
export const aiOutcomeSchema = z.enum([
  'success',
  'invalid_output',
  'provider_error',
  'quota_blocked',
  'fallback',
]);

export type AiFeatureValue = z.infer<typeof aiFeatureSchema>;
export type AiOutcomeValue = z.infer<typeof aiOutcomeSchema>;

export const callLogInputSchema = z
  .object({
    feature: aiFeatureSchema,
    userId: z.uuid().optional(),
    provider: z.string().trim().min(1).max(64),
    model: z.string().trim().min(1).max(128),
    promptKey: z.string().trim().min(1).max(128).optional(),
    promptVersion: z.number().int().positive().optional(),
    inputTokens: z.number().int().nonnegative().optional(),
    outputTokens: z.number().int().nonnegative().optional(),
    latencyMs: z.number().int().nonnegative().optional(),
    outcome: aiOutcomeSchema,
    errorCode: z.string().max(300).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    const hasPromptKey = value.promptKey !== undefined;
    const hasPromptVersion = value.promptVersion !== undefined;

    if (hasPromptKey !== hasPromptVersion) {
      context.addIssue({
        code: 'custom',
        path: ['promptKey'],
        message: 'prompt_key and prompt_version are written together',
      });
    }

    if (value.feature === 'embedding') {
      if (hasPromptKey || hasPromptVersion) {
        context.addIssue({
          code: 'custom',
          path: ['feature'],
          message: 'embedding calls must not carry prompt_key or prompt_version',
        });
      }
      requireUsage(value, context);
      return;
    }

    if (value.outcome === 'quota_blocked') {
      if (
        value.inputTokens !== undefined ||
        value.outputTokens !== undefined ||
        value.latencyMs !== undefined
      ) {
        context.addIssue({
          code: 'custom',
          path: ['outcome'],
          message: 'quota_blocked never reached a provider and carries no usage numbers',
        });
      }
      return;
    }

    if (!hasPromptKey) {
      context.addIssue({
        code: 'custom',
        path: ['promptKey'],
        message: 'a non-embedding call carries its prompt_key',
      });
    }
    if (!hasPromptVersion) {
      context.addIssue({
        code: 'custom',
        path: ['promptVersion'],
        message: 'a non-embedding call carries its prompt_version',
      });
    }
    requireUsage(value, context);
  });

type CallLogCandidate = z.output<typeof callLogInputSchema>;

function requireUsage(
  value: CallLogCandidate,
  context: z.RefinementCtx,
): void {
  if (value.inputTokens === undefined) {
    context.addIssue({
      code: 'custom',
      path: ['inputTokens'],
      message: 'input_tokens is required for a provider call',
    });
  }
  if (value.outputTokens === undefined) {
    context.addIssue({
      code: 'custom',
      path: ['outputTokens'],
      message: 'output_tokens is required for a provider call',
    });
  }
  if (value.latencyMs === undefined) {
    context.addIssue({
      code: 'custom',
      path: ['latencyMs'],
      message: 'latency_ms is required for a provider call',
    });
  }
}

export type CallLogInput = z.input<typeof callLogInputSchema>;

/** The exact `ai_calls` insert payload, minus the database-generated `id` and `created_at`. */
export interface AiCallRow {
  readonly feature: AiFeatureValue;
  readonly user_id: string | null;
  readonly provider: string;
  readonly model: string;
  readonly prompt_key: string | null;
  readonly prompt_version: number | null;
  readonly input_tokens: number | null;
  readonly output_tokens: number | null;
  readonly latency_ms: number | null;
  readonly outcome: AiOutcomeValue;
  readonly error_code: string | null;
}

/** A provider error code is a machine token, never a message (`AI-SAFETY-GUARDRAILS.md` §7). */
export function sanitizeErrorCode(raw: string | undefined): string | null {
  if (raw === undefined) {
    return null;
  }
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Validate the completeness invariant and map camelCase input to the snake_case row.
 *
 * @throws ZodError when any required field is missing or an unknown field is supplied
 */
export function buildCallLogRow(input: CallLogInput): AiCallRow {
  const value = callLogInputSchema.parse(input);
  return {
    feature: value.feature,
    user_id: value.userId ?? null,
    provider: value.provider,
    model: value.model,
    prompt_key: value.promptKey ?? null,
    prompt_version: value.promptVersion ?? null,
    input_tokens: value.inputTokens ?? null,
    output_tokens: value.outputTokens ?? null,
    latency_ms: value.latencyMs ?? null,
    outcome: value.outcome,
    error_code: sanitizeErrorCode(value.errorCode),
  };
}