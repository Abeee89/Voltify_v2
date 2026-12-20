/*
 * AI Core pipelines (`AI-ARCHITECTURE.md` §3–§4, `IMPLEMENTATION-PLAN.md` §5 step 5).
 *
 * Both pipelines follow the frozen order:
 *
 *   quota → retrieval → prompt resolution → provider call → validation → fallback
 *
 * Dependencies are injected (`AiCoreDeps`), so the contract suite exercises the whole order on
 * the stub or a programmable provider without a database. `modules/ai-core/index.ts` binds the
 * real DB-backed guard, prompt registry, retriever and provider.
 */

import { ERROR_CATALOGUE, AppError } from '@/platform/errors/app-error';
import { ProviderError, ProviderErrorCode } from '@/platform/ai/errors';
import { estimateTokens } from '@/platform/ai/sanitizer';
import { buildFeedbackFallback, tutorRefusal } from '@/platform/ai/fallback';
import type { CallLogInput } from '@/platform/ai/call-log';
import type { QuotaDecision } from '@/platform/ai/quota';
import type { ObjectResult, Provider } from '@/platform/ai/types';
import {
  TutorStreamValidator,
  buildDelimitedBlock,
  buildNumericContext,
  feedbackOutputSchema,
  validateFeedbackOutput,
  type FeedbackOutput,
} from '@/platform/ai/validator';
import type { AiActor, PromptTemplate, RetrievedChunk } from './types';

export interface AiCoreDeps {
  readonly provider: Provider;
  readonly providerName: string;
  readonly model: string;
  readonly now: () => Date;
  readonly getPrompt: (key: string) => Promise<PromptTemplate | null>;
  readonly retrieveChunks: (
    actor: AiActor,
    options: { enrolledModuleIds: string[]; queryText: string; topic?: string },
  ) => Promise<readonly RetrievedChunk[]>;
  readonly checkQuota: (
    actor: AiActor,
    input: {
      studentId: string;
      classId: string;
      feature: 'feedback' | 'tutor';
      now: Date;
    },
  ) => Promise<QuotaDecision>;
  readonly accountTokens: (
    actor: AiActor,
    input: {
      studentId: string;
      classId: string;
      periodStart: string;
      inputTokens: number;
      outputTokens: number;
    },
  ) => Promise<void>;
  readonly recordCall: (input: CallLogInput) => Promise<void>;
}

interface Usage {
  readonly inputTokens: number;
  readonly outputTokens: number;
}

function addUsage(left: Usage, right: Usage): Usage {
  return {
    inputTokens: left.inputTokens + right.inputTokens,
    outputTokens: left.outputTokens + right.outputTokens,
  };
}

function elapsedMs(startedAt: Date, endedAt: Date): number {
  return Math.max(0, endedAt.getTime() - startedAt.getTime());
}

function materialBlock(chunks: readonly RetrievedChunk[]): string {
  if (chunks.length === 0) {
    return '';
  }
  const block = buildDelimitedBlock(
    'material',
    chunks.map((chunk) => `${chunk.headingPath} [${chunk.topicTag}]: ${chunk.content}`),
  );
  return block.ok ? block.value : '';
}

function attemptBlock(input: FeedbackPipelineInput): string {
  return `Data percobaan:\n${JSON.stringify({
    score: input.score,
    maxScore: input.maxScore ?? 100,
    perItemCorrectness: input.perItemCorrectness,
    diagnoses: input.diagnoses,
  })}`;
}

export interface FeedbackPipelineInput {
  readonly studentId: string;
  readonly classId: string;
  readonly score: number;
  readonly maxScore?: number;
  readonly perItemCorrectness: readonly boolean[];
  readonly diagnoses: readonly string[];
  readonly moduleIds: readonly string[];
  readonly weakTopics?: readonly string[];
  /** Topic tag aligned with each wrong item, when the caller has it. */
  readonly wrongItemTopics?: readonly string[];
  readonly topic?: string;
  readonly targets?: { moduleId?: string; simulationId?: string };
  readonly remedialOffer?: FeedbackOutput['remedial_offer'];
  /** Readable module/simulation ids; enables recommendation grounding. */
  readonly allowedTargetIds?: readonly string[];
}

export type FeedbackPipelineResult =
  | {
      readonly ok: true;
      readonly feedback: FeedbackOutput;
      readonly generatedWithoutAi: boolean;
      readonly promptKey: string;
      readonly promptVersion: number;
      readonly model: string;
      readonly fallbackReason?: string;
    }
  | {
      readonly ok: false;
      readonly code: 'RATE_LIMITED';
      readonly scope: 'student' | 'class';
      readonly retryAfterSeconds: number;
    };

