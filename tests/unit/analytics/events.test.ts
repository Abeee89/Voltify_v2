/*
 * C08-01 unit coverage: U-801 (decision-9 event validation), U-802 (class resolution) and the
 * rate-limit seam refusal of decision 7.7 / decision 9.
 *
 * The database client and identity barrel are mocked so the service module loads without a
 * connection or an environment; the ports are the recording fakes (or the throwing variants) of
 * `modules/analytics/ports.ts`.
 */

import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/modules/identity';

vi.mock('@/platform/db/client', async () => await import('./fake-db'));
vi.mock('@/modules/identity', () => ({ requireRole: vi.fn() }));

import { EVENT_TYPES, type EventType } from '@/modules/analytics/policy';
import { resolveClassIdForModule, resolveEventClassId } from '@/modules/analytics/events';
import { parseRecordEvent } from '@/modules/analytics/schema';
import { makeRecordingDeps, throwingDeps } from '@/modules/analytics/ports';
import { recordEvent } from '@/modules/analytics/service';

const MODULE_ID = '3f1c8b2e-9d4a-4c1f-8b7e-2a5d6c9e0f13';
const OTHER_MODULE_ID = '4a2d9c3f-0e5b-4d20-9c8f-3b6e7d0f1a24';
const student: Actor = {
  userId: '11111111-1111-4111-8111-111111111111',
  role: 'student',
  status: 'active',
};

const MODULE_REQUIRED: readonly EventType[] = [
  'module_open',
  'section_view',
  'module_complete',
  'tutor_question',
];

function validRequest(type: EventType): Record<string, unknown> {
  const request: Record<string, unknown> = { event_type: type, payload: {} };
  if (MODULE_REQUIRED.includes(type)) request.module_id = MODULE_ID;
  if (type === 'simulation_interaction') request.simulation_key = 'ohm-law';
  return request;
}

describe('U-801 event validation', () => {
  it('accepts every one of the eight event types with its required fields', () => {
    for (const type of EVENT_TYPES) {
      const parsed = parseRecordEvent(validRequest(type));
      expect(parsed.ok).toBe(true);
    }
  });

  it('refuses an unknown event type and names the field', () => {
    const parsed = parseRecordEvent({ event_type: 'bogus', payload: {} });
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.fields.event_type).toBeTruthy();
  });

  it('requires simulation_key for simulation_interaction and forbids it for the other seven', () => {
    const missing = parseRecordEvent({ event_type: 'simulation_interaction', payload: {} });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.fields.simulation_key).toBeTruthy();

    for (const type of EVENT_TYPES) {
      if (type === 'simulation_interaction') continue;
      const responded = parseRecordEvent({ ...validRequest(type), simulation_key: 'ohm-law' });
      expect(responded.ok).toBe(false);
      if (!responded.ok) expect(responded.fields.simulation_key).toBeTruthy();
    }
  });

  it('requires module_id for the four module-scoped event types', () => {
    for (const type of MODULE_REQUIRED) {
      const parsed = parseRecordEvent({ event_type: type, payload: {} });
      expect(parsed.ok).toBe(false);
      if (!parsed.ok) expect(parsed.fields.module_id).toBeTruthy();
    }
  });

  it('accepts duration 0 and 86400 and refuses -1 and 86401', () => {
    for (const duration of [0, 86_400]) {
      const parsed = parseRecordEvent({
        ...validRequest('section_view'),
        duration_seconds: duration,
      });
      expect(parsed.ok).toBe(true);
    }
    for (const duration of [-1, 86_401]) {
      const parsed = parseRecordEvent({
        ...validRequest('section_view'),
        duration_seconds: duration,
      });
      expect(parsed.ok).toBe(false);
      if (!parsed.ok) expect(parsed.fields.duration_seconds).toBeTruthy();
    }
  });

  it('refuses a payload over 2 KB, nine keys, a nested object and a non-scalar array member', () => {
    const oversized = parseRecordEvent({
      ...validRequest('section_view'),
      payload: { note: 'a'.repeat(2049) },
    });
    expect(oversized.ok).toBe(false);
    if (!oversized.ok) expect(oversized.fields.payload).toBeTruthy();

    const nineKeys: Record<string, string> = {};
    for (let index = 0; index < 9; index += 1) nineKeys[`k${String(index)}`] = 'v';
    expect(parseRecordEvent({ ...validRequest('section_view'), payload: nineKeys }).ok).toBe(false);

    const nested = parseRecordEvent({
      ...validRequest('section_view'),
      payload: { detail: { nested: true } },
    });
    expect(nested.ok).toBe(false);
    if (!nested.ok) expect(nested.fields.payload).toBeTruthy();

    const arrayMember = parseRecordEvent({
      ...validRequest('section_view'),
      payload: { values: [{ nested: true }] },
    });
    expect(arrayMember.ok).toBe(false);
    if (!arrayMember.ok) expect(arrayMember.fields.payload).toBeTruthy();

    expect(
      parseRecordEvent({
        ...validRequest('section_view'),
        payload: { values: ['A', 1, true, null] },
      }).ok,
    ).toBe(true);
  });

  it('rejects a payload that is absent and any client-supplied class_id', () => {
    const absent = parseRecordEvent({ event_type: 'module_open', module_id: MODULE_ID });
    expect(absent.ok).toBe(false);
    if (!absent.ok) expect(absent.fields.payload).toBeTruthy();

    const withClass = parseRecordEvent({
      ...validRequest('module_open'),
      class_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    });
    expect(withClass.ok).toBe(false);
    if (!withClass.ok) expect(withClass.fields.class_id).toBeTruthy();
  });

  it('recordEvent refuses an invalid request before touching any port', async () => {
    const deps = throwingDeps();
    await expect(
      recordEvent(student, { event_type: 'bogus', payload: {} }, deps),
    ).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      fields: expect.objectContaining({ event_type: expect.any(String) }),
    });
  });
});

