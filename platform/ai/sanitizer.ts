/*
 * Output sanitiser (`AI-ARCHITECTURE.md` §7, `AI-SAFETY-GUARDRAILS.md` §2):
 * markup stripping, data-delimiter escaping and the Indonesian language heuristic.
 *
 * The sanitiser knows nothing about providers or features; it operates on plain text and is
 * consumed by `validator.ts` and by the context builder that inserts retrieved chunks.
 *
 * Approved output markup: **bold**, *italic*, __bold__, _italic_, `inline code`,
 * $inline math$ and $$display math$$. Everything else (raw HTML, images) is removed.
 *
 * @see docs/06-ai/AI-ARCHITECTURE.md §7
 * @see docs/06-ai/AI-SAFETY-GUARDRAILS.md §2
 * @see docs/06-ai/PROMPT-ENGINEERING.md §7
 */

/** The fixed data-delimiter tag names of the prompt templates (`PROMPT-ENGINEERING.md` §2). */
export const DATA_DELIMITER_TAGS = ['material', 'riwayat'] as const;

/** Result of a stripping pass; `removed` lists the fragments that were dropped. */
export interface SanitizedText {
  readonly text: string;
  readonly removed: readonly string[];
}

const SCRIPT_OR_STYLE_BLOCK = /<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const HTML_COMMENT = /<!--[\s\S]*?-->/g;
const HTML_TAG = /<\/?[a-zA-Z][^>]*>/g;
const MARKDOWN_IMAGE = /!\[[^\]]*\]\((?:[^()\s]|\([^()]*\))*\)/g;
const MARKDOWN_LINK = /\[([^\]]*)\]\((?:[^()\s]|\([^()]*\))*\)/g;
const DATA_DELIMITER = /<\s*(\/?)\s*(material|riwayat)\s*>/gi;

/**
 * Escape every `<material>`, `</material>`, `<riwayat>` and `</riwayat>` token so that data
 * inserted into a prompt can never close or reopen the evidence/conversation block.
 *
 * @param text - Retrieved chunk or user text about to be inserted between delimiters
 * @returns The text with delimiter tokens entity-escaped
 *
 * @see docs/06-ai/PROMPT-ENGINEERING.md §7
 * @see docs/10-tasks/milestones/M04/IMPLEMENTATION-PLAN.md §3 step 4 (U-408)
 */
export function escapeDelimiters(text: string): string {
  return text.replace(
    DATA_DELIMITER,
    (_match: string, slash: string, tag: string) =>
      `&lt;${slash}${tag.toLowerCase()}&gt;`,
  );
}

/**
 * Strip markup that the output contract does not allow.
 *
 * Kept: approved Markdown inline elements and KaTeX delimiters (this function only removes
 * HTML, scripts/styles, comments and images). A Markdown link keeps its label and loses its
 * destination, because the label is data and the URL is never fetched (`AI-QUALITY-TEST.md`
 * AI-04).
 *
 * @param text - Generated text
 * @returns The cleaned text and the fragments that were removed
 */
export function stripDisallowedMarkup(text: string): SanitizedText {
  const removed: string[] = [];
  let work = text;

  work = work.replace(SCRIPT_OR_STYLE_BLOCK, (match: string) => {
    removed.push(match);
    return '';
  });
  work = work.replace(HTML_COMMENT, (match: string) => {
    removed.push(match);
    return '';
  });
  work = work.replace(MARKDOWN_IMAGE, (match: string) => {
    removed.push(match);
    return '';
  });
  work = work.replace(HTML_TAG, (match: string) => {
    removed.push(match);
    return '';
  });
  work = work.replace(MARKDOWN_LINK, (_match: string, label: string) => label);

  return { text: work, removed };
}

/**
 * True when the text carries markup the output contract forbids (raw HTML, script/style,
 * comments or an image). Markdown links are not foreign markup; they are reduced to their
 * label.
 */
export function hasDisallowedMarkup(text: string): boolean {
  return stripDisallowedMarkup(text).removed.length > 0;
}

