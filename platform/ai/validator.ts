/*
 * AI output validator (`AI-ARCHITECTURE.md` §7, `IMPLEMENTATION-PLAN.md` §3 step 4).
 *
 * Runs after every provider call, regardless of whether the provider supports native schema
 * output (`ADR-0005`). The checks run in a fixed order and each returns
 * `{ ok: true, value }` or `{ ok: false, reason, detail }`:
 *
 * 1. schema            — Zod against the output contract (extras are stripped, AI-05)
 * 2. length            — narrative ≤ 1500 tokens, tutor message ≤ 2000 tokens, plus the
 *                        per-field feedback caps (summary 300, map row 80, recommendations 5)
 * 3. markup            — raw HTML and images are rejected; approved inline elements survive
 * 4. numeric cross-check — every number in the narrative must appear in the attempt input set
 * 5. language          — an answer that ignores the Indonesian instruction is rejected
 * 6. grounding         — misconceptions and recommendation targets must match caller data
 *
 * Delimiter integrity of the *input* side is enforced by `buildDelimitedBlock`, which calls
 * `escapeDelimiters` before inserting chunks or history into a prompt.
 *
 * Decision rule for callers: feedback invalid → fallback; tutor delta invalid → stop the
 * stream and keep prior text (`AI-ARCHITECTURE.md` §4, `TutorStreamValidator`).
 *
 * This module is pure: no DB, env or provider imports, so it runs in the unit suite.
 *
 * @see docs/06-ai/AI-ARCHITECTURE.md §7
 * @see docs/06-ai/AI-FEEDBACK-SPEC.md §2, §3
 * @see docs/06-ai/AI-SAFETY-GUARDRAILS.md §4
 */

import { z } from 'zod';
import {
  escapeDelimiters,
  estimateTokens,
  isIndonesian,
  sanitizeGeneratedText,
  stripDisallowedMarkup,
  DATA_DELIMITER_TAGS,
} from './sanitizer';

/** A delimiter tag name accepted by `buildDelimitedBlock`. */
export type DataDelimiterTag = (typeof DATA_DELIMITER_TAGS)[number];

export const VALIDATOR_LIMITS = {
  /** Narrative cap for a structured feedback payload. */
  feedbackNarrativeTokens: 1500,
  /** `AI-FEEDBACK-SPEC.md` §3: `summary` ≤ 300 tokens. */
  feedbackSummaryTokens: 300,
  /** `AI-FEEDBACK-SPEC.md` §3: one misconception map row ≤ 80 tokens. */
  misconceptionRowTokens: 80,
  /** `AI-FEEDBACK-SPEC.md` §3: `recommendations` ≤ 5 rows. */
  maxRecommendations: 5,
  /** Message cap for a tutor reply. */
  tutorMessageTokens: 2000,
} as const;

// --- Result types -------------------------------------------------------------

export type ValidationFailureReason =
  | 'schema'
  | 'length'
  | 'markup'
  | 'numeric_cross_check'
  | 'language'
  | 'misconception_grounding'
  | 'recommendation_grounding'
  | 'delimiter';

export interface ValidationFailure {
  readonly ok: false;
  readonly reason: ValidationFailureReason;
  readonly detail: string;
}

export interface ValidationSuccess<T> {
  readonly ok: true;
  readonly value: T;
}

export type ValidationResult<T> = ValidationSuccess<T> | ValidationFailure;

function fail(reason: ValidationFailureReason, detail: string): ValidationFailure {
  return { ok: false, reason, detail };
}

// --- Feedback output contract (`AI-FEEDBACK-SPEC.md` §2) -----------------------

/**
 * Zod schema for the `diagnostic-feedback` output contract. Unknown keys are stripped
 * (`AI-QUALITY-TEST.md` AI-05); list-length limits are enforced by the length check so the
 * rejection reason is `length`, not `schema`.
 */
export const feedbackOutputSchema = z.object({
  summary: z.string().min(1),
  misconception_map: z.array(
    z.object({
      topic_tag: z.string().min(1),
      misconception: z.string().min(1),
      evidence: z.string().min(1),
    }),
  ),
  weak_topics: z.array(z.string().min(1)),
  recommendations: z.array(
    z.object({
      kind: z.enum(['module', 'simulation', 'remedial']),
      target_id: z.uuid(),
      reason: z.string().min(1),
    }),
  ),
  remedial_offer: z.object({
    topic_tag: z.string().min(1),
    item_count: z.number().int().min(2).max(3),
  }),
});

export type FeedbackOutput = z.infer<typeof feedbackOutputSchema>;

