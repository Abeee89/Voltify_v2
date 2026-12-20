/*
 * U-506..U-508 and the remaining pure boundary validators of C05-01
 * (`docs/10-tasks/milestones/M05/TEST-PLAN.md` §1).
 *
 * Pure-node suite: no DB, env or provider import.
 */

import { describe, expect, it } from 'vitest';
import {
  ALGORITHM_VERSION,
  APPROVED_TOPIC_TAGS,
  assessmentFields,
  parseBankFilter,
  parseDeleteQuestion,
  parseGrantRetake,
  parseSaveMeta,
  parseSaveOptions,
  parseSaveQuestion,
  parseSubmitAttempt,
  parseVoidAttempt,
} from '@/modules/assessment/schema';

const CLASS_ID = '11111111-1111-4111-8111-111111111111';
const ASSESSMENT_ID = '22222222-2222-4222-8222-222222222222';
const QUESTION_ID = '33333333-3333-4333-8333-333333333333';
const OPTION_ID = '44444444-4444-4444-8444-444444444444';
const ATTEMPT_ID = '55555555-5555-4555-8555-555555555555';
const STUDENT_ID = '66666666-6666-4666-8666-666666666666';

const validMeta = {
  class_id: CLASS_ID,
  type: 'quiz' as const,
  title: 'Kuis Hukum Ohm',
  opens_at: '2026-12-20T01:00:00.000Z',
  closes_at: '2026-12-20T02:00:00.000Z',
  time_limit_seconds: 60,
};

const validQuestion = {
  assessment_id: ASSESSMENT_ID,
  topic_tag: 'hukum-ohm' as const,
  cognitive_level: 'c2' as const,
  stem_markdown: 'Hitung **arus** listrik pada rangkaian.',
  points: 2.5,
  order_index: 1,
  indicators: [
    { indicator_code: 'IND-01', indicator_text: 'Menghitung arus dari tegangan dan hambatan.' },
  ],
};

const validOptions = {
  question_id: QUESTION_ID,
  options: [
    { label: 'A' as const, text_markdown: 'Pilihan benar', is_correct: true },
    {
      label: 'B' as const,
      text_markdown: 'Pilihan B',
      is_correct: false,
      distractor_diagnosis: 'Mengira arus berbanding lurus dengan hambatan.',
    },
    {
      label: 'C' as const,
      text_markdown: 'Pilihan C',
      is_correct: false,
      distractor_diagnosis: 'Menukar posisi tegangan dan hambatan pada rumus.',
    },
    {
      label: 'D' as const,
      text_markdown: 'Pilihan D',
      is_correct: false,
      distractor_diagnosis: 'Menganggap hambatan selalu bernilai satu ohm.',
    },
  ],
};

function pathsOf(input: unknown, parse: (value: unknown) => { ok: boolean; errors?: readonly { path: string }[] }): string[] {
  const result = parse(input);
  return result.ok ? [] : (result.errors ?? []).map((issue) => issue.path);
}

describe('U-506: parseSaveMeta bounds', () => {
  it('accepts a complete payload and converts timestamps to Date', () => {
    const result = parseSaveMeta(validMeta);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.opens_at).toBeInstanceOf(Date);
      expect(result.value.closes_at.toISOString()).toBe('2026-12-20T02:00:00.000Z');
      expect(result.value.time_limit_seconds).toBe(60);
    }
  });

  it('accepts the boundary limits and a null time limit', () => {
    expect(
      parseSaveMeta({ ...validMeta, title: 'x'.repeat(120), time_limit_seconds: 14400 }).ok,
    ).toBe(true);
    expect(parseSaveMeta({ ...validMeta, time_limit_seconds: null }).ok).toBe(true);
    expect(parseSaveMeta({ ...validMeta, time_limit_seconds: undefined }).ok).toBe(true);
  });

  it('refuses an empty or overlong title', () => {
    expect(pathsOf({ ...validMeta, title: '   ' }, parseSaveMeta)).toContain('title');
    expect(pathsOf({ ...validMeta, title: 'x'.repeat(121) }, parseSaveMeta)).toContain('title');
  });

  it('refuses a close time that is not after the open time', () => {
    expect(
      pathsOf({ ...validMeta, closes_at: validMeta.opens_at }, parseSaveMeta),
    ).toContain('closes_at');
    expect(
      pathsOf({ ...validMeta, closes_at: '2026-12-19T23:59:59.000Z' }, parseSaveMeta),
    ).toContain('closes_at');
  });

  it('refuses a time limit outside 60..14400', () => {
    expect(pathsOf({ ...validMeta, time_limit_seconds: 59 }, parseSaveMeta)).toContain(
      'time_limit_seconds',
    );
    expect(pathsOf({ ...validMeta, time_limit_seconds: 14401 }, parseSaveMeta)).toContain(
      'time_limit_seconds',
    );
    expect(pathsOf({ ...validMeta, time_limit_seconds: 60.5 }, parseSaveMeta)).toContain(
      'time_limit_seconds',
    );
  });

  it('refuses an unknown assessment type and a non-uuid class', () => {
    expect(pathsOf({ ...validMeta, type: 'midterm' }, parseSaveMeta)).toContain('type');
    expect(pathsOf({ ...validMeta, class_id: 'kelas-1' }, parseSaveMeta)).toContain('class_id');
  });

  it('returns a field-keyed error map for the service', () => {
    const result = parseSaveMeta({ ...validMeta, title: '' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(assessmentFields(result.errors)).toMatchObject({ title: expect.any(String) });
    }
  });
});

