import { z } from 'zod';
import { stripDisallowedMarkup } from '@/platform/ai/sanitizer';
import { CURRICULUM_TOPIC_TAGS } from '@/platform/content/chunking';

/*
 * Transport schemas of the assessment operations (`API-SPEC.md` §7, OP-ASSESS-01..10) and the
 * pure boundary validators of M05 C05-01 (`IMPLEMENTATION-PLAN.md` §5 step 2).
 *
 * Every failure carries the request field path and one Indonesian sentence; `assessmentFields`
 * flattens the issues for `AppError.fields`. The validators are dependency-free beyond Zod and
 * the shared pure platform helpers, so a form can import the same limits and rules.
 */

export const APPROVED_TOPIC_TAGS = CURRICULUM_TOPIC_TAGS;

export const ASSESSMENT_TYPES = ['pretest', 'quiz', 'posttest'] as const;
export const COGNITIVE_LEVELS = ['c1', 'c2', 'c3', 'c4'] as const;
export const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;

export const ALGORITHM_VERSION = 'scoring@1.0.0';

export const ASSESSMENT_TITLE_MIN_LENGTH = 1;
export const ASSESSMENT_TITLE_MAX_LENGTH = 120;
export const QUESTION_STEM_MAX_LENGTH = 2000;
export const QUESTION_POINTS_MIN = 0.5;
export const QUESTION_POINTS_MAX = 10;
export const QUESTION_ORDER_MIN = 1;
export const QUESTION_INDICATORS_MIN = 1;
export const QUESTION_INDICATORS_MAX = 3;
export const INDICATOR_CODE_MAX_LENGTH = 64;
export const INDICATOR_TEXT_MAX_LENGTH = 500;
export const OPTION_DIAGNOSIS_MIN_LENGTH = 10;
export const OPTION_DIAGNOSIS_MAX_LENGTH = 200;
export const TIME_LIMIT_MIN_SECONDS = 60;
export const TIME_LIMIT_MAX_SECONDS = 14400;
export const IDEMPOTENCY_KEY_MIN_LENGTH = 16;
export const IDEMPOTENCY_KEY_MAX_LENGTH = 64;
export const VOID_REASON_MIN_LENGTH = 10;
export const VOID_REASON_MAX_LENGTH = 300;

export interface ValidationIssue {
  readonly path: string;
  readonly message: string;
}

export type ValidationResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly errors: readonly ValidationIssue[] };

function toResult<S extends z.ZodType>(schema: S, input: unknown): ValidationResult<z.infer<S>> {
  const parsed = schema.safeParse(input);
  if (parsed.success) return { ok: true, value: parsed.data };
  return {
    ok: false,
    errors: parsed.error.issues.map((issue) => ({
      path: issue.path.length > 0 ? issue.path.map(String).join('.') : 'root',
      message: issue.message,
    })),
  };
}

/** Flattens validator issues to `AppError.fields`; the first issue for a path wins. */
export function assessmentFields(errors: readonly ValidationIssue[]): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of errors) {
    if (!(issue.path in fields)) fields[issue.path] = issue.message;
  }
  return fields;
}

const timestamp = z
  .union([z.date(), z.string('Waktu tidak valid.')], 'Waktu tidak valid.')
  .transform((value) => new Date(value))
  .refine((value) => !Number.isNaN(value.getTime()), 'Waktu tidak valid.');

const timeLimitSchema = z
  .preprocess(
    (value) => (value === null || value === '' ? null : value),
    z.coerce
      .number('Batas waktu harus berupa angka.')
      .int('Batas waktu harus berupa angka bulat.')
      .min(
        TIME_LIMIT_MIN_SECONDS,
        `Batas waktu ${TIME_LIMIT_MIN_SECONDS}–${TIME_LIMIT_MAX_SECONDS} detik.`,
      )
      .max(
        TIME_LIMIT_MAX_SECONDS,
        `Batas waktu ${TIME_LIMIT_MIN_SECONDS}–${TIME_LIMIT_MAX_SECONDS} detik.`,
      )
      .nullable(),
  )
  .optional();

