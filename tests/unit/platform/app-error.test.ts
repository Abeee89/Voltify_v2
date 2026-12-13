// U-003 (M00 TEST-PLAN section 1): AppError carries a stable code and maps it to the HTTP
// status documented in API-ERROR-HANDLING.md section 2. The fixture below is transcribed from
// that table, so a drift between code and documentation fails the test.

import { expect, test } from 'vitest';
import { AppError, ERROR_CATALOGUE, isAppError, type ErrorCode } from '@/platform/errors/app-error';

const documentedStatus: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  AUTH_REQUIRED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  ASSESSMENT_CLOSED: 409,
  VALIDATION_FAILED: 422,
  RATE_LIMITED: 429,
  AI_UNAVAILABLE: 503,
  INTERNAL: 500,
};

test('U-003: the catalogue holds exactly the ten frozen codes', () => {
  expect(Object.keys(ERROR_CATALOGUE).sort()).toEqual(Object.keys(documentedStatus).sort());
});

test('U-003: every code maps to its documented status', () => {
  for (const [code, status] of Object.entries(documentedStatus) as [ErrorCode, number][]) {
    expect(ERROR_CATALOGUE[code].status, code).toBe(status);
    expect(new AppError(code).status, code).toBe(status);
  }
});

test('U-003: the error carries its code, its Indonesian message and its field map', () => {
  const error = new AppError('VALIDATION_FAILED', {
    fields: { closes_at: 'Waktu tutup harus setelah waktu buka.' },
  });
  expect(error).toBeInstanceOf(Error);
  expect(error.code).toBe('VALIDATION_FAILED');
  expect(error.status).toBe(422);
  expect(error.message).toBe('Periksa kembali data yang Anda isi.');
  expect(error.userMessage).toBe(ERROR_CATALOGUE.VALIDATION_FAILED.message);
  expect(error.fields).toEqual({ closes_at: 'Waktu tutup harus setelah waktu buka.' });
  expect(isAppError(error)).toBe(true);
});

test('U-003: an error without fields carries an empty map, and a foreign error is refused', () => {
  expect(new AppError('NOT_FOUND').fields).toEqual({});
  expect(isAppError(new Error('bukan AppError'))).toBe(false);
});
