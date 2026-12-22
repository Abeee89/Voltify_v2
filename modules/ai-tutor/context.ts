/*
 * Tutor context assembly (`FR-AI-007`, `FR-AI-008`, M07 C07-01 / T07-001 assembly half,
 * `IMPLEMENTATION-PLAN.md` decision 11).
 *
 * One fixed block order — instruction → page context → chunks → history → question — with the
 * numeric caps of `AI-ARCHITECTURE.md` §6. Retrieved and conversational text is inserted as
 * delimited data (`<material>`, `<riwayat>`), and a chunk that carries a delimiter token is escaped
 * (`PROMPT-ENGINEERING.md` §7, `AI-SAFETY-GUARDRAILS.md` §2).
 *
 * When the sum exceeds the budget, chunks are dropped first and then history; the instruction, the
 * page content and the question are never dropped. In guarded mode every option label of the open
 * assessment is redacted out of the assembled text, so no label can reach the provider
 * (`AI-SAFETY-GUARDRAILS.md` §3 rule 4).
 *
 * Pure module: no database, environment, provider or React import.
 */

import { estimateTokens } from '@/platform/ai/sanitizer';
import { buildDelimitedBlock } from '@/platform/ai/validator';
import type { SimulationSnapshot } from '@/modules/simulation';
import type { PageSection, RetrievedTutorChunk } from './ports';
import { CONTEXT_CAPS, TUTOR_LIMITS } from './policy';

export interface HistoryTurn {
  readonly role: 'user' | 'assistant';
  readonly content: string;
}

export interface PageBlockInput {
  readonly title: string;
  readonly objectives: readonly string[];
  readonly sections: readonly PageSection[];
}

export interface AssemblyInput {
  readonly instruction: string;
  readonly page: PageBlockInput | null;
  readonly snapshot: SimulationSnapshot | null;
  readonly weakTopics: readonly string[];
  readonly chunks: readonly RetrievedTutorChunk[];
  /** Oldest first; the caller may pass more than six turns and the window is applied here. */
  readonly history: readonly HistoryTurn[];
  readonly question: string;
  /** Option labels of an open assessment; empty outside guarded mode. */
  readonly guardedLabels: readonly string[];
}

export type BlockName = 'instruction' | 'page' | 'chunks' | 'history' | 'question';

/** The frozen order; `U-704` asserts the assembled text against it. */
export const BLOCK_ORDER: readonly BlockName[] = [
  'instruction',
  'page',
  'chunks',
  'history',
  'question',
];

export interface ContextBlock {
  readonly name: BlockName;
  readonly text: string;
  readonly tokens: number;
}

export interface AssembledContext {
  readonly blocks: readonly ContextBlock[];
  readonly text: string;
  readonly tokens: number;
  /** How many chunks and how many history turns the budget forced out. */
  readonly droppedChunks: number;
  readonly droppedHistory: number;
}

/** Placeholder written where a guarded option label stood. */
export const REDACTED_LABEL = '[disembunyikan]';

const HISTORY_MESSAGE_CAP = TUTOR_LIMITS.historyTurns * 2;

/** Truncates text to a token cap without cutting inside a word where avoidable. */
export function capTokens(text: string, cap: number): string {
  if (estimateTokens(text) <= cap) return text;
  // `estimateTokens` counts characters / 4, so the character budget is `cap * 4`.
  const limit = cap * 4;
  const slice = text.slice(0, limit);
  const boundary = slice.lastIndexOf(' ');
  return (boundary > limit * 0.8 ? slice.slice(0, boundary) : slice).trimEnd();
}

/**
 * The history window: the last six turns (six user rows plus six assistant rows), oldest first,
 * then truncated to 1 200 tokens from the oldest end. An empty conversation yields no turns.
 */
export function windowHistory(turns: readonly HistoryTurn[]): HistoryTurn[] {
  const windowed = turns.slice(-HISTORY_MESSAGE_CAP);
  let start = 0;
  while (
    start < windowed.length &&
    estimateTokens(windowed.slice(start).map((turn) => turn.content).join('\n')) >
      CONTEXT_CAPS.history
  ) {
    start += 1;
  }
  return windowed.slice(start);
}