describe('U-507: parseSaveQuestion bounds', () => {
  it('accepts a valid question with 1..3 indicators', () => {
    const result = parseSaveQuestion(validQuestion);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.points).toBe(2.5);
      expect(result.value.indicators).toHaveLength(1);
    }
    const three = {
      ...validQuestion,
      indicators: [
        { indicator_code: 'IND-01', indicator_text: 'Satu' },
        { indicator_code: 'IND-02', indicator_text: 'Dua' },
        { indicator_code: 'IND-03', indicator_text: 'Tiga' },
      ],
    };
    expect(parseSaveQuestion(three).ok).toBe(true);
  });

  it('strips disallowed markup from the stem and refuses an empty result', () => {
    const result = parseSaveQuestion({
      ...validQuestion,
      stem_markdown: '<script>alert(1)</script>Hitung arus listrik.',
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.stem_markdown).toBe('Hitung arus listrik.');
    expect(pathsOf({ ...validQuestion, stem_markdown: '<b></b>' }, parseSaveQuestion)).toContain(
      'stem_markdown',
    );
  });

  it('refuses an overlong stem', () => {
    expect(
      pathsOf({ ...validQuestion, stem_markdown: 'x'.repeat(2001) }, parseSaveQuestion),
    ).toContain('stem_markdown');
  });

  it('refuses points outside 0.5..10 or with more than two decimals', () => {
    expect(parseSaveQuestion({ ...validQuestion, points: 0.5 }).ok).toBe(true);
    expect(parseSaveQuestion({ ...validQuestion, points: 10 }).ok).toBe(true);
    expect(pathsOf({ ...validQuestion, points: 0.4 }, parseSaveQuestion)).toContain('points');
    expect(pathsOf({ ...validQuestion, points: 10.01 }, parseSaveQuestion)).toContain('points');
    expect(pathsOf({ ...validQuestion, points: 1.234 }, parseSaveQuestion)).toContain('points');
  });

  it('refuses a non-positive order, unknown cognitive level and unapproved topic', () => {
    expect(pathsOf({ ...validQuestion, order_index: 0 }, parseSaveQuestion)).toContain(
      'order_index',
    );
    expect(pathsOf({ ...validQuestion, cognitive_level: 'c5' }, parseSaveQuestion)).toContain(
      'cognitive_level',
    );
    expect(pathsOf({ ...validQuestion, topic_tag: 'umum' }, parseSaveQuestion)).toContain(
      'topic_tag',
    );
  });

  it('exposes exactly the six approved curriculum topic tags', () => {
    expect(APPROVED_TOPIC_TAGS).toEqual([
      'proteksi',
      'hukum-ohm',
      'dasar-komponen',
      'rangkaian',
      'pengukuran',
      'instalasi',
    ]);
  });

  it('refuses zero or four indicators and out-of-range indicator fields', () => {
    expect(pathsOf({ ...validQuestion, indicators: [] }, parseSaveQuestion)).toContain(
      'indicators',
    );
    expect(
      pathsOf(
        {
          ...validQuestion,
          indicators: [
            { indicator_code: 'A', indicator_text: 'a' },
            { indicator_code: 'B', indicator_text: 'b' },
            { indicator_code: 'C', indicator_text: 'c' },
            { indicator_code: 'D', indicator_text: 'd' },
          ],
        },
        parseSaveQuestion,
      ),
    ).toContain('indicators');
    expect(
      pathsOf(
        {
          ...validQuestion,
          indicators: [{ indicator_code: 'x'.repeat(65), indicator_text: 'Teks' }],
        },
        parseSaveQuestion,
      ),
    ).toContain('indicators.0.indicator_code');
    expect(
      pathsOf(
        {
          ...validQuestion,
          indicators: [{ indicator_code: 'IND-01', indicator_text: 'x'.repeat(501) }],
        },
        parseSaveQuestion,
      ),
    ).toContain('indicators.0.indicator_text');
  });

  it('refuses duplicate indicator codes', () => {
    const duplicate = {
      ...validQuestion,
      indicators: [
        { indicator_code: 'IND-01', indicator_text: 'Satu' },
        { indicator_code: 'IND-01', indicator_text: 'Dua' },
      ],
    };
    expect(pathsOf(duplicate, parseSaveQuestion)).toContain('indicators.1.indicator_code');
  });
});

