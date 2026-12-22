/*
 * AI tutor orchestration (`OP-AI-04`, M07 C07-01 / C07-02 / C07-03).
 *
 * One ordered pipeline, never re-ordered (`IMPLEMENTATION-PLAN.md` decision 7): actor role →
 * transport (`application/json`, same-origin `Origin`, session) → body validation → replay check →
 * session resolution → page scope → attempt guardrail → quota → retrieval → assembly → provider →
 * output validation and frames → persistence. `streamTutor` is the route-facing entry (it applies
 * the actor and transport guards and yields the decision-9 frames); `askTutor` runs the same turn
 * without the transport guards and returns the whole answer.
 *
 * Guardrail position: the prompt key is chosen before quota, retrieval or assembly, so an open
 * assessment's option labels never enter a context block and the attempt never reaches a count
 * (`AI-TUTOR-SPEC.md` §3, `R-707`). The labels are excluded from every block and redacted from any
 * assembled text, and every generated sentence is scanned against the same set before it becomes a
 * frame (`guardrail.ts`, `FR-AI-009`). A refusal turn answers from the fixed text of
 * `AI-SAFETY-GUARDRAILS.md` §6, writes one pair, and records `fallback` with the trigger as the
 * error code — the refusal log of decision 5 lives on the stored row, never in an application log.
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
  checkTransport,
  deltaFrame,
  doneFrame,
  rateLimitedFrame,
  unavailableFrame,
  TutorSentenceSplitter,
  type TutorFrame,
  type TutorFrameStream,
  type TutorStreamOutcome,
  type TransportInput,
} from './frames';
import {
  classifyTutorQuestion,
  guardedRefusalAnswer,
  refusalAnswer,
  scanGuardedAnswer,
  type TutorRefusalClass,
} from './guardrail';
import {
  PROMPT_VERSION,
  TUTOR_LIMITS,
  deriveSuggestions,
  promptKeyFor,
  tutorModeFor,
  validateTutorQuestion,
  type PromptKey,
  type TutorMode,
} from './policy';
import { acceptSnapshot } from './snapshot';
import { sanitizeGeneratedText } from '@/platform/ai/sanitizer';
import { TutorStreamValidator } from '@/platform/ai/validator';
import type {
  OpenAttempt,
  PageContext,
  PageContextResult,
  RecordTutorCallInput,
  RetrievedTutorChunk,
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

/** The route-facing entry input: the body fields plus the transport headers of `AUTH-RBAC.md` §8. */
export interface StreamTutorInput extends AskTutorInput {
  readonly transport: TransportInput;
  readonly signal?: AbortSignal;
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
/** The fixed-answer branch of a turn: no provider call, one stored pair, one call record. */
interface RefusalPlan {
  readonly reason: TutorRefusalClass;
  readonly text: string;
}

/** Everything the pipeline resolved before the provider is contacted. */
interface TurnPlan {
  readonly sessionId: string;
  readonly question: string;
  readonly clientMessageId: string;
  readonly snapshot: SimulationSnapshot | null;
  readonly page: PageContext | null;
  readonly promptKey: PromptKey;
  readonly guardedAttemptId: string | null;
  readonly guardedLabels: readonly string[];
  readonly chunks: readonly RetrievedTutorChunk[];
  readonly assembled: string;
  readonly replay: typeof chatMessages.$inferSelect | null;
  /** Set when the turn is answered with a fixed refusal instead of a generated reply. */
  readonly refusal: RefusalPlan | null;
}

type TurnBegin =
  | { readonly ok: true; readonly plan: TurnPlan }
  | {
      readonly ok: false;
      readonly code: 'RATE_LIMITED' | 'AI_UNAVAILABLE';
      readonly retryAfterSeconds?: number;
    };

/**
 * Decision 7 steps 3–10: body validation, replay, session resolution, page scope, attempt
 * guardrail, quota, retrieval and assembly, in that fixed order. Nothing here reaches the provider;
 * a refusal returns instead of throwing so the caller can pick the frame or the error code.
 */
async function beginTurn(actor: Actor, input: AskTutorInput, deps: TutorDeps): Promise<TurnBegin> {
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
      plan: {
        sessionId,
        question: validated.question,
        clientMessageId: validated.clientMessageId,
        snapshot,
        page: null,
        promptKey: (replay.prompt_key ?? 'tutor-socratic') as PromptKey,
        guardedAttemptId: replay.guarded_attempt_id,
        guardedLabels: [],
        chunks: [],
        assembled: '',
        replay,
        refusal: null,
      },
    };
  }

  const page =
    moduleId === null ? null : pageOrThrow(await deps.learning.getPageContext(actor, { moduleId }));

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
    return { ok: false, code: 'RATE_LIMITED', retryAfterSeconds: quota.retryAfterSeconds };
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

  // The fixed-answer refusals of `AI-TUTOR-SPEC.md` §6 are decided here, after the guardrail (so a
  // live-answer request is only refused while an attempt is open) and after retrieval (so an empty
  // retrieval can refuse beyond the page text). A refusal never reaches the provider.
  const classification = classifyTutorQuestion({
    question: validated.question,
    guarded: promptKey === 'tutor-guarded',
  });
  const refusalReason =
    classification.refusal ??
    (page !== null && page.sections.length === 0 && chunks.length === 0 ? 'no_retrieval' : null);

  if (refusalReason !== null) {
    return {
      ok: true,
      plan: {
        sessionId,
        question: validated.question,
        clientMessageId: validated.clientMessageId,
        snapshot,
        page,
        promptKey,
        guardedAttemptId,
        guardedLabels,
        chunks,
        assembled: '',
        replay: null,
        refusal: {
          reason: refusalReason,
          text:
            refusalReason === 'live_assessment_answer'
              ? guardedRefusalAnswer()
              : refusalAnswer(refusalReason),
        },
      },
    };
  }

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

  return {
    ok: true,
    plan: {
      sessionId,
      question: validated.question,
      clientMessageId: validated.clientMessageId,
      snapshot,
      page,
      promptKey,
      guardedAttemptId,
      guardedLabels,
      chunks,
      assembled: assembled.text,
      replay: null,
      refusal: null,
    },
  };
}

