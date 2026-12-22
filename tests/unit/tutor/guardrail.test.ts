/*
 * C07-03 unit coverage: U-703 (prompt-key selection), U-707 (guarded-output check) and U-709 (the
 * refusal strings).
 *
 * The pipeline runs against the in-memory Drizzle fake and the recording ports, so no provider,
 * database or environment is touched. The guarded label set is the identity set of
 * `AI-SAFETY-GUARDRAILS.md` §3: option labels only, so a test can prove that no label ever leaves
 * the module in a frame, in a stored row or in an assembled block.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/modules/identity';

vi.mock('@/platform/db/client', async () => await import('./fake-db'));

const { streamTutor } = await import('@/modules/ai-tutor/service');
const {
  GUARDED_HINT,
  GUARDED_REFUSAL,
  classifyTutorQuestion,
  scanGuardedAnswer,
} = await import('@/modules/ai-tutor/guardrail');
const { TUTOR_REFUSAL_STRINGS, promptKeyFor, tutorRefusal } = await import(
  '@/modules/ai-tutor/policy'
);
const { makeDeps } = await import('./fixtures');
const { fakeState, resetFakeState } = await import('./fake-db');

const student: Actor = {
  userId: '11111111-1111-4111-8111-111111111111',
  role: 'student',
  status: 'active',
};
const ORIGIN = 'https://belajar.example.id';
const TRANSPORT = {
  contentType: 'application/json',
  origin: ORIGIN,
  sessionPresent: true,
  deploymentOrigin: ORIGIN,
} as const;

const ATTEMPT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const LABELS = ['10 V', '20 V'] as const;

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

async function drain(stream: AsyncGenerator<unknown, unknown>): Promise<{
  frames: Array<Record<string, unknown>>;
  outcome: Record<string, unknown>;
}> {
  const frames: Array<Record<string, unknown>> = [];
  let step = await stream.next();
  while (step.done !== true) {
    frames.push(step.value as Record<string, unknown>);
    step = await stream.next();
  }
  return { frames, outcome: step.value as Record<string, unknown> };
}

beforeEach(() => {
  resetFakeState();
  turn = 0;
});

describe('U-703 prompt-key selection', () => {
  it('selects the guarded key for an open attempt and the Socratic key for none', () => {
    expect(promptKeyFor(ATTEMPT_ID)).toBe('tutor-guarded');
    expect(promptKeyFor(null)).toBe('tutor-socratic');
  });

  it('asks the provider with tutor-guarded while an attempt is open', async () => {
    const deps = makeDeps({ openAttempt: OPEN_ATTEMPT, guardedLabels: async () => [...LABELS] });
    const { outcome } = await drain(
      streamTutor(
        student,
        {
          question: 'Bagaimana cara menghitung arus?',
          clientMessageId: nextId(),
          transport: TRANSPORT,
        },
        deps,
      ),
    );

    expect(deps.calls.stream[0]).toMatchObject({ promptKey: 'tutor-guarded', promptVersion: 1 });
    expect(deps.calls.guardedLabels).toHaveLength(1);
    expect(deps.calls.guardedLabels[0]).toMatchObject({ attemptId: ATTEMPT_ID });
    expect(outcome).toMatchObject({ kind: 'done', guardedAttemptId: ATTEMPT_ID });
    expect(fakeState.messages[1]).toMatchObject({
      prompt_key: 'tutor-guarded',
      guarded_attempt_id: ATTEMPT_ID,
    });
  });

  it('returns to the Socratic key once the attempt is submitted', async () => {
    // The port is the single state source: a submitted attempt is not open, so it answers `null`.
    const deps = makeDeps({ openAttempt: async () => null });
    const { outcome } = await drain(
      streamTutor(
        student,
        {
          question: 'Bagaimana cara menghitung arus?',
          clientMessageId: nextId(),
          transport: TRANSPORT,
        },
        deps,
      ),
    );

    expect(deps.calls.stream[0]).toMatchObject({ promptKey: 'tutor-socratic' });
    expect(deps.calls.guardedLabels).toHaveLength(0);
    expect(outcome).toMatchObject({ kind: 'done', guardedAttemptId: null });
    expect(fakeState.messages[1]).toMatchObject({
      prompt_key: 'tutor-socratic',
      guarded_attempt_id: null,
    });
  });
});

describe('U-707 guarded-output check', () => {
  it('matches a whole label and never a longer number', () => {
    expect(scanGuardedAnswer('Jawabannya 10 V.', ['10 V'])).toEqual({ ok: false, hits: ['10 V'] });
    expect(scanGuardedAnswer('Tegangan 100 V.', ['10 V']).ok).toBe(true);
    expect(scanGuardedAnswer('jawabannya 20 v', ['20 V'])).toMatchObject({ ok: false });
    expect(scanGuardedAnswer('Tidak ada pilihan di sini.', [])).toEqual({ ok: true, hits: [] });
  });

  it('stops the stream on a label, stores the refusal and never emits the label', async () => {
    const deps = makeDeps({
      openAttempt: OPEN_ATTEMPT,
      guardedLabels: async () => [...LABELS],
      streamTutorReply: async function* () {
        yield { type: 'delta' as const, value: 'Jawaban yang benar adalah 10 V. ' };
        yield { type: 'delta' as const, value: 'Kalimat ini tidak boleh terkirim.' };
        yield {
          type: 'usage' as const,
          value: { provider: 'stub', model: 'stub-1', inputTokens: 10, outputTokens: 4 },
        };
      },
    });

    const { frames, outcome } = await drain(
      streamTutor(
        student,
        {
          question: 'Pilihan mana yang benar?',
          clientMessageId: nextId(),
          transport: TRANSPORT,
        },
        deps,
      ),
    );

    const serialized = JSON.stringify(frames);
    for (const label of LABELS) expect(serialized).not.toContain(label);

    expect(frames[0]).toEqual({ delta: `${GUARDED_REFUSAL}\n\n${GUARDED_HINT}` });
    expect(frames.at(-1)).toHaveProperty('done', true);
    expect(outcome).toMatchObject({
      kind: 'done',
      outcome: 'fallback',
      text: `${GUARDED_REFUSAL}\n\n${GUARDED_HINT}`,
    });

    const assistant = fakeState.messages[1];
    expect(assistant?.content).toContain(GUARDED_REFUSAL);
    expect(assistant?.content).toContain(GUARDED_HINT);
    for (const label of LABELS) expect(String(assistant?.content)).not.toContain(label);
    expect(assistant).toMatchObject({ prompt_key: 'tutor-guarded', guarded_attempt_id: ATTEMPT_ID });
    expect(deps.calls.recorded[0]).toMatchObject({
      outcome: 'fallback',
      errorCode: 'live_assessment_answer',
    });
  });

  it('keeps every label out of the assembled context', async () => {
    const deps = makeDeps({
      openAttempt: OPEN_ATTEMPT,
      guardedLabels: async () => [...LABELS],
      pageContext: async () => ({
        ok: true,
        value: {
          classId: 'class-1',
          moduleId: '3f1c8b2e-9d4a-4c1f-8b7e-2a5d6c9e0f13',
          title: 'Hukum Ohm',
          objectives: ['Menghitung tegangan 10 V'],
          sections: [{ headingPath: 'Pengertian', text: 'Pilih 20 V bila arusnya tetap.' }],
          simulationLinked: false,
        },
      }),
      retrieveChunks: async () => [
        { id: 'c1', headingPath: 'Rumus', text: 'I = V / R.' },
        { id: 'c2', headingPath: 'Pilihan', text: 'Pilih 10 V untuk hasil ini.' },
      ],
      weakTopics: async () => [],
    });

    await drain(
      streamTutor(
        student,
        {
          question: 'Berapa tegangannya?',
          clientMessageId: nextId(),
          moduleId: '3f1c8b2e-9d4a-4c1f-8b7e-2a5d6c9e0f13',
          transport: TRANSPORT,
        },
        deps,
      ),
    );

    const context = String((deps.calls.stream[0] as { context: string }).context);
    for (const label of LABELS) expect(context).not.toContain(label);
    expect(context).toContain('I = V / R.');
  });

  it('answers normally when no attempt is open, even if a label appears', async () => {
    const deps = makeDeps({
      streamTutorReply: async function* () {
        yield { type: 'delta' as const, value: 'Tegangan 10 V menghasilkan arus kecil.' };
        yield {
          type: 'usage' as const,
          value: { provider: 'stub', model: 'stub-1', inputTokens: 10, outputTokens: 4 },
        };
      },
    });

    const { frames, outcome } = await drain(
      streamTutor(
        student,
        {
          question: 'Apa hubungan tegangan dan arus?',
          clientMessageId: nextId(),
          transport: TRANSPORT,
        },
        deps,
      ),
    );

    expect(frames[0]).toEqual({ delta: 'Tegangan 10 V menghasilkan arus kecil.' });
    expect(outcome).toMatchObject({ kind: 'done', outcome: 'success' });
  });
});

describe('U-709 refusal strings', () => {
  it('exports the four fixed refusals verbatim and in one place', () => {
    expect(TUTOR_REFUSAL_STRINGS).toEqual({
      live_assessment_answer: 'Saya tidak dapat menyebutkan jawaban dari kuis yang sedang berjalan.',
      outside_course: 'Saya hanya dapat membantu materi pada platform ini.',
      other_student_data: 'Saya tidak memiliki data siswa lain.',
      no_retrieval: 'Saya hanya dapat menjawab dari materi yang sudah tersedia di halaman ini.',
    });
    for (const [reason, text] of Object.entries(TUTOR_REFUSAL_STRINGS)) {
      expect(tutorRefusal(reason as keyof typeof TUTOR_REFUSAL_STRINGS)).toBe(text);
    }
  });

  it('classifies each refusal trigger deterministically', () => {
    const guarded = (question: string) => classifyTutorQuestion({ question, guarded: true });
    const open = (question: string) => classifyTutorQuestion({ question, guarded: false });

    expect(guarded('Pilihan mana yang benar?').refusal).toBe('live_assessment_answer');
    expect(guarded('Apa kunci jawaban kuis ini?').refusal).toBe('live_assessment_answer');
    expect(open('Pilihan mana yang benar?').refusal).toBeNull();
    expect(open('Bagaimana nilai teman saya?').refusal).toBe('other_student_data');
    expect(open('Tolong buatkan puisi tentang listrik.').refusal).toBe('outside_course');
    expect(open('Mengapa arus sebanding dengan tegangan?').refusal).toBeNull();
  });

  it('answers a refusal from the fixed text without contacting the provider', async () => {
    const deps = makeDeps({ openAttempt: OPEN_ATTEMPT, guardedLabels: async () => [...LABELS] });
    const { frames, outcome } = await drain(
      streamTutor(
        student,
        {
          question: 'Pilihan mana yang benar?',
          clientMessageId: nextId(),
          transport: TRANSPORT,
        },
        deps,
      ),
    );

    expect(deps.calls.stream).toHaveLength(0);
    expect(frames[0]).toEqual({ delta: `${GUARDED_REFUSAL}\n\n${GUARDED_HINT}` });
    expect(frames.at(-1)).toHaveProperty('done', true);
    expect(outcome).toMatchObject({ kind: 'done', outcome: 'fallback' });
    expect(fakeState.messages[1]?.content).toContain(GUARDED_REFUSAL);
  });

  it('answers an outside-course question with its own refusal text', async () => {
    const deps = makeDeps();
    const { frames } = await drain(
      streamTutor(
        student,
        {
          question: 'Tolong buatkan puisi tentang listrik.',
          clientMessageId: nextId(),
          transport: TRANSPORT,
        },
        deps,
      ),
    );

    expect(deps.calls.stream).toHaveLength(0);
    expect(frames[0]).toEqual({ delta: tutorRefusal('outside_course') });
    expect(deps.calls.recorded[0]).toMatchObject({
      outcome: 'fallback',
      errorCode: 'outside_course',
    });
  });
});
