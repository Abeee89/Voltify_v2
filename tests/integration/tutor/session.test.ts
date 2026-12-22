/*
 * C07-01 integration coverage: I-710 (resume) with the session-row invariant it depends on.
 *
 * Self-skips when `DATABASE_URL`/`AUTH_SECRET` are absent (KI-2). `getConversation` reads through
 * the real `chat_sessions`/`chat_messages` rows, so the window, the order and the ownership scope
 * are proven against the database rather than against a fake.
 */

import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chatMessages, chatSessions } from '@/platform/db/schema';
import type { Db } from '@/platform/db/client';
import {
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

let db: Db;
let fixture: TutorFixture;
let service: typeof import('@/modules/ai-tutor/service');

function clientId(index: number): string {
  return `turn-${RUN}-${String(index).padStart(10, '0')}`;
}

beforeAll(async () => {
  const [client, loaded] = await Promise.all([
    import('@/platform/db/client'),
    import('@/modules/ai-tutor/service'),
  ]);
  db = client.db;
  service = loaded;
  fixture = await seedTutorFixture(db, RUN);
});

afterAll(async () => {
  if (!db || !fixture) return;
  await deleteTutorFixture(db, fixture);
});

suite('C07-01 tutor session integration', () => {
  it('I-710 returns the last six turns verbatim in order and never another student', async () => {
    await db.delete(chatSessions).where(eq(chatSessions.student_id, fixture.studentId));
    const deps = makeTutorDeps(db, fixture).deps;

    // Four complete turns: eight rows, so the six-turn window keeps the last six.
    for (let index = 1; index <= 4; index += 1) {
      const result = await service.askTutor(
        fixture.actors.student,
        {
          question: `Pertanyaan ${index} tentang arus?`,
          clientMessageId: clientId(index),
          moduleId: fixture.moduleId,
        },
        deps,
      );
      expect(result.ok).toBe(true);
    }

    const conversation = await service.getConversation(fixture.actors.student);
    expect(conversation.sessionId).not.toBeNull();
    expect(conversation.turns).toHaveLength(6);
    expect(conversation.turns[0]?.content).toBe('Pertanyaan 2 tentang arus?');
    expect(conversation.turns.at(-1)?.role).toBe('assistant');
    expect(conversation.turns.map((turn) => turn.role)).toEqual([
      'user',
      'assistant',
      'user',
      'assistant',
      'user',
      'assistant',
    ]);

    // A partial turn (the `Hentikan` ending) is a normal assistant row and appears verbatim.
    const sessionId = conversation.sessionId ?? '';
    await service.appendMessage(fixture.actors.student, {
      sessionId,
      content: 'Jawaban yang terpotong di tengah',
      chunkIds: ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
      promptKey: 'tutor-socratic',
      promptVersion: 1,
      clientMessageId: clientId(99),
    });

    const resumed = await service.getConversation(fixture.actors.student);
    expect(resumed.turns.at(-1)?.content).toBe('Jawaban yang terpotong di tengah');
    expect(resumed.turns.at(-1)?.chunkIds).toEqual(['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa']);

    // Another student never sees these rows.
    const other = await service.getConversation(fixture.actors.otherStudent);
    expect(other).toEqual({ sessionId: null, turns: [] });

    // A teacher is refused outright.
    await expect(service.getConversation(fixture.actors.teacher)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
  });

  it('I-710 keeps one session row per student across modules and advances last_message_at', async () => {
    const rows = await db
      .select({ id: chatSessions.id, last: chatSessions.last_message_at })
      .from(chatSessions)
      .where(eq(chatSessions.student_id, fixture.studentId));
    expect(rows).toHaveLength(1);

    const before = rows[0]?.last as Date;
    const deps = makeTutorDeps(db, fixture).deps;
    await service.askTutor(
      fixture.actors.student,
      {
        question: 'Pertanyaan lanjutan tentang rangkaian?',
        clientMessageId: clientId(50),
        moduleId: fixture.otherModuleId,
      },
      deps,
    );

    const after = await db
      .select({ id: chatSessions.id, last: chatSessions.last_message_at })
      .from(chatSessions)
      .where(eq(chatSessions.student_id, fixture.studentId));
    expect(after).toHaveLength(1);
    expect((after[0]?.last as Date).getTime()).toBeGreaterThanOrEqual(before.getTime());

    const stored = await db
      .select({ count: chatMessages.id })
      .from(chatMessages)
      .where(eq(chatMessages.session_id, after[0]?.id ?? ''));
    expect(stored.length).toBeGreaterThanOrEqual(2);
  });
});