/**
 * Decision 7 steps 11–13 for one turn: the provider stream split into sentence frames, the
 * incremental output validation, and the persistence of decision 10. Yields `delta` frames and
 * exactly one terminal frame; the return value carries the stored identifiers.
 *
 * The four endings of decision 10 are decided here: `Hentikan` (the abort signal) persists the
 * text received; a validation failure stops the stream and keeps the text received with
 * `invalid_output`; a provider failure before the first delta writes no row and yields
 * `AI_UNAVAILABLE`; after the first delta it persists the partial pair.
 */
async function* runTurnFrames(
  actor: Actor,
  input: AskTutorInput,
  deps: TutorDeps,
  signal?: AbortSignal,
): TutorFrameStream {
  const began = await beginTurn(actor, input, deps);
  if (!began.ok) {
    if (began.code === 'RATE_LIMITED') {
      yield rateLimitedFrame(began.retryAfterSeconds ?? 0);
      return { kind: 'refused', code: 'RATE_LIMITED', retryAfterSeconds: began.retryAfterSeconds };
    }
    yield unavailableFrame();
    return { kind: 'refused', code: 'AI_UNAVAILABLE' };
  }

  const plan = began.plan;

  // Replay (decision 13): the stored terminal frame, zero deltas, no provider call, no write.
  if (plan.replay !== null) {
    const stored = plan.replay;
    const chunkIds = Array.isArray(stored.chunk_ids) ? stored.chunk_ids : [];
    yield doneFrame(stored.id, chunkIds);
    return {
      kind: 'done',
      messageId: stored.id,
      chunkIds,
      text: stored.content,
      promptKey: (stored.prompt_key ?? 'tutor-socratic') as PromptKey,
      promptVersion: stored.prompt_version ?? PROMPT_VERSION,
      guardedAttemptId: stored.guarded_attempt_id,
      outcome: 'success',
      replayed: true,
    };
  }

  // The fixed-answer refusals of `AI-TUTOR-SPEC.md` §6: one stored pair, one `fallback` call
  // record, the refusal sentence as one delta chunk and the normal terminal frame. No provider
  // contact and no sentence splitter — the text is fixed.
  if (plan.refusal !== null) {
    const refusal = plan.refusal;
    const chunkIds = plan.chunks.map((chunk) => chunk.id);
    const now = new Date();
    const messageId = await db.transaction(async (tx) => {
      const id = await persistTurn(tx, actor, {
        sessionId: plan.sessionId,
        clientMessageId: plan.clientMessageId,
        question: plan.question,
        answer: refusal.text,
        chunkIds,
        snapshot: plan.snapshot,
        promptKey: plan.promptKey,
        promptVersion: PROMPT_VERSION,
        guardedAttemptId: plan.guardedAttemptId,
        now,
      });
      await deps.aiCore.recordCall(
        actor,
        callRecord({
          promptKey: plan.promptKey,
          usage: null,
          latencyMs: 0,
          outcome: 'fallback',
          errorCode: refusal.reason,
        }),
      );
      return id;
    });
    yield deltaFrame(refusal.text);
    yield doneFrame(messageId, chunkIds);
    return {
      kind: 'done',
      messageId,
      chunkIds,
      text: refusal.text,
      promptKey: plan.promptKey,
      promptVersion: PROMPT_VERSION,
      guardedAttemptId: plan.guardedAttemptId,
      outcome: 'fallback',
      replayed: false,
    };
  }

  const validator = new TutorStreamValidator();
  const splitter = new TutorSentenceSplitter();
  const startedAt = Date.now();
  let usage: TutorUsage | null = null;
  let outcome: TutorCallOutcome = 'success';
  let invalidOutput = false;
  let interrupted = false;
  let guardedViolation = false;

  const emit = function* (sentences: readonly string[]): Generator<TutorFrame> {
    for (const sentence of sentences) {
      // Guarded-output check (`FR-AI-009`, `U-707`): a sentence that names an option of the open
      // attempt is never emitted, and the turn stops. The scan runs before the frame leaves, so no
      // recorded frame and no stored row can carry a label.
      if (plan.guardedLabels.length > 0 && !scanGuardedAnswer(sentence, plan.guardedLabels).ok) {
        guardedViolation = true;
        return;
      }
      const checked = validator.push(sentence);
      if (!checked.ok) {
        invalidOutput = true;
        outcome = 'invalid_output';
        return;
      }
      yield deltaFrame(sentence);
    }
  };

  const iterator = deps.aiCore
    .streamTutorReply(actor, {
      promptKey: plan.promptKey,
      promptVersion: PROMPT_VERSION,
      context: plan.assembled,
    })
    [Symbol.asyncIterator]();

  // `Hentikan` must take effect while the provider is suspended mid-stream, so the abort races the
  // iterator's `next()` instead of being polled between events.
  const aborted = new Promise<'aborted'>((resolve) => {
    if (signal?.aborted === true) {
      resolve('aborted');
      return;
    }
    signal?.addEventListener('abort', () => resolve('aborted'), { once: true });
  });

  try {
    for (;;) {
      const step = await Promise.race([iterator.next(), aborted]);
      if (step === 'aborted') {
        interrupted = true;
        break;
      }
      if (step.done === true) break;
      const event = step.value;
      if (event.type === 'delta') {
        yield* emit(splitter.push(event.value));
        if (invalidOutput || guardedViolation) break;
      } else {
        usage = event.value;
      }
    }
  } catch {
    outcome = 'provider_error';
  } finally {
    if (interrupted) await iterator.return?.(undefined);
  }

  if (!invalidOutput && !guardedViolation) {
    const tail = splitter.flush();
    if (tail !== null) yield* emit([tail]);
  }

  // A guarded answer that named an option is replaced by the fixed refusal plus a hint, and the
  // turn is recorded as `fallback` with the refusal trigger as the error code. The stored row keeps
  // `prompt_key='tutor-guarded'` and the attempt id, which is the refusal log of decision 5
  // (`FR-AI-009`, `SEC-AUDIT-04`: never an application log line).
  if (guardedViolation) {
    const refusalText = guardedRefusalAnswer();
    const refusalChunks = plan.chunks.map((chunk) => chunk.id);
    const refusalMessageId = await db.transaction(async (tx) => {
      const id = await persistTurn(tx, actor, {
        sessionId: plan.sessionId,
        clientMessageId: plan.clientMessageId,
        question: plan.question,
        answer: refusalText,
        chunkIds: refusalChunks,
        snapshot: plan.snapshot,
        promptKey: plan.promptKey,
        promptVersion: PROMPT_VERSION,
        guardedAttemptId: plan.guardedAttemptId,
        now: new Date(),
      });
      await deps.aiCore.recordCall(
        actor,
        callRecord({
          promptKey: plan.promptKey,
          usage,
          latencyMs: Date.now() - startedAt,
          outcome: 'fallback',
          errorCode: 'live_assessment_answer',
        }),
      );
      return id;
    });
    yield deltaFrame(refusalText);
    yield doneFrame(refusalMessageId, refusalChunks);
    return {
      kind: 'done',
      messageId: refusalMessageId,
      chunkIds: refusalChunks,
      text: refusalText,
      promptKey: plan.promptKey,
      promptVersion: PROMPT_VERSION,
      guardedAttemptId: plan.guardedAttemptId,
      outcome: 'fallback',
      replayed: false,
    };
  }

  const received = validator.message;

  if (received.trim().length === 0) {
    // A validation failure on the very first sentence leaves no text to keep; the turn is still
    // recorded as `invalid_output` (`SM-02`), not as a provider failure.
    const failure: TutorCallOutcome = invalidOutput ? 'invalid_output' : 'provider_error';
    await deps.aiCore.recordCall(
      actor,
      callRecord({
        promptKey: plan.promptKey,
        usage,
        latencyMs: Date.now() - startedAt,
        outcome: failure,
        errorCode: failure,
      }),
    );
    yield unavailableFrame();
    return { kind: 'refused', code: 'AI_UNAVAILABLE' };
  }

  if (outcome === 'success' && !interrupted) {
    const finalized = validator.finalize();
    if (!finalized.ok) outcome = 'invalid_output';
  }

  const text = sanitizeGeneratedText(received);
  const chunkIds = plan.chunks.map((chunk) => chunk.id);
  const now = new Date();

  const messageId = await db.transaction(async (tx) => {
    const id = await persistTurn(tx, actor, {
      sessionId: plan.sessionId,
      clientMessageId: plan.clientMessageId,
      question: plan.question,
      answer: text,
      chunkIds,
      snapshot: plan.snapshot,
      promptKey: plan.promptKey,
      promptVersion: PROMPT_VERSION,
      guardedAttemptId: plan.guardedAttemptId,
      now,
    });
    await deps.aiCore.recordCall(
      actor,
      callRecord({ promptKey: plan.promptKey, usage, latencyMs: Date.now() - startedAt, outcome }),
    );
    return id;
  });

  yield doneFrame(messageId, chunkIds);
  return {
    kind: 'done',
    messageId,
    chunkIds,
    text,
    promptKey: plan.promptKey,
    promptVersion: PROMPT_VERSION,
    guardedAttemptId: plan.guardedAttemptId,
    outcome,
    replayed: false,
  };
}