describe('U-508: parseSaveOptions diagnosis rule', () => {
  it('accepts four distinct labels, one correct and a diagnosis on every wrong option', () => {
    const result = parseSaveOptions(validOptions);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.options.map((option) => option.label)).toEqual(['A', 'B', 'C', 'D']);
      expect(result.value.options.filter((option) => option.is_correct)).toHaveLength(1);
    }
  });

  it('accepts an empty or absent diagnosis on the correct option', () => {
    expect(
      parseSaveOptions({
        ...validOptions,
        options: validOptions.options.map((option, index) =>
          index === 0 ? { ...option, distractor_diagnosis: '' } : option,
        ),
      }).ok,
    ).toBe(true);
  });

  it('refuses a wrong count of options', () => {
    expect(
      pathsOf({ ...validOptions, options: validOptions.options.slice(0, 3) }, parseSaveOptions),
    ).toContain('options');
    expect(
      pathsOf(
        {
          ...validOptions,
          options: [
            ...validOptions.options,
            {
              label: 'A',
              text_markdown: 'Pilihan kelima',
              is_correct: false,
              distractor_diagnosis: 'Diagnosis kelima yang cukup panjang.',
            },
          ],
        },
        parseSaveOptions,
      ),
    ).toContain('options');
  });

  it('refuses duplicate labels', () => {
    const duplicate = {
      ...validOptions,
      options: validOptions.options.map((option, index) =>
        index === 3 ? { ...option, label: 'A' as const } : option,
      ),
    };
    expect(pathsOf(duplicate, parseSaveOptions)).toContain('options');
  });

  it('refuses zero or two correct options', () => {
    expect(
      pathsOf(
        {
          ...validOptions,
          options: validOptions.options.map((option) => ({ ...option, is_correct: false })),
        },
        parseSaveOptions,
      ),
    ).toContain('options');
    expect(
      pathsOf(
        {
          ...validOptions,
          options: validOptions.options.map((option, index) =>
            index === 1 ? { ...option, is_correct: true, distractor_diagnosis: undefined } : option,
          ),
        },
        parseSaveOptions,
      ),
    ).toContain('options');
  });

  it('requires a 10..200 character diagnosis on every wrong option', () => {
    expect(
      pathsOf(
        {
          ...validOptions,
          options: validOptions.options.map((option, index) =>
            index === 1 ? { ...option, distractor_diagnosis: undefined } : option,
          ),
        },
        parseSaveOptions,
      ),
    ).toContain('options.1.distractor_diagnosis');
    expect(
      pathsOf(
        {
          ...validOptions,
          options: validOptions.options.map((option, index) =>
            index === 1 ? { ...option, distractor_diagnosis: 'pendek' } : option,
          ),
        },
        parseSaveOptions,
      ),
    ).toContain('options.1.distractor_diagnosis');
    expect(
      pathsOf(
        {
          ...validOptions,
          options: validOptions.options.map((option, index) =>
            index === 1 ? { ...option, distractor_diagnosis: 'x'.repeat(201) } : option,
          ),
        },
        parseSaveOptions,
      ),
    ).toContain('options.1.distractor_diagnosis');
  });

  it('refuses a diagnosis on the correct option', () => {
    const result = parseSaveOptions({
      ...validOptions,
      options: validOptions.options.map((option, index) =>
        index === 0
          ? { ...option, distractor_diagnosis: 'Diagnosis yang tidak boleh ada pada kunci.' }
          : option,
      ),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((issue) => issue.path)).toContain(
        'options.0.distractor_diagnosis',
      );
    }
  });

  it('sanitises option text and refuses an empty text', () => {
    const sanitized = parseSaveOptions({
      ...validOptions,
      options: validOptions.options.map((option, index) =>
        index === 0 ? { ...option, text_markdown: '<script>x</script>Pilihan A' } : option,
      ),
    });
    expect(sanitized.ok).toBe(true);
    if (sanitized.ok) expect(sanitized.value.options[0]?.text_markdown).toBe('Pilihan A');
    expect(
      pathsOf(
        {
          ...validOptions,
          options: validOptions.options.map((option, index) =>
            index === 0 ? { ...option, text_markdown: '  ' } : option,
          ),
        },
        parseSaveOptions,
      ),
    ).toContain('options.0.text_markdown');
  });
});