const stemMarkdown = z
  .string('Teks soal wajib diisi.')
  .transform((value) => stripDisallowedMarkup(value).text.trim())
  .refine((value) => value.length > 0, 'Teks soal wajib diisi.')
  .refine(
    (value) => value.length <= QUESTION_STEM_MAX_LENGTH,
    `Teks soal maksimal ${QUESTION_STEM_MAX_LENGTH} karakter.`,
  );

const optionTextMarkdown = z
  .string('Teks pilihan wajib diisi.')
  .transform((value) => stripDisallowedMarkup(value).text.trim())
  .refine((value) => value.length > 0, 'Teks pilihan wajib diisi.');

const pointsSchema = z.coerce
  .number('Poin harus berupa angka.')
  .min(QUESTION_POINTS_MIN, `Poin ${QUESTION_POINTS_MIN}–${QUESTION_POINTS_MAX}.`)
  .max(QUESTION_POINTS_MAX, `Poin ${QUESTION_POINTS_MIN}–${QUESTION_POINTS_MAX}.`)
  .refine(
    (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-9,
    'Poin maksimal dua angka desimal.',
  );

// --- OP-ASSESS-01: assessment metadata --------------------------------------

export const saveMetaSchema = z
  .object({
    assessment_id: z.uuid('Asesmen tidak dikenali.').optional(),
    class_id: z.uuid('Kelas tidak dikenali.'),
    module_id: z.uuid('Modul tidak dikenali.').nullable().optional(),
    type: z.enum(ASSESSMENT_TYPES, 'Pilih jenis asesmen yang valid.'),
    title: z
      .string('Judul asesmen wajib diisi.')
      .trim()
      .min(ASSESSMENT_TITLE_MIN_LENGTH, 'Judul asesmen wajib diisi.')
      .max(
        ASSESSMENT_TITLE_MAX_LENGTH,
        `Judul asesmen maksimal ${ASSESSMENT_TITLE_MAX_LENGTH} karakter.`,
      ),
    instructions: z.string('Instruksi tidak valid.').trim().nullable().optional(),
    opens_at: timestamp,
    closes_at: timestamp,
    time_limit_seconds: timeLimitSchema,
  })
  .superRefine((value, context) => {
    if (value.closes_at.getTime() <= value.opens_at.getTime()) {
      context.addIssue({
        code: 'custom',
        path: ['closes_at'],
        message: 'Waktu tutup harus setelah waktu buka.',
      });
    }
  });

export function parseSaveMeta(input: unknown): ValidationResult<z.infer<typeof saveMetaSchema>> {
  return toResult(saveMetaSchema, input);
}

// --- OP-ASSESS-02: one question with its indicators -------------------------

const indicatorSchema = z.object({
  indicator_code: z
    .string('Kode indikator wajib diisi.')
    .trim()
    .min(1, 'Kode indikator wajib diisi.')
    .max(
      INDICATOR_CODE_MAX_LENGTH,
      `Kode indikator maksimal ${INDICATOR_CODE_MAX_LENGTH} karakter.`,
    ),
  indicator_text: z
    .string('Teks indikator wajib diisi.')
    .trim()
    .min(1, 'Teks indikator wajib diisi.')
    .max(
      INDICATOR_TEXT_MAX_LENGTH,
      `Teks indikator maksimal ${INDICATOR_TEXT_MAX_LENGTH} karakter.`,
    ),
});

const indicatorsSchema = z
  .array(indicatorSchema, 'Indikator tidak valid.')
  .min(
    QUESTION_INDICATORS_MIN,
    `Indikator ${QUESTION_INDICATORS_MIN}–${QUESTION_INDICATORS_MAX} butir.`,
  )
  .max(
    QUESTION_INDICATORS_MAX,
    `Indikator ${QUESTION_INDICATORS_MIN}–${QUESTION_INDICATORS_MAX} butir.`,
  )
  .superRefine((items, context) => {
    const seen = new Set<string>();
    items.forEach((item, index) => {
      if (seen.has(item.indicator_code)) {
        context.addIssue({
          code: 'custom',
          path: [index, 'indicator_code'],
          message: 'Kode indikator tidak boleh berulang pada soal yang sama.',
        });
      }
      seen.add(item.indicator_code);
    });
  });

export const saveQuestionSchema = z.object({
  question_id: z.uuid('Soal tidak dikenali.').optional(),
  assessment_id: z.uuid('Asesmen tidak dikenali.'),
  topic_tag: z.enum(APPROVED_TOPIC_TAGS, 'Pilih topik yang tersedia.'),
  cognitive_level: z.enum(COGNITIVE_LEVELS, 'Pilih tingkat kognitif yang valid.'),
  stem_markdown: stemMarkdown,
  points: pointsSchema,
  order_index: z.coerce
    .number('Urutan soal harus berupa angka.')
    .int('Urutan soal harus berupa angka bulat.')
    .min(QUESTION_ORDER_MIN, `Urutan soal minimal ${QUESTION_ORDER_MIN}.`),
  indicators: indicatorsSchema,
});

export function parseSaveQuestion(
  input: unknown,
): ValidationResult<z.infer<typeof saveQuestionSchema>> {
  return toResult(saveQuestionSchema, input);
}

// --- OP-ASSESS-03: the four options and the diagnosis rule ------------------

const optionSchema = z.object({
  label: z.enum(OPTION_LABELS, 'Label pilihan harus A, B, C, atau D.'),
  text_markdown: optionTextMarkdown,
  is_correct: z.boolean('Status benar pilihan tidak valid.'),
  distractor_diagnosis: z.string('Diagnosis pengecoh tidak valid.').trim().optional(),
});

export const saveOptionsSchema = z
  .object({
    question_id: z.uuid('Soal tidak dikenali.'),
    options: z
      .array(optionSchema, 'Pilihan jawaban tidak valid.')
      .length(4, 'Setiap soal harus memiliki tepat empat pilihan jawaban.'),
  })
  .superRefine((value, context) => {
    const labels = new Set(value.options.map((option) => option.label));
    if (labels.size !== 4) {
      context.addIssue({
        code: 'custom',
        path: ['options'],
        message: 'Setiap label A, B, C, dan D harus dipakai tepat satu kali.',
      });
    }

    const correctCount = value.options.filter((option) => option.is_correct).length;
    if (correctCount !== 1) {
      context.addIssue({
        code: 'custom',
        path: ['options'],
        message: 'Tepat satu pilihan harus ditandai benar.',
      });
    }

    value.options.forEach((option, index) => {
      const diagnosis = option.distractor_diagnosis ?? '';
      if (option.is_correct) {
        if (diagnosis.length > 0) {
          context.addIssue({
            code: 'custom',
            path: ['options', index, 'distractor_diagnosis'],
            message: 'Pilihan benar tidak boleh memiliki diagnosis pengecoh.',
          });
        }
        return;
      }
      if (
        diagnosis.length < OPTION_DIAGNOSIS_MIN_LENGTH ||
        diagnosis.length > OPTION_DIAGNOSIS_MAX_LENGTH
      ) {
        context.addIssue({
          code: 'custom',
          path: ['options', index, 'distractor_diagnosis'],
          message: `Diagnosis pengecoh ${OPTION_DIAGNOSIS_MIN_LENGTH}–${OPTION_DIAGNOSIS_MAX_LENGTH} karakter.`,
        });
      }
    });
  });

export function parseSaveOptions(
  input: unknown,
): ValidationResult<z.infer<typeof saveOptionsSchema>> {
  return toResult(saveOptionsSchema, input);
}

// --- OP-ASSESS-04: deleting a question --------------------------------------

export const deleteQuestionSchema = z.object({
  question_id: z.uuid('Soal tidak dikenali.'),
});

export function parseDeleteQuestion(
  input: unknown,
): ValidationResult<z.infer<typeof deleteQuestionSchema>> {
  return toResult(deleteQuestionSchema, input);
}

// --- OP-ASSESS-05: publication rule S-07 --------------------------------

export interface PublicationItem {
  readonly question_id: string;
  readonly option_count: number;
  readonly correct_count: number;
}

export interface PublicationProblem {
  readonly field: string;
  readonly message: string;
}

export const PUBLICATION_NO_QUESTIONS_MESSAGE =
  'Asesmen harus memiliki minimal satu soal.';
export const PUBLICATION_OPTIONS_MESSAGE =
  'Soal harus memiliki tepat empat pilihan jawaban.';
export const PUBLICATION_CORRECT_MESSAGE =
  'Soal harus memiliki tepat satu pilihan benar.';
export const PUBLICATION_OPTIONS_AND_CORRECT_MESSAGE =
  'Soal harus memiliki tepat empat pilihan jawaban dan tepat satu pilihan benar.';

/**
 * S-07 (`IMPLEMENTATION-PLAN.md` §5 step 4): at least one question, every question has exactly
 * four options and exactly one correct option. Each failing question is named by its identifier,
 * which is the field key `API-SPEC.md` §7 expects `VALIDATION_FAILED` to list.
 */
export function publicationProblems(
  items: readonly PublicationItem[],
): readonly PublicationProblem[] {
  if (items.length === 0) {
    return [{ field: 'questions', message: PUBLICATION_NO_QUESTIONS_MESSAGE }];
  }

  const problems: PublicationProblem[] = [];
  for (const item of items) {
    const missingOptions = item.option_count !== 4;
    const missingCorrect = item.correct_count !== 1;
    if (!missingOptions && !missingCorrect) continue;
    problems.push({
      field: item.question_id,
      message:
        missingOptions && missingCorrect
          ? PUBLICATION_OPTIONS_AND_CORRECT_MESSAGE
          : missingOptions
            ? PUBLICATION_OPTIONS_MESSAGE
            : PUBLICATION_CORRECT_MESSAGE,
    });
  }
  return problems;
}

export const publishAssessmentSchema = z.object({
  assessment_id: z.uuid('Asesmen tidak dikenali.'),
});

export function parsePublishAssessment(
  input: unknown,
): ValidationResult<z.infer<typeof publishAssessmentSchema>> {
  return toResult(publishAssessmentSchema, input);
}

export const closeAssessmentSchema = z.object({
  assessment_id: z.uuid('Asesmen tidak dikenali.'),
});

export function parseCloseAssessment(
  input: unknown,
): ValidationResult<z.infer<typeof closeAssessmentSchema>> {
  return toResult(closeAssessmentSchema, input);
}

// --- OP-ASSESS-07..10: remaining boundary shapes ----------------------------

export const startAttemptSchema = z.object({
  assessment_id: z.uuid('Asesmen tidak dikenali.'),
});

export function parseStartAttempt(
  input: unknown,
): ValidationResult<z.infer<typeof startAttemptSchema>> {
  return toResult(startAttemptSchema, input);
}


export const grantRetakeSchema = z.object({
  assessment_id: z.uuid('Asesmen tidak dikenali.'),
  student_id: z.uuid('Siswa tidak dikenali.'),
});

export function parseGrantRetake(
  input: unknown,
): ValidationResult<z.infer<typeof grantRetakeSchema>> {
  return toResult(grantRetakeSchema, input);
}

export const voidAttemptSchema = z.object({
  attempt_id: z.uuid('Percobaan tidak dikenali.'),
  reason: z
    .string('Alasan wajib diisi.')
    .trim()
    .min(VOID_REASON_MIN_LENGTH, `Alasan ${VOID_REASON_MIN_LENGTH}–${VOID_REASON_MAX_LENGTH} karakter.`)
    .max(
      VOID_REASON_MAX_LENGTH,
      `Alasan ${VOID_REASON_MIN_LENGTH}–${VOID_REASON_MAX_LENGTH} karakter.`,
    ),
});

export function parseVoidAttempt(
  input: unknown,
): ValidationResult<z.infer<typeof voidAttemptSchema>> {
  return toResult(voidAttemptSchema, input);
}

export const submitAttemptSchema = z.object({
  attempt_id: z.uuid('Percobaan tidak dikenali.'),
  answers: z
    .array(
      z.object({
        question_id: z.uuid('Soal tidak dikenali.'),
        selected_option_id: z.uuid('Pilihan jawaban tidak dikenali.').nullable().optional(),
      }),
      'Jawaban tidak valid.',
    )
    .superRefine((answers, context) => {
      const seen = new Set<string>();
      answers.forEach((answer, index) => {
        if (seen.has(answer.question_id)) {
          context.addIssue({
            code: 'custom',
            path: [index, 'question_id'],
            message: 'Soal yang sama muncul lebih dari sekali.',
          });
        }
        seen.add(answer.question_id);
      });
    }),
  idempotency_key: z
    .string('Kunci idempotensi wajib diisi.')
    .trim()
    .min(
      IDEMPOTENCY_KEY_MIN_LENGTH,
      `Kunci idempotensi ${IDEMPOTENCY_KEY_MIN_LENGTH}–${IDEMPOTENCY_KEY_MAX_LENGTH} karakter.`,
    )
    .max(
      IDEMPOTENCY_KEY_MAX_LENGTH,
      `Kunci idempotensi ${IDEMPOTENCY_KEY_MIN_LENGTH}–${IDEMPOTENCY_KEY_MAX_LENGTH} karakter.`,
    ),
});

export interface SubmitAttemptContext {
  /** The option ids of each question that belongs to the attempt's assessment. */
  readonly optionIdsByQuestion: ReadonlyMap<string, ReadonlySet<string>>;
}

export function parseSubmitAttempt(
  input: unknown,
  context?: SubmitAttemptContext,
): ValidationResult<z.infer<typeof submitAttemptSchema>> {
  const base = toResult(submitAttemptSchema, input);
  if (!base.ok || context === undefined) return base;

  const errors: ValidationIssue[] = [];
  base.value.answers.forEach((answer, index) => {
    const optionIds = context.optionIdsByQuestion.get(answer.question_id);
    if (optionIds === undefined) {
      errors.push({
        path: `answers.${index}.question_id`,
        message: 'Soal tidak termasuk dalam asesmen percobaan ini.',
      });
      return;
    }
    if (
      answer.selected_option_id !== undefined &&
      answer.selected_option_id !== null &&
      !optionIds.has(answer.selected_option_id)
    ) {
      errors.push({
        path: `answers.${index}.selected_option_id`,
        message: 'Pilihan jawaban bukan milik soal ini.',
      });
    }
  });

  return errors.length > 0 ? { ok: false, errors } : base;
}

export const reviewAttemptSchema = z.object({
  attempt_id: z.uuid('Percobaan tidak dikenali.'),
});

export function parseReviewAttempt(
  input: unknown,
): ValidationResult<z.infer<typeof reviewAttemptSchema>> {
  return toResult(reviewAttemptSchema, input);
}

export const reuseQuestionSchema = z.object({
  source_question_id: z.uuid('Soal tidak dikenali.'),
  target_assessment_id: z.uuid('Asesmen tidak dikenali.'),
});

export function parseReuseQuestion(
  input: unknown,
): ValidationResult<z.infer<typeof reuseQuestionSchema>> {
  return toResult(reuseQuestionSchema, input);
}

export const getItemDistributionSchema = z.object({
  assessment_id: z.uuid('Asesmen tidak dikenali.'),
});

export function parseGetItemDistribution(
  input: unknown,
): ValidationResult<z.infer<typeof getItemDistributionSchema>> {
  return toResult(getItemDistributionSchema, input);
}

export const bankFilterSchema = z.object({
  topic_tag: z.enum(APPROVED_TOPIC_TAGS, 'Pilih topik yang tersedia.').optional(),
  cognitive_level: z.enum(COGNITIVE_LEVELS, 'Pilih tingkat kognitif yang valid.').optional(),
});


export function parseBankFilter(
  input: unknown,
): ValidationResult<z.infer<typeof bankFilterSchema>> {
  return toResult(bankFilterSchema, input);
}

export type PublishAssessment = z.infer<typeof publishAssessmentSchema>;
export type CloseAssessment = z.infer<typeof closeAssessmentSchema>;

export type SaveMeta = z.infer<typeof saveMetaSchema>;
export type SaveQuestion = z.infer<typeof saveQuestionSchema>;
export type SaveOptions = z.infer<typeof saveOptionsSchema>;
export type DeleteQuestion = z.infer<typeof deleteQuestionSchema>;
export type GrantRetake = z.infer<typeof grantRetakeSchema>;
export type VoidAttempt = z.infer<typeof voidAttemptSchema>;
export type SubmitAttempt = z.infer<typeof submitAttemptSchema>;
export type BankFilter = z.infer<typeof bankFilterSchema>;
export type StartAttempt = z.infer<typeof startAttemptSchema>;
export type ReviewAttempt = z.infer<typeof reviewAttemptSchema>;
export type ReuseQuestion = z.infer<typeof reuseQuestionSchema>;
export type GetItemDistribution = z.infer<typeof getItemDistributionSchema>;
