/*
 * `modules/ai-tutor` pure decisions (`IMPLEMENTATION-PLAN.md` M07 decisions 8, 11, 12, 14).
 *
 * Everything here is a pure function: no database, environment, provider or React import, so the
 * unit suite exercises the caps, the drop order, the prompt-key choice, the validation predicates,
 * the refusal vocabulary and the suggestion derivation without any seam.
 *
 * The four refusal strings of `AI-SAFETY-GUARDRAILS.md` §6 already live once in
 * `platform/ai/fallback.ts`; this module re-exports that single copy rather than keeping a second
 * one, so `U-709` pins the platform values and no drift is possible inside the module.
 */

import { TUTOR_REFUSALS, tutorRefusal, type TutorRefusalReason } from '@/platform/ai/fallback';

/** The four refusals of `AI-SAFETY-GUARDRAILS.md` §6, verbatim and in one place. */
export const TUTOR_REFUSAL_STRINGS = TUTOR_REFUSALS;

/** The refusal vocabulary, in the document's order. */
export const TUTOR_REFUSAL_REASONS: readonly TutorRefusalReason[] = [
  'live_assessment_answer',
  'outside_course',
  'other_student_data',
  'no_retrieval',
];

export { tutorRefusal };
export type { TutorRefusalReason };

/** `AI-ARCHITECTURE.md` §6 and `PROMPT-ENGINEERING.md` §5, in tokens. */
export const CONTEXT_CAPS = {
  instruction: 800,
  page: 2_000,
  snapshot: 800,
  chunks: 1_500,
  chunk: 300,
  chunkCount: 5,
  weakTopics: 150,
  history: 1_200,
  replyAllowance: 400,
} as const;

/** `API-SPEC.md` §8 (`OP-AI-04`) request bounds. */
export const TUTOR_LIMITS = {
  questionMin: 1,
  questionMax: 1_000,
  clientMessageIdMin: 16,
  clientMessageIdMax: 64,
  historyTurns: 6,
  suggestionsMax: 3,
} as const;

/** The two prompt keys of `PROMPT-ENGINEERING.md` §3, at their frozen version. */
export const PROMPT_KEYS = {
  socratic: 'tutor-socratic',
  guarded: 'tutor-guarded',
} as const;

export const PROMPT_VERSION = 1;

export type PromptKey = (typeof PROMPT_KEYS)[keyof typeof PROMPT_KEYS];

export type TutorMode = 'socratic' | 'guarded';

/**
 * The prompt key for one turn (decision 8). `openAttemptId` is the single state source: a
 * non-null id means the student has an attempt open, so the guarded key is chosen; a just-submitted
 * attempt arrives as `null` and the Socratic key returns.
 */
export function promptKeyFor(openAttemptId: string | null): PromptKey {
  return openAttemptId === null ? PROMPT_KEYS.socratic : PROMPT_KEYS.guarded;
}

/** The panel's `mode` from the same state source, so the panel and the pipeline cannot disagree. */
export function tutorModeFor(openAttemptId: string | null): TutorMode {
  return openAttemptId === null ? 'socratic' : 'guarded';
}

// --- Validation (decision 12) ------------------------------------------------

const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

/** Strips control characters and trims; nothing is ever truncated and sent. */
export function sanitizeQuestion(raw: string): string {
  return raw.replace(CONTROL_CHARACTERS, '').trim();
}

export type QuestionRejection =
  | 'question_required'
  | 'question_too_long'
  | 'client_message_id_invalid'
  | 'module_id_invalid';

export type QuestionValidation =
  | { readonly ok: true; readonly question: string; readonly clientMessageId: string }
  | { readonly ok: false; readonly reason: QuestionRejection };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

/**
 * The body predicates of `OP-AI-04`. The question is sanitised first, so a question made only of
 * control characters and whitespace is `question_required` rather than accepted. A length beyond
 * the cap is rejected, never truncated.
 */
export function validateTutorQuestion(input: {
  readonly question: unknown;
  readonly clientMessageId: unknown;
  readonly moduleId?: unknown;
}): QuestionValidation {
  const rawQuestion = typeof input.question === 'string' ? sanitizeQuestion(input.question) : '';
  if (rawQuestion.length < TUTOR_LIMITS.questionMin) {
    return { ok: false, reason: 'question_required' };
  }
  if (rawQuestion.length > TUTOR_LIMITS.questionMax) {
    return { ok: false, reason: 'question_too_long' };
  }

  const clientMessageId =
    typeof input.clientMessageId === 'string' ? input.clientMessageId.trim() : '';
  if (
    clientMessageId.length < TUTOR_LIMITS.clientMessageIdMin ||
    clientMessageId.length > TUTOR_LIMITS.clientMessageIdMax
  ) {
    return { ok: false, reason: 'client_message_id_invalid' };
  }

  if (input.moduleId !== undefined && input.moduleId !== null) {
    if (typeof input.moduleId !== 'string' || !isUuid(input.moduleId)) {
      return { ok: false, reason: 'module_id_invalid' };
    }
  }

  return { ok: true, question: rawQuestion, clientMessageId };
}

// --- Suggestions (decision 14) ----------------------------------------------

/**
 * Deterministic sample questions for an empty conversation, at most three, derived from the page
 * the student is reading. Never generated by a model: the same page always yields the same list.
 */
export function deriveSuggestions(input: {
  readonly title: string;
  readonly objectives: readonly string[];
  readonly sections: readonly { readonly headingPath: string }[];
}): string[] {
  const suggestions: string[] = [];
  const seen = new Set<string>();
  const push = (value: string): void => {
    const trimmed = value.trim();
    if (trimmed.length === 0 || seen.has(trimmed) || suggestions.length >= TUTOR_LIMITS.suggestionsMax) {
      return;
    }
    seen.add(trimmed);
    suggestions.push(trimmed);
  };

  for (const objective of input.objectives) push(`Bantu saya memahami: ${objective}`);
  for (const section of input.sections) {
    const leaf = section.headingPath.split('>').pop()?.trim() ?? section.headingPath.trim();
    push(`Jelaskan bagian ${leaf}`);
  }
  push(`Apa inti materi ${input.title.trim()}?`);

  return suggestions.slice(0, TUTOR_LIMITS.suggestionsMax);
}