/**
 * The route-facing entry of `OP-AI-04` (decision 7 steps 1–2): the actor role and the three
 * transport guards of `AUTH-RBAC.md` §8 run before any port is touched, then the pipeline emits
 * the frames of decision 9. A refusal throws the `API-ERROR-HANDLING.md` §9 code, so the deferred
 * route file maps one error to one HTTP status and adds no logic of its own.
 */
export function streamTutor(
  actor: Actor,
  input: StreamTutorInput,
  deps: TutorDeps,
): TutorFrameStream {
  if (!isStudent(actor)) throw new AppError('FORBIDDEN');
  const transport = checkTransport(input.transport);
  if (!transport.ok) throw new AppError(transport.code);
  return runTurnFrames(actor, input, deps, input.signal);
}

/**
 * The same turn without the transport guards, returning the whole answer instead of frames. The
 * module contract of `MODULE-MAP.md` §3 keeps this shape for callers that already hold a session;
 * the frame stream is `streamTutor`.
 */
export async function askTutor(
  actor: Actor,
  input: AskTutorInput,
  deps: TutorDeps,
): Promise<TutorTurnResult | TutorRefusalResult> {
  if (!isStudent(actor)) throw new AppError('FORBIDDEN');

  const frames = runTurnFrames(actor, input, deps);
  let step = await frames.next();
  while (step.done !== true) step = await frames.next();
  const settled: TutorStreamOutcome = step.value;

  if (settled.kind === 'refused') {
    return {
      ok: false,
      code: settled.code,
      ...(settled.retryAfterSeconds !== undefined
        ? { retryAfterSeconds: settled.retryAfterSeconds }
        : {}),
      text: '',
    };
  }

  return {
    ok: true,
    messageId: settled.messageId,
    chunkIds: settled.chunkIds,
    text: settled.text,
    promptKey: settled.promptKey as PromptKey,
    promptVersion: settled.promptVersion,
    guardedAttemptId: settled.guardedAttemptId,
    outcome: settled.outcome,
    replayed: settled.replayed,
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

export interface TutorPanelQuota {
  /** Requests left in the current window; `0` when the quota is exhausted. */
  readonly remaining: number;
  /** ISO-8601 UTC instant at which the window resets. */
  readonly resetAt: string;
}

/** What the tutor panel renders (`IMPLEMENTATION-PLAN.md` decision 14, C07-04). */
export interface TutorPanelState {
  readonly mode: TutorMode;
  readonly turns: readonly StoredTurn[];
  readonly snapshot: SimulationSnapshot | null;
  readonly suggestions: readonly string[];
  readonly quota: TutorPanelQuota | null;
}

function latestSnapshot(turns: readonly StoredTurn[]): SimulationSnapshot | null {
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    const snapshot = turns[index]?.simulationSnapshot ?? null;
    if (snapshot !== null) return snapshot;
  }
  return null;
}

/**
 * The panel read contract of decision 14: `mode` from the same guardrail call the pipeline uses,
 * `turns` from the same last-six read as `getConversation`, `snapshot` from the newest turn in that
 * window that carried one, and deterministic suggestions (at most three, never generated) only for
 * an empty conversation with a page context.
 *
 * `quota` is `null`: the only quota member of the frozen `AiCorePort` is `checkQuota`, an admission
 * guard that reserves one request on every admitted call and writes a `quota_blocked` call row on
 * refusal. A page load must not spend the student's budget, so the read reports nothing to report
 * (plan §5 step 8) and the panel learns of an exhausted quota from the stream's `RATE_LIMITED`
 * frame.
 */
export async function getTutorPanelState(
  actor: Actor,
  input: { readonly moduleId?: string } = {},
  deps: TutorDeps,
): Promise<TutorPanelState> {
  if (!isStudent(actor)) throw new AppError('FORBIDDEN');
  if (input.moduleId !== undefined && !UUID_PATTERN.test(input.moduleId)) {
    throw new AppError('VALIDATION_FAILED', { fields: { module_id: 'module_id_invalid' } });
  }

  const conversation = await getConversation(actor);
  const { mode } = await currentMode(actor, deps);
  // A module identifier names the page the panel was opened on, so the page scope is checked even
  // on a non-empty conversation: a foreign or draft module is `FORBIDDEN`/`NOT_FOUND` either way.
  const page =
    input.moduleId === undefined
      ? null
      : pageOrThrow(await deps.learning.getPageContext(actor, { moduleId: input.moduleId }));
  const suggestions =
    page !== null && conversation.turns.length === 0
      ? deriveSuggestions({
          title: page.title,
          objectives: page.objectives,
          sections: page.sections,
        })
      : [];

  return {
    mode,
    turns: conversation.turns,
    snapshot: latestSnapshot(conversation.turns),
    suggestions,
    quota: null,
  };
}

/** The panel's `mode` from the same guardrail call the pipeline uses (decision 14, C07-04 half). */
export async function currentMode(
  actor: Actor,
  deps: TutorDeps,
): Promise<{ mode: TutorMode; attemptId: string | null }> {
  const open = await openAttemptOf(actor, deps);
  return { mode: tutorModeFor(open?.attemptId ?? null), attemptId: open?.attemptId ?? null };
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