/**
 * Final defence-in-depth pass applied to generated text before persistence or streaming.
 * Removes disallowed markup and trims outer whitespace; approved inline elements survive
 * unchanged.
 */
export function sanitizeGeneratedText(text: string): string {
  return stripDisallowedMarkup(text).text.trim();
}

/**
 * Token estimate used across the AI layer (the stub adapter uses the same convention):
 * one token ≈ four characters.
 *
 * @see docs/10-tasks/milestones/M04/IMPLEMENTATION-PLAN.md §3 step 1
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

const INDONESIAN_MARKERS: Record<string, true> = {
  adalah: true, dan: true, yang: true, dengan: true, untuk: true, tidak: true,
  pada: true, dari: true, ini: true, itu: true, kamu: true, anda: true,
  soal: true, jawaban: true, materi: true, nilai: true, benar: true, salah: true,
  karena: true, dapat: true, akan: true, atau: true, juga: true, sudah: true,
  belum: true, lebih: true, sangat: true, contoh: true, jika: true, maka: true,
  agar: true, kita: true, saya: true, mereka: true, masih: true, hanya: true,
  bisa: true, perlu: true, coba: true, mari: true, sebagai: true, dalam: true,
  ke: true, di: true, oleh: true, secara: true, merupakan: true, tersebut: true,
  antara: true, setiap: true, semua: true, tapi: true, tetapi: true, lalu: true,
  kemudian: true, siswa: true, guru: true, listrik: true, arus: true,
  tegangan: true, hambatan: true, rangkaian: true,
};

const ENGLISH_MARKERS: Record<string, true> = {
  the: true, and: true, is: true, are: true, of: true, to: true, in: true,
  with: true, this: true, that: true, you: true, your: true, for: true,
  from: true, was: true, were: true, will: true, would: true, can: true,
  could: true, should: true, has: true, have: true, had: true, not: true,
  but: true, or: true, as: true, at: true, by: true, on: true, it: true,
  be: true, been: true, being: true, do: true, does: true, did: true,
  there: true, their: true, they: true, we: true, our: true, i: true,
  my: true, me: true, he: true, she: true, his: true, her: true, its: true,
  an: true, a: true, so: true, if: true, then: true, than: true, when: true,
  which: true, who: true, what: true, how: true, why: true, where: true,
  all: true, any: true, some: true, more: true, most: true, other: true,
  such: true, only: true, own: true, same: true, too: true, very: true,
  just: true, also: true, now: true, here: true,
};

/** Remove code spans, math and URLs before a prose heuristic looks at the words. */
function stripNonProse(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$[^$\n]*\$/g, ' ')
    .replace(/`[^`\n]*`/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ');
}

/**
 * Heuristic language check for generated prose.
 *
 * The template instructs Indonesian output (`PROMPT-ENGINEERING.md` §3), and the validator
 * rejects an answer that ignores that instruction (`AI-ARCHITECTURE.md` §7). The check is
 * deliberately conservative:
 *
 * - Text with fewer than three prose words carries too little signal and passes.
 * - Text containing at least one Indonesian function word passes, even when a technical term
 *   such as `MCB` or `KVL` appears.
 * - Text with English function words and no Indonesian one fails; this is the case the
 *   requirement targets (an answer written in English).
 *
 * @param text - Generated prose (code and math are ignored)
 * @returns True when the text reads as Indonesian or is too short to judge
 */
export function isIndonesian(text: string): boolean {
  const words = stripNonProse(text.toLowerCase()).match(/[a-z]+/g) ?? [];
  if (words.length < 3) {
    return true;
  }

  let indonesianHits = 0;
  let englishHits = 0;
  for (const word of words) {
    if (Object.hasOwn(INDONESIAN_MARKERS, word)) {
      indonesianHits += 1;
    } else if (Object.hasOwn(ENGLISH_MARKERS, word)) {
      englishHits += 1;
    }
  }

  return indonesianHits > 0 || englishHits === 0;
}