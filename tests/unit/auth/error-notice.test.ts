// C01-05 unit coverage for the two readers every auth form shares. `M01 TEST-PLAN` closes its unit
// rows at U-101..U-106, so this file is supplementary: it pins the two branches the end-to-end suite
// does not reach - the minute form `WIREFRAME-SPEC.md` section 2 asks for on `RATE_LIMITED`, and the
// fallback that keeps the catalogue sentence when the machine read of `retry_after_seconds` is not a
// number - plus the field order the summary links and focuses by.
//
// `components/auth/error-notice.ts` imports a type only and carries no `server-only` marker, so this
// file needs no environment, no database and no DOM.

import { describe, expect, it } from 'vitest';
import { firstInvalidField, noticeFor, signInNotice } from '@/components/auth/error-notice';
import type { ErrorBody } from '@/platform/errors/http-map';

const body = (code: ErrorBody['code'], message: string, fields: Record<string, string> = {}): ErrorBody => ({
  code,
  message,
  fields,
});

describe('noticeFor', () => {
  it('shows the catalogue sentence of every code but one verbatim', () => {
    expect(noticeFor(body('VALIDATION_FAILED', 'Ada isian yang belum benar.'))).toBe('Ada isian yang belum benar.');
    expect(noticeFor(body('AUTH_REQUIRED', 'Sesi Anda sudah berakhir.'))).toBe('Sesi Anda sudah berakhir.');
  });

  it('renders RATE_LIMITED as whole minutes, always rounded up', () => {
    const throttled = (seconds: string) => body('RATE_LIMITED', 'Coba lagi nanti.', { retry_after_seconds: seconds });

    expect(noticeFor(throttled('540'))).toBe('Coba lagi dalam 9 menit.');
    expect(noticeFor(throttled('61'))).toBe('Coba lagi dalam 2 menit.');
    expect(noticeFor(throttled('1'))).toBe('Coba lagi dalam 1 menit.');
  });

  it('keeps the catalogue sentence when the wait field is missing, unparsable or not positive', () => {
    const message = 'Terlalu banyak percobaan.';

    expect(noticeFor(body('RATE_LIMITED', message))).toBe(message);
    expect(noticeFor(body('RATE_LIMITED', message, { retry_after_seconds: 'segera' }))).toBe(message);
    expect(noticeFor(body('RATE_LIMITED', message, { retry_after_seconds: '0' }))).toBe(message);
  });
});

describe('signInNotice', () => {
  it('names the credential per mode instead of the session sentence', () => {
    const expired = body('AUTH_REQUIRED', 'Sesi Anda sudah berakhir.');

    expect(signInNotice(expired, 'staff')).toBe('Email atau kata sandi tidak cocok.');
    expect(signInNotice(expired, 'student')).toBe('Nama pengguna atau NISN dan PIN tidak cocok.');
  });

  it('defers to the shared banner for every other code, the throttle included', () => {
    expect(signInNotice(body('VALIDATION_FAILED', 'Ada isian yang belum benar.'), 'staff')).toBe(
      'Ada isian yang belum benar.',
    );
    expect(signInNotice(body('RATE_LIMITED', 'x', { retry_after_seconds: '120' }), 'student')).toBe(
      'Coba lagi dalam 2 menit.',
    );
  });
});

describe('firstInvalidField', () => {
  it('answers the first declared field, so the summary links where the schema looked first', () => {
    expect(firstInvalidField(body('VALIDATION_FAILED', 'x', { secret: 'Wajib diisi.', email: 'Wajib diisi.' }))).toBe(
      'secret',
    );
  });

  it('answers nothing when the refusal named no field', () => {
    expect(firstInvalidField(body('FORBIDDEN', 'Anda tidak berwenang.'))).toBeUndefined();
  });
});
