import { z } from 'zod';

// Type-only: `Role` is the guard's own union, and a type import is erased at build time, so this
// client-safe module still pulls no server-only code. C01-05 reuses the mapping at the end of the
// file.
import type { Role } from './policy';

/*
 * Transport schemas of the identity operations (`API-SPEC.md` section 3). Every message is
 * Indonesian and every field error is keyed by the request field name, so a form binds it to an
 * input without a lookup table (`API-ERROR-HANDLING.md` section 5).
 *
 * Limits are the frozen validation column of each operation: OP-AUTH-01 takes an identifier of six
 * to twenty alphanumerics and a six to thirty-two digit secret (a student's PIN, `AUTH-RBAC.md`
 * section 1); OP-AUTH-02 takes an email of at most 254 characters and a secret of eight to one
 * hundred and twenty-eight characters; OP-AUTH-04 takes any identifier of six to 254 characters
 * (an email or a student identifier, and the request must not reveal which one exists); OP-AUTH-05
 * and OP-AUTH-06 take a secret of six to one hundred and twenty-eight characters, because the six
 * digit floor of a student PIN is a valid new secret. The per-role floor above that transport
 * minimum is `nextSecretProblem` below.
 *
 * The file has no `server-only` marker on purpose: a client form imports these schemas for the same
 * limits the action enforces. The service functions live behind the server-only policy module.
 */

/** `users_username_shape` and `AUTH-RBAC.md` section 1: six to twenty ASCII alphanumerics. */
export const USERNAME_PATTERN = /^[A-Za-z0-9]{6,20}$/;
/** A student secret is a PIN: six to thirty-two digits. */
export const PIN_PATTERN = /^[0-9]{6,32}$/;
export const SECRET_MIN_LENGTH = 8;
export const SECRET_MAX_LENGTH = 128;
export const EMAIL_MAX_LENGTH = 254;
/** OP-AUTH-04: the identifier of a reset request is as short as a student identifier and as long as an email. */
export const IDENTIFIER_MAX_LENGTH = 254;
/** OP-AUTH-05/06 transport minimum: a six digit student PIN is a valid secret. */
export const RESET_MIN_LENGTH = 6;
/** OP-AUTH-05/06 transport maximum, and the maximum length of a reset token. */
export const RESET_MAX_LENGTH = 128;

/** OP-AUTH-01: `identifier` is the username or NISN of a student. */
export const studentCredentialsSchema = z.object({
  identifier: z
    .string('NISN atau nama pengguna wajib diisi.')
    .trim()
    .regex(USERNAME_PATTERN, 'Gunakan 6–20 karakter huruf atau angka tanpa spasi.'),
  secret: z.string('PIN wajib diisi.').regex(PIN_PATTERN, 'PIN terdiri dari 6–32 angka.'),
});

/** OP-AUTH-02: `email` is the staff identifier. */
export const staffCredentialsSchema = z.object({
  email: z
    .string('Email wajib diisi.')
    .trim()
    .toLowerCase()
    .max(EMAIL_MAX_LENGTH, `Email maksimal ${EMAIL_MAX_LENGTH} karakter.`)
    .pipe(z.email('Masukkan alamat email yang valid.')),
  secret: z
    .string('Kata sandi wajib diisi.')
    .min(SECRET_MIN_LENGTH, `Kata sandi minimal ${SECRET_MIN_LENGTH} karakter.`)
    .max(SECRET_MAX_LENGTH, `Kata sandi maksimal ${SECRET_MAX_LENGTH} karakter.`),
});

export type StudentCredentials = z.infer<typeof studentCredentialsSchema>;
export type StaffCredentials = z.infer<typeof staffCredentialsSchema>;

/**
 * Maps the issues of a failed parse to `AppError.fields`: one Indonesian sentence per request
 * field, first issue wins, in the order the schema declares its fields.
 */
export function credentialFields(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field !== 'string' || field in fields) continue;
    fields[field] = issue.message;
  }
  return fields;
}

/*
 * C01-03: the credential-reset request (OP-AUTH-04), its confirmation (OP-AUTH-05) and a
 * credential change (OP-AUTH-06).
 */

