import type * as React from 'react';
import { cn } from '@/components/ui/cn';
import { Formula } from '@/components/learning/formula';
import { sanitizeSectionBody } from '@/modules/learning/schema';

/**
 * CMP-37 `MarkdownRenderer` of `COMPONENT-INVENTORY.md` §1: the reader of a section body.
 *
 * A section body is Markdown (`DATABASE-DESIGN.md` §7), and `sanitizeSectionBody` is applied again
 * here even though OP-LEARN-02 stores the sanitised form, because the editor renders what is
 * still in the textarea. Two properties matter more than coverage:
 *
 * - nothing in a body becomes markup: the renderer builds React elements out of parsed blocks and
 *   never sets `dangerouslySetInnerHTML`, so a tag that survived sanitisation would still print as
 *   text. A link keeps its `href` only for a scheme that cannot execute script — the same policy the
 *   schema enforces on write (`SEC-VAL-03`), enforced again on the way out;
 * - the subset is declared, not implied. Headings (`#` renders as `h2`, because a page already has
 *   its own `h1`), paragraphs, ordered and unordered lists, fenced code, horizontal rules, bold,
 *   italic, inline code, inline links and TeX math (`$…$` inline, `$$…$$` as a display block) are
 *   rendered; a table, an image, a nested list or a raw HTML block is not, and prints as its own
 *   source text (F-151 records that gap).
 *
 * A single newline inside a paragraph is a line break rather than a soft wrap: the material of this
 * platform is written line by line in a textarea, where the author expects the line they typed.
 */
export type MarkdownRendererProps = {
  /** The stored (or, in the editor, the being-typed) body. */
  body: string;
  className?: string;
};

const HEADING_PATTERN = /^(#{1,6})\s+(.*)$/;
const LIST_ITEM_PATTERN = /^\s*(?:([-*+])|(\d+)[.)])\s+(.*)$/;
const RULE_PATTERN = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const FENCE_PATTERN = /^\s*```/;
/** One token of inline formatting, scanned left to right in this order. */
const INLINE_PATTERN =
  /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\([^)\s]+\)|\$[^$\n]+\$|\*[^*\n]+\*)/g;
/** A display formula on one line: `$$…$$`. */
const SINGLE_LINE_MATH_PATTERN = /^\s*\$\$([\s\S]+)\$\$\s*$/;
/** The fence of a multi-line display formula. */
const MATH_FENCE_PATTERN = /^\s*\$\$\s*$/;
/** A destination that cannot execute script: absolute HTTP, site-relative, fragment or mail. */
const SAFE_DESTINATION_PATTERN = /^(?:https?:\/\/|\/|#|mailto:)/i;

type Block =
  | { readonly kind: 'heading'; readonly level: 2 | 3 | 4 | 5 | 6; readonly text: string }
  | { readonly kind: 'paragraph'; readonly text: string }
  | { readonly kind: 'list'; readonly ordered: boolean; readonly items: readonly string[] }
  | { readonly kind: 'code'; readonly text: string }
  | { readonly kind: 'rule' }
  | { readonly kind: 'math'; readonly text: string };

const HEADING_COMPONENTS = { 2: 'h2', 3: 'h3', 4: 'h4', 5: 'h5', 6: 'h6' } as const;

const HEADING_CLASSES: Record<2 | 3 | 4 | 5 | 6, string> = {
  2: 'text-h2 text-text',
  3: 'text-h3 text-text',
  4: 'text-small font-semibold text-text',
  5: 'text-small font-semibold text-text',
  6: 'text-small font-semibold text-text-muted',
};

/** Splits the sanitised body into blocks. A blank line closes the block it ends. */
function parseBlocks(source: string): readonly Block[] {
  const blocks: Block[] = [];
  const lines = source.split('\n');
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushParagraph = (): void => {
    if (paragraph.length > 0) blocks.push({ kind: 'paragraph', text: paragraph.join('\n') });
    paragraph = [];
  };
  const flushList = (): void => {
    if (list !== null) blocks.push({ kind: 'list', ordered: list.ordered, items: list.items });
    list = null;
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';

    // A fence runs to its closing line, or to the end of the body when the author never closed it.
    if (FENCE_PATTERN.test(line)) {
      flushParagraph();
      flushList();
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !FENCE_PATTERN.test(lines[index] ?? '')) {
        code.push(lines[index] ?? '');
        index += 1;
      }
      blocks.push({ kind: 'code', text: code.join('\n') });
      continue;
    }
    if (MATH_FENCE_PATTERN.test(line)) {
      flushParagraph();
      flushList();
      const math: string[] = [];
      index += 1;
      while (index < lines.length && !MATH_FENCE_PATTERN.test(lines[index] ?? '')) {
        math.push(lines[index] ?? '');
        index += 1;
      }
      blocks.push({ kind: 'math', text: math.join('\n') });
      continue;
    }

    const singleLineMath = SINGLE_LINE_MATH_PATTERN.exec(line);
    if (singleLineMath !== null) {
      flushParagraph();
      flushList();
      blocks.push({ kind: 'math', text: singleLineMath[1] ?? '' });
      continue;
    }

    if (line.trim() === '') {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = HEADING_PATTERN.exec(line);
    if (heading !== null) {
      flushParagraph();
      flushList();
      const depth = (heading[1] ?? '#').length;
      blocks.push({
        kind: 'heading',
        level: Math.min(depth + 1, 6) as 2 | 3 | 4 | 5 | 6,
        text: heading[2] ?? '',
      });
      continue;
    }

    if (RULE_PATTERN.test(line)) {
      flushParagraph();
      flushList();
      blocks.push({ kind: 'rule' });
      continue;
    }

    const item = LIST_ITEM_PATTERN.exec(line);
    if (item !== null) {
      flushParagraph();
      const ordered = item[2] !== undefined;
      if (list === null || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push(item[3] ?? '');
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();
  return blocks;
}

/** A run of plain text, with the newlines the author typed turned into breaks. */
function textRun(value: string, keyPrefix: string): React.ReactNode[] {
  return value
    .split('\n')
    .flatMap((part, index) =>
      index === 0 ? [part] : [<br key={`${keyPrefix}-br${index}`} />, part],
    );
}

/** One line of a block: the inline forms above, everything else left as text. */
function inline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  let tokenIndex = 0;

  for (const match of text.matchAll(INLINE_PATTERN)) {
    const start = match.index ?? 0;
    if (start > cursor) nodes.push(...textRun(text.slice(cursor, start), `${keyPrefix}-t${tokenIndex}`));
    const token = match[0];
    const key = `${keyPrefix}-i${tokenIndex}`;
    tokenIndex += 1;

    if (token.startsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('`')) {
      nodes.push(
        <code key={key} className="rounded-sm bg-surface-muted px-1 py-0.5 text-small">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('$')) {
      nodes.push(<Formula key={key} source={token.slice(1, -1)} />);
    } else if (token.startsWith('[')) {
      const labelEnd = token.indexOf('](');
      const label = token.slice(1, labelEnd);
      const destination = token.slice(labelEnd + 2, -1).replace(/^<|>$/g, '');
      nodes.push(
        SAFE_DESTINATION_PATTERN.test(destination) ? (
          <a key={key} href={destination} className="text-primary underline">
            {label}
          </a>
        ) : (
          <span key={key}>{label}</span>
        ),
      );
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    }

    cursor = start + token.length;
  }

  if (cursor < text.length) nodes.push(...textRun(text.slice(cursor), `${keyPrefix}-t${tokenIndex}`));
  return nodes;
}

