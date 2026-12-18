/*
 * Deterministic content chunking for `material_chunks` (`ADR-0006`, `KNOWLEDGE-BASE-STRATEGY.md`).
 *
 * This file is pure: publication and the seed runner both call it, and U-204 exercises fixture
 * strings without a database. A section is split into paragraph units, packed to the target size
 * and capped at 300 estimated tokens (1 token ≈ 4 characters, no tokenizer dependency in M02).
 * M04 owns the embedding model; M02 stores the chunks with a null embedding until that model runs.
 */

export const CHUNK_MAX_TOKENS = 300;
export const CHUNK_TARGET_TOKENS = 200;
const CHARS_PER_TOKEN = 4;
export const CHUNK_MAX_CHARS = CHUNK_MAX_TOKENS * CHARS_PER_TOKEN;
export const CHUNK_TARGET_CHARS = CHUNK_TARGET_TOKENS * CHARS_PER_TOKEN;

/** The six curriculum topic tags of `CURRICULUM-MAPPING.md` §2. */
export const CURRICULUM_TOPIC_TAGS = [
  'proteksi',
  'hukum-ohm',
  'dasar-komponen',
  'rangkaian',
  'pengukuran',
  'instalasi',
] as const;

export type CurriculumTopicTag = (typeof CURRICULUM_TOPIC_TAGS)[number];

/**
 * Used until a module has a recognizable CP mapping (F-161). It is deliberately outside the six
 * curriculum tags so a topic-filtered retrieval query never mistakes it for an approved topic.
 */
export const UNASSIGNED_TOPIC_TAG = 'umum';

const CP_TOPIC_TAGS: Readonly<Record<string, CurriculumTopicTag>> = {
  'CP-DDTK-01': 'proteksi',
  'CP-DDTK-02': 'hukum-ohm',
  'CP-DDTK-03': 'dasar-komponen',
  'CP-DDTK-04': 'rangkaian',
  'CP-DDTK-05': 'pengukuran',
  'CP-DDTK-06': 'instalasi',
};

/** Maps the structural CP identifier to its curriculum topic; unknown/absent rows stay unassigned. */
export function topicTagForCpCode(cpCode: string | null | undefined): string {
  if (cpCode === null || cpCode === undefined) return UNASSIGNED_TOPIC_TAG;
  return CP_TOPIC_TAGS[cpCode.trim()] ?? UNASSIGNED_TOPIC_TAG;
}

/** Deterministic token estimate used for the `token_count` check constraint and chunk sizing. */
export function estimateTokens(text: string): number {
  const characters = [...text].length;
  return Math.max(1, Math.ceil(characters / CHARS_PER_TOKEN));
}

export interface SectionChunkInput {
  readonly moduleId: string;
  readonly sectionId: string;
  readonly heading: string;
  readonly body: string;
  readonly topicTag: string;
}

export interface SectionChunk {
  readonly module_id: string;
  readonly section_id: string;
  readonly chunk_index: number;
  readonly heading_path: string;
  readonly topic_tag: string;
  readonly content: string;
  readonly token_count: number;
}

/** Splits an oversized paragraph at sentence boundaries, then hard-caps any remaining sentence. */
function splitOversizedParagraph(paragraph: string): string[] {
  const sentences = paragraph
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
  const units: string[] = [];
  for (const sentence of sentences) {
    if (sentence.length <= CHUNK_MAX_CHARS) {
      units.push(sentence);
      continue;
    }
    for (let offset = 0; offset < sentence.length; offset += CHUNK_MAX_CHARS) {
      const slice = sentence.slice(offset, offset + CHUNK_MAX_CHARS).trim();
      if (slice.length > 0) units.push(slice);
    }
  }
  return units;
}

/** Paragraph units that are individually no larger than the hard cap. */
function paragraphUnits(body: string): string[] {
  const paragraphs = body
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
  return paragraphs.flatMap((paragraph) =>
    paragraph.length <= CHUNK_MAX_CHARS ? [paragraph] : splitOversizedParagraph(paragraph),
  );
}

function packUnits(units: readonly string[]): string[] {
  const chunks: string[] = [];
  let current = '';
  for (const unit of units) {
    const candidate = current === '' ? unit : `${current}\n\n${unit}`;
    if (current.length > 0 && candidate.length > CHUNK_TARGET_CHARS) {
      chunks.push(current);
      current = unit;
    } else if (candidate.length > CHUNK_MAX_CHARS) {
      if (current.length > 0) chunks.push(current);
      current = unit;
    } else {
      current = candidate;
    }
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

/**
 * Builds the deterministic chunks of one section. A blank section yields no rows; publication's
 * completeness gate refuses blank sections before this function is reached.
 */
export function buildSectionChunks(input: SectionChunkInput): SectionChunk[] {
  const heading = input.heading.trim();
  const body = input.body.trim();
  if (body.length === 0) return [];
  const topicTag = input.topicTag.trim() === '' ? UNASSIGNED_TOPIC_TAG : input.topicTag.trim();
  return packUnits(paragraphUnits(body)).map((content, chunkIndex) => ({
    module_id: input.moduleId,
    section_id: input.sectionId,
    chunk_index: chunkIndex,
    heading_path: heading,
    topic_tag: topicTag,
    content,
    token_count: estimateTokens(content),
  }));
}
