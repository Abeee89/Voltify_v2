// U-002 (M00 TEST-PLAN section 1): the env schema rejects a missing or invalid variable
// and names the key, without leaking a value. The source is passed in, so the test never
// mutates `process.env` and stays order-independent.

import { expect, test } from 'vitest';
import { EnvError, parseEnv } from '@/platform/config/env';

const complete = {
  DATABASE_URL: 'postgresql://user:placeholder@localhost:5432/elearning',
  AUTH_SECRET: 'test-secret',
};

test('U-002: a complete source parses and applies the documented defaults', () => {
  const env = parseEnv({ ...complete });
  expect(env.AI_PROVIDER_ACTIVE).toBe('stub');
  expect(env.AI_QUOTA_STUDENT_DAILY).toBe(10);
  expect(env.AI_QUOTA_CLASS_DAILY).toBe(100);
  expect(env.EXPORT_LIMIT_PER_HOUR).toBe(5);
  expect(env.PUBLIC_SITE_URL).toBe('http://localhost:3000');
  expect(env.LOG_LEVEL).toBe('info');
  expect(env.SESSION_STUDENT_DAYS).toBe(30);
  expect(env.SESSION_TEACHER_DAYS).toBe(7);
  expect(env.SESSION_ADMIN_HOURS).toBe(8);
});

// U-101 (M01 TEST-PLAN section 1): the database and auth secrets are refused when absent and the
// offending key is named without its value.
test('U-101: every required variable is named when it is missing', () => {
  for (const key of ['DATABASE_URL', 'AUTH_SECRET']) {
    const source: Record<string, string> = { ...complete };
    delete source[key];
    expect(() => parseEnv(source)).toThrowError(new RegExp(key));
  }
});

test('U-101: a session lifetime that is not a positive integer is refused', () => {
  expect(() => parseEnv({ ...complete, SESSION_ADMIN_HOURS: '0' })).toThrowError(
    /SESSION_ADMIN_HOURS/,
  );
  expect(() => parseEnv({ ...complete, SESSION_STUDENT_DAYS: 'tiga puluh' })).toThrowError(
    /SESSION_STUDENT_DAYS/,
  );
});

test('U-002: a missing required variable throws and names the key', () => {
  expect(() => parseEnv({ AUTH_SECRET: 'test-secret' })).toThrowError(/DATABASE_URL/);
});

test('U-002: the failure names every offending key and no value', () => {
  let thrown: unknown;
  try {
    parseEnv({ AUTH_SECRET: 'test-secret' });
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBeInstanceOf(EnvError);
  const failure = thrown as EnvError;
  expect(failure.keys).toEqual(['DATABASE_URL']);
  expect(failure.message).not.toContain('test-secret');
});

test('U-002: an unparsable value is refused and named', () => {
  expect(() => parseEnv({ ...complete, AI_QUOTA_STUDENT_DAILY: 'sepuluh' })).toThrowError(
    /AI_QUOTA_STUDENT_DAILY/,
  );
  expect(() => parseEnv({ ...complete, LOG_LEVEL: 'verbose' })).toThrowError(/LOG_LEVEL/);
});
