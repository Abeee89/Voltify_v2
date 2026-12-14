// U-004 (M00 TEST-PLAN section 1): `.env.example` and the `envSchema` of
// `platform/config/env.ts` describe one configuration. A variable added to one and not the
// other is a configuration drift that only surfaces at deploy time, so the pair is asserted
// here instead (ENVIRONMENT-VARIABLES.md section 2.1).

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { EnvError, envSchema, parseEnv } from '@/platform/config/env';

const examplePath = fileURLToPath(new URL('../../../.env.example', import.meta.url));

/** The commented `KEY=` lines of the template, in file order. */
function exampleEntries(): Map<string, string> {
  const entries = new Map<string, string>();
  for (const line of readFileSync(examplePath, 'utf8').split(/\r?\n/)) {
    const match = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line);
    if (match) entries.set(match[1] ?? '', match[2] ?? '');
  }
  return entries;
}

/** The keys `parseEnv` names when it rejects `source`, sorted. */
function rejectedKeys(source: Record<string, string>): string[] {
  try {
    parseEnv(source);
  } catch (error) {
    if (error instanceof EnvError) return [...error.keys].sort();
    throw error;
  }
  throw new Error('parseEnv accepted a configuration it should have rejected');
}

test('U-004: every key of the template is a key of the environment schema', () => {
  const schemaKeys = new Set(Object.keys(envSchema.shape));
  const unknown = [...exampleEntries().keys()].filter((key) => !schemaKeys.has(key));

  expect(exampleEntries().size).toBeGreaterThanOrEqual(Object.keys(envSchema.shape).length);
  expect(unknown).toEqual([]);
});

test('U-004: every schema key is documented in the template', () => {
  const documented = exampleEntries();
  const missing = Object.keys(envSchema.shape).filter((key) => !documented.has(key));

  expect(missing).toEqual([]);
});

test('U-004: the template holds no credential and fails fast on the two secrets', () => {
  const example = Object.fromEntries(exampleEntries());

  // Secrets are empty, never a usable value.
  expect(example.DATABASE_URL).toBe('');
  expect(example.AUTH_SECRET).toBe('');
  expect(rejectedKeys(example)).toEqual(['AUTH_SECRET', 'DATABASE_URL']);
});

test('U-004: the template carries the local values of ENVIRONMENT-VARIABLES.md section 1', () => {
  const example = Object.fromEntries(exampleEntries());
  const parsed = parseEnv({
    ...example,
    DATABASE_URL: 'postgresql://user:password@host/db',
    AUTH_SECRET: 'test-secret',
  });

  expect(parsed).toMatchObject({
    AI_PROVIDER_ACTIVE: 'stub',
    AI_QUOTA_STUDENT_DAILY: 10,
    AI_QUOTA_CLASS_DAILY: 100,
    EXPORT_LIMIT_PER_HOUR: 5,
    PUBLIC_SITE_URL: 'http://localhost:3000',
    LOG_LEVEL: 'debug',
  });
  expect(parsed).toMatchObject({
    SESSION_STUDENT_DAYS: 30,
    SESSION_TEACHER_DAYS: 7,
    SESSION_ADMIN_HOURS: 8,
  });
});