/*
 * Narrative validation (`FR-AI-005`, `FR-AI-011`, M06 C06-02 / T06-002).
 *
 * `validateEvaluationPayload(input, candidate)` runs the nine checks of
 * `IMPLEMENTATION-PLAN.md` §5 step 2 in the fixed order of `EVALUATION_VALIDATION_ORDER` and
 * answers `{ ok: true, value }` with the sanitised payload or `{ ok: false, reason, detail }`
 * with a deterministic machine reason. The first failing check wins.
 *
 * The module is pure: no database, environment or provider import. Schema conformance uses the
 * project's Zod validator; the language heuristic, markup detector and numeric tokenizer are the
 * platform AI sanitiser/validator helpers so this module and `ai-core` cannot drift apart. The
 * token estimate is the words × 1.3 stand-in the M06 plan fixes for the unit suite; the `ai-core`
 * validator counts characters / 4, and that delta is recorded in the chapter report.
 */

import { z } from 'zod';
import {
  extractNumbers,
  buildNumericContext,
} from '@/platform/ai/validator';
import { hasDisallowedMarkup, isIndonesian } from '@/platform/ai/sanitizer';
import {
  MASTERY_THRESHOLD_PERCENT,
  REMEDIAL_ITEM_MAX,
  REMEDIAL_ITEM_MIN,
  deriveWeakTopics,
  weakestTopic,
} from './policy';
import type {
  FeedbackEvaluationInput,
  FeedbackPayload,
  ItemOutcome,
  MisconceptionRow,
  Recommendation,
  RemedialOffer,
} from './ports';

/** The nine rejection reasons, in check order (`IMPLEMENTATION-PLAN.md` §5 step 2). */
export type ValidationReason =
  | 'schema_invalid'
  | 'summary_too_long'
  | 'misconception_ungrounded'
  | 'recommendation_unresolved'
  | 'number_untraceable'
  | 'weak_topics_mismatch'
  | 'remedial_offer_invalid'
  | 'markup_rejected'
  | 'language_rejected';

/** The fixed check order; `U-603` asserts it against the implementation. */
export const EVALUATION_VALIDATION_ORDER: readonly ValidationReason[] = [
  'schema_invalid',
  'summary_too_long',
  'misconception_ungrounded',
  'recommendation_unresolved',
  'number_untraceable',
  'weak_topics_mismatch',
  'remedial_offer_invalid',
  'markup_rejected',
  'language_rejected',
];

export const VALIDATION_LIMITS = {
  /** `AI-FEEDBACK-SPEC.md` §3: `summary` ≤ 300 tokens. */
  summaryTokens: 300,
  /** `IMPLEMENTATION-PLAN.md` §5 step 2 check 2: at most four sentences. */
  summarySentences: 4,
  /** `AI-FEEDBACK-SPEC.md` §3: one misconception map row ≤ 80 tokens. */
  misconceptionRowTokens: 80,
  /** `AI-FEEDBACK-SPEC.md` §3: `recommendations` ≤ 5 rows. */
  maxRecommendations: 5,
} as const;

export type ValidationResult =
  | { readonly ok: true; readonly value: FeedbackPayload }
  | { readonly ok: false; readonly reason: ValidationReason; readonly detail: string };

export interface ValidationOptions {
  /** Extra targets a caller resolved outside the input record (e.g. a second readable module). */
  readonly allowedTargetIds?: ReadonlySet<string>;
  /** Overrides the mastery threshold the derived list uses; defaults to the policy constant. */
  readonly thresholdPercent?: number;
}

/**
 * Check 1 contract: the five components with their documented types. Unknown members are
 * stripped by Zod (`AI-QUALITY-TEST.md` AI-05). `item_count` is only typed here; its 2..3 bound
 * belongs to check 7 so the rejection reason is `remedial_offer_invalid`, not `schema_invalid`.
 */
const candidateSchema = z.object({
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
      target_id: z.string().min(1),
      reason: z.string().min(1),
    }),
  ),
  remedial_offer: z.object({
    topic_tag: z.string().min(1),
    item_count: z.number().int(),
  }),
});

type Candidate = z.infer<typeof candidateSchema>;

/** The words × 1.3 token stand-in of the M06 plan (§5 step 2). */
export function estimatedTokens(text: string): number {
  const words = text.trim().split(/\s+/).filter((word) => word.length > 0).length;
  return words * 1.3;
}

function fail(reason: ValidationReason, detail: string): ValidationResult {
  return { ok: false, reason, detail };
}

function inputItems(input: FeedbackEvaluationInput): readonly ItemOutcome[] {
  return input.items ?? input.itemOutcomes ?? [];
}

function allowedTargetsOf(
  input: FeedbackEvaluationInput,
  options: ValidationOptions,
): Set<string> {
  const allowed = new Set<string>(options.allowedTargetIds ?? []);
  const ids = [
    input.targets?.moduleId,
    input.targets?.simulationId,
    input.moduleId,
    input.simulationId,
    input.remedialSetId,
  ];
  for (const id of ids) {
    if (id !== undefined && id.length > 0) allowed.add(id);
  }
  return allowed;
}

