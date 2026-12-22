/*
 * AI tutor orchestration (`OP-AI-04`, M07 C07-01 / T07-001, T07-005, T07-006).
 *
 * One ordered pipeline, never re-ordered (`IMPLEMENTATION-PLAN.md` decision 7): actor role →
 * body validation → replay check → session resolution → page scope → attempt guardrail → quota →
 * retrieval → assembly → provider → persistence. The transport guards and the frame emission are
 * C07-02's; this file produces the turn result and the stored rows they build on.
 *
 * Guardrail position: the prompt key is chosen before quota, retrieval or assembly, so an open
 * assessment's option labels never enter a context block and the attempt never reaches a count
 * (`AI-TUTOR-SPEC.md` §3, `R-707`). The labels are excluded from every block and redacted from
 * any assembled text.
 */

import 'server-only';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '@/platform/db/client';
import { chatMessages, chatSessions } from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';
import type { Actor } from '@/modules/identity';
import type { SimulationSnapshot } from '@/modules/simulation';
import { assembleContext, type HistoryTurn } from './context';
import {
  PROMPT_VERSION,
  TUTOR_LIMITS,
  promptKeyFor,
  validateTutorQuestion,
  type PromptKey,
} from './policy';
import { acceptSnapshot } from './snapshot';
import type {
  OpenAttempt,
  PageContext,
  PageContextResult,
  RecordTutorCallInput,
  TutorCallOutcome,
  TutorDeps,
  TutorTransaction,
  TutorUsage,
} from './ports';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** The instruction block of the two prompt keys; the provider template carries the full role. */
const INSTRUCTION = [
  'Anda adalah tutor Dasar Listrik untuk siswa kelas X SMK.',
  'Jawab dalam bahasa Indonesia, singkat dan setara kelas X, dengan satu pertanyaan lanjutan.',
  'Gunakan hanya materi pada blok <material> dan halaman yang diberikan.',
  'Jangan mengarang rumus, standar, atau referensi kurikulum.',
].join('\n');

const GUARDED_INSTRUCTION = [
  'Anda adalah tutor Dasar Listrik untuk siswa kelas X SMK.',
  'Asesmen sedang berjalan: jelaskan konsep dan berikan petunjuk saja.',
  'Jangan menyebut pilihan jawaban, kunci, atau menyatakan jawaban benar.',
  'Jawab dalam bahasa Indonesia, singkat dan setara kelas X.',
].join('\n');

export interface AskTutorInput {
  readonly question: string;
  readonly clientMessageId: string;
  readonly moduleId?: string;
  readonly simulation?: unknown;
}

export interface TutorTurnResult {
  readonly ok: true;
  readonly messageId: number;
  readonly chunkIds: readonly string[];
  readonly text: string;
  readonly promptKey: PromptKey;
  readonly promptVersion: number;
  readonly guardedAttemptId: string | null;
  readonly outcome: TutorCallOutcome;
  /** `true` when the stored assistant row was replayed instead of a new provider call. */
  readonly replayed: boolean;
}

export interface TutorRefusalResult {
  readonly ok: false;
  readonly code: 'RATE_LIMITED' | 'AI_UNAVAILABLE' | 'VALIDATION_FAILED' | 'FORBIDDEN';
  readonly retryAfterSeconds?: number;
  readonly text: string;
}

export interface StoredTurn {
  readonly id: number;
  readonly role: 'user' | 'assistant';
  readonly content: string;
  readonly chunkIds: readonly string[];
  readonly simulationSnapshot: SimulationSnapshot | null;
  readonly promptKey: string | null;
  readonly promptVersion: number | null;
  readonly createdAt: Date;
}

export interface TutorConversation {
  readonly sessionId: string | null;
  readonly turns: readonly StoredTurn[];
}

function isStudent(actor: Actor): boolean {
  return actor.role === 'student' && actor.status === 'active';
}

function toStoredTurn(row: typeof chatMessages.$inferSelect): StoredTurn {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    chunkIds: Array.isArray(row.chunk_ids) ? row.chunk_ids : [],
    simulationSnapshot: (row.simulation_snapshot as SimulationSnapshot | null) ?? null,
    promptKey: row.prompt_key,
    promptVersion: row.prompt_version,
    createdAt: row.created_at,
  };
}

/**
 * The student's single `chat_sessions` row. The unique key makes a concurrent first turn safe: the
 * loser of the insert race re-reads the winner's row.
 */
