import {
  DURATION_MAX_SECONDS,
  DURATION_MIN_SECONDS,
  EVENT_TYPES,
  payloadProblem,
  requiresModuleId,
  requiresSimulationKey,
  type JsonPayload,
} from './policy';

import { z } from 'zod';

import { HEATMAP_MAX_RANGE_DAYS, HEATMAP_MAX_RANGE_MS } from './heatmap';

/*
 * Transport schema and the one pure decision of the analytics projection (`DATA-DICTIONARY.md` §8,
 * `OP-ANALYTICS-01`).
 *
 * The completion rule is stated once, as a function, because two call sites depend on the same
 * answer: the service decides whether this call is the transition that writes the `module_complete`
 * event, and U-205 exercises the rule without a database. The unique key
 * `student_progress_key` remains the concurrency guard; this function only says what a write means
 * once that guard has selected one writer.
 */

export const PROGRESS_STATUSES = ['not_started', 'in_progress', 'completed'] as const;
export type ProgressStatus = (typeof PROGRESS_STATUSES)[number];

/** The columns of one `student_progress` row that the completion rule reads. */
export interface ProgressSnapshot {
  readonly status: ProgressStatus;
  readonly first_opened_at: Date | null;
  readonly completed_at: Date | null;
}

export interface CompletionValues {
  readonly status: 'completed';
  readonly first_opened_at: Date;
  readonly completed_at: Date;
}

export interface ModuleCompletionPlan {
  /** True only for the call that turns a not-completed row into the completed one. */
  readonly first: boolean;
  readonly values: CompletionValues;
}

/**
 * The completion decision of `FR-LEARN-005`: reaching the last section completes a module once.
 * A row that is already completed keeps its original `completed_at` and produces no second event;
 * the first completion stamps `completed_at`, and keeps an earlier `first_opened_at` when one was
 * already recorded.
 */
export function planModuleCompletion(
  existing: ProgressSnapshot | null,
  now: Date,
): ModuleCompletionPlan {
  if (existing?.status === 'completed') {
    return {
      first: false,
      values: {
        status: 'completed',
        first_opened_at: existing.first_opened_at ?? existing.completed_at ?? now,
        completed_at: existing.completed_at ?? now,
      },
    };
  }
  return {
    first: true,
    values: {
      status: 'completed',
      first_opened_at: existing?.first_opened_at ?? now,
      completed_at: now,
    },
  };
}

/**
 * The student's completion action: the module and the section the reader is on. The service checks
 * that the section is the module's last one, so a stale tab cannot complete a module early.
 */
export const completeModuleSchema = z.object({
  module_id: z.uuid('Modul tidak dikenali.'),
  section_id: z.uuid('Bagian tidak dikenali.'),
});

/** Maps the issues of a failed parse to `AppError.fields`, first issue per field wins. */
export function analyticsFields(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    if (issue.code === 'unrecognized_keys') {
      for (const key of issue.keys) {
        if (!(key in fields)) fields[key] = 'Kolom tidak dikenal.';
      }
      continue;
    }
    const field = issue.path[0];
    if (typeof field !== 'string' || field in fields) continue;
    fields[field] = issue.message;
  }
  return fields;
}

/**
 * `OP-ANALYTICS-01` request of decision 9: exactly `event_type`, `module_id?`,
 * `simulation_key?`, `duration_seconds?` and `payload`; `class_id` is never accepted from the
 * client (strict object), and the conditional requirements are checked after the field shapes.
 */