function escapeLabelPattern(label: string): string {
  return label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Redacts every guarded option label from a text; case-insensitive and literal. */
export function redactLabels(text: string, labels: readonly string[]): string {
  let out = text;
  for (const label of labels) {
    const trimmed = label.trim();
    if (trimmed.length === 0) continue;
    out = out.replace(new RegExp(escapeLabelPattern(trimmed), 'gi'), REDACTED_LABEL);
  }
  return out;
}

function containsAnyLabel(text: string, labels: readonly string[]): boolean {
  const lowered = text.toLowerCase();
  return labels.some((label) => {
    const trimmed = label.trim();
    return trimmed.length > 0 && lowered.includes(trimmed.toLowerCase());
  });
}

function pageText(page: PageBlockInput, labels: readonly string[]): string {
  const lines: string[] = [`Judul modul: ${redactLabels(page.title, labels)}`];
  if (page.objectives.length > 0) {
    lines.push('Tujuan pembelajaran:');
    for (const objective of page.objectives) lines.push(`- ${redactLabels(objective, labels)}`);
  }
  let used = estimateTokens(lines.join('\n'));
  for (const section of page.sections) {
    const text = redactLabels(section.text, labels);
    const candidate = `${section.headingPath}\n${text}`;
    const cost = estimateTokens(candidate);
    if (used + cost > CONTEXT_CAPS.page) {
      // The page block is never dropped; a section that does not fit is trimmed to the remainder
      // when it is the first one, and skipped afterwards.
      if (used === estimateTokens(lines.join('\n'))) {
        const remainder = Math.max(CONTEXT_CAPS.page - used, 0);
        if (remainder > 0) lines.push(`${section.headingPath}\n${capTokens(text, remainder)}`);
      }
      break;
    }
    lines.push(candidate);
    used += cost;
  }
  return lines.join('\n');
}

function snapshotText(snapshot: SimulationSnapshot, labels: readonly string[]): string {
  const body = JSON.stringify({ key: snapshot.key, params: snapshot.params, result: snapshot.result });
  return `Simulasi saat ini: ${capTokens(redactLabels(body, labels), CONTEXT_CAPS.snapshot)}`;
}

function weakTopicLine(weakTopics: readonly string[]): string {
  if (weakTopics.length === 0) return '';
  const line = `Kelemahan: ${weakTopics.join(', ')}`;
  return capTokens(line, CONTEXT_CAPS.weakTopics);
}

function chunkItems(
  chunks: readonly RetrievedTutorChunk[],
  labels: readonly string[],
): { readonly items: string[]; readonly kept: number } {
  const items: string[] = [];
  let total = 0;
  for (const chunk of chunks) {
    if (items.length >= CONTEXT_CAPS.chunkCount) break;
    if (containsAnyLabel(`${chunk.headingPath}\n${chunk.text}`, labels)) continue;
    const item = `${chunk.headingPath}: ${capTokens(chunk.text, CONTEXT_CAPS.chunk)}`;
    const cost = estimateTokens(item);
    if (total + cost > CONTEXT_CAPS.chunks) break;
    items.push(item);
    total += cost;
  }
  return { items, kept: items.length };
}

function historyBlock(turns: readonly HistoryTurn[], labels: readonly string[]): string {
  if (turns.length === 0) return '';
  const block = buildDelimitedBlock(
    'riwayat',
    turns.map((turn) => `${turn.role}: ${redactLabels(turn.content, labels)}`),
  );
  return block.ok ? block.value : '';
}

/**
 * Assembles the five blocks in the frozen order. The returned `text` is what the provider
 * receives; `blocks` carries the same text split by block so a test can assert order, caps and
 * the drop order without parsing prose.
 */
export function assembleContext(input: AssemblyInput): AssembledContext {
  const labels = input.guardedLabels;
  const instruction = capTokens(redactLabels(input.instruction, labels), CONTEXT_CAPS.instruction);
  const question = redactLabels(input.question, labels);

  const pageParts: string[] = [];
  if (input.page !== null) {
    pageParts.push(pageText(input.page, labels));
    const weak = weakTopicLine(input.weakTopics);
    if (weak.length > 0) pageParts.push(weak);
    if (input.snapshot !== null) pageParts.push(snapshotText(input.snapshot, labels));
  }
  const page = pageParts.join('\n\n');

  let { items: chunkRows } = chunkItems(input.chunks, labels);
  let history = windowHistory(input.history);
  let historyText = historyBlock(history, labels);

  // The chunk block is delimited data: `buildDelimitedBlock` escapes a delimiter token inside a
  // chunk, so the evidence block cannot be broken out of (`PROMPT-ENGINEERING.md` §7).
  const chunkBlockOf = (rows: readonly string[]): string => {
    if (rows.length === 0) return '';
    const built = buildDelimitedBlock('material', rows);
    return built.ok ? built.value : '';
  };
  let chunkBlock = chunkBlockOf(chunkRows);

  // Drop order: chunks first, then history, until the sum fits the budget.
  const totalOf = (): number =>
    estimateTokens(
      [instruction, page, chunkBlock, historyText, question].filter(Boolean).join('\n\n'),
    );
  const budget =
    CONTEXT_CAPS.instruction +
    CONTEXT_CAPS.page +
    CONTEXT_CAPS.snapshot +
    CONTEXT_CAPS.chunks +
    CONTEXT_CAPS.history +
    CONTEXT_CAPS.replyAllowance;

  while (totalOf() > budget && chunkRows.length > 0) {
    chunkRows = chunkRows.slice(0, -1);
    chunkBlock = chunkBlockOf(chunkRows);
  }
  while (totalOf() > budget && history.length > 0) {
    history = history.slice(1);
    historyText = historyBlock(history, labels);
  }

  const blocks = (
    [
      { name: 'instruction', text: instruction, tokens: estimateTokens(instruction) },
      { name: 'page', text: page, tokens: estimateTokens(page) },
      { name: 'chunks', text: chunkBlock, tokens: estimateTokens(chunkBlock) },
      { name: 'history', text: historyText, tokens: estimateTokens(historyText) },
      { name: 'question', text: question, tokens: estimateTokens(question) },
    ] satisfies ContextBlock[]
  ).filter((block) => block.text.length > 0);

  const text = blocks.map((block) => block.text).join('\n\n');

  return {
    blocks,
    text,
    tokens: estimateTokens(text),
    droppedChunks: input.chunks.length - chunkRows.length,
    droppedHistory: windowHistory(input.history).length - history.length,
  };
}