/** Check 2: summary length in tokens and sentences. */
function checkSummaryLength(summary: string): ValidationResult | null {
  const tokens = estimatedTokens(summary);
  if (tokens > VALIDATION_LIMITS.summaryTokens) {
    return fail(
      'summary_too_long',
      `summary is ${tokens} tokens, cap ${VALIDATION_LIMITS.summaryTokens}`,
    );
  }
  const sentences = summary.split(/[.!?]+/u).filter((part) => part.trim().length > 0).length;
  if (sentences > VALIDATION_LIMITS.summarySentences) {
    return fail(
      'summary_too_long',
      `summary has ${sentences} sentences, cap ${VALIDATION_LIMITS.summarySentences}`,
    );
  }
  return null;
}

/**
 * Check 3: one row per chosen wrong option, each row ≤ 80 tokens, and the row's `misconception`
 * text carrying that option's recorded `distractor_diagnosis` verbatim.
 */
function checkMisconceptionGrounding(
  rows: readonly MisconceptionRow[],
  items: readonly ItemOutcome[],
): ValidationResult | null {
  for (const [index, row] of rows.entries()) {
    const tokens = estimatedTokens(`${row.misconception} ${row.evidence}`);
    if (tokens > VALIDATION_LIMITS.misconceptionRowTokens) {
      return fail(
        'misconception_ungrounded',
        `misconception_map[${index}] is ${tokens} tokens, cap ${VALIDATION_LIMITS.misconceptionRowTokens}`,
      );
    }
  }

  const wrongItems = items.filter((item) => !item.isCorrect);
  if (rows.length !== wrongItems.length) {
    return fail(
      'misconception_ungrounded',
      `misconception_map has ${rows.length} rows for ${wrongItems.length} wrong answers`,
    );
  }

  const consumed = new Set<number>();
  for (const wrong of wrongItems) {
    const matchIndex = rows.findIndex(
      (row, index) =>
        !consumed.has(index) &&
        row.topic_tag === wrong.topicTag &&
        (wrong.diagnosis === undefined || row.misconception.includes(wrong.diagnosis)),
    );
    if (matchIndex < 0) {
      return fail(
        'misconception_ungrounded',
        `no misconception row quotes the recorded diagnosis of item ${wrong.orderIndex}`,
      );
    }
    consumed.add(matchIndex);
  }
  return null;
}

/** Check 4: at most five recommendations, every target resolving to a readable id. */
function checkRecommendationTargets(
  rows: readonly Recommendation[],
  allowed: ReadonlySet<string>,
): ValidationResult | null {
  if (rows.length > VALIDATION_LIMITS.maxRecommendations) {
    return fail(
      'recommendation_unresolved',
      `recommendations has ${rows.length} rows, cap ${VALIDATION_LIMITS.maxRecommendations}`,
    );
  }
  for (const [index, row] of rows.entries()) {
    if (!allowed.has(row.target_id)) {
      return fail(
        'recommendation_unresolved',
        `recommendations[${index}].target_id is not a readable target`,
      );
    }
  }
  return null;
}

/**
 * Check 5: every number in `summary` or an `evidence` field is one of the input figures of
 * decision 7. The allowed set is the platform validator's numeric context over the stored
 * figures, the item outcomes and the percentage the service receives.
 */
function checkNumericTraceability(
  input: FeedbackEvaluationInput,
  items: readonly ItemOutcome[],
  candidate: Candidate,
): ValidationResult | null {
  const { allowed } = buildNumericContext({
    score: input.score,
    maxScore: input.maxScore,
    totalCount: input.totalCount,
    correctCount: input.correctCount,
    extra: [input.percentage],
    items: items.map((item) => ({
      order: item.orderIndex,
      correct: item.isCorrect,
      diagnosis: item.diagnosis ?? null,
    })),
  });
  const fields: ReadonlyArray<readonly [string, string]> = [
    ['summary', candidate.summary],
    ...candidate.misconception_map.map(
      (row, index) => [`misconception_map[${index}].evidence`, row.evidence] as const,
    ),
  ];
  for (const [label, text] of fields) {
    for (const value of extractNumbers(text)) {
      let traceable = false;
      for (const figure of allowed) {
        if (Math.abs(figure - value) < 1e-6) traceable = true;
      }
      if (!traceable) {
        return fail(
          'number_untraceable',
          `${label} presents ${value}, which is absent from the input record`,
        );
      }
    }
  }
  return null;
}

/** Check 6: the model's `weak_topics` equals the derived list exactly. */
function checkWeakTopics(
  echoed: readonly string[],
  derived: readonly string[],
): ValidationResult | null {
  const equal =
    echoed.length === derived.length && echoed.every((topic, index) => topic === derived[index]);
  if (!equal) {
    return fail(
      'weak_topics_mismatch',
      `weak_topics must equal the derived list [${derived.join(', ')}]`,
    );
  }
  return null;
}

