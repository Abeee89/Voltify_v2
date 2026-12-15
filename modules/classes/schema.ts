import { z } from 'zod';

/*
 * Transport schemas of the class operations (`API-SPEC.md` section 4, OP-CLASS-01..08). Every
 * message is Indonesian, because a form renders `AppError.fields` verbatim; every limit is the one
 * the frozen tables state, so the module and a client form cannot disagree.
 *
 * This file carries no `server-only`: a form imports the same constants and the same schema to
 * pre-check what the action will enforce.
 */

/** OP-CLASS-01/02: a class name is one to forty characters (`API-SPEC.md` section 4). */
export const CLASS_NAME_MIN_LENGTH = 1;
export const CLASS_NAME_MAX_LENGTH = 40;

/**
 * `class_codes_code_shape` (`DATABASE-CONSTRAINTS.md` section 4): six alphanumeric characters,
 * stored upper case. The transport accepts either case and normalises, so a student may type what
 * the teacher read aloud.
 */
export const CLASS_CODE_LENGTH = 6;
export const CLASS_CODE_PATTERN = /^[A-Za-z0-9]{6}$/;

/**
 * The alphabet codes are drawn from: the digits and letters that survive handwriting and a
 * projector, without `0`/`O`, `1`/`I` and `L`. The shape check above stays the wider
 * `[A-Za-z0-9]`, because it must also accept a code the database already holds.
 */
export const CLASS_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** OP-CLASS-04: `ttl_days` 1–30, default 14 (`DATA-DICTIONARY.md` section 4). */
export const CODE_TTL_MIN_DAYS = 1;
export const CODE_TTL_MAX_DAYS = 30;
export const CODE_TTL_DEFAULT_DAYS = 14;

/** OP-CLASS-07: a student identifier is the `users_username_shape` of `DATA-DICTIONARY.md` §2. */
export const CLASS_STUDENT_IDENTIFIER_PATTERN = /^[A-Za-z0-9]{6,20}$/;

/** OP-CLASS-01: a teacher names the class, its subject and its academic year. */
export const createClassSchema = z.object({
  name: z
    .string('Nama kelas wajib diisi.')
    .trim()
    .min(CLASS_NAME_MIN_LENGTH, 'Nama kelas wajib diisi.')
    .max(CLASS_NAME_MAX_LENGTH, `Nama kelas maksimal ${CLASS_NAME_MAX_LENGTH} karakter.`),
  subject_id: z.uuid('Pilih mata pelajaran yang valid.'),
  academic_year_id: z.uuid('Pilih tahun ajaran yang valid.'),
  /*
   * `AUTH-RBAC.md` section 4 gives OP-CLASS-01 to an administrator too, wording the condition as
   * "the admin path names the owning teacher". The frozen request column of `API-SPEC.md` lists
   * only the three fields above, so this optional field is the smallest honest reading of the two
   * documents: a teacher never sends it, an administrator must (finding F-125).
   */
  teacher_id: z.uuid('Pilih guru pemilik kelas.').optional(),
});

/** OP-CLASS-02: renaming an owned class. */
export const updateClassSchema = z.object({
  class_id: z.uuid('Kelas tidak dikenali.'),
  name: z
    .string('Nama kelas wajib diisi.')
    .trim()
    .min(CLASS_NAME_MIN_LENGTH, 'Nama kelas wajib diisi.')
    .max(CLASS_NAME_MAX_LENGTH, `Nama kelas maksimal ${CLASS_NAME_MAX_LENGTH} karakter.`),
});

/** OP-CLASS-03: archiving an owned class. */
export const archiveClassSchema = z.object({
  class_id: z.uuid('Kelas tidak dikenali.'),
});

/** OP-CLASS-04: issuing a join code, with the rotate flag of `AUTH-RBAC.md` section 4. */
export const issueCodeSchema = z.object({
  class_id: z.uuid('Kelas tidak dikenali.'),
  ttl_days: z.coerce
    .number('Masa berlaku kode harus berupa angka hari.')
    .int('Masa berlaku kode harus berupa angka hari.')
    .min(CODE_TTL_MIN_DAYS, `Masa berlaku kode ${CODE_TTL_MIN_DAYS}–${CODE_TTL_MAX_DAYS} hari.`)
    .max(CODE_TTL_MAX_DAYS, `Masa berlaku kode ${CODE_TTL_MIN_DAYS}–${CODE_TTL_MAX_DAYS} hari.`)
    .default(CODE_TTL_DEFAULT_DAYS),
  rotate: z.boolean('Penanda ganti kode tidak valid.').default(false),
});

/** OP-CLASS-05: revoking one code by its identifier. */
export const revokeCodeSchema = z.object({
  code_id: z.uuid('Kode kelas tidak dikenali.'),
});

/** OP-CLASS-06: the code a student types, normalised to the stored upper case. */
export const joinClassSchema = z.object({
  code: z
    .string('Kode kelas wajib diisi.')
    .trim()
    .regex(CLASS_CODE_PATTERN, `Kode kelas terdiri dari ${CLASS_CODE_LENGTH} huruf atau angka.`)
    .transform((value) => value.toUpperCase()),
});

/** OP-CLASS-07: adding a student to an owned class by their identifier. */
export const addStudentSchema = z.object({
  class_id: z.uuid('Kelas tidak dikenali.'),
  username_nisn: z
    .string('NISN atau nama pengguna siswa wajib diisi.')
    .trim()
    .regex(CLASS_STUDENT_IDENTIFIER_PATTERN, 'Gunakan 6–20 karakter huruf atau angka tanpa spasi.'),
});

/** OP-CLASS-08: removing one enrollment. */
export const removeStudentSchema = z.object({
  enrollment_id: z.uuid('Data siswa di kelas tidak dikenali.'),
});

export type CreateClass = z.infer<typeof createClassSchema>;
export type UpdateClass = z.infer<typeof updateClassSchema>;
export type ArchiveClass = z.infer<typeof archiveClassSchema>;
export type IssueCode = z.infer<typeof issueCodeSchema>;
export type RevokeCode = z.infer<typeof revokeCodeSchema>;
export type JoinClass = z.infer<typeof joinClassSchema>;
export type AddStudent = z.infer<typeof addStudentSchema>;
export type RemoveStudent = z.infer<typeof removeStudentSchema>;

/**
 * Maps the issues of a failed parse to `AppError.fields`: one Indonesian sentence per request
 * field, first issue wins, in the order the schema declares its fields. The identity module keeps
 * the same helper for the same reason (`modules/identity/schema.ts`).
 */
export function classFields(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field !== 'string' || field in fields) continue;
    fields[field] = issue.message;
  }
  return fields;
}