describe('U-802 class resolution', () => {
  const classA = { classId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', className: 'X A' };
  const classB = { classId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', className: 'X B' };
  const classC = { classId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', className: 'X C' };

  it('resolves the single live enrollment that teaches the module', () => {
    const classModuleIds = new Map<string, readonly string[]>([
      [classA.classId, [OTHER_MODULE_ID]],
      [classB.classId, [MODULE_ID]],
    ]);
    expect(resolveClassIdForModule(MODULE_ID, [classA, classB], classModuleIds)).toBe(
      classB.classId,
    );
  });

  it('returns null with zero matching enrollments and never guesses between two', () => {
    expect(resolveClassIdForModule(MODULE_ID, [], new Map())).toBeNull();
    const classModuleIds = new Map<string, readonly string[]>([
      [classA.classId, [MODULE_ID]],
      [classB.classId, [MODULE_ID]],
    ]);
    expect(resolveClassIdForModule(MODULE_ID, [classA, classB], classModuleIds)).toBeNull();
    expect(resolveClassIdForModule(null, [classA], classModuleIds)).toBeNull();
  });

  it('counts a removed enrollment as zero (the port returns only live enrollments)', async () => {
    const deps = makeRecordingDeps({
      getEnrollments: async () => [],
    });
    expect(await resolveEventClassId(student, MODULE_ID, deps)).toBeNull();
  });

  it('asks learning per live enrollment and picks the unique class', async () => {
    const deps = makeRecordingDeps({
      getEnrollments: async () => [classA, classB],
      listModulesForStudent: async (_actor, classId) => {
        if (classId === classA.classId) {
          return [{ moduleId: OTHER_MODULE_ID, title: 'Lain', orderIndex: 1, status: 'published' }];
        }
        return [{ moduleId: MODULE_ID, title: 'Hukum Ohm', orderIndex: 1, status: 'published' }];
      },
    });
    expect(await resolveEventClassId(student, MODULE_ID, deps)).toBe(classB.classId);
    expect(deps.calls.modules).toHaveLength(2);
  });

  it('returns null without any port call when the event carries no module', async () => {
    const deps = makeRecordingDeps({
      getEnrollments: async () => [classC],
    });
    expect(await resolveEventClassId(student, undefined, deps)).toBeNull();
    expect(deps.calls.enrollments).toHaveLength(0);
    expect(deps.calls.modules).toHaveLength(0);
  });
});

describe('event ingestion rate-limit seam', () => {
  it('refuses with RATE_LIMITED retry_after_seconds before resolving the class', async () => {
    const deps = makeRecordingDeps({
      consume: async () => ({ allowed: false, retryAfterSeconds: 12 }),
    });
    await expect(recordEvent(student, validRequest('module_open'), deps)).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      fields: { retry_after_seconds: '12' },
    });
    expect(deps.calls.rateLimit).toHaveLength(1);
    expect(deps.calls.rateLimit[0]).toMatchObject({
      request: { bucket: 'event_ingestion', limit: 60, windowSeconds: 60 },
    });
    expect(deps.calls.enrollments).toHaveLength(0);
  });

  it('refuses a non-student actor before validation or any port', async () => {
    const teacher: Actor = { ...student, role: 'teacher' };
    const deps = throwingDeps();
    await expect(
      recordEvent(teacher, { event_type: 'bogus' }, deps),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