/** Check 7: the offer names the weakest derived topic and carries 2–3 items. */
function checkRemedialOffer(offer: RemedialOffer, weakest: string | null): ValidationResult | null {
  if (offer.item_count < REMEDIAL_ITEM_MIN || offer.item_count > REMEDIAL_ITEM_MAX) {
    return fail(
      'remedial_offer_invalid',
      `remedial_offer.item_count ${offer.item_count} is outside ${REMEDIAL_ITEM_MIN}..${REMEDIAL_ITEM_MAX}`,
    );
  }
  if (weakest !== null && offer.topic_tag !== weakest) {
    return fail(
      'remedial_offer_invalid',
      `remedial_offer.topic_tag must be the weakest topic ${weakest}`,
    );
  }
  return null;
}

/** Check 8: no raw HTML, image or external link in any prose field. */
function checkMarkup(candidate: Candidate): ValidationResult | null {
  const fields: ReadonlyArray<readonly [string, string]> = [
    ['summary', candidate.summary],
    ...candidate.misconception_map.flatMap((row, index) => [
      [`misconception_map[${index}].misconception`, row.misconception] as const,
      [`misconception_map[${index}].evidence`, row.evidence] as const,
    ]),
    ...candidate.recommendations.map(
      (row, index) => [`recommendations[${index}].reason`, row.reason] as const,
    ),
  ];
  for (const [label, text] of fields) {
    // Raw HTML, comments and images are the sanitiser's list; a Markdown link destination or a
    // bare URL is an external link the plan refuses as well (`IMPLEMENTATION-PLAN.md` §5 step 2).
    if (hasDisallowedMarkup(text) || /https?:\/\//iu.test(text) || /\]\(/u.test(text)) {
      return fail('markup_rejected', `${label} carries disallowed markup`);
    }
  }
  return null;
}

/** Check 9: the narrative reads as Indonesian (`PROMPT-ENGINEERING.md` §3). */
function checkLanguage(candidate: Candidate): ValidationResult | null {
  const prose: ReadonlyArray<readonly [string, string]> = [
    ['summary', candidate.summary],
    ...candidate.misconception_map.map(
      (row, index) => [`misconception_map[${index}].misconception`, row.misconception] as const,
    ),
    ...candidate.recommendations.map(
      (row, index) => [`recommendations[${index}].reason`, row.reason] as const,
    ),
  ];
  for (const [label, text] of prose) {
    if (!isIndonesian(text)) {
      return fail('language_rejected', `${label} does not read as Indonesian`);
    }
  }
  return null;
}

/**
 * Run the nine checks of `IMPLEMENTATION-PLAN.md` §5 step 2 in the fixed order of
 * `EVALUATION_VALIDATION_ORDER`. The returned payload always carries the derived `weak_topics`,
 * never the model's echo, so a caller can store the value verbatim.
 */
export function validateEvaluationPayload(
  input: FeedbackEvaluationInput,
  candidate: unknown,
  options: ValidationOptions = {},
): ValidationResult {
  const items = inputItems(input);
  const threshold = options.thresholdPercent ?? MASTERY_THRESHOLD_PERCENT;
  const derived =
    input.weakTopics !== undefined ? [...input.weakTopics] : deriveWeakTopics(items, threshold);
  const weakest =
    input.weakestTopic !== undefined ? input.weakestTopic : weakestTopic(items, threshold);

  // 1. schema
  const parsed = candidateSchema.safeParse(candidate);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '<root>'}: ${issue.message}`)
      .join('; ');
    return fail('schema_invalid', detail);
  }
  const value = parsed.data;

  // 2. summary length
  const summaryFailure = checkSummaryLength(value.summary);
  if (summaryFailure !== null) return summaryFailure;

  // 3. misconception grounding
  const groundingFailure = checkMisconceptionGrounding(value.misconception_map, items);
  if (groundingFailure !== null) return groundingFailure;

  // 4. recommendation targets
  const targetFailure = checkRecommendationTargets(
    value.recommendations,
    allowedTargetsOf(input, options),
  );
  if (targetFailure !== null) return targetFailure;

  // 5. numeric cross-check
  const numericFailure = checkNumericTraceability(input, items, value);
  if (numericFailure !== null) return numericFailure;

  // 6. weak topics echo
  const weakFailure = checkWeakTopics(value.weak_topics, derived);
  if (weakFailure !== null) return weakFailure;

  // 7. remedial offer
  const offerFailure = checkRemedialOffer(value.remedial_offer, weakest);
  if (offerFailure !== null) return offerFailure;

  // 8. markup
  const markupFailure = checkMarkup(value);
  if (markupFailure !== null) return markupFailure;

  // 9. language
  const languageFailure = checkLanguage(value);
  if (languageFailure !== null) return languageFailure;

  return {
    ok: true,
    value: {
      summary: value.summary.trim(),
      misconception_map: value.misconception_map,
      weak_topics: derived,
      recommendations: value.recommendations,
      remedial_offer: value.remedial_offer,
    },
  };
}