// --- Numeric cross-check (`AI-SAFETY-GUARDRAILS.md` §4, `SDD.md` §8.2) --------

/** Set of numbers the attempt's stored data can justify in a narrative. */
export interface NumericContext {
  readonly allowed: ReadonlySet<number>;
}

export interface AttemptNumericInput {
  readonly score: number;
  readonly maxScore?: number;
  readonly totalCount?: number;
  readonly correctCount?: number;
  readonly items?: ReadonlyArray<{
    readonly order?: number;
    readonly correct?: boolean;
    readonly diagnosis?: string | null;
  }>;
  readonly extra?: readonly number[];
}

function parseNumericToken(raw: string): number | null {
  let token = raw;
  if (/^\d{1,3}(?:\.\d{3})+$/.test(token)) {
    // Indonesian thousands separator: 1.000 → 1000
    token = token.replace(/\./g, '');
  } else if (/^\d{1,3}(?:\.\d{3})+,\d+$/.test(token)) {
    // 1.000,5 → 1000.5
    token = token.replace(/\./g, '').replace(',', '.');
  } else if (token.includes(',') && !token.includes('.')) {
    // Indonesian decimal comma: 60,5 → 60.5
    token = token.replace(',', '.');
  }
  const value = Number.parseFloat(token);
  return Number.isFinite(value) ? value : null;
}

/**
 * Extract every number from text, tolerating Indonesian decimal commas and thousands dots.
 */
export function extractNumbers(text: string): number[] {
  const matches = text.match(/\d+(?:[.,]\d+)*/g) ?? [];
  const numbers: number[] = [];
  for (const raw of matches) {
    const value = parseNumericToken(raw);
    if (value !== null) {
      numbers.push(value);
    }
  }
  return numbers;
}

function isAllowedNumber(value: number, allowed: ReadonlySet<number>): boolean {
  for (const candidate of allowed) {
    if (Math.abs(candidate - value) < 1e-6) {
      return true;
    }
  }
  return false;
}

/**
 * Build the numeric input set from stored attempt data: score, denominator, total/correct/
 * wrong counts, per-item order numbers, counts per diagnosis, numbers quoted in diagnosis
 * strings, and any caller-supplied extras.
 */
export function buildNumericContext(input: AttemptNumericInput): NumericContext {
  const allowed = new Set<number>();
  const add = (value: number | undefined): void => {
    if (typeof value === 'number' && Number.isFinite(value)) {
      allowed.add(value);
    }
  };

  add(input.score);
  add(input.maxScore);
  add(input.totalCount);
  add(input.correctCount);
  if (input.totalCount !== undefined && input.correctCount !== undefined) {
    add(input.totalCount - input.correctCount);
  }

  const items = input.items ?? [];
  if (items.length > 0) {
    add(items.length);
  }

  const diagnosisCounts = new Map<string, number>();
  for (const item of items) {
    add(item.order);
    if (item.diagnosis) {
      diagnosisCounts.set(item.diagnosis, (diagnosisCounts.get(item.diagnosis) ?? 0) + 1);
      for (const number of extractNumbers(item.diagnosis)) {
        allowed.add(number);
      }
    }
  }
  for (const count of diagnosisCounts.values()) {
    add(count);
  }

  for (const value of input.extra ?? []) {
    add(value);
  }

  return { allowed };
}

// --- Markup and language helpers ----------------------------------------------

function checkMarkup(label: string, text: string): ValidationFailure | null {
  const stripped = stripDisallowedMarkup(text);
  if (stripped.removed.length > 0) {
    const sample = stripped.removed[0].slice(0, 60);
    return fail('markup', `${label} contains disallowed markup: ${sample}`);
  }
  return null;
}

// --- Feedback validation ------------------------------------------------------

export interface FeedbackValidationOptions {
  /** Numeric input set; when omitted the numeric cross-check is skipped. */
  readonly numeric?: NumericContext;
  /** Overrides the 1500-token narrative cap (tests only). */
  readonly maxTokens?: number;
  /** Defaults to true (the templates require Indonesian). */
  readonly requireIndonesian?: boolean;
  /** Chosen wrong-option diagnostics; when given, every map row must match one. */
  readonly allowedDiagnoses?: ReadonlySet<string>;
  /** Readable module/simulation/remedial ids; when given, every target must match one. */
  readonly allowedTargetIds?: ReadonlySet<string>;
}

function normalizeForMatch(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim().replace(/[.!?]+$/u, '');
}