function fallbackFrom(input: FeedbackPipelineInput): FeedbackOutput {
  const wrongIndexes = input.perItemCorrectness.flatMap((correct, index) =>
    correct ? [] : [index],
  );
  const alignedDiagnoses = input.diagnoses.length === input.perItemCorrectness.length;
  const wrongItems = wrongIndexes.map((index, wrongIndex) => ({
    topicTag:
      input.wrongItemTopics?.[wrongIndex] ??
      input.weakTopics?.[wrongIndex] ??
      input.topic ??
      'umum',
    diagnosis:
      (alignedDiagnoses ? input.diagnoses[index] : input.diagnoses[wrongIndex]) ??
      'Jawaban belum tepat.',
  }));
  return buildFeedbackFallback({
    score: input.score,
    maxScore: input.maxScore ?? 100,
    correctCount: input.perItemCorrectness.filter(Boolean).length,
    totalCount: input.perItemCorrectness.length,
    wrongItems,
    weakTopics: input.weakTopics,
    targets: input.targets,
    remedialOffer: input.remedialOffer,
  }).output;
}

function numericContext(input: FeedbackPipelineInput) {
  const alignedDiagnoses = input.diagnoses.length === input.perItemCorrectness.length;
  const wrongIndexes = input.perItemCorrectness.flatMap((correct, index) =>
    correct ? [] : [index],
  );
  return buildNumericContext({
    score: input.score,
    maxScore: input.maxScore ?? 100,
    totalCount: input.perItemCorrectness.length,
    correctCount: input.perItemCorrectness.filter(Boolean).length,
    items: input.perItemCorrectness.map((correct, index) => ({
      order: index + 1,
      correct,
      diagnosis: correct
        ? null
        : alignedDiagnoses
          ? input.diagnoses[index] ?? null
          : input.diagnoses[wrongIndexes.indexOf(index)] ?? null,
    })),
  });
}

/**
 * Generate diagnostic feedback. A provider failure after one retry, or a rejected output,
 * returns the deterministic fallback marked `generatedWithoutAi`; the provider attempt and the
 * fallback each write their own `ai_calls` row (`AI-EVALUATION-PLAN.md` §6).
 */
export async function generateFeedback(
  actor: AiActor,
  input: FeedbackPipelineInput,
  deps: AiCoreDeps,
): Promise<FeedbackPipelineResult> {
  const decision = await deps.checkQuota(actor, {
    studentId: input.studentId,
    classId: input.classId,
    feature: 'feedback',
    now: deps.now(),
  });
  if (!decision.allowed) {
    return {
      ok: false,
      code: 'RATE_LIMITED',
      scope: decision.scope,
      retryAfterSeconds: decision.retryAfterSeconds,
    };
  }

  const chunks = await deps.retrieveChunks(actor, {
    enrolledModuleIds: [...input.moduleIds],
    queryText: input.topic ?? 'umpan balik diagnosa',
    topic: input.topic,
  });

  const prompt = await deps.getPrompt('diagnostic-feedback');
  if (!prompt) {
    throw new AppError('AI_UNAVAILABLE');
  }

  const fullPromptText = [prompt.template, materialBlock(chunks), attemptBlock(input)]
    .filter((part) => part.length > 0)
    .join('\n\n');
  const shortPromptText = [prompt.template, attemptBlock(input)].join('\n\n');

  const startedAt = deps.now();
  let usage: Usage = { inputTokens: 0, outputTokens: 0 };
  let response: ObjectResult<typeof feedbackOutputSchema> | null = null;
  let lastError: ProviderError | null = null;

  for (let attempt = 0; attempt < 2 && response === null; attempt += 1) {
    try {
      const result = await deps.provider.generateObject({
        schema: feedbackOutputSchema,
        prompt: {
          key: prompt.key,
          version: prompt.version,
          text: attempt === 0 ? fullPromptText : shortPromptText,
        },
      });
      usage = addUsage(usage, {
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
      });
      response = result;
    } catch (error) {
      if (!(error instanceof ProviderError)) {
        throw error;
      }
      lastError = error;
    }
  }

  const latencyMs = elapsedMs(startedAt, deps.now());

  if (usage.inputTokens + usage.outputTokens > 0) {
    await deps.accountTokens(actor, {
      studentId: input.studentId,
      classId: input.classId,
      periodStart: decision.periodStart,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
    });
  }

  if (response === null) {
    const errorCode = lastError?.code ?? ProviderErrorCode.UNKNOWN;
    await deps.recordCall({
      feature: 'feedback',
      userId: input.studentId,
      provider: deps.providerName,
      model: deps.model,
      promptKey: prompt.key,
      promptVersion: prompt.version,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      latencyMs,
      outcome: 'provider_error',
      errorCode,
    });
    await deps.recordCall({
      feature: 'feedback',
      userId: input.studentId,
      provider: deps.providerName,
      model: deps.model,
      promptKey: prompt.key,
      promptVersion: prompt.version,
      inputTokens: 0,
      outputTokens: 0,
      latencyMs: 0,
      outcome: 'fallback',
      errorCode,
    });
    return {
      ok: true,
      feedback: fallbackFrom(input),
      generatedWithoutAi: true,
      promptKey: prompt.key,
      promptVersion: prompt.version,
      model: deps.model,
      fallbackReason: errorCode,
    };
  }

  const validation = validateFeedbackOutput(response.data, {
    numeric: numericContext(input),
    allowedDiagnoses: new Set(input.diagnoses),
    allowedTargetIds: input.allowedTargetIds
      ? new Set(input.allowedTargetIds)
      : undefined,
  });

  if (!validation.ok) {
    const errorCode = `validation_${validation.reason}`;
    await deps.recordCall({
      feature: 'feedback',
      userId: input.studentId,
      provider: deps.providerName,
      model: deps.model,
      promptKey: prompt.key,
      promptVersion: prompt.version,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      latencyMs,
      outcome: 'invalid_output',
      errorCode,
    });
    await deps.recordCall({
      feature: 'feedback',
      userId: input.studentId,
      provider: deps.providerName,
      model: deps.model,
      promptKey: prompt.key,
      promptVersion: prompt.version,
      inputTokens: 0,
      outputTokens: 0,
      latencyMs: 0,
      outcome: 'fallback',
      errorCode,
    });
    return {
      ok: true,
      feedback: fallbackFrom(input),
      generatedWithoutAi: true,
      promptKey: prompt.key,
      promptVersion: prompt.version,
      model: deps.model,
      fallbackReason: errorCode,
    };
  }

  await deps.recordCall({
    feature: 'feedback',
    userId: input.studentId,
    provider: deps.providerName,
    model: deps.model,
    promptKey: prompt.key,
    promptVersion: prompt.version,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    latencyMs,
    outcome: 'success',
  });

  return {
    ok: true,
    feedback: validation.value,
    generatedWithoutAi: false,
    promptKey: prompt.key,
    promptVersion: prompt.version,
    model: deps.model,
  };
}

