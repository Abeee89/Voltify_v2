// C01-03 unit coverage (supporting `M01 TEST-PLAN` section 1.1, whose unit rows are closed at
// U-101..U-106; the chapter's own rows are the integration pairs I-104..I-106). Asserted here is the
// transport boundary of OP-AUTH-04/OP-AUTH-05/OP-AUTH-06 and the per-role next-secret floor of
// `AUTH-RBAC.md` section 1 - the refusals that must happen before any database work, and the
// Indonesian message each one carries (`API-ERROR-HANDLING.md` section 5).
//
// The schemas have no `server-only` marker and import nothing but Zod, so the file needs no
// environment and no database.

import { describe, expect, it } from 'vitest';
import {
  IDENTIFIER_MAX_LENGTH,
  RESET_MAX_LENGTH,
  RESET_MIN_LENGTH,
  SECRET_MIN_LENGTH,
  changeCredentialSchema,
  credentialFields,
  nextSecretProblem,
  resetConfirmationSchema,
  resetRequestSchema,
} from '@/modules/identity/schema';

describe('OP-AUTH-04: the identifier of a reset request', () => {
  it('accepts a student identifier and an email, trimmed', () => {
    expect(resetRequestSchema.parse({ identifier: '  siswa01  ' })).toEqual({ identifier: 'siswa01' });
    expect(resetRequestSchema.parse({ identifier: 'guru@example.sch.id' })).toEqual({
      identifier: 'guru@example.sch.id',
    });
  });

  it('keeps the case the user typed, because the column is case-insensitive', () => {
    expect(resetRequestSchema.parse({ identifier: 'Siswa01' }).identifier).toBe('Siswa01');
  });

  it('refuses the two ends of the frozen range and a missing field', () => {
    const at = (length: number) => ({ identifier: 'a'.repeat(length) });
    expect(resetRequestSchema.safeParse(at(RESET_MIN_LENGTH - 1)).success).toBe(false);
    expect(resetRequestSchema.safeParse(at(RESET_MIN_LENGTH)).success).toBe(true);
    expect(resetRequestSchema.safeParse(at(IDENTIFIER_MAX_LENGTH)).success).toBe(true);
    expect(resetRequestSchema.safeParse(at(IDENTIFIER_MAX_LENGTH + 1)).success).toBe(false);
    expect(resetRequestSchema.safeParse({}).success).toBe(false);
  });
});

describe('OP-AUTH-05 and OP-AUTH-06: the transport boundary of the secrets', () => {
  it('accepts a six character secret, because a student PIN is a valid new secret', () => {
    expect(resetConfirmationSchema.safeParse({ token: 'a-token', secret: '123456' }).success).toBe(true);
    expect(changeCredentialSchema.safeParse({ current: '123456', next: '654321' }).success).toBe(true);
  });

  it('refuses a secret below the floor and above the ceiling', () => {
    const short = 'a'.repeat(RESET_MIN_LENGTH - 1);
    const long = 'a'.repeat(RESET_MAX_LENGTH + 1);
    expect(resetConfirmationSchema.safeParse({ token: 'a-token', secret: short }).success).toBe(false);
    expect(resetConfirmationSchema.safeParse({ token: 'a-token', secret: long }).success).toBe(false);
    expect(changeCredentialSchema.safeParse({ current: short, next: '654321' }).success).toBe(false);
    expect(changeCredentialSchema.safeParse({ current: '123456', next: long }).success).toBe(false);
  });

  it('refuses an empty or oversized token and never judges whether it exists', () => {
    // The token is opaque: its length is the only shape the schema knows, and it is trimmed.
    expect(resetConfirmationSchema.parse({ token: '  abc  ', secret: '123456' }).token).toBe('abc');
    expect(resetConfirmationSchema.safeParse({ token: '', secret: '123456' }).success).toBe(false);
    expect(
      resetConfirmationSchema.safeParse({ token: 'a'.repeat(RESET_MAX_LENGTH + 1), secret: '123456' }).success,
    ).toBe(false);
  });
});

describe('the per-role next-secret floor (`AUTH-RBAC.md` section 1)', () => {
  it('accepts a PIN of six digits or more for a student', () => {
    expect(nextSecretProblem('student', '123456')).toBeUndefined();
    expect(nextSecretProblem('student', '1234567890123456')).toBeUndefined();
  });

  it('accepts a password of eight characters or more for a student', () => {
    expect(nextSecretProblem('student', 'rahasia1')).toBeUndefined();
    expect(nextSecretProblem('student', 'kata sandi panjang')).toBeUndefined();
  });

  it('refuses six or seven characters that are not a PIN, with the student message', () => {
    expect(nextSecretProblem('student', 'abcdef')).toBe(
      `PIN minimal 6 angka, atau kata sandi minimal ${SECRET_MIN_LENGTH} karakter.`,
    );
    expect(nextSecretProblem('student', 'abcdefg')).toBeDefined();
    expect(nextSecretProblem('student', '12345a')).toBeDefined();
  });

  it('requires eight characters of staff and tells them so', () => {
    expect(nextSecretProblem('staff', '1234567')).toBe(`Kata sandi minimal ${SECRET_MIN_LENGTH} karakter.`);
    expect(nextSecretProblem('staff', 'rahasia1')).toBeUndefined();
    // A seven digit secret is a fine student PIN and not a staff password.
    expect(nextSecretProblem('student', '1234567')).toBeUndefined();
  });

  it('leaves the twelve character administration floor to account creation', () => {
    // `AUTH-RBAC.md` section 1 states it as a policy of `action:admin.createStaff`, not of this
    // boundary, so a change of an administrator's secret accepts the transport minimum.
    expect(nextSecretProblem('staff', 'rahasia1')).toBeUndefined();
  });
});

describe('credentialFields', () => {
  it('maps one Indonesian sentence per field, first issue wins', () => {
    const parsed = changeCredentialSchema.safeParse({ current: '', next: 'ab' });
    expect(parsed.success).toBe(false);
    const fields = parsed.success ? {} : credentialFields(parsed.error);
    expect(Object.keys(fields).sort()).toEqual(['current', 'next']);
    expect(fields.current).toBe('Kata sandi saat ini minimal 6 karakter.');
    expect(fields.next).toBe('Kata sandi baru minimal 6 karakter.');
  });
});
