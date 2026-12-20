/*
 * S-07 publication rule and the OP-ASSESS-05/06 boundary shapes of C05-02.
 *
 * Pure-node suite: no DB, env or provider import.
 */

import { describe, expect, it } from 'vitest';
import {
  PUBLICATION_CORRECT_MESSAGE,
  PUBLICATION_NO_QUESTIONS_MESSAGE,
  PUBLICATION_OPTIONS_AND_CORRECT_MESSAGE,
  PUBLICATION_OPTIONS_MESSAGE,
  parseCloseAssessment,
  parsePublishAssessment,
  publicationProblems,
} from '@/modules/assessment/schema';

const ASSESSMENT_ID = '22222222-2222-4222-8222-222222222222';
const QUESTION_ONE = '33333333-3333-4333-8333-333333333333';
const QUESTION_TWO = '44444444-4444-4444-8444-444444444444';
const QUESTION_THREE = '55555555-5555-4555-8555-555555555555';

describe('assessment publication rule', () => {
  it('accepts a question set with four options and one correct option each', () => {
    expect(
      publicationProblems([
        { question_id: QUESTION_ONE, option_count: 4, correct_count: 1 },
        { question_id: QUESTION_TWO, option_count: 4, correct_count: 1 },
      ]),
    ).toEqual([]);
  });

  it('refuses an empty assessment with the questions field', () => {
    expect(publicationProblems([])).toEqual([
      { field: 'questions', message: PUBLICATION_NO_QUESTIONS_MESSAGE },
    ]);
  });

  it('names every failing question with the reason it fails', () => {
    expect(
      publicationProblems([
        { question_id: QUESTION_ONE, option_count: 4, correct_count: 1 },
        { question_id: QUESTION_TWO, option_count: 3, correct_count: 1 },
        { question_id: QUESTION_THREE, option_count: 4, correct_count: 0 },
      ]),
    ).toEqual([
      { field: QUESTION_TWO, message: PUBLICATION_OPTIONS_MESSAGE },
      { field: QUESTION_THREE, message: PUBLICATION_CORRECT_MESSAGE },
    ]);

    expect(
      publicationProblems([
        { question_id: QUESTION_ONE, option_count: 0, correct_count: 0 },
        { question_id: QUESTION_TWO, option_count: 5, correct_count: 2 },
      ]),
    ).toEqual([
      { field: QUESTION_ONE, message: PUBLICATION_OPTIONS_AND_CORRECT_MESSAGE },
      { field: QUESTION_TWO, message: PUBLICATION_OPTIONS_AND_CORRECT_MESSAGE },
    ]);
  });

  it('validates the publish and close request shapes', () => {
    expect(parsePublishAssessment({ assessment_id: ASSESSMENT_ID }).ok).toBe(true);
    expect(parseCloseAssessment({ assessment_id: ASSESSMENT_ID }).ok).toBe(true);

    const publish = parsePublishAssessment({ assessment_id: 'not-a-uuid' });
    expect(publish.ok).toBe(false);
    if (!publish.ok) expect(publish.errors[0]?.path).toBe('assessment_id');

    const close = parseCloseAssessment({});
    expect(close.ok).toBe(false);
    if (!close.ok) expect(close.errors[0]?.path).toBe('assessment_id');
  });
});