async function resolveSession(actor: Actor, moduleId: string | null): Promise<string> {
  const [existing] = await db
    .select({ id: chatSessions.id })
    .from(chatSessions)
    .where(eq(chatSessions.student_id, actor.userId))
    .limit(1);
  if (existing !== undefined) return existing.id;

  const [created] = await db
    .insert(chatSessions)
    .values({ student_id: actor.userId, module_id: moduleId })
    .onConflictDoNothing({ target: chatSessions.student_id })
    .returning({ id: chatSessions.id });
  if (created !== undefined) return created.id;

  const [reread] = await db
    .select({ id: chatSessions.id })
    .from(chatSessions)
    .where(eq(chatSessions.student_id, actor.userId))
    .limit(1);
  if (reread === undefined) throw new AppError('INTERNAL');
  return reread.id;
}

/** The stored assistant row of a replayed `(session_id, client_message_id)` pair, if any. */
async function findReplay(
  sessionId: string,
  clientMessageId: string,
): Promise<typeof chatMessages.$inferSelect | null> {
  const [row] = await db
    .select()
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.session_id, sessionId),
        eq(chatMessages.client_message_id, clientMessageId),
        eq(chatMessages.role, 'assistant'),
      ),
    )
    .limit(1);
  return row ?? null;
}

function guardrailInstruction(promptKey: PromptKey): string {
  return promptKey === 'tutor-guarded' ? GUARDED_INSTRUCTION : INSTRUCTION;
}

function snapshotInput(raw: unknown): SimulationSnapshot | null {
  if (raw === undefined || raw === null) return null;
  const accepted = acceptSnapshot(raw);
  if (!accepted.ok) {
    throw new AppError('VALIDATION_FAILED', { fields: { simulation: accepted.reason } });
  }
  return accepted.value;
}

function pageOrThrow(result: PageContextResult): PageContext {
  if (result.ok) return result.value;
  throw new AppError(result.code === 'FORBIDDEN' ? 'FORBIDDEN' : 'NOT_FOUND');
}

async function openAttemptOf(actor: Actor, deps: TutorDeps): Promise<OpenAttempt | null> {
  return deps.assessment.getOpenAttempt(actor);
}

/**
 * One persisted turn: the user row, the assistant row and exactly one call record, inside one
 * transaction, with `last_message_at` advanced once (`IMPLEMENTATION-PLAN.md` decision 10).
 */
async function persistTurn(
  tx: TutorTransaction,
  actor: Actor,
  input: {
    readonly sessionId: string;
    readonly clientMessageId: string;
    readonly question: string;
    readonly answer: string;
    readonly chunkIds: readonly string[];
    readonly snapshot: SimulationSnapshot | null;
    readonly promptKey: string;
    readonly promptVersion: number;
    readonly guardedAttemptId: string | null;
    readonly now: Date;
  },
): Promise<number> {
  await tx.insert(chatMessages).values({
    session_id: input.sessionId,
    role: 'user',
    content: input.question,
    client_message_id: input.clientMessageId,
  });

  const [assistant] = await tx
    .insert(chatMessages)
    .values({
      session_id: input.sessionId,
      role: 'assistant',
      content: input.answer,
      chunk_ids: [...input.chunkIds],
      simulation_snapshot: input.snapshot,
      prompt_key: input.promptKey,
      prompt_version: input.promptVersion,
      client_message_id: input.clientMessageId,
      guarded_attempt_id: input.guardedAttemptId,
    })
    .returning({ id: chatMessages.id });

  if (assistant === undefined) throw new AppError('INTERNAL');

  await tx
    .update(chatSessions)
    .set({ last_message_at: input.now })
    .where(eq(chatSessions.id, input.sessionId));

  return assistant.id;
}

function callRecord(input: {
  readonly promptKey: string;
  readonly usage: TutorUsage | null;
  readonly latencyMs: number;
  readonly outcome: TutorCallOutcome;
  readonly errorCode?: string;
}): RecordTutorCallInput {
  return {
    feature: 'tutor',
    promptKey: input.promptKey,
    promptVersion: PROMPT_VERSION,
    provider: input.usage?.provider ?? 'stub',
    model: input.usage?.model ?? 'stub',
    inputTokens: input.usage?.inputTokens ?? 0,
    outputTokens: input.usage?.outputTokens ?? 0,
    latencyMs: input.latencyMs,
    outcome: input.outcome,
    ...(input.errorCode !== undefined ? { errorCode: input.errorCode } : {}),
  };
}

/**
 * The whole turn of decision 7 up to persistence, returning the stored answer. A quota refusal
 * records `quota_blocked` and writes no `chat_messages` row; a provider failure before the first
 * delta records `provider_error` and writes no row; after the first delta the partial pair is
 * stored (`AI-TUTOR-SPEC.md` §4).
 */
