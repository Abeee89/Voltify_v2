import { z } from 'zod';

/*
 * Transport schemas of the administrative operations (`API-SPEC.md` section 10, OP-ADMIN-01..03).
 *
 * Every message is Indonesian and every field error is keyed by the request field name, so a form
 * binds it to an input without a lookup table (`API-ERROR-HANDLING.md` section 5); the mapper at
 * the end of this file is the same one the identity and classes modules keep.
 *
 * Only the transport floor is here. The floor that depends on the *target's* role - a six-digit
 * student PIN, an eight-character staff password, an administrator's twelve-character creation
 * minimum - is a policy of the service, which reads `secretPolicyOf` and `nextSecretProblem` from
 * the identity module (`AUTH-RBAC.md` section 1), so one definition of the policy serves the
 * sign-in, the reset, the credential change and the two administrative writes.
 */

/** OP-ADMIN-01: a display name is one to eighty characters (`API-SPEC.md` section 10). */
export const STAFF_NAME_MAX_LENGTH = 80;

/** `EMAIL_MAX_LENGTH` of `staffCredentialsSchema`: the same 254-character transport limit. */
export const EMAIL_MAX_LENGTH = 254;

/** OP-ADMIN-01: `initial_secret` shares the transport bounds of `staffCredentialsSchema`. */
export const STAFF_SECRET_MIN_LENGTH = 8;
export const STAFF_SECRET_MAX_LENGTH = 128;

/** OP-ADMIN-03 accepts the six-digit PIN of a student, so its floor is the boundary floor. */
export const RESET_SECRET_MIN_LENGTH = 6;
export const RESET_SECRET_MAX_LENGTH = 128;

/**
 * `AUTH-RBAC.md` section 1: the creation minimum of an administrator, above the eight-character
 * boundary. It is not part of `initial_secret` below, because the same field carries a teacher's
 * eight-character minimum; the service decides which one applies, and this value is what it reads.
 */
export const ADMIN_SECRET_MIN_LENGTH = 12;

/**
 * The administrator creation floor of OP-ADMIN-01 as a pure check: the Indonesian message of the
 * unmet rule, or `undefined` when a secret clears twelve characters (`AUTH-RBAC.md` section 1).
 * The boundary floor below it belongs to the identity module's `nextSecretProblem`, which the
 * service applies to every other role; this function exists separately because it must not import
 * that module, so a form can pre-check it without pulling a server-only service into its bundle.
 */
export function adminSecretFloorProblem(secret: string): string | undefined {
  return secret.length < ADMIN_SECRET_MIN_LENGTH
    ? `Kata sandi administrator minimal ${ADMIN_SECRET_MIN_LENGTH} karakter.`
    : undefined;
}

/** OP-ADMIN-01: the roles the administrative creation may produce (`API-SPEC.md` section 10). */
export const STAFF_ROLES = ['teacher', 'admin'] as const;

/** OP-ADMIN-02: the two states an administrator may set (`API-SPEC.md` section 10). */
export const MANAGED_STATUSES = ['active', 'inactive'] as const;

/** OP-ADMIN-01: a new teacher or administrator account with its first credential. */
export const createStaffSchema = z.object({
  name: z
    .string('Nama wajib diisi.')
    .trim()
    .min(1, 'Nama wajib diisi.')
    .max(STAFF_NAME_MAX_LENGTH, `Nama maksimal ${STAFF_NAME_MAX_LENGTH} karakter.`),
  email: z
    .string('Email wajib diisi.')
    .trim()
    .toLowerCase()
    .max(EMAIL_MAX_LENGTH, `Email maksimal ${EMAIL_MAX_LENGTH} karakter.`)
    .pipe(z.email('Masukkan alamat email yang valid.')),
  role: z.enum(STAFF_ROLES, 'Peran tidak dikenali.'),
  initial_secret: z
    .string('Kata sandi awal wajib diisi.')
    .min(STAFF_SECRET_MIN_LENGTH, `Kata sandi awal minimal ${STAFF_SECRET_MIN_LENGTH} karakter.`)
    .max(
      STAFF_SECRET_MAX_LENGTH,
      `Kata sandi awal maksimal ${STAFF_SECRET_MAX_LENGTH} karakter.`,
    ),
});

/** OP-ADMIN-02: the state an administrator sets on one account. */
export const setUserStatusSchema = z.object({
  user_id: z.uuid('Pengguna tidak dikenali.'),
  status: z.enum(MANAGED_STATUSES, 'Status tidak dikenali.'),
});

/** OP-ADMIN-03: an administrative or teacher reset of one account's credential. */
export const resetCredentialSchema = z.object({
  user_id: z.uuid('Pengguna tidak dikenali.'),
  new_secret: z
    .string('Kata sandi baru wajib diisi.')
    .min(RESET_SECRET_MIN_LENGTH, `Kata sandi baru minimal ${RESET_SECRET_MIN_LENGTH} karakter.`)
    .max(RESET_SECRET_MAX_LENGTH, `Kata sandi baru maksimal ${RESET_SECRET_MAX_LENGTH} karakter.`),
});

export type CreateStaff = z.infer<typeof createStaffSchema>;
export type SetUserStatus = z.infer<typeof setUserStatusSchema>;
export type ResetCredential = z.infer<typeof resetCredentialSchema>;

/**
 * Maps the issues of a failed parse to `AppError.fields`: one Indonesian sentence per request
 * field, first issue wins, in the order the schema declares its fields. `modules/identity` and
 * `modules/classes` keep the same helper for the same reason: the message belongs to the module
 * whose fields it describes, and the alternative - a shared reader of Zod paths - would put every
 * module's field names in one file.
 */
export function adminFields(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field !== 'string' || field in fields) continue;
    fields[field] = issue.message;
  }
  return fields;
}
