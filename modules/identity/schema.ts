import { z } from 'zod';

/*
 * Transport schemas of the identity operations (`API-SPEC.md` section 3). Every message is
 * Indonesian and every field error is keyed by the request field name, so a form binds it to an
 * input without a lookup table (`API-ERROR-HANDLING.md` section 5).
 *
 * Limits are the frozen validation column of each operation: OP-AUTH-01 takes an identifier of six
 * to twenty alphanumerics and a six to thirty-two digit secret (a student's PIN, `AUTH-RBAC.md`
 * section 1); OP-AUTH-02 takes an email of at most 254 characters and a secret of eight to one
 * hundred and twenty-eight characters.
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
