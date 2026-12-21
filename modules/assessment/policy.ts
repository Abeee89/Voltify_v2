/*
 * Pure attempt policy (`FR-ASSESS-005`, `FR-ASSESS-009`, `DATABASE-CONSTRAINTS.md` §2).
 *
 * Every predicate takes the clock as an argument. No function reads `Date.now()` and no function
 * accepts a client-supplied time: `R-501` makes the server the only clock an attempt sees.
 */

export type AssessmentStatus = 'draft' | 'published' | 'closed' | 'archived';

export type AttemptStatus = 'in_progress' | 'submitted' | 'expired' | 'voided';

export interface AssessmentWindow {
  readonly opens_at: Date;
  readonly closes_at: Date;
}

export interface AssessmentTiming extends AssessmentWindow {
  readonly time_limit_seconds: number | null;
}

export interface AssessmentClosure {
  readonly status: AssessmentStatus;
  readonly closes_at: Date;
}

export interface AttemptStateSnapshot {
  readonly status: AttemptStatus;
}

/**
 * The deadline of one attempt: the earlier of the assessment close time and the start plus the
 * assessment's time limit. An assessment without a limit ends when its window closes.
 *
 * `now` is part of the signature because every predicate here shares one clock argument, but the
 * deadline is anchored to the server-recorded `startedAt`; a caller cannot move it by passing a
 * different `now`.
 */
export function computeExpiresAt(
  startedAt: Date,
  assessment: AssessmentTiming,
  now: Date = startedAt,
): Date {
  void now;
  if (assessment.time_limit_seconds === null) return new Date(assessment.closes_at.getTime());
  const byLimit = startedAt.getTime() + assessment.time_limit_seconds * 1000;
  return new Date(Math.min(assessment.closes_at.getTime(), byLimit));
}

/** `opens_at <= now < closes_at`. The close instant itself is already outside the window. */
export function isWithinWindow(assessment: AssessmentWindow, now: Date): boolean {
  return now.getTime() >= assessment.opens_at.getTime() &&
    now.getTime() < assessment.closes_at.getTime();
}

/** A closed or archived assessment is closed; so is any assessment whose close instant passed. */
export function isClosed(assessment: AssessmentClosure, now: Date): boolean {
  return (
    assessment.status === 'closed' ||
    assessment.status === 'archived' ||
    now.getTime() >= assessment.closes_at.getTime()
  );
}

/**
 * The answer key is revealed only after the assessment closed and this attempt is no longer in
 * progress. An in-progress attempt never sees a key, whatever the assessment status says.
 */
export function keysRevealed(
  assessment: AssessmentClosure,
  attempt: AttemptStateSnapshot,
  now: Date,
): boolean {
  return isClosed(assessment, now) && attempt.status !== 'in_progress';
}

/**
 * `DATABASE-CONSTRAINTS.md` §2: an attempt starts `in_progress`, then becomes `submitted` or
 * `expired`; a submitted attempt may still be voided. Expired and voided attempts are terminal.
 * The table is exported so a test can prove the whole state machine rather than spot-check it.
 */
export const ATTEMPT_STATUS_TRANSITIONS: Readonly<
  Record<AttemptStatus, readonly AttemptStatus[]>
> = {
  in_progress: ['submitted', 'expired', 'voided'],
  submitted: ['voided'],
  expired: [],
  voided: [],
};

export function canTransition(from: AttemptStatus, to: AttemptStatus): boolean {
  return ATTEMPT_STATUS_TRANSITIONS[from].includes(to);
}