describe('remaining C05-01 boundary validators', () => {
  it('validates submit keys, duplicate questions and context ownership', () => {
    const answers = [{ question_id: QUESTION_ID, selected_option_id: OPTION_ID }];
    const context = {
      optionIdsByQuestion: new Map([[QUESTION_ID, new Set([OPTION_ID])]]),
    };

    expect(
      parseSubmitAttempt({ attempt_id: ATTEMPT_ID, answers, idempotency_key: 'k'.repeat(16) }, context)
        .ok,
    ).toBe(true);
    expect(
      pathsOf(
        { attempt_id: ATTEMPT_ID, answers, idempotency_key: 'k'.repeat(15) },
        parseSubmitAttempt,
      ),
    ).toContain('idempotency_key');
    expect(
      pathsOf(
        { attempt_id: ATTEMPT_ID, answers, idempotency_key: 'k'.repeat(65) },
        parseSubmitAttempt,
      ),
    ).toContain('idempotency_key');
    expect(
      pathsOf(
        {
          attempt_id: ATTEMPT_ID,
          answers: [...answers, ...answers],
          idempotency_key: 'k'.repeat(16),
        },
        parseSubmitAttempt,
      ),
    ).toContain('answers.1.question_id');

    const foreign = parseSubmitAttempt(
      { attempt_id: ATTEMPT_ID, answers, idempotency_key: 'k'.repeat(16) },
      { optionIdsByQuestion: new Map() },
    );
    expect(foreign.ok).toBe(false);
    if (!foreign.ok) expect(foreign.errors[0]?.path).toBe('answers.0.question_id');

    const wrongOption = parseSubmitAttempt(
      { attempt_id: ATTEMPT_ID, answers, idempotency_key: 'k'.repeat(16) },
      { optionIdsByQuestion: new Map([[QUESTION_ID, new Set(['other-option'])]]) },
    );
    expect(wrongOption.ok).toBe(false);
    if (!wrongOption.ok) expect(wrongOption.errors[0]?.path).toBe('answers.0.selected_option_id');

    expect(
      parseSubmitAttempt(
        {
          attempt_id: ATTEMPT_ID,
          answers: [{ question_id: QUESTION_ID, selected_option_id: null }],
          idempotency_key: 'k'.repeat(16),
        },
        context,
      ).ok,
    ).toBe(true);
  });

  it('validates retake, void, delete and bank-filter shapes', () => {
    expect(parseGrantRetake({ assessment_id: ASSESSMENT_ID, student_id: STUDENT_ID }).ok).toBe(
      true,
    );
    expect(parseDeleteQuestion({ question_id: QUESTION_ID }).ok).toBe(true);
    expect(parseVoidAttempt({ attempt_id: ATTEMPT_ID, reason: 'x'.repeat(10) }).ok).toBe(true);
    expect(pathsOf({ attempt_id: ATTEMPT_ID, reason: 'x'.repeat(9) }, parseVoidAttempt)).toContain(
      'reason',
    );
    expect(pathsOf({ attempt_id: ATTEMPT_ID, reason: 'x'.repeat(301) }, parseVoidAttempt)).toContain(
      'reason',
    );
    expect(parseBankFilter({}).ok).toBe(true);
    expect(parseBankFilter({ topic_tag: 'rangkaian', cognitive_level: 'c3' }).ok).toBe(true);
    expect(pathsOf({ topic_tag: 'umum' }, parseBankFilter)).toContain('topic_tag');
    expect(ALGORITHM_VERSION).toBe('scoring@1.0.0');
  });
});