export const recordEventSchema = z
  .strictObject({
    event_type: z.enum(EVENT_TYPES, 'Tipe peristiwa tidak dikenali.'),
    module_id: z.uuid('Modul tidak dikenali.').optional(),
    simulation_key: z
      .string('Kunci simulasi tidak dikenali.')
      .min(1, 'Kunci simulasi wajib diisi.')
      .max(128, 'Kunci simulasi maksimal 128 karakter.')
      .optional(),
    duration_seconds: z
      .number('Durasi harus berupa angka.')
      .int('Durasi harus bilangan bulat.')
      .min(DURATION_MIN_SECONDS, 'Durasi tidak boleh negatif.')
      .max(DURATION_MAX_SECONDS, 'Durasi maksimal 86400 detik.')
      .optional(),
    payload: z
      .unknown()
      .superRefine((value, ctx) => {
        const problem = payloadProblem(value);
        if (problem !== null) ctx.addIssue({ code: 'custom', message: problem });
      })
      .transform((value) => value as JsonPayload),
  })
  .superRefine((value, ctx) => {
    if (requiresModuleId(value.event_type) && value.module_id === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['module_id'],
        message: 'Modul wajib diisi untuk peristiwa ini.',
      });
    }
    if (requiresSimulationKey(value.event_type) && value.simulation_key === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['simulation_key'],
        message: 'Kunci simulasi wajib diisi.',
      });
    }
    if (!requiresSimulationKey(value.event_type) && value.simulation_key !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['simulation_key'],
        message: 'Kunci simulasi hanya untuk interaksi simulasi.',
      });
    }
  });

export type RecordEventInput = z.infer<typeof recordEventSchema>;

export type ParseRecordEventResult =
  | { readonly ok: true; readonly value: RecordEventInput }
  | { readonly ok: false; readonly fields: Record<string, string> };

/** Pure decision-9 parse: the value on success, or the field sentences on the failure. */
export function parseRecordEvent(input: unknown): ParseRecordEventResult {
  const parsed = recordEventSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, fields: analyticsFields(parsed.error) };
  }
  return { ok: true, value: parsed.data };
}

/** Decision 15 input: the student and the class whose attempts are aggregated. */
export const getWeakTopicsSchema = z.strictObject({
  studentId: z.uuid('Siswa tidak dikenali.'),
  classId: z.uuid('Kelas tidak dikenali.'),
});

export type GetWeakTopicsInput = z.infer<typeof getWeakTopicsSchema>;

const heatmapBound = z
  .union([z.date(), z.string('Tanggal tidak valid.')], 'Tanggal tidak valid.')
  .transform((value) => new Date(value))
  .refine((value) => !Number.isNaN(value.getTime()), 'Tanggal tidak valid.');

/**
 * Decision 12 input (`RD-AI-01`): the class, an optional assessment type, and an optional
 * `from`/`to` window — both or neither, `from < to`, at most 366 days. Bound values are parsed
 * into `Date` instances for the service and the pure heatmap filter.
 */
export const getClassHeatmapSchema = z
  .strictObject({
    classId: z.uuid('Kelas tidak dikenali.'),
    assessmentType: z.enum(['pretest', 'quiz', 'posttest'], 'Jenis asesmen tidak dikenali.').optional(),
    from: heatmapBound.optional(),
    to: heatmapBound.optional(),
  })
  .superRefine((value, ctx) => {
    const hasFrom = value.from !== undefined;
    const hasTo = value.to !== undefined;
    if (hasFrom !== hasTo) {
      ctx.addIssue({
        code: 'custom',
        path: [hasFrom ? 'to' : 'from'],
        message: 'Tanggal awal dan akhir harus diisi bersama.',
      });
      return;
    }
    if (value.from === undefined || value.to === undefined) return;
    if (value.from.getTime() >= value.to.getTime()) {
      ctx.addIssue({
        code: 'custom',
        path: ['to'],
        message: 'Tanggal akhir harus setelah tanggal awal.',
      });
      return;
    }
    if (value.to.getTime() - value.from.getTime() > HEATMAP_MAX_RANGE_MS) {
      ctx.addIssue({
        code: 'custom',
        path: ['to'],
        message: `Rentang tanggal maksimal ${HEATMAP_MAX_RANGE_DAYS} hari.`,
      });
    }
  });

export type GetClassHeatmapInput = z.infer<typeof getClassHeatmapSchema>;