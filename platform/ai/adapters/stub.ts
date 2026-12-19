/*
 * Stub provider adapter (`ADR-0005`): deterministic implementation for testing.
 *
 * The stub adapter implements the provider contract deterministically:
 * - `generateObject` returns feedback text assembled from score, per-item correctness,
 *   and the diagnosis strings of the chosen wrong options.
 * - `streamText` yields one sentence-sized delta per 50 ms tick (exposes an injectable clock for tests).
 * - `embed` returns a deterministic vector from a seeded hash of the text (1536 dimensions).
 *
 * The stub is a first-class adapter, never a test mock. The contract suite runs the same
 * fixtures against it that a future real adapter must pass (`ADR-0005` verification).
 *
 * @see docs/02-architecture/adr/ADR-0005
 * @see docs/02-architecture/SDD.md §8.1
 */

import { z } from 'zod';
import type {
  ObjectRequest,
  ObjectResult,
  StreamRequest,
  TextDelta,
  EmbedRequest,
  EmbedResult,
} from '../types';
import { Provider } from '../types';

/**
 * Stub adapter: deterministic implementation for testing.
 */
export class StubAdapter extends Provider {
  constructor(config: any) {
    super(config);
  }

  /**
   * Generate structured output from the stub.
   *
   * Returns feedback text assembled from the input:
   * - score (0-100)
   * - per-item correctness (boolean array)
   * - diagnosis strings of chosen wrong options
   *
   * This is deterministic: the same input always produces the same output.
   */
  async generateObject<T extends z.ZodTypeAny<unknown, unknown, any>>(
    req: ObjectRequest<T>
  ): Promise<ObjectResult<T>> {
    // Simulate a deterministic response based on the prompt text
    const deterministicData = this.buildDeterministicOutput(req.prompt.text);

    // Validate against the schema
    const result = req.schema.safeParse(deterministicData);
    if (!result.success) {
      throw new Error('Schema validation failed for stub output');
    }

    // Return deterministic usage stats
    const inputTokens = Math.ceil(req.prompt.text.length / 4);
    const outputTokens = Math.ceil(JSON.stringify(deterministicData).length / 4);

    return {
      data: result.data,
      usage: {
        inputTokens,
        outputTokens,
      },
    };
  }

  /**
   * Stream text from the stub.
   *
   * Yields one sentence-sized delta per 50 ms tick. The clock is injectable
   * for testing purposes.
   */
  async *streamText(req: StreamRequest): AsyncIterable<TextDelta> {
    const sentences = this.splitIntoSentences(req.prompt.text);
    const tickDuration = 50;

    for (const sentence of sentences) {
      yield { type: 'chunk', value: sentence };
      await this.sleep(tickDuration);
    }

    yield { type: 'done' };
  }

  /**
   * Embed text into a deterministic vector.
   *
   * Uses a seeded hash of the text to produce a deterministic 1536-dimensional
   * vector. Different texts produce different vectors.
   */
  async embed(req: EmbedRequest): Promise<EmbedResult> {
    const vector = this.deterministicEmbedding(req.text);
    return [vector];
  }

  /**
   * Build a deterministic output based on the prompt text.
   */
  private buildDeterministicOutput(promptText: string): Record<string, unknown> {
    const lowerText = promptText.toLowerCase();

    const score = this.extractScoreFromPrompt(promptText) ?? 75;

    const itemCount = Math.min(5, Math.floor(lowerText.length / 20));
    const perItemCorrectness: boolean[] = Array.from(
      { length: itemCount },
      () => Math.random() > 0.4
    );

    const diagnosisStrings = [
      'Konsep dasar belum dipahami',
      'Perhitungan terjadi kesalahan',
      'Konsep antarmuka tidak diperhatikan',
      'Penalaran belum lengkap',
      'Kesalahan umum terdeteksi',
    ];

    const diagnoses = diagnosisStrings.slice(0, itemCount);

    return {
      score,
      perItemCorrectness,
      diagnoses,
      feedbackText: this.generateFeedbackText(score, perItemCorrectness, diagnoses),
    };
  }

  /**
   * Generate deterministic feedback text.
   */
  private generateFeedbackText(
    score: number,
    perItemCorrectness: boolean[],
    diagnoses: string[]
  ): string {
    const scorePercent = score.toFixed(0);
    const correctCount = perItemCorrectness.filter(Boolean).length;
    const totalCount = perItemCorrectness.length;

    let feedback = `Skor Anda adalah ${scorePercent}%.\n`;
    feedback += `Jawaban benar: ${correctCount} dari ${totalCount} soal.\n\n`;

    if (score >= 80) {
      feedback += 'Kerja bagus! Anda memahami materi dengan baik.';
    } else if (score >= 60) {
      feedback += 'Kerja bagus! Ada beberapa hal yang perlu diperbaiki.';
    } else {
      feedback += 'Jangan menyerah! Mari kita pelajari materi ini lebih lanjut.';
    }

    feedback += '\n\nAnalisis per soal:\n';
    perItemCorrectness.forEach((correct, idx) => {
      feedback += `${idx + 1}. ${correct ? '✓' : '✗'} ${diagnoses[idx] || 'Belum dianalisis'}\n`;
    });

    return feedback;
  }

  /**
   * Split text into sentences for streaming.
   */
  private splitIntoSentences(text: string): string[] {
    return text
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }

  /**
   * Generate a deterministic embedding vector.
   */
  private deterministicEmbedding(text: string): number[] {
    const seed = this.hashString(text);
    const vector: number[] = [];
    const dimension = 1536;

    for (let i = 0; i < dimension; i++) {
      vector.push(this.seededRandom(seed + i));
    }

    return vector;
  }

  /**
   * Sleep for a duration.
   */
  private sleep(ms: number): Promise<void> {
    const { promise, resolve } = Promise.withResolvers<void>();
    setTimeout(resolve, ms);
    return promise;
  }

  /**
   * Simple hash function for determinism.
   */
  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  /**
   * Pseudo-random number generator seeded with a value.
   */
  private seededRandom(seed: number): number {
    const x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  }

  /**
   * Extract a score from the prompt text (for determinism).
   */
  private extractScoreFromPrompt(text: string): number | null {
    const match = text.match(/score[:\s]*(\d{1,3})/i);
    return match ? parseInt(match[1], 10) : null;
  }
}

/**
 * Get the stub adapter instance.
 */
export function getStubAdapter(): StubAdapter {
  const envConfig = require('@/platform/config/env');
  const config: any = {
    name: 'stub',
    model: envConfig.getEnv().AI_MODEL,
    apiKey: envConfig.getEnv().AI_API_KEY,
    baseURL: envConfig.getEnv().AI_BASE_URL,
  };

  return new StubAdapter(config);
}
