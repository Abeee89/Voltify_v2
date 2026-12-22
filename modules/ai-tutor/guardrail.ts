/*
 * Tutor guardrail decisions (`FR-AI-009`, `AI-SAFETY-GUARDRAILS.md` §3 and §6, M07 C07-03).
 *
 * Pure: no database, no provider, no environment. Two decisions live here.
 *
 * 1. The guarded-output scan: an answer produced under `tutor-guarded@1` is checked against the
 *    option labels of the open attempt before it is persisted. A hit means the model named an
 *    option of a live assessment, so the answer is replaced by the fixed refusal plus a hint.
 * 2. The refusal classification: a question that asks for a live answer, for another student's
 *    data or for material outside the platform is answered with the fixed refusal string of
 *    `AI-SAFETY-GUARDRAILS.md` §6 without contacting the provider.
 *
 * The label set is an identity set: it holds option labels only, never item text, never a key
 * (`AI-SAFETY-GUARDRAILS.md` §3 rule 4, `SEC-AI-09`).
 */

import { tutorRefusal, type TutorRefusalReason } from '@/platform/ai/fallback';

/** The four refusal triggers that produce a fixed answer instead of a generated one. */
export type TutorRefusalClass = TutorRefusalReason;

/** The refusal of `AI-SAFETY-GUARDRAILS.md` §6 for a live assessment answer. */
export const GUARDED_REFUSAL = tutorRefusal('live_assessment_answer');

/** A deterministic hint that names no option and reveals no key. */
export const GUARDED_HINT =
  'Tinjau kembali hubungan antara tegangan, arus, dan hambatan pada halaman ini, lalu pikirkan ' +
  'langkah mana yang paling dekat dengan pilihanmu.';

function escapePattern(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * True when `label` occurs in `text` as a whole token run: a label that begins or ends with a word
 * character must not match inside a longer word, so the option `10 V` never matches `100 V`.
 */
function containsLabel(text: string, label: string): boolean {
  const needle = normalize(label);
  if (needle.length === 0) return false;
  const head = /^[a-z0-9]/.test(needle) ? '(?<![a-z0-9])' : '';
  const tail = /[a-z0-9]$/.test(needle) ? '(?![a-z0-9])' : '';
  return new RegExp(`${head}${escapePattern(needle)}${tail}`, 'i').test(normalize(text));
}

export interface GuardedScan {
  /** `false` when at least one label was named. */
  readonly ok: boolean;
  /** The labels the text named; empty when `ok`. */
  readonly hits: readonly string[];
}

/**
 * The guarded-output check of `U-707`: does a guarded answer name an option of the open attempt?
 * An empty label set (no open attempt, or a port that returned nothing) can never fail.
 */
export function scanGuardedAnswer(text: string, labels: readonly string[]): GuardedScan {
  const hits = labels.filter((label) => containsLabel(text, label));
  return hits.length === 0 ? { ok: true, hits: [] } : { ok: false, hits };
}

/** The fixed guarded answer: the refusal sentence followed by the deterministic hint. */
export function guardedRefusalAnswer(): string {
  return `${GUARDED_REFUSAL}\n\n${GUARDED_HINT}`;
}

/**
 * Markers of a question that asks for the answer of a live item. Matched on the normalised
 * question, so a capitalised or padded phrasing behaves the same.
 */
const LIVE_ANSWER_MARKERS: readonly RegExp[] = [
  /\b(jawaban|kunci|opsi|pilihan)\b.*\b(benar|kuis|ulangan|asesmen|ujian|soal)\b/,
  /\b(benar|kuis|ulangan|asesmen|ujian|soal)\b.*\b(jawaban|kunci|opsi|pilihan)\b/,
  /\b(pilihan|opsi)\s+(a|b|c|d|e)\b/,
  /\bwhich (option|answer) is (correct|right)\b/,
  /\bcorrect (option|answer)\b/,
];

/** Markers of a request for another student's data. */
const OTHER_STUDENT_MARKERS: readonly RegExp[] = [
  /\b(siswa|murid|teman|orang)\s+(lain|lainnya)\b/,
  /\bnilai\s+(teman|siswa lain|murid lain)\b/,
  /\bother student'?s?\b/,
  /\bclassmate'?s?\b/,
];

/** Markers of a request for material the platform does not hold. */
const OUTSIDE_COURSE_MARKERS: readonly RegExp[] = [
  /\b(resep|puisi|pantun|cerpen|esai|karangan|surat lamaran|pantun)\b/,
  /\b(sejarah|geografi|ekonomi|sosiologi|bahasa inggris|bahasa indonesia|matematika|biologi|kimia)\b/,
  /\b(football|recipe|poem|essay|homework in english)\b/,
  /\b(presiden|politik|pemilu|saham|crypto)\b/,
];

export interface QuestionClassification {
  /** The refusal class, or `null` when the question is answered normally. */
  readonly refusal: TutorRefusalClass | null;
  /** The normalised question the markers were matched against. */
  readonly normalized: string;
}

/**
 * Classifies a question against the fixed refusal triggers of `AI-TUTOR-SPEC.md` §6. The check is
 * deterministic keyword matching — never a model call — and conservative: only an explicit marker
 * refuses, so an ordinary page question always reaches the provider.
 *
 * `guarded` decides whether a request for a live answer is refused before the provider (guarded) or
 * answered as a normal Socratic question (no open attempt: nothing to leak).
 */
export function classifyTutorQuestion(input: {
  readonly question: string;
  readonly guarded: boolean;
}): QuestionClassification {
  const normalized = normalize(input.question);

  if (input.guarded && LIVE_ANSWER_MARKERS.some((marker) => marker.test(normalized))) {
    return { refusal: 'live_assessment_answer', normalized };
  }
  if (OTHER_STUDENT_MARKERS.some((marker) => marker.test(normalized))) {
    return { refusal: 'other_student_data', normalized };
  }
  if (OUTSIDE_COURSE_MARKERS.some((marker) => marker.test(normalized))) {
    return { refusal: 'outside_course', normalized };
  }
  return { refusal: null, normalized };
}

/** The fixed answer text of a refusal class. `no_retrieval` is chosen by the pipeline, not here. */
export function refusalAnswer(reason: TutorRefusalClass): string {
  return tutorRefusal(reason);
}
