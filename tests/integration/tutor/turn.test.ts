/*
 * C07-01 integration coverage: I-703 (happy turn), I-704 (context on the stored row), I-709
 * (replay), I-714 (scope isolation) and I-715 (snapshot handoff).
 *
 * Self-skips when `DATABASE_URL`/`AUTH_SECRET` are absent (KI-2). The four ports are fakes over the
 * fixture rows, so the real writes, the real constraints and the real assembly are exercised while
 * no provider is reached.
 */

import { and, desc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chatMessages, chatSessions } from '@/platform/db/schema';
import type { Db } from '@/platform/db/client';
import {
  ANSWER,
  deleteTutorFixture,
  makeTutorDeps,
  seedTutorFixture,
  type TutorFixture,
} from './fixtures';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
  .toString(36)
  .padStart(3, '0')}`;

const CLIENT_ID = `turn-${RUN}-0000000001`;
const SECOND_ID = `turn-${RUN}-0000000002`;

let db: Db;
let fixture: TutorFixture;
let askTutor: typeof import('@/modules/ai-tutor/service').askTutor;
let getConversation: typeof import('@/modules/ai-tutor/service').getConversation;
let getTutorPanelState: typeof import('@/modules/ai-tutor/service').getTutorPanelState;
let acceptSnapshot: typeof import('@/modules/ai-tutor/snapshot').acceptSnapshot;
let simulation: typeof import('@/modules/simulation');

async function reset(): Promise<void> {
  await db.delete(chatSessions).where(eq(chatSessions.student_id, fixture.studentId));
  await db.delete(chatSessions).where(eq(chatSessions.student_id, fixture.otherStudentId));
}

beforeAll(async () => {
  const [client, service, snapshotModule, simulationModule] = await Promise.all([
    import('@/platform/db/client'),
    import('@/modules/ai-tutor/service'),
    import('@/modules/ai-tutor/snapshot'),
    import('@/modules/simulation'),
  ]);
  db = client.db;
  askTutor = service.askTutor;
  getConversation = service.getConversation;
  getTutorPanelState = service.getTutorPanelState;
  acceptSnapshot = snapshotModule.acceptSnapshot;
  simulation = simulationModule;
  fixture = await seedTutorFixture(db, RUN);
});

afterAll(async () => {
  if (!db || !fixture) return;
  await reset();
  await deleteTutorFixture(db, fixture);
});



suite('C07-01 tutor turn integration', () => {
  it('I-703 stores one pair, records exactly one call and advances last_message_at', async () => {
    await reset();
    const harness = makeTutorDeps(db, fixture);
    const result = await askTutor(
      fixture.actors.student,
      { question: 'Mengapa arus sebanding dengan tegangan?', clientMessageId: CLIENT_ID, moduleId: fixture.moduleId },
      harness.deps,
    );

    expect(result.ok).toBe(true);
    const rows = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.session_id, (await sessionOf(fixture.studentId))))
      .orderBy(chatMessages.id);
    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.role)).toEqual(['user', 'assistant']);
    expect(rows[1]?.chunk_ids.length).toBeGreaterThan(0);
    expect(rows[1]?.prompt_key).toBe('tutor-socratic');
    expect(rows[1]?.prompt_version).toBe(1);
    expect(rows[1]?.content).toBe(ANSWER);

    expect(harness.calls.recorded).toHaveLength(1);
    expect(harness.calls.recorded[0]).toMatchObject({
      feature: 'tutor',
      promptKey: 'tutor-socratic',
      promptVersion: 1,
      outcome: 'success',
    });

    const [session] = await db
      .select({ last: chatSessions.last_message_at })
      .from(chatSessions)
      .where(eq(chatSessions.student_id, fixture.studentId));
    expect(session?.last).toBeInstanceOf(Date);
  });

  it('I-704 assembles the page, the weak topics and the snapshot onto the stored turn', async () => {
    await reset();
    const harness = makeTutorDeps(db, fixture, { weakTopics: ['hukum-ohm', 'rangkaian-seri'] });
    const snapshot = acceptSnapshot(
      simulation.toSnapshot(
        'ohm-law',
        simulation.engineVersion,
        { voltage: 9, resistance: 220 },
        simulation.computeOhmLaw({ voltage: 9, resistance: 220 }),
      ),
    );
    expect(snapshot.ok).toBe(true);
    if (!snapshot.ok) return;

    const result = await askTutor(
      fixture.actors.student,
      {
        question: 'Kenapa arusnya kecil?',
        clientMessageId: CLIENT_ID,
        moduleId: fixture.moduleId,
        simulation: snapshot.value,
      },
      harness.deps,
    );
    expect(result.ok).toBe(true);

    const assembled = harness.calls.stream[0]?.context ?? '';
    expect(assembled).toContain('Judul modul:');
    expect(assembled).toContain('Kelemahan: hukum-ohm, rangkaian-seri');
    expect(assembled).toContain('Simulasi saat ini:');
    expect(harness.calls.weakTopics[0]).toMatchObject({ classId: fixture.classId });

    const [assistant] = await db
      .select({ stored: chatMessages.simulation_snapshot })
      .from(chatMessages)
      .where(and(eq(chatMessages.session_id, await sessionOf(fixture.studentId)), eq(chatMessages.role, 'assistant')))
      .orderBy(desc(chatMessages.id))
      .limit(1);
    expect(assistant?.stored).toMatchObject({ key: 'ohm-law' });

    // The weak-topic line is absent when the port returns nothing.
    await reset();
    const empty = makeTutorDeps(db, fixture);
    await askTutor(
      fixture.actors.student,
      { question: 'Apa itu arus?', clientMessageId: CLIENT_ID, moduleId: fixture.moduleId },
      empty.deps,
    );
    expect(empty.calls.stream[0]?.context ?? '').not.toContain('Kelemahan:');
  });

  it('I-709 replays a stored turn without a second write or a provider call', async () => {
    await reset();
    const first = makeTutorDeps(db, fixture);
    const initial = await askTutor(
      fixture.actors.student,
      { question: 'Apa itu hukum Ohm?', clientMessageId: CLIENT_ID, moduleId: fixture.moduleId },
      first.deps,
    );
    expect(initial.ok).toBe(true);

    const second = makeTutorDeps(db, fixture);
    const replay = await askTutor(
      fixture.actors.student,
      { question: 'Apa itu hukum Ohm?', clientMessageId: CLIENT_ID, moduleId: fixture.moduleId },
      second.deps,
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) {
      expect(replay.replayed).toBe(true);
      expect(replay.text).toBe(ANSWER);
    }
    expect(second.calls.stream).toHaveLength(0);
    expect(second.calls.recorded).toHaveLength(0);

    const rows = await db
      .select({ id: chatMessages.id })
      .from(chatMessages)
      .where(eq(chatMessages.session_id, await sessionOf(fixture.studentId)));
    expect(rows).toHaveLength(2);
  });

  it('I-714 refuses a draft module, a foreign student and never leaks another conversation', async () => {
    await reset();
    const harness = makeTutorDeps(db, fixture);
    await expect(
      askTutor(
        fixture.actors.student,
        { question: 'Apa itu arus?', clientMessageId: CLIENT_ID, moduleId: fixture.draftModuleId },
        harness.deps,
      ),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(harness.calls.stream).toHaveLength(0);

    const forbidden = makeTutorDeps(db, fixture, { pageForbidden: true });
    await expect(
      askTutor(
        fixture.actors.otherStudent,
        { question: 'Apa itu arus?', clientMessageId: CLIENT_ID, moduleId: fixture.moduleId },
        forbidden.deps,
      ),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(forbidden.calls.stream).toHaveLength(0);

    // The other student's conversation is empty even after the first student asked.
    await askTutor(
      fixture.actors.student,
      { question: 'Apa itu hambatan?', clientMessageId: SECOND_ID, moduleId: fixture.moduleId },
      makeTutorDeps(db, fixture).deps,
    );
    const other = await getConversation(fixture.actors.otherStudent);
    expect(other).toEqual({ sessionId: null, turns: [] });
  });

  it('I-715 refuses a snapshot on an unlinked module and stores it on a linked one', async () => {
    await reset();
    const snapshot = acceptSnapshot(
      simulation.toSnapshot(
        'ohm-law',
        simulation.engineVersion,
        { voltage: 12, resistance: 100 },
        simulation.computeOhmLaw({ voltage: 12, resistance: 100 }),
      ),
    );
    if (!snapshot.ok) throw new Error('fixture snapshot refused');

    // The second module carries no simulation link, so a snapshot for it is refused.
    const unlinked = makeTutorDeps(db, fixture);
    await expect(
      askTutor(
        fixture.actors.student,
        {
          question: 'Kenapa?',
          clientMessageId: CLIENT_ID,
          moduleId: fixture.otherModuleId,
          simulation: snapshot.value,
        },
        unlinked.deps,
      ),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(unlinked.calls.stream).toHaveLength(0);

    // The linked module stores it and exposes it to the panel read.
    const linked = makeTutorDeps(db, fixture);
    const result = await askTutor(
      fixture.actors.student,
      {
        question: 'Kenapa arusnya kecil?',
        clientMessageId: SECOND_ID,
        moduleId: fixture.moduleId,
        simulation: snapshot.value,
      },
      linked.deps,
    );
    expect(result.ok).toBe(true);

    const conversation = await getConversation(fixture.actors.student);
    const assistant = conversation.turns.filter((turn) => turn.role === 'assistant').at(-1);
    expect(assistant?.simulationSnapshot).toMatchObject({ key: 'ohm-law' });

    const panel = await getTutorPanelState(
      fixture.actors.student,
      { moduleId: fixture.moduleId },
      linked.deps,
    );
    expect(panel.snapshot).toMatchObject({ key: 'ohm-law' });
    expect(panel.turns).toEqual(conversation.turns);
    expect(panel.suggestions).toEqual([]);
});
});

async function sessionOf(studentId: string): Promise<string> {
  const [row] = await db
    .select({ id: chatSessions.id })
    .from(chatSessions)
    .where(eq(chatSessions.student_id, studentId))
    .limit(1);
  return row?.id ?? '';
}
