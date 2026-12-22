/*
 * C07-04 unit coverage: U-712 (panel state read).
 *
 * The in-memory Drizzle fake stands in for `@/platform/db/client`; the four ports are the recording
 * fakes of `fixtures.ts`. The panel read is asserted against the pipeline's own outputs: the mode
 * equals `currentMode`, the turns equal the last-six window of `getConversation`, the snapshot is
 * the one stored on the assistant row, and the suggestions are the deterministic page-grounded
 * list offered only while the conversation is empty.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/modules/identity';

vi.mock('@/platform/db/client', async () => await import('./fake-db'));

import {
  askTutor,
  currentMode,
  getConversation,
  getTutorPanelState,
} from '@/modules/ai-tutor/service';
import { acceptSnapshot } from '@/modules/ai-tutor/snapshot';
import { TUTOR_LIMITS, deriveSuggestions } from '@/modules/ai-tutor/policy';
import { fakeState, resetFakeState } from './fake-db';
import { makeDeps } from './fixtures';

const student: Actor = {
  userId: '11111111-1111-4111-8111-111111111111',
  role: 'student',
  status: 'active',
};
const MODULE_ID = '3f1c8b2e-9d4a-4c1f-8b7e-2a5d6c9e0f13';
const ATTEMPT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OPEN_ATTEMPT = async () => ({
  attemptId: ATTEMPT_ID,
  assessmentId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  classId: 'class-1',
});

let turn = 0;
function nextId(): string {
  turn += 1;
  return `turn-${String(turn).padStart(16, '0')}`;
}

beforeEach(() => {
  resetFakeState();
  turn = 0;
});

describe('U-712 panel state', () => {
  it('offers at most three deterministic page-grounded suggestions on an empty conversation', async () => {
    const deps = makeDeps();
    const first = await getTutorPanelState(student, { moduleId: MODULE_ID }, deps);
    const second = await getTutorPanelState(student, { moduleId: MODULE_ID }, deps);

    expect(first.turns).toEqual([]);
    expect(first.snapshot).toBeNull();
    expect(first.suggestions.length).toBeGreaterThan(0);
    expect(first.suggestions.length).toBeLessThanOrEqual(TUTOR_LIMITS.suggestionsMax);
    expect(second.suggestions).toEqual(first.suggestions);

    expect(first.suggestions).toEqual(
      deriveSuggestions({
        title: 'Hukum Ohm',
        objectives: ['Menjelaskan hubungan tegangan, arus dan hambatan'],
        sections: [{ headingPath: 'Hukum Ohm > Pengertian' }],
      }),
    );
    expect(first.suggestions).toEqual([
      'Bantu saya memahami: Menjelaskan hubungan tegangan, arus dan hambatan',
      'Jelaskan bagian Pengertian',
      'Apa inti materi Hukum Ohm?',
    ]);
  });

  it('returns no suggestions without a module id and never reads a page', async () => {
    const deps = makeDeps();
    const state = await getTutorPanelState(student, {}, deps);
    expect(state.suggestions).toEqual([]);
    expect(deps.calls.page).toHaveLength(0);
  });

  it('drops the suggestions once the conversation has a stored turn', async () => {
    const deps = makeDeps();
    await askTutor(student, { question: 'Apa itu hukum Ohm?', clientMessageId: nextId() }, deps);

    const state = await getTutorPanelState(student, { moduleId: MODULE_ID }, deps);
    expect(state.turns).toHaveLength(2);
    expect(state.suggestions).toEqual([]);
  });

  it('reports the same mode as the guardrail state source', async () => {
    const socratic = makeDeps();
    const socraticState = await getTutorPanelState(student, {}, socratic);
    expect(socraticState.mode).toBe('socratic');
    expect(socraticState.mode).toBe((await currentMode(student, socratic)).mode);

    const guarded = makeDeps({ openAttempt: OPEN_ATTEMPT });
    const guardedState = await getTutorPanelState(student, {}, guarded);
    expect(guardedState.mode).toBe('guarded');
    expect(guardedState.mode).toBe((await currentMode(student, guarded)).mode);
  });

  it('returns the last six turns in order, equal to the conversation read', async () => {
    const deps = makeDeps();
    for (let index = 1; index <= 7; index += 1) {
      await askTutor(
        student,
        { question: `Pertanyaan ${index}?`, clientMessageId: nextId() },
        deps,
      );
    }

    const state = await getTutorPanelState(student, {}, deps);
    const conversation = await getConversation(student);
    expect(fakeState.messages).toHaveLength(14);
    expect(state.turns).toHaveLength(TUTOR_LIMITS.historyTurns * 2);
    expect(state.turns).toEqual(conversation.turns);
    expect(state.turns[0]?.content).toBe('Pertanyaan 2?');
    expect(state.turns.at(-1)?.content).toBe(conversation.turns.at(-1)?.content);
    expect(state.turns.at(-1)?.role).toBe('assistant');
  });

  it('exposes the snapshot only when a turn in the window carried one', async () => {
    const plain = await getTutorPanelState(student, {}, makeDeps());
    expect(plain.snapshot).toBeNull();

    const deps = makeDeps({
      pageContext: async () => ({
        ok: true,
        value: {
          classId: 'class-1',
          moduleId: MODULE_ID,
          title: 'Hukum Ohm',
          objectives: ['Menjelaskan hubungan tegangan, arus dan hambatan'],
          sections: [{ headingPath: 'Hukum Ohm > Pengertian', text: 'V = I x R.' }],
          simulationLinked: true,
        },
      }),
    });
    const accepted = acceptSnapshot({ key: 'ohm-law', params: { voltage: 9 }, result: { current: 0.04 } });
    if (!accepted.ok) throw new Error('fixture snapshot refused');

    const asked = await askTutor(
      student,
      {
        question: 'Kenapa arusnya 0,04 A?',
        clientMessageId: nextId(),
        moduleId: MODULE_ID,
        simulation: accepted.value,
      },
      deps,
    );
    expect(asked.ok).toBe(true);

    const state = await getTutorPanelState(student, { moduleId: MODULE_ID }, deps);
    expect(state.snapshot).toEqual(accepted.value);
    const assistant = state.turns.filter((item) => item.role === 'assistant').at(-1);
    expect(assistant?.simulationSnapshot).toEqual(accepted.value);
  });

  it('never spends quota on a panel read', async () => {
    const deps = makeDeps();
    const state = await getTutorPanelState(student, { moduleId: MODULE_ID }, deps);
    expect(state.quota).toBeNull();
    expect(deps.calls.quota).toHaveLength(0);
    expect(deps.calls.stream).toHaveLength(0);
  });

  it('refuses a non-student actor and a malformed module id', async () => {
    const teacher: Actor = {
      userId: '33333333-3333-4333-8333-333333333333',
      role: 'teacher',
      status: 'active',
    };
    await expect(getTutorPanelState(teacher, {}, makeDeps())).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });

    await expect(
      getTutorPanelState(student, { moduleId: 'not-a-uuid' }, makeDeps()),
    ).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      fields: { module_id: 'module_id_invalid' },
    });
  });

  it('passes a foreign or draft module refusal through from the page scope', async () => {
    const forbidden = makeDeps({
      pageContext: async () => ({ ok: false, code: 'FORBIDDEN' }),
    });
    await expect(
      getTutorPanelState(student, { moduleId: MODULE_ID }, forbidden),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    const missing = makeDeps({
      pageContext: async () => ({ ok: false, code: 'NOT_FOUND' }),
    });
    await expect(getTutorPanelState(student, { moduleId: MODULE_ID }, missing)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});
