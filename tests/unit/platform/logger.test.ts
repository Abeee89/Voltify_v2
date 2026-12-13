// Logger behaviour of platform/obs (SDD.md section 11, API-ERROR-HANDLING.md section 7):
// the level gate filters by configured level and a record is one JSON line on the matching sink.

import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { logger } from '@/platform/obs/logger';

const previous = process.env.LOG_LEVEL;

beforeEach(() => {
  process.env.LOG_LEVEL = 'warn';
});

afterEach(() => {
  if (previous === undefined) delete process.env.LOG_LEVEL;
  else process.env.LOG_LEVEL = previous;
  vi.restoreAllMocks();
});

test('LOG_LEVEL filters the records below the configured level', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

  logger.debug('detail');
  logger.info('progress');
  logger.warn('degraded');

  expect(log).not.toHaveBeenCalled();
  expect(warn).toHaveBeenCalledTimes(1);
});

test('a record is a single JSON line with the correlation fields', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

  logger.warn('provider refused', {
    requestId: '0f6a2b1c-3d4e-4f50-8a9b-0c1d2e3f4a5b',
    route: '/api/v1/tutor/stream',
    role: 'student',
    outcome: 'quota_blocked',
    durationMs: 12,
  });

  const line = warn.mock.calls[0]?.[0];
  expect(typeof line).toBe('string');
  expect(String(line)).not.toContain('\n');
  expect(JSON.parse(String(line))).toMatchObject({
    level: 'warn',
    message: 'provider refused',
    requestId: '0f6a2b1c-3d4e-4f50-8a9b-0c1d2e3f4a5b',
    route: '/api/v1/tutor/stream',
    role: 'student',
    outcome: 'quota_blocked',
    durationMs: 12,
  });
});

test('a malformed LOG_LEVEL falls back to info instead of breaking the request', () => {
  process.env.LOG_LEVEL = 'verbose';
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});

  logger.info('still logged');

  expect(log).toHaveBeenCalledTimes(1);
});