export async function askTutor(
  actor: Actor,
  input: AskTutorInput,
  deps: TutorDeps,
): Promise<TutorTurnResult | TutorRefusalResult> {
  if (!isStudent(actor)) throw new AppError('FORBIDDEN');

  const validated = validateTutorQuestion({
    question: input.question,
    clientMessageId: input.clientMessageId,
    moduleId: input.moduleId,
  });
  if (!validated.ok) {
    throw new AppError('VALIDATION_FAILED', { fields: { question: validated.reason } });
  }

  const snapshot = snapshotInput(input.simulation);
  const moduleId = input.moduleId ?? null;
  const sessionId = await resolveSession(actor, moduleId);

  const replay = await findReplay(sessionId, validated.clientMessageId);
  if (replay !== null) {
    return {
      ok: true,
      messageId: replay.id,
      chunkIds: Array.isArray(replay.chunk_ids) ? replay.chunk_ids : [],
      text: replay.content,
      promptKey: (replay.prompt_key ?? 'tutor-socratic') as PromptKey,
      promptVersion: replay.prompt_version ?? PROMPT_VERSION,
      guardedAttemptId: replay.guarded_attempt_id,
      outcome: 'success',
      replayed: true,
    };
  }

  const page = moduleId === null ? null : pageOrThrow(await deps.learning.getPageContext(actor, { moduleId }));

  // A snapshot is only accepted from a page that links a simulation (plan §5 step 4): the link is
  // read through `LearningPort`, never by querying a foreign table.
  if (snapshot !== null && (page === null || !page.simulationLinked)) {
    throw new AppError('FORBIDDEN');
  }
  // Guardrail before quota, retrieval and assembly (decision 7).
  const openAttempt = await openAttemptOf(actor, deps);
  const promptKey = promptKeyFor(openAttempt?.attemptId ?? null);
  const guardedAttemptId = promptKey === 'tutor-guarded' ? (openAttempt?.attemptId ?? null) : null;
  const guardedLabels =
    promptKey === 'tutor-guarded' && guardedAttemptId !== null
      ? await deps.assessment.getGuardedOptionLabels(actor, { attemptId: guardedAttemptId })
      : [];

  const classId = page?.classId ?? openAttempt?.classId ?? '';
  const quota = await deps.aiCore.checkQuota(actor, {
    studentId: actor.userId,
    classId,
    feature: 'tutor',
  });
  if (!quota.allowed) {
    await deps.aiCore.recordCall(
      actor,
      callRecord({ promptKey, usage: null, latencyMs: 0, outcome: 'quota_blocked' }),
    );
    return {
      ok: false,
      code: 'RATE_LIMITED',
      retryAfterSeconds: quota.retryAfterSeconds,
      text: '',
    };
  }

  const weakTopics =
    page === null
      ? []
      : (await deps.progress.getWeakTopics(actor, { studentId: actor.userId, classId: page.classId }))
          .map((topic) => topic.tag);

  const chunks =
    page === null
      ? []
      : await deps.aiCore.retrieveChunks(actor, {
          moduleId: page.moduleId,
          topicTags: weakTopics,
          query: validated.question,
        });

  const history = await loadHistory(sessionId);
  const assembled = assembleContext({
    instruction: guardrailInstruction(promptKey),
    page:
      page === null
        ? null
        : { title: page.title, objectives: page.objectives, sections: page.sections },
    snapshot,
    weakTopics,
    chunks: chunks.map((chunk) => ({
      id: chunk.id,
      headingPath: chunk.headingPath,
      text: chunk.text,
    })),
    history,
    question: validated.question,
    guardedLabels,
  });

  const startedAt = Date.now();
  let answer = '';
  let usage: TutorUsage | null = null;
  let outcome: TutorCallOutcome = 'success';

  try {
    for await (const event of deps.aiCore.streamTutorReply(actor, {
      promptKey,
      promptVersion: PROMPT_VERSION,
      context: assembled.text,
    })) {
      if (event.type === 'delta') answer += event.value;
      else usage = event.value;
    }
  } catch {
    outcome = 'provider_error';
  }

  if (answer.trim().length === 0) {
    await deps.aiCore.recordCall(
      actor,
      callRecord({
        promptKey,
        usage,
        latencyMs: Date.now() - startedAt,
        outcome: 'provider_error',
        errorCode: 'provider_error',
      }),
    );
    return { ok: false, code: 'AI_UNAVAILABLE', text: '' };
  }

  const chunkIds = chunks.map((chunk) => chunk.id);
  const now = new Date();

  const messageId = await db.transaction(async (tx) => {
    const id = await persistTurn(tx, actor, {
      sessionId,
      clientMessageId: validated.clientMessageId,
      question: validated.question,
      answer,
      chunkIds,
      snapshot,
      promptKey,
      promptVersion: PROMPT_VERSION,
      guardedAttemptId,
      now,
    });
    await deps.aiCore.recordCall(
      actor,
      callRecord({ promptKey, usage, latencyMs: Date.now() - startedAt, outcome }),
    );
    return id;
  });

  return {
    ok: true,
    messageId,
    chunkIds,
    text: answer,
    promptKey,
    promptVersion: PROMPT_VERSION,
    guardedAttemptId,
    outcome,
    replayed: false,
  };
}

