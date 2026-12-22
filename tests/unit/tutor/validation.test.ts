/*
 * C07-01 unit coverage: U-701 (body validation) and U-706 (`acceptSnapshot`).
 *
 * Pure module tests: no database, no provider, no environment. The snapshot cases use the real
 * engine vocabulary through the leaf `modules/simulation` import, so a key the engine publishes is
 * accepted and anything else is refused by name.
 */
import { describe, expect, it, vi } from 'vitest';

// The leaf `modules/simulation/index.ts` barrel also exports the DB-backed OP-SIM-01 service;
// the pure snapshot vocabulary needs no pool, so the client is stubbed before the import.
vi.mock('@/platform/db/client', () => ({ db: {} }));

import { computeOhmLaw, engineVersion, toSnapshot } from '@/modules/simulation';
import {
  TUTOR_LIMITS,
  sanitizeQuestion,
  validateTutorQuestion,
} from '@/modules/ai-tutor/policy';
import { SNAPSHOT_LIMITS, acceptSnapshot } from '@/modules/ai-tutor/snapshot';

const CLIENT_ID = 'turn-0000000000000001';

describe('U-701 body validation', () => {
  it('accepts a plain question and keeps it trimmed', () => {
    const result = validateTutorQuestion({
      question: '  Mengapa arus berbanding lurus dengan tegangan?  ',
      clientMessageId: CLIENT_ID,
    });
    expect(result).toEqual({
      ok: true,
      question: 'Mengapa arus berbanding lurus dengan tegangan?',
      clientMessageId: CLIENT_ID,
    });
  });

  it('strips control characters before measuring the length', () => {
    const result = validateTutorQuestion({
      question: `Hukum\u0000 Ohm\u0007 itu apa?`,
      clientMessageId: CLIENT_ID,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.question).toBe('Hukum Ohm itu apa?');
    expect(sanitizeQuestion('a\u001fb')).toBe('ab');
  });

  it('rejects an empty question after trimming, including a control-only question', () => {
    for (const question of ['', '   ', '\u0000\u0001', '\n\t ']) {
      expect(validateTutorQuestion({ question, clientMessageId: CLIENT_ID })).toEqual({
        ok: false,
        reason: 'question_required',
      });
    }
    expect(validateTutorQuestion({ question: 42, clientMessageId: CLIENT_ID })).toEqual({
      ok: false,
      reason: 'question_required',
    });
  });

  it('rejects a question over the cap instead of truncating it', () => {
    const atCap = 'a'.repeat(TUTOR_LIMITS.questionMax);
    const overCap = 'a'.repeat(TUTOR_LIMITS.questionMax + 1);
    expect(validateTutorQuestion({ question: atCap, clientMessageId: CLIENT_ID }).ok).toBe(true);
    expect(validateTutorQuestion({ question: overCap, clientMessageId: CLIENT_ID })).toEqual({
      ok: false,
      reason: 'question_too_long',
    });
  });

  it('bounds the client message id at 16..64 characters', () => {
    const cases: Array<[string, boolean]> = [
      ['a'.repeat(15), false],
      ['a'.repeat(16), true],
      ['a'.repeat(64), true],
      ['a'.repeat(65), false],
      ['', false],
    ];
    for (const [value, accepted] of cases) {
      const result = validateTutorQuestion({ question: 'Apa itu arus?', clientMessageId: value });
      expect(result.ok).toBe(accepted);
      if (!result.ok) expect(result.reason).toBe('client_message_id_invalid');
    }
    expect(
      validateTutorQuestion({ question: 'Apa itu arus?', clientMessageId: undefined }),
    ).toEqual({ ok: false, reason: 'client_message_id_invalid' });
  });

  it('refuses a malformed module id and accepts an absent or valid one', () => {
    expect(
      validateTutorQuestion({ question: 'Apa itu arus?', clientMessageId: CLIENT_ID, moduleId: 'abc' }),
    ).toEqual({ ok: false, reason: 'module_id_invalid' });
    expect(
      validateTutorQuestion({
        question: 'Apa itu arus?',
        clientMessageId: CLIENT_ID,
        moduleId: '3f1c8b2e-9d4a-4c1f-8b7e-2a5d6c9e0f13',
      }).ok,
    ).toBe(true);
    expect(
      validateTutorQuestion({ question: 'Apa itu arus?', clientMessageId: CLIENT_ID, moduleId: null })
        .ok,
    ).toBe(true);
  });
});

describe('U-706 acceptSnapshot', () => {
  const accepted = toSnapshot(
    'ohm-law',
    engineVersion,
    { voltage: 9, resistance: 220 },
    computeOhmLaw({ voltage: 9, resistance: 220 }),
  );

  it('accepts the canonical toSnapshot() shape', () => {
    const result = acceptSnapshot(accepted);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.key).toBe('ohm-law');
  });

  it('accepts a payload without engineVersion and stamps the exported one', () => {
    const result = acceptSnapshot({
      key: 'ohm-law',
      params: { voltage: 9 },
      result: { current: 0.04 },
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.engineVersion).toBe(engineVersion);
  });

  it('refuses a key outside the engine vocabulary', () => {
    expect(acceptSnapshot({ key: 'quantum-flux', params: {}, result: {} })).toEqual({
      ok: false,
      reason: 'snapshot_key_unknown',
    });
    expect(acceptSnapshot({ params: {}, result: {} })).toEqual({
      ok: false,
      reason: 'snapshot_key_unknown',
    });
  });

  it('refuses a mismatched engineVersion', () => {
    expect(
      acceptSnapshot({ key: 'ohm-law', engineVersion: '0.0.1', params: {}, result: {} }),
    ).toEqual({ ok: false, reason: 'snapshot_engine_version_mismatch' });
  });

  it('refuses non-plain, non-finite and over-long values', () => {
    expect(acceptSnapshot(null)).toEqual({ ok: false, reason: 'snapshot_shape_invalid' });
    expect(acceptSnapshot([1, 2])).toEqual({ ok: false, reason: 'snapshot_shape_invalid' });
    expect(
      acceptSnapshot({ key: 'ohm-law', params: { voltage: Number.NaN }, result: {} }),
    ).toEqual({ ok: false, reason: 'snapshot_value_invalid' });
    expect(
      acceptSnapshot({ key: 'ohm-law', params: { voltage: Number.POSITIVE_INFINITY }, result: {} }),
    ).toEqual({ ok: false, reason: 'snapshot_value_invalid' });
    expect(
      acceptSnapshot({ key: 'ohm-law', params: { label: 'x'.repeat(SNAPSHOT_LIMITS.stringLength + 1) }, result: {} }),
    ).toEqual({ ok: false, reason: 'snapshot_value_invalid' });
    expect(
      acceptSnapshot({ key: 'ohm-law', params: { fn: () => 1 }, result: {} }),
    ).toEqual({ ok: false, reason: 'snapshot_value_invalid' });
    expect(
      acceptSnapshot({ key: 'ohm-law', params: { when: new Date() }, result: {} }),
    ).toEqual({ ok: false, reason: 'snapshot_value_invalid' });
  });

  it('refuses an over-deep payload and an object with too many keys', () => {
    expect(
      acceptSnapshot({ key: 'ohm-law', params: { a: { b: { c: { d: 1 } } } }, result: {} }),
    ).toEqual({ ok: false, reason: 'snapshot_value_invalid' });

    const wide: Record<string, number> = {};
    for (let index = 0; index <= SNAPSHOT_LIMITS.keysPerObject; index += 1) wide[`k${index}`] = index;
    expect(acceptSnapshot({ key: 'ohm-law', params: wide, result: {} })).toEqual({
      ok: false,
      reason: 'snapshot_value_invalid',
    });
  });

  it('refuses a canonical payload larger than 8 KB', () => {
    const big: Record<string, string> = {};
    for (let index = 0; index < 40; index += 1) big[`k${index}`] = 'x'.repeat(200);
    expect(acceptSnapshot({ key: 'ohm-law', params: big, result: big })).toEqual({
      ok: false,
      reason: 'snapshot_too_large',
    });
  });
});