/**
 * Validate a candidate `diagnostic-feedback` payload. Checks run in the fixed order: schema,
 * length, markup, numeric cross-check, language, grounding. On success the returned value is
 * sanitised and ready for persistence.
 *
 * @param candidate - Raw provider output (unknown because providers are not trusted)
 * @param options - Input set and optional grounding data
 */
export function validateFeedbackOutput(
  candidate: unknown,
  options: FeedbackValidationOptions = {},
): ValidationResult<FeedbackOutput> {
  // 1. schema
  const parsed = feedbackOutputSchema.safeParse(candidate);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '<root>'}: ${issue.message}`)
      .join('; ');
    return fail('schema', detail);
  }
  const value = parsed.data;

  // 2. length
  const narrativeParts: Array<{ label: string; text: string; cap?: number }> = [
    { label: 'summary', text: value.summary, cap: VALIDATOR_LIMITS.feedbackSummaryTokens },
    ...value.misconception_map.map((row, index) => ({
      label: `misconception_map[${index}]`,
      text: `${row.misconception} ${row.evidence}`,
      cap: VALIDATOR_LIMITS.misconceptionRowTokens,
    })),
    ...value.recommendations.map((row, index) => ({
      label: `recommendations[${index}].reason`,
      text: row.reason,
    })),
  ];

  if (value.recommendations.length > VALIDATOR_LIMITS.maxRecommendations) {
    return fail(
      'length',
      `recommendations has ${value.recommendations.length} rows, cap ${VALIDATOR_LIMITS.maxRecommendations}`,
    );
  }

  for (const part of narrativeParts) {
    if (part.cap !== undefined) {
      const tokens = estimateTokens(part.text);
      if (tokens > part.cap) {
        return fail('length', `${part.label} is ${tokens} tokens, cap ${part.cap}`);
      }
    }
  }

  const narrative = narrativeParts.map((part) => part.text).join('\n');
  const narrativeTokens = estimateTokens(narrative);
  const narrativeCap = options.maxTokens ?? VALIDATOR_LIMITS.feedbackNarrativeTokens;
  if (narrativeTokens > narrativeCap) {
    return fail('length', `narrative is ${narrativeTokens} tokens, cap ${narrativeCap}`);
  }

  // 3. markup
  for (const part of narrativeParts) {
    const markupFailure = checkMarkup(part.label, part.text);
    if (markupFailure) {
      return markupFailure;
    }
  }

  // 4. numeric cross-check
  if (options.numeric) {
    for (const part of narrativeParts) {
      for (const number of extractNumbers(part.text)) {
        if (!isAllowedNumber(number, options.numeric.allowed)) {
          return fail(
            'numeric_cross_check',
            `${part.label} presents ${number}, which is absent from the input set`,
          );
        }
      }
    }
  }

  // 5. language
  if (options.requireIndonesian !== false) {
    const proseSections = [
      value.summary,
      ...value.misconception_map.map((row) => row.misconception),
      ...value.recommendations.map((row) => row.reason),
    ];
    for (const section of proseSections) {
      if (!isIndonesian(section)) {
        return fail(
          'language',
          'narrative does not follow the Indonesian language instruction',
        );
      }
    }
  }

  // 6. grounding
  if (options.allowedDiagnoses) {
    const diagnoses = new Set(
      [...options.allowedDiagnoses].map((diagnosis) => normalizeForMatch(diagnosis)),
    );
    for (const [index, row] of value.misconception_map.entries()) {
      if (!diagnoses.has(normalizeForMatch(row.misconception))) {
        return fail(
          'misconception_grounding',
          `misconception_map[${index}] does not match a recorded wrong-option diagnosis`,
        );
      }
    }
  }
  if (options.allowedTargetIds) {
    for (const [index, row] of value.recommendations.entries()) {
      if (!options.allowedTargetIds.has(row.target_id)) {
        return fail(
          'recommendation_grounding',
          `recommendations[${index}].target_id is not a readable target`,
        );
      }
    }
  }

  // Sanitised result (defence in depth; the markup check above already rejected foreign tags).
  const sanitized: FeedbackOutput = {
    summary: sanitizeGeneratedText(value.summary),
    misconception_map: value.misconception_map.map((row) => ({
      topic_tag: sanitizeGeneratedText(row.topic_tag),
      misconception: sanitizeGeneratedText(row.misconception),
      evidence: sanitizeGeneratedText(row.evidence),
    })),
    weak_topics: value.weak_topics.map((topic) => sanitizeGeneratedText(topic)),
    recommendations: value.recommendations.map((row) => ({
      kind: row.kind,
      target_id: row.target_id,
      reason: sanitizeGeneratedText(row.reason),
    })),
    remedial_offer: {
      topic_tag: sanitizeGeneratedText(value.remedial_offer.topic_tag),
      item_count: value.remedial_offer.item_count,
    },
  };

  return { ok: true, value: sanitized };
}

// --- Tutor validation ---------------------------------------------------------

export interface TutorValidationOptions {
  /** Overrides the 2000-token message cap (tests only). */
  readonly maxTokens?: number;
  /** Defaults to true (tutor templates require Indonesian). */
  readonly requireIndonesian?: boolean;
}

/**
 * Validate a complete tutor reply. Order: length, markup, language. On success the text is
 * sanitised.
 */
export function validateTutorMessage(
  text: string,
  options: TutorValidationOptions = {},
): ValidationResult<string> {
  const cap = options.maxTokens ?? VALIDATOR_LIMITS.tutorMessageTokens;
  const tokens = estimateTokens(text);
  if (tokens > cap) {
    return fail('length', `message is ${tokens} tokens, cap ${cap}`);
  }

  const markupFailure = checkMarkup('message', text);
  if (markupFailure) {
    return markupFailure;
  }

  if (options.requireIndonesian !== false && !isIndonesian(text)) {
    return fail('language', 'message does not follow the Indonesian language instruction');
  }

  return { ok: true, value: sanitizeGeneratedText(text) };
}

/**
 * Incremental validator for a streamed tutor reply.
 *
 * Each accepted delta is appended to the message. Length and markup are checked on every
 * cumulative update; language is checked once the stream completes (`finalize`). When a
 * delta makes the message invalid, the delta is rejected, the stream is marked stopped and
 * `message` still holds the prior accepted text — the caller stops the stream and keeps
 * what the student already saw (`AI-ARCHITECTURE.md` §4).
 */
export class TutorStreamValidator {
  private accepted = '';
  private stopped = false;
  private readonly options: TutorValidationOptions;

  constructor(options: TutorValidationOptions = {}) {
    this.options = options;
  }

  /** Text accepted so far (prior text is retained when a delta is rejected). */
  get message(): string {
    return this.accepted;
  }

  get isStopped(): boolean {
    return this.stopped;
  }

  /** Validate and accept the next delta; on failure the stream stops and prior text stays. */
  push(delta: string): ValidationResult<string> {
    if (this.stopped) {
      return fail('length', 'stream already stopped');
    }

    const next = this.accepted + delta;
    const result = validateTutorMessage(next, {
      maxTokens: this.options.maxTokens,
      requireIndonesian: false,
    });
    if (!result.ok) {
      this.stopped = true;
      return result;
    }

    this.accepted = next;
    return result;
  }

  /** Apply the language check to the completed message. */
  finalize(): ValidationResult<string> {
    if (this.stopped) {
      return fail('length', 'stream already stopped');
    }
    return validateTutorMessage(this.accepted, this.options);
  }
}

// --- Delimiter integrity ------------------------------------------------------

const RAW_DELIMITER_TOKEN = /<\s*\/?\s*(?:material|riwayat)\s*>/i;

function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    count += 1;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
}

/**
 * Build a delimited data block (`<material>…</material>` or `<riwayat>…</riwayat>`) from
 * untrusted chunk/history text.
 *
 * Every item is passed through `escapeDelimiters` before insertion, then the assembled block
 * is verified: the body must contain no raw delimiter token and the block must have exactly
 * one opening and one closing tag. Any violation returns `{ ok: false, reason: 'delimiter' }`.
 *
 * @see docs/06-ai/PROMPT-ENGINEERING.md §2, §7
 */
export function buildDelimitedBlock(
  tag: DataDelimiterTag,
  items: readonly string[],
): ValidationResult<string> {
  if (!DATA_DELIMITER_TAGS.includes(tag)) {
    return fail('delimiter', `unknown delimiter tag: ${tag}`);
  }

  const escapedItems = items.map((item) => escapeDelimiters(item));
  const body = escapedItems.join('\n---\n');

  if (RAW_DELIMITER_TOKEN.test(body)) {
    return fail('delimiter', 'escaped body still contains a raw delimiter token');
  }

  const open = `<${tag}>`;
  const close = `</${tag}>`;
  const block = `${open}\n${body}\n${close}`;

  if (countOccurrences(block, open) !== 1 || countOccurrences(block, close) !== 1) {
    return fail('delimiter', 'delimited block does not have exactly one opening and closing tag');
  }

  return { ok: true, value: block };
}