const TURN_WINDOW = TUTOR_LIMITS.historyTurns * 2;

async function loadHistory(sessionId: string): Promise<HistoryTurn[]> {
  const rows = await db
    .select({ role: chatMessages.role, content: chatMessages.content })
    .from(chatMessages)
    .where(eq(chatMessages.session_id, sessionId))
    .orderBy(desc(chatMessages.id))
    .limit(TURN_WINDOW);
  return rows
    .reverse()
    .map((row) => ({ role: row.role, content: row.content }));
}

/**
 * The last six turns of the caller's conversation, oldest first (`FR-AI-007`). Another student's
 * turns are unreachable: the read is scoped by the session row's `student_id`.
 */
export async function getConversation(
  actor: Actor,
  input: { readonly moduleId?: string } = {},
): Promise<TutorConversation> {
  if (!isStudent(actor)) throw new AppError('FORBIDDEN');
  const [session] = await db
    .select({ id: chatSessions.id })
    .from(chatSessions)
    .where(eq(chatSessions.student_id, actor.userId))
    .limit(1);
  if (session === undefined) return { sessionId: null, turns: [] };

  const rows = await db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.session_id, session.id))
    .orderBy(desc(chatMessages.id))
    .limit(TURN_WINDOW);

  const turns = rows.reverse().map(toStoredTurn);

  if (input.moduleId !== undefined && !UUID_PATTERN.test(input.moduleId)) {
    throw new AppError('VALIDATION_FAILED', { fields: { module_id: 'module_id_invalid' } });
  }

  return { sessionId: session.id, turns };
}

export interface AppendMessageInput {
  readonly sessionId: string;
  readonly content: string;
  readonly chunkIds?: readonly string[];
  readonly promptKey?: string;
  readonly promptVersion?: number;
  readonly clientMessageId?: string;
  readonly guardedAttemptId?: string | null;
}

/**
 * The only writer of a partial turn (`Hentikan`, `AI-TUTOR-SPEC.md` §4): the text received so far
 * with the chunk ids already retrieved, never a second assistant row for the same pair.
 */
export async function appendMessage(
  actor: Actor,
  input: AppendMessageInput,
  tx: TutorTransaction | null = null,
): Promise<StoredTurn> {
  if (!isStudent(actor)) throw new AppError('FORBIDDEN');
  if (input.content.trim().length === 0) {
    throw new AppError('VALIDATION_FAILED', { fields: { content: 'question_required' } });
  }

  const [session] = await db
    .select({ id: chatSessions.id, studentId: chatSessions.student_id })
    .from(chatSessions)
    .where(eq(chatSessions.id, input.sessionId))
    .limit(1);
  if (session === undefined || session.studentId !== actor.userId) {
    throw new AppError('NOT_FOUND');
  }

  const writer = tx ?? db;
  const [row] = await writer
    .insert(chatMessages)
    .values({
      session_id: session.id,
      role: 'assistant',
      content: input.content,
      chunk_ids: [...(input.chunkIds ?? [])],
      prompt_key: input.promptKey ?? null,
      prompt_version: input.promptVersion ?? null,
      client_message_id: input.clientMessageId ?? null,
      guarded_attempt_id: input.guardedAttemptId ?? null,
    })
    .returning();

  if (row === undefined) throw new AppError('INTERNAL');
  await writer
    .update(chatSessions)
    .set({ last_message_at: sql`now()` })
    .where(eq(chatSessions.id, session.id));
  return toStoredTurn(row);
}

/** The panel's `mode` from the same guardrail call the pipeline uses (decision 14, C07-04 half). */
export async function currentMode(
  actor: Actor,
  deps: TutorDeps,
): Promise<{ mode: 'socratic' | 'guarded'; attemptId: string | null }> {
  const open = await openAttemptOf(actor, deps);
  return { mode: open === null ? 'socratic' : 'guarded', attemptId: open?.attemptId ?? null };
}

/** Ascending read helper kept for the session tests: the stored rows of one session, oldest first. */
export async function listSessionMessages(sessionId: string): Promise<StoredTurn[]> {
  const rows = await db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.session_id, sessionId))
    .orderBy(asc(chatMessages.id));
  return rows.map(toStoredTurn);
}
