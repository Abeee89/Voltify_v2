/*
 * Pure AI-feedback decisions (`IMPLEMENTATION-PLAN.md` M06 decisions 6, 11 and 16).
 *
 * No database, environment or provider import lives here so the unit suite can exercise the
 * mastery threshold, weak-topic derivation, regeneration arithmetic and visibility predicates
 * without a runtime. The service reads `AI_FEEDBACK_MASTERY_THRESHOLD_PERCENT` from the validated
 * configuration layer and passes it to the helpers below; the default is the single 75 constant.
 */

/** One definition of the mastery threshold; the environment default mirrors this value. */
export const MASTERY_THRESHOLD_PERCENT = 75;

/** Initial revision 1 plus three regenerations; a fourth regenerate is refused. */
export const REVISION_MAX = 4;
export const REGENERATION_MAX = 3;

/** Deterministic remedial-set size bounds (`IMPLEMENTATION-PLAN.md` decision 12). */
export const REMEDIAL_ITEM_MIN = 2;
export const REMEDIAL_ITEM_MAX = 3;

export interface TopicOutcome {
  readonly topicTag: string;
  readonly isCorrect: boolean;
  readonly orderIndex: number;
}

interface TopicAggregate {
  readonly topicTag: string;
  correct: number;
  total: number;
  firstOrderIndex: number;
}

function aggregateTopics(items: readonly TopicOutcome[]): TopicAggregate[] {
  const groups = new Map<string, TopicAggregate>();
  for (const item of items) {
    const existing = groups.get(item.topicTag);
    if (existing === undefined) {
      groups.set(item.topicTag, {
        topicTag: item.topicTag,
        correct: item.isCorrect ? 1 : 0,
        total: 1,
        firstOrderIndex: item.orderIndex,
      });
      continue;
    }
    existing.total += 1;
    if (item.isCorrect) existing.correct += 1;
    if (item.orderIndex < existing.firstOrderIndex) existing.firstOrderIndex = item.orderIndex;
  }
  return [...groups.values()];
}

function isBelowThreshold(group: TopicAggregate, thresholdPercent: number): boolean {
  // Exact integer comparison avoids floating-point surprises at the boundary (e.g. 3/4 = 75).
  return group.correct * 100 < thresholdPercent * group.total;
}

function compareFirstSeen(a: TopicAggregate, b: TopicAggregate): number {
  return a.firstOrderIndex - b.firstOrderIndex || a.topicTag.localeCompare(b.topicTag);
}

/**
 * Topics whose attempt-scoped share `correct / total × 100` is below the threshold. The result
 * is deterministic: first appearance by `orderIndex`, then topic tag. Empty when every topic
 * reaches the threshold.
 */
export function deriveWeakTopics(
  items: readonly TopicOutcome[],
  thresholdPercent: number = MASTERY_THRESHOLD_PERCENT,
): string[] {
  return aggregateTopics(items)
    .filter((group) => isBelowThreshold(group, thresholdPercent))
    .sort(compareFirstSeen)
    .map((group) => group.topicTag);
}

/**
 * Lowest-share weak topic; ties are broken by the first `orderIndex` (then topic tag).
 * Returns `null` when no topic is weak.
 */
export function weakestTopic(
  items: readonly TopicOutcome[],
  thresholdPercent: number = MASTERY_THRESHOLD_PERCENT,
): string | null {
  const weak = aggregateTopics(items).filter((group) => isBelowThreshold(group, thresholdPercent));
  if (weak.length === 0) return null;
  weak.sort((a, b) => {
    const shareOrder = a.correct * b.total - b.correct * a.total;
    return shareOrder || compareFirstSeen(a, b);
  });
  return weak[0].topicTag;
}

/** True while another regeneration may be attempted (current revision below the ceiling). */
export function canRegenerate(revision: number): boolean {
  return Number.isInteger(revision) && revision >= 1 && revision < REVISION_MAX;
}

/** Next revision after a successful regenerate, or `null` when the cap is already reached. */
export function nextRevision(revision: number): number | null {
  return canRegenerate(revision) ? revision + 1 : null;
}

export interface FeedbackActor {
  readonly userId: string;
  readonly role: 'admin' | 'teacher' | 'student';
  readonly status: 'active' | 'inactive' | 'reset_required';
}

export interface EvaluationAccessTarget {
  readonly studentId: string;
  readonly teacherId?: string;
  readonly classTeacherId?: string;
}

function owningTeacherId(target: EvaluationAccessTarget): string | undefined {
  return target.teacherId ?? target.classTeacherId;
}

/**
 * `AUTH-RBAC.md` §5/§9 visibility: the owning student or the teacher whose class owns the
 * attempt. Anything else is false and the service answers `NOT_FOUND`.
 */
export function canViewEvaluation(actor: FeedbackActor, target: EvaluationAccessTarget): boolean {
  if (actor.status !== 'active') return false;
  if (actor.role === 'student') return actor.userId === target.studentId;
  if (actor.role === 'teacher') {
    const teacherId = owningTeacherId(target);
    return teacherId !== undefined && teacherId === actor.userId;
  }
  return false;
}

function isOwningTeacher(actor: FeedbackActor, target: EvaluationAccessTarget): boolean {
  if (actor.status !== 'active' || actor.role !== 'teacher') return false;
  const teacherId = owningTeacherId(target);
  return teacherId !== undefined && teacherId === actor.userId;
}

/** Regeneration is accepted from the owning teacher only (a student never regenerates). */
export function canRegenerateEvaluation(
  actor: FeedbackActor,
  target: EvaluationAccessTarget,
): boolean {
  return isOwningTeacher(actor, target);
}

/** `remedial_status` domain (`DATABASE-CONSTRAINTS.md` §2). */
export type RemedialStatus = 'proposed' | 'approved' | 'rejected' | 'completed';

/**
 * Only a `proposed` set may be decided (`OP-AI-02`, `OP-AI-03`); `approved`, `rejected` and
 * `completed` are terminal decisions, so a second decision is `CONFLICT` and writes nothing.
 */
export function canDecide(status: RemedialStatus): boolean {
  return status === 'proposed';
}

/** Only an `approved` set is completable; `completed` and `rejected` are terminal. */
export function canComplete(status: RemedialStatus): boolean {
  return status === 'approved';
}

/** A remedial decision is the owning teacher's action, exactly like regeneration. */
export function canDecideRemedialSet(actor: FeedbackActor, target: EvaluationAccessTarget): boolean {
  return isOwningTeacher(actor, target);
}

/** `RD-AI-02` is the set's own student's surface; a teacher or a foreign student is `NOT_FOUND`. */
export function canViewRemedialQuiz(actor: FeedbackActor, studentId: string): boolean {
  return actor.status === 'active' && actor.role === 'student' && actor.userId === studentId;
}