/** OP-AUTH-04: an email or a student identifier, and nothing else about the account. */
export const resetRequestSchema = z.object({
  identifier: z
    .string('NISN, nama pengguna, atau email wajib diisi.')
    .trim()
    .min(RESET_MIN_LENGTH, `Masukkan minimal ${RESET_MIN_LENGTH} karakter.`)
    .max(IDENTIFIER_MAX_LENGTH, `Maksimal ${IDENTIFIER_MAX_LENGTH} karakter.`),
});

/**
 * OP-AUTH-05: the single-use token of the reset link and the new secret. The token is opaque, so
 * the only shape it has is its length; whether it exists, expired or was already used is the
 * service's answer, never the schema's.
 */
export const resetConfirmationSchema = z.object({
  token: z
    .string('Tautan reset tidak valid.')
    .trim()
    .min(1, 'Tautan reset tidak valid.')
    .max(RESET_MAX_LENGTH, 'Tautan reset tidak valid.'),
  secret: z
    .string('Kata sandi baru wajib diisi.')
    .min(RESET_MIN_LENGTH, `Kata sandi baru minimal ${RESET_MIN_LENGTH} karakter.`)
    .max(RESET_MAX_LENGTH, `Kata sandi baru maksimal ${RESET_MAX_LENGTH} karakter.`),
});

/** OP-AUTH-06: the secret in use and its replacement, both at the transport boundary. */
export const changeCredentialSchema = z.object({
  current: z
    .string('Kata sandi saat ini wajib diisi.')
    .min(RESET_MIN_LENGTH, `Kata sandi saat ini minimal ${RESET_MIN_LENGTH} karakter.`)
    .max(RESET_MAX_LENGTH, `Kata sandi saat ini maksimal ${RESET_MAX_LENGTH} karakter.`),
  next: z
    .string('Kata sandi baru wajib diisi.')
    .min(RESET_MIN_LENGTH, `Kata sandi baru minimal ${RESET_MIN_LENGTH} karakter.`)
    .max(RESET_MAX_LENGTH, `Kata sandi baru maksimal ${RESET_MAX_LENGTH} karakter.`),
});

export type ResetRequest = z.infer<typeof resetRequestSchema>;
export type ResetConfirmation = z.infer<typeof resetConfirmationSchema>;
export type ChangeCredential = z.infer<typeof changeCredentialSchema>;

/**
 * The two next-secret policies of `AUTH-RBAC.md` section 1, kept as a client-safe value so a form
 * can pre-check the same rule the action enforces without importing the server-only policy module.
 */
export type SecretPolicy = 'student' | 'staff';

/**
 * The per-role floor above the transport minimum: a student's secret is a PIN of six digits or
 * more, or a password of eight characters or more; a teacher's and an administrator's secret is a
 * password of eight characters or more. An administrator's twelve-character creation minimum is a
 * policy of `action:admin.createStaff`, not of this boundary (`AUTH-RBAC.md` section 1).
 *
 * Returns the Indonesian message of the first unmet rule, or `undefined` when the secret passes.
 * Pure: the caller owns the actor's role.
 */
export function nextSecretProblem(policy: SecretPolicy, secret: string): string | undefined {
  if (policy === 'student' && PIN_PATTERN.test(secret)) return undefined;
  if (secret.length >= SECRET_MIN_LENGTH) return undefined;
  return policy === 'student'
    ? `PIN minimal 6 angka, atau kata sandi minimal ${SECRET_MIN_LENGTH} karakter.`
    : `Kata sandi minimal ${SECRET_MIN_LENGTH} karakter.`;
}

/**
 * `AUTH-RBAC.md` section 1: a student's secret is a PIN or a password, a staff member's is a
 * password. One definition for the platform: the reset confirmation, the credential change, the
 * administrative reset and the account creation all read this mapping, so no two paths can disagree
 * about which floor applies to a role.
 */
export function secretPolicyOf(role: Role): SecretPolicy {
  return role === 'student' ? 'student' : 'staff';
}
