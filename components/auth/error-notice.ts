import type { ErrorBody } from '@/platform/errors/http-map';

/*
 * Two readers of a failure envelope, shared by every auth form. They live beside the components
 * rather than inside one of them because all five screens answer the same two questions: what does
 * the banner say, and which field takes the focus.
 */

/**
 * The banner text of a failed action. Every code but one shows the catalogue sentence of
 * `API-ERROR-HANDLING.md` section 4 verbatim; `RATE_LIMITED` is the single code whose message is
 * always accompanied by a machine field, and `WIREFRAME-SPEC.md` section 2 asks for it as minutes
 * (`Coba lagi dalam 9 menit`) rather than as the seconds the field carries.
 */
export function noticeFor(error: ErrorBody): string {
  if (error.code !== 'RATE_LIMITED') return error.message;
  const seconds = Number(error.fields.retry_after_seconds);
  if (!Number.isFinite(seconds) || seconds <= 0) return error.message;
  return `Coba lagi dalam ${Math.max(1, Math.ceil(seconds / 60))} menit.`;
}

/**
 * The request field of the first reported failure, in the order the schema declared its fields
 * (`API-ERROR-HANDLING.md` section 5), or `undefined` when the failure named none. The field name
 * is the identifier of its control, so the summary can link to it and the form can focus it
 * (`ACCESSIBILITY.md` section 4 rule 3).
 */
export function firstInvalidField(error: ErrorBody): string | undefined {
  const [field] = Object.keys(error.fields);
  return field;
}

/**
 * The banner text of a failed sign-in.
 *
 * `AUTH_REQUIRED` is the code a wrong secret shares with an expired session (`API-SPEC.md` section
 * 3), and its catalogue sentence describes a session rather than a credential - a reader who typed
 * the wrong PIN would be told their session ended, on a page where they never had one. C01-02
 * recorded that as F-114 and left the caption to these screens, so this is where it is written.
 */
export function signInNotice(error: ErrorBody, mode: 'student' | 'staff'): string {
  if (error.code !== 'AUTH_REQUIRED') return noticeFor(error);
  return mode === 'student'
    ? 'Nama pengguna atau NISN dan PIN tidak cocok.'
    : 'Email atau kata sandi tidak cocok.';
}
