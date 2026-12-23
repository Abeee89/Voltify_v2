import type { EnrollmentRef } from './ports';

/*
 * `modules/analytics` pure decisions (`IMPLEMENTATION-PLAN.md` M08 decisions 9, 10 and 15).
 *
 * Dependency-free so the unit level runs without a database, environment or framework: the
 * validators of `schema.ts`, the row builder of `events.ts`, the projection reducer of
 * `progress.ts` and the weak-topic arithmetic of `service.ts` all read their rules from here.
 * The `event_type` vocabulary mirrors the `event_type` database enum (`DATABASE-CONSTRAINTS.md`
 * §2); the integration suite `I-801` asserts both lists are identical.
 */

/** The eight `event_type` values of `DATABASE-DESIGN.md` §7 and `OP-ANALYTICS-01`. */
export const EVENT_TYPES = [
  'module_open',
  'section_view',
  'module_complete',
  'simulation_interaction',
  'tutor_question',
  'assessment_start',
  'assessment_submit',
  'flashcard_review',
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

/** The four event types whose request must carry `module_id` (decision 9). */
export const MODULE_REQUIRED_EVENT_TYPES: readonly EventType[] = [
  'module_open',
  'section_view',
  'module_complete',
  'tutor_question',
];

export const PAYLOAD_MAX_KEYS = 8;
export const PAYLOAD_MAX_STRING_LENGTH = 256;
export const PAYLOAD_MAX_BYTES = 2048;
export const DURATION_MIN_SECONDS = 0;
export const DURATION_MAX_SECONDS = 86_400;

/** The only three event types whose events change a `student_progress` row (decision 10). */
export const PROJECTABLE_EVENT_TYPES: readonly EventType[] = [
  'module_open',
  'section_view',
  'module_complete',
];

/** The class-scoped weak-topic rule of decision 15 (matches M06's attempt-scoped threshold). */
export const WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT = 75;
export const WEAK_TOPIC_MIN_ANSWERED = 3;

export function isEventType(value: unknown): value is EventType {
  return typeof value === 'string' && (EVENT_TYPES as readonly string[]).includes(value);
}

export function requiresModuleId(type: EventType): boolean {
  return MODULE_REQUIRED_EVENT_TYPES.includes(type);
}

export function requiresSimulationKey(type: EventType): boolean {
  return type === 'simulation_interaction';
}

export function isProjectableEvent(type: EventType): boolean {
  return PROJECTABLE_EVENT_TYPES.includes(type);
}

/** The scalar members a `payload` value may hold (decision 9: no nested object). */
export type JsonScalar = string | number | boolean | null;
export type JsonPayload = Readonly<Record<string, JsonScalar | readonly JsonScalar[]>>;

function isScalar(value: unknown): value is JsonScalar {
  return (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  );
}

/**
 * The decision-9 payload bound. Returns the Indonesian sentence for the first violated rule, or
 * `null` when the value is an acceptable payload. The canonical size is the UTF-8 serialisation,
 * so a multi-byte character counts for its bytes and not for its code units.
 */
export function payloadProblem(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return 'Payload harus berupa objek JSON.';
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > PAYLOAD_MAX_KEYS) {
    return `Payload maksimal memuat ${String(PAYLOAD_MAX_KEYS)} kunci.`;
  }
  for (const [, member] of entries) {
    if (isScalar(member)) {
      if (typeof member === 'string' && member.length > PAYLOAD_MAX_STRING_LENGTH) {
        return `Teks payload maksimal ${String(PAYLOAD_MAX_STRING_LENGTH)} karakter.`;
      }
      continue;
    }
    if (Array.isArray(member)) {
      for (const item of member) {
        if (!isScalar(item)) return 'Larik payload hanya boleh berisi nilai skalar.';
        if (typeof item === 'string' && item.length > PAYLOAD_MAX_STRING_LENGTH) {
          return `Teks payload maksimal ${String(PAYLOAD_MAX_STRING_LENGTH)} karakter.`;
        }
      }
      continue;
    }
    return 'Nilai payload harus skalar atau larik skalar.';
  }
  const bytes = new TextEncoder().encode(JSON.stringify(value)).length;
  if (bytes > PAYLOAD_MAX_BYTES) {
    return 'Ukuran payload maksimal 2 KB.';
  }
  return null;
}


/**
 * Decision 9 class resolution: `class_id` is the caller's live enrollment in the module's subject
 * when exactly one exists, otherwise `null`. The caller passes the live enrollments and the
 * module identifiers each class teaches (resolved through `LearningPort.listModulesForStudent`);
 * a removed enrollment is absent from both, so it counts as zero. Two matching classes never
 * guess.
 */
export function resolveClassIdForModule(
  moduleId: string | null,
  enrollments: readonly EnrollmentRef[],
  classModuleIds: ReadonlyMap<string, readonly string[]>,
): string | null {
  if (moduleId === null) return null;
  const matching = enrollments.filter((enrollment) =>
    (classModuleIds.get(enrollment.classId) ?? []).includes(moduleId),
  );
  return matching.length === 1 ? matching[0].classId : null;
}

/** One item fact's weak-topic contribution; the port's `ItemFact` satisfies this structurally. */
export interface WeakTopicItem {
  readonly topicTag: string;
  readonly selectedLabel: string | null;
  readonly isCorrect: boolean | null;
}

/** One attempt's weak-topic contribution; the port's `AttemptFact` satisfies this structurally. */
export interface WeakTopicAttempt {
  readonly studentId: string;
  readonly status: string;
  readonly items: readonly WeakTopicItem[];
}

export interface WeakTopicRow {
  readonly tag: string;
  readonly masteryPercent: number;
}

/**
 * Decision 15 arithmetic: over the student's `submitted`/`expired` attempts, per topic tag,
 * `masteryPercent = round(correct / answered * 100)` with `answered` counting non-null selections.
 * A tag is weak when the percentage is below 75 **and** at least three items were answered.
 * Output ascending by percentage then tag; `[]` when nothing qualifies.
 */
export function computeWeakTopics(
  attempts: readonly WeakTopicAttempt[],
  studentId: string,
): WeakTopicRow[] {
  const tally = new Map<string, { answered: number; correct: number }>();
  for (const attempt of attempts) {
    if (attempt.studentId !== studentId) continue;
    if (attempt.status !== 'submitted' && attempt.status !== 'expired') continue;
    for (const item of attempt.items) {
      const tag = item.topicTag.trim();
      if (tag.length === 0) continue;
      if (item.selectedLabel === null) continue;
      const current = tally.get(tag) ?? { answered: 0, correct: 0 };
      current.answered += 1;
      if (item.isCorrect === true) current.correct += 1;
      tally.set(tag, current);
    }
  }
  const rows: WeakTopicRow[] = [];
  for (const [tag, counts] of tally) {
    if (counts.answered < WEAK_TOPIC_MIN_ANSWERED) continue;
    const masteryPercent = Math.round((counts.correct / counts.answered) * 100);
    if (masteryPercent >= WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT) continue;
    rows.push({ tag, masteryPercent });
  }
  rows.sort(
    (left, right) =>
      left.masteryPercent - right.masteryPercent || left.tag.localeCompare(right.tag),
  );
  return rows;
}