function renderBlock(block: Block, index: number): React.ReactNode {
  const key = `block-${index}`;
  switch (block.kind) {
    case 'heading': {
      const Tag = HEADING_COMPONENTS[block.level];
      return (
        <Tag key={key} className={HEADING_CLASSES[block.level]}>
          {inline(block.text, key)}
        </Tag>
      );
    }
    case 'paragraph':
      return (
        <p key={key} className="text-body text-text">
          {inline(block.text, key)}
        </p>
      );
    case 'list': {
      const className = 'flex flex-col gap-1 pl-5 text-body text-text';
      const items = block.items.map((item, itemIndex) => (
        <li key={`${key}-${itemIndex}`}>{inline(item, `${key}-${itemIndex}`)}</li>
      ));
      return block.ordered ? (
        <ol key={key} className={cn(className, 'list-decimal')}>
          {items}
        </ol>
      ) : (
        <ul key={key} className={cn(className, 'list-disc')}>
          {items}
        </ul>
      );
    }
    case 'code':
      return (
        <pre
          key={key}
          className="overflow-x-auto rounded-md border border-border-subtle bg-surface-muted p-3 text-small text-text"
        >
          <code>{block.text}</code>
        </pre>
      );
    case 'rule':
      return <hr key={key} className="border-border-subtle" />;
    case 'math':
      return <Formula key={key} source={block.text} display className="my-2" />;
  }
}

export function MarkdownRenderer({ body, className }: MarkdownRendererProps) {
  const blocks = parseBlocks(sanitizeSectionBody(body));

  return (
    <article className={cn('flex flex-col gap-3', className)}>
      {blocks.length === 0 ? (
        <p className="text-body text-text-muted">Belum ada isi.</p>
      ) : (
        blocks.map((block, index) => renderBlock(block, index))
      )}
    </article>
  );
}