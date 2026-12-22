/*
 * Fake ports for the `tests/unit/tutor` suites (`IMPLEMENTATION-PLAN.md` M07 decision 6).
 *
 * Every port is an in-memory implementation that records its calls, so a unit test can assert how
 * many times the provider was asked, which chunks were retrieved, and what the quota saw. A test
 * that needs a failing port passes an override.
 */

import type { Actor } from '@/modules/identity';
import type {
  AiCorePort,
  AssessmentPort,
  LearningPort,
  ProgressPort,
  TutorDeps,
} from '@/modules/ai-tutor/ports';

export interface FakeCalls {
  readonly quota: unknown[];
  readonly retrieved: unknown[];
  readonly stream: unknown[];
  readonly recorded: unknown[];
  readonly page: unknown[];
  readonly weakTopics: unknown[];
  readonly guardedLabels: unknown[];
}

export interface FakeDeps extends TutorDeps {
  readonly calls: FakeCalls;
}

export interface FakeDepsOverrides {
  readonly openAttempt?: AssessmentPort['getOpenAttempt'];
  readonly guardedLabels?: AssessmentPort['getGuardedOptionLabels'];
  readonly checkQuota?: AiCorePort['checkQuota'];
  readonly retrieveChunks?: AiCorePort['retrieveChunks'];
  readonly streamTutorReply?: AiCorePort['streamTutorReply'];
  readonly pageContext?: LearningPort['getPageContext'];
  readonly weakTopics?: ProgressPort['getWeakTopics'];
}

const DEFAULT_PAGE = {
  classId: 'class-1',
  moduleId: '3f1c8b2e-9d4a-4c1f-8b7e-2a5d6c9e0f13',
  title: 'Hukum Ohm',
  objectives: ['Menjelaskan hubungan tegangan, arus dan hambatan'],
  sections: [{ headingPath: 'Hukum Ohm > Pengertian', text: 'Tegangan dibagi hambatan menghasilkan arus.' }],
  simulationLinked: false,
} as const;

/** The provider stream the fake yields unless a test overrides it. */
export async function* defaultStream() {
  yield { type: 'delta' as const, value: 'Arus sebanding dengan tegangan.' };
  yield { type: 'delta' as const, value: ' Bagaimana menurutmu jika hambatan naik?' };
  yield {
    type: 'usage' as const,
    value: { provider: 'stub', model: 'stub-1', inputTokens: 120, outputTokens: 24 },
  };
}

export function makeDeps(overrides: FakeDepsOverrides = {}): FakeDeps {
  const calls: FakeCalls = {
    quota: [],
    retrieved: [],
    stream: [],
    recorded: [],
    page: [],
    weakTopics: [],
    guardedLabels: [],
  };

  const assessment: AssessmentPort = {
    getOpenAttempt: overrides.openAttempt ?? (async () => null),
    getGuardedOptionLabels: async (actor, input) => {
      calls.guardedLabels.push(input);
      return overrides.guardedLabels ? overrides.guardedLabels(actor, input) : [];
    },
  };

  const aiCore: AiCorePort = {
    checkQuota: async (actor, input) => {
      calls.quota.push(input);
      return overrides.checkQuota ? overrides.checkQuota(actor, input) : { allowed: true };
    },
    retrieveChunks: async (actor, input) => {
      calls.retrieved.push(input);
      if (overrides.retrieveChunks) return overrides.retrieveChunks(actor, input);
      return [{ id: 'c1', headingPath: 'Hukum Ohm > Rumus', text: 'I = V / R.' }];
    },
    streamTutorReply: (actor, input) => {
      calls.stream.push(input);
      if (overrides.streamTutorReply) return overrides.streamTutorReply(actor, input);
      return defaultStream();
    },
    recordCall: async (_actor: Actor, input) => {
      calls.recorded.push(input);
      return undefined;
    },
  };

  const learning: LearningPort = {
    getPageContext: async (actor, input) => {
      calls.page.push(input);
      if (overrides.pageContext) return overrides.pageContext(actor, input);
      return { ok: true, value: { ...DEFAULT_PAGE } };
    },
  };

  const progress: ProgressPort = {
    getWeakTopics: async (actor, input) => {
      calls.weakTopics.push(input);
      if (overrides.weakTopics) return overrides.weakTopics(actor, input);
      return [{ tag: 'hukum-ohm', masteryPercent: 40 }];
    },
  };

  return { assessment, aiCore, learning, progress, calls };
}