export type TutorFrame =
  | { readonly type: 'chunk'; readonly value: string }
  | { readonly type: 'done'; readonly value: string }
  | {
      readonly type: 'rate_limited';
      readonly value: string;
      readonly retryAfterSeconds: number;
      readonly scope: 'student' | 'class';
    }
  | { readonly type: 'fallback'; readonly value: string };

export interface TutorPipelineInput {
  readonly studentId: string;
  readonly classId: string;
  readonly queryText: string;
  readonly moduleIds: readonly string[];
  readonly topic?: string;
  /** An open assessment switches to the guarded prompt (`AI-SAFETY-GUARDRAILS.md` §3). */
  readonly guarded?: boolean;
}

/**
 * Stream a tutor reply. A quota refusal closes before any provider call; an invalid delta stops
 * the stream and keeps the text the student already saw (`AI-ARCHITECTURE.md` §4); a provider
 * failure closes with one fallback frame (`API-SPEC.md` §8, OP-AI-04).
 */
export async function* streamTutorReply(
  actor: AiActor,
  input: TutorPipelineInput,
  deps: AiCoreDeps,
): AsyncGenerator<TutorFrame> {
  const decision = await deps.checkQuota(actor, {
    studentId: input.studentId,
    classId: input.classId,
    feature: 'tutor',
    now: deps.now(),
  });
  if (!decision.allowed) {
    yield {
      type: 'rate_limited',
      value: '',
      retryAfterSeconds: decision.retryAfterSeconds,
      scope: decision.scope,
    };
    return;
  }

  const prompt = await deps.getPrompt(
    input.guarded ? 'tutor-guarded' : 'tutor-socratic',
  );
  if (!prompt) {
    throw new AppError('AI_UNAVAILABLE');
  }

  const chunks = await deps.retrieveChunks(actor, {
    enrolledModuleIds: [...input.moduleIds],
    queryText: input.queryText,
    topic: input.topic,
  });

  if (chunks.length === 0) {
    await deps.recordCall({
      feature: 'tutor',
      userId: input.studentId,
      provider: deps.providerName,
      model: deps.model,
      promptKey: prompt.key,
      promptVersion: prompt.version,
      inputTokens: 0,
      outputTokens: 0,
      latencyMs: 0,
      outcome: 'fallback',
      errorCode: 'no_retrieval',
    });
    yield { type: 'chunk', value: tutorRefusal('no_retrieval') };
    yield { type: 'done', value: '' };
    return;
  }

  const questionBlock = `Pertanyaan siswa:\n${input.queryText}`;
  const fullPromptText = [prompt.template, materialBlock(chunks), questionBlock].join(
    '\n\n',
  );
  const shortPromptText = [prompt.template, questionBlock].join('\n\n');

  const startedAt = deps.now();
  let validator = new TutorStreamValidator();
  let completed = false;
  let invalidReason: string | null = null;
  let lastError: ProviderError | null = null;
  let yieldedAny = false;

  for (let attempt = 0; attempt < 2 && !completed && invalidReason === null; attempt += 1) {
    try {
      for await (const delta of deps.provider.streamText({
        prompt: {
          key: prompt.key,
          version: prompt.version,
          text: attempt === 0 ? fullPromptText : shortPromptText,
        },
      })) {
        if (delta.type === 'done') {
          break;
        }
        const before = validator.message.length;
        const checked = validator.push(delta.value);
        if (!checked.ok) {
          invalidReason = checked.reason;
          break;
        }
        const accepted = validator.message.slice(before);
        if (accepted.length > 0) {
          yieldedAny = true;
          yield { type: 'chunk', value: accepted };
        }
      }
      if (invalidReason === null) {
        completed = true;
      }
    } catch (error) {
      if (!(error instanceof ProviderError)) {
        throw error;
      }
      lastError = error;
      if (yieldedAny) {
        break;
      }
      // Nothing reached the student: retry once with the shorter context.
      validator = new TutorStreamValidator();
    }
  }

  const latencyMs = elapsedMs(startedAt, deps.now());
  const inputTokens = estimateTokens(fullPromptText);
  const outputTokens = estimateTokens(validator.message);

  if (invalidReason !== null) {
    if (inputTokens + outputTokens > 0) {
      await deps.accountTokens(actor, {
        studentId: input.studentId,
        classId: input.classId,
        periodStart: decision.periodStart,
        inputTokens,
        outputTokens,
      });
    }
    await deps.recordCall({
      feature: 'tutor',
      userId: input.studentId,
      provider: deps.providerName,
      model: deps.model,
      promptKey: prompt.key,
      promptVersion: prompt.version,
      inputTokens,
      outputTokens,
      latencyMs,
      outcome: 'invalid_output',
      errorCode: `validation_${invalidReason}`,
    });
    yield { type: 'done', value: '' };
    return;
  }

  if (!completed) {
    const errorCode = lastError?.code ?? ProviderErrorCode.UNKNOWN;
    await deps.recordCall({
      feature: 'tutor',
      userId: input.studentId,
      provider: deps.providerName,
      model: deps.model,
      promptKey: prompt.key,
      promptVersion: prompt.version,
      inputTokens: 0,
      outputTokens: 0,
      latencyMs,
      outcome: 'provider_error',
      errorCode,
    });
    await deps.recordCall({
      feature: 'tutor',
      userId: input.studentId,
      provider: deps.providerName,
      model: deps.model,
      promptKey: prompt.key,
      promptVersion: prompt.version,
      inputTokens: 0,
      outputTokens: 0,
      latencyMs: 0,
      outcome: 'fallback',
      errorCode,
    });
    yield { type: 'fallback', value: ERROR_CATALOGUE.AI_UNAVAILABLE.message };
    return;
  }

  const finalized = validator.finalize();
  if (!finalized.ok) {
    if (inputTokens + outputTokens > 0) {
      await deps.accountTokens(actor, {
        studentId: input.studentId,
        classId: input.classId,
        periodStart: decision.periodStart,
        inputTokens,
        outputTokens,
      });
    }
    await deps.recordCall({
      feature: 'tutor',
      userId: input.studentId,
      provider: deps.providerName,
      model: deps.model,
      promptKey: prompt.key,
      promptVersion: prompt.version,
      inputTokens,
      outputTokens,
      latencyMs,
      outcome: 'invalid_output',
      errorCode: `validation_${finalized.reason}`,
    });
    yield { type: 'done', value: '' };
    return;
  }

  if (inputTokens + outputTokens > 0) {
    await deps.accountTokens(actor, {
      studentId: input.studentId,
      classId: input.classId,
      periodStart: decision.periodStart,
      inputTokens,
      outputTokens,
    });
  }
  await deps.recordCall({
    feature: 'tutor',
    userId: input.studentId,
    provider: deps.providerName,
    model: deps.model,
    promptKey: prompt.key,
    promptVersion: prompt.version,
    inputTokens,
    outputTokens,
    latencyMs,
    outcome: 'success',
  });
  yield { type: 'done', value: '' };
}