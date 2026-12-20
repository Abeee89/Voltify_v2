/*
 * U-410: `recordCall` six-field completeness.
 *
 * Pure-node suite: no DB, env or provider import (`TEST-PLAN.md` §2).
 *
 * @see docs/10-tasks/milestones/M04/TEST-PLAN.md §1.1
 * @see docs/06-ai/AI-EVALUATION-PLAN.md §2, §8
 */

import { describe, expect, it } from 'vitest';
import {
  buildCallLogRow,
  sanitizeErrorCode,
  type CallLogInput,
} from '@/platform/ai/call-log';

const base: CallLogInput = {
  feature: 'feedback',
  userId: '11111111-1111-4111-8111-111111111111',
  provider: 'stub',
  model: 'stub-model',
  promptKey: 'diagnostic-feedback',
  promptVersion: 1,
  inputTokens: 1200,
  outputTokens: 300,
  latencyMs: 850,
  outcome: 'success',
};

describe('U-410: six-field completeness', () => {
  it('maps a complete call to the snake_case row', () => {
    const row = buildCallLogRow(base);

    expect(row).toEqual({
      feature: 'feedback',
      user_id: '11111111-1111-4111-8111-111111111111',
      provider: 'stub',
      model: 'stub-model',
      prompt_key: 'diagnostic-feedback',
      prompt_version: 1,
      input_tokens: 1200,
      output_tokens: 300,
      latency_ms: 850,
      outcome: 'success',
      error_code: null,
    });
  });

  it.each([
    ['provider', { ...base, provider: '' }],
    ['model', { ...base, model: '' }],
    ['prompt_key', { ...base, promptKey: undefined, promptVersion: undefined }],
    ['prompt_version', { ...base, promptVersion: undefined }],
    ['input_tokens', { ...base, inputTokens: undefined }],
    ['output_tokens', { ...base, outputTokens: undefined }],
    ['latency_ms', { ...base, latencyMs: undefined }],
  ])('rejects a non-embedding row missing %s', (_label, input) => {
    expect(() => buildCallLogRow(input)).toThrow();
  });

  it('requires prompt identity for a fallback row', () => {
    expect(() =>
      buildCallLogRow({
        feature: 'feedback',
        provider: 'stub',
        model: 'stub-model',
        inputTokens: 0,
        outputTokens: 0,
        latencyMs: 0,
        outcome: 'fallback',
      }),
    ).toThrow();
  });

  it('keeps prompt_key and prompt_version null for an embedding call', () => {
    const row = buildCallLogRow({
      feature: 'embedding',
      provider: 'stub',
      model: 'stub-embedding',
      inputTokens: 12,
      outputTokens: 0,
      latencyMs: 34,
      outcome: 'success',
    });

    expect(row.prompt_key).toBeNull();
    expect(row.prompt_version).toBeNull();
    expect(row.input_tokens).toBe(12);
  });

  it('rejects prompt identity on an embedding call', () => {
    expect(() =>
      buildCallLogRow({
        feature: 'embedding',
        provider: 'stub',
        model: 'stub-embedding',
        promptKey: 'diagnostic-feedback',
        promptVersion: 1,
        inputTokens: 12,
        outputTokens: 0,
        latencyMs: 34,
        outcome: 'success',
      }),
    ).toThrow();
  });

  it('writes a quota_blocked row without usage numbers', () => {
    const row = buildCallLogRow({
      feature: 'tutor',
      provider: 'stub',
      model: 'stub-model',
      outcome: 'quota_blocked',
      errorCode: 'RATE_LIMITED',
    });

    expect(row).toMatchObject({
      prompt_key: null,
      prompt_version: null,
      input_tokens: null,
      output_tokens: null,
      latency_ms: null,
      outcome: 'quota_blocked',
      error_code: 'RATE_LIMITED',
    });
  });

  it('rejects usage numbers on a quota_blocked row', () => {
    expect(() =>
      buildCallLogRow({
        feature: 'tutor',
        provider: 'stub',
        model: 'stub-model',
        latencyMs: 2,
        outcome: 'quota_blocked',
      }),
    ).toThrow();
  });

  it('accepts prompt identity on a quota_blocked row when the caller resolved it', () => {
    const row = buildCallLogRow({
      feature: 'feedback',
      provider: 'stub',
      model: 'stub-model',
      promptKey: 'diagnostic-feedback',
      promptVersion: 1,
      outcome: 'quota_blocked',
    });

    expect(row.prompt_key).toBe('diagnostic-feedback');
    expect(row.prompt_version).toBe(1);
  });

  it('rejects a prompt key without its version and a non-positive version', () => {
    expect(() =>
      buildCallLogRow({ ...base, promptVersion: undefined }),
    ).toThrow();
    expect(() => buildCallLogRow({ ...base, promptVersion: 0 })).toThrow();
  });

  it('rejects unknown fields such as prompt or answer text', () => {
    const withPromptBody = {
      ...base,
      promptBody: 'Sistem Anda adalah asisten...',
    } as unknown as CallLogInput;

    expect(() => buildCallLogRow(withPromptBody)).toThrow();
  });

  it('sanitises an error code to one machine token', () => {
    expect(sanitizeErrorCode('TIMEOUT\nprovider\u0000 5xx  with   spaces')).toBe(
      'TIMEOUT provider 5xx with spaces',
    );
    expect(sanitizeErrorCode('   ')).toBeNull();
    expect(sanitizeErrorCode(undefined)).toBeNull();
    expect(sanitizeErrorCode('x'.repeat(200))?.length).toBe(120);
  });

  it('rejects an outcome outside the enum', () => {
    expect(() =>
      buildCallLogRow({
        ...base,
        outcome: 'schema_rejected',
      } as unknown as CallLogInput),
    ).toThrow();
  });
});