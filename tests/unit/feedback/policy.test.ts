/*
 * U-601, U-602, U-608 and U-612: mastery threshold, weak-topic derivation, regeneration
 * arithmetic and visibility policy. Pure-node suite: no DB or provider.
 */

import { describe, expect, it } from 'vitest';
import {
  MASTERY_THRESHOLD_PERCENT,
  REGENERATION_MAX,
  REVISION_MAX,
  canRegenerate,
  canRegenerateEvaluation,
  canViewEvaluation,
  deriveWeakTopics,
  nextRevision,
  weakestTopic,
  type TopicOutcome,
} from '@/modules/ai-feedback/policy';
import { EnvError, parseEnv } from '@/platform/config/env';

const baseEnv = {
  DATABASE_URL: 'postgresql://user:password@localhost:5432/test',
  AUTH_SECRET: 'test-secret',
  AI_API_KEY: 'stub-key',
};

describe('U-601 weak-topic derivation', () => {
  const items: TopicOutcome[] = [
    { topicTag: 'hukum-ohm', isCorrect: true, orderIndex: 1 },
    { topicTag: 'hukum-ohm', isCorrect: false, orderIndex: 2 },
    { topicTag: 'rangkaian-seri', isCorrect: true, orderIndex: 3 },
    { topicTag: 'rangkaian-seri', isCorrect: true, orderIndex: 4 },
    { topicTag: 'rangkaian-seri', isCorrect: true, orderIndex: 5 },
    { topicTag: 'rangkaian-seri', isCorrect: false, orderIndex: 6 },
    { topicTag: 'daya-listrik', isCorrect: false, orderIndex: 7 },
  ];

  it('marks topics strictly below 75 percent, including a topic answered only wrong', () => {
    expect(deriveWeakTopics(items)).toEqual(['hukum-ohm', 'daya-listrik']);
  });

  it('returns an empty list when every topic reaches the threshold', () => {
    expect(
      deriveWeakTopics([
        { topicTag: 'a', isCorrect: true, orderIndex: 1 },
        { topicTag: 'a', isCorrect: false, orderIndex: 2 },
        { topicTag: 'a', isCorrect: true, orderIndex: 3 },
        { topicTag: 'a', isCorrect: true, orderIndex: 4 },
      ]),
    ).toEqual([]);
  });

  it('breaks weakest-topic ties by the first order index', () => {
    const tied: TopicOutcome[] = [
      { topicTag: 'later', isCorrect: false, orderIndex: 3 },
      { topicTag: 'later', isCorrect: true, orderIndex: 4 },
      { topicTag: 'earlier', isCorrect: true, orderIndex: 1 },
      { topicTag: 'earlier', isCorrect: false, orderIndex: 2 },
    ];
    expect(weakestTopic(tied)).toBe('earlier');
  });

  it('picks the lowest share and returns null when no topic is weak', () => {
    const mixed: TopicOutcome[] = [
      { topicTag: 'half', isCorrect: true, orderIndex: 1 },
      { topicTag: 'half', isCorrect: false, orderIndex: 2 },
      { topicTag: 'none', isCorrect: false, orderIndex: 3 },
      { topicTag: 'none', isCorrect: false, orderIndex: 4 },
    ];
    expect(weakestTopic(mixed)).toBe('none');
    expect(weakestTopic([{ topicTag: 'ok', isCorrect: true, orderIndex: 1 }])).toBeNull();
  });
});

describe('U-602 mastery threshold configuration', () => {
  it('uses one default constant of 75 and validates the config key', () => {
    expect(MASTERY_THRESHOLD_PERCENT).toBe(75);
    expect(parseEnv(baseEnv).AI_FEEDBACK_MASTERY_THRESHOLD_PERCENT).toBe(75);
    expect(
      parseEnv({ ...baseEnv, AI_FEEDBACK_MASTERY_THRESHOLD_PERCENT: '80' })
        .AI_FEEDBACK_MASTERY_THRESHOLD_PERCENT,
    ).toBe(80);
  });

  it('treats a non-numeric threshold as a startup error', () => {
    expect(() => parseEnv({ ...baseEnv, AI_FEEDBACK_MASTERY_THRESHOLD_PERCENT: 'tinggi' })).toThrow(
      EnvError,
    );
  });
});

describe('U-608 regeneration cap arithmetic', () => {
  it('allows revisions 2, 3 and 4 and refuses the fourth regenerate', () => {
    expect(REVISION_MAX).toBe(4);
    expect(REGENERATION_MAX).toBe(3);
    expect(nextRevision(1)).toBe(2);
    expect(nextRevision(2)).toBe(3);
    expect(nextRevision(3)).toBe(4);
    expect(nextRevision(4)).toBeNull();
    expect(canRegenerate(1)).toBe(true);
    expect(canRegenerate(3)).toBe(true);
    expect(canRegenerate(4)).toBe(false);
  });
});

describe('U-612 visibility policy', () => {
  const target = { studentId: 'student-1', teacherId: 'teacher-1' };
  const student = { userId: 'student-1', role: 'student' as const, status: 'active' as const };
  const otherStudent = { userId: 'student-2', role: 'student' as const, status: 'active' as const };
  const teacher = { userId: 'teacher-1', role: 'teacher' as const, status: 'active' as const };
  const otherTeacher = { userId: 'teacher-2', role: 'teacher' as const, status: 'active' as const };

  it('allows the owning student and owning teacher only', () => {
    expect(canViewEvaluation(student, target)).toBe(true);
    expect(canViewEvaluation(teacher, target)).toBe(true);
    expect(canViewEvaluation(otherStudent, target)).toBe(false);
    expect(canViewEvaluation(otherTeacher, target)).toBe(false);
    expect(canViewEvaluation({ ...student, status: 'inactive' }, target)).toBe(false);
  });

  it('allows regeneration from the owning teacher only', () => {
    expect(canRegenerateEvaluation(teacher, target)).toBe(true);
    expect(canRegenerateEvaluation(student, target)).toBe(false);
    expect(canRegenerateEvaluation(otherTeacher, target)).toBe(false);
  });
});
