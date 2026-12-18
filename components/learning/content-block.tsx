import { Formula } from '@/components/learning/formula';
import { InlineDiagram, extractDiagram } from '@/components/learning/inline-diagram';
import {
  SECTION_CONTENT_TYPE_LABELS,
  type SectionContentType,
} from '@/components/learning/labels';
import { MarkdownRenderer } from '@/components/learning/markdown-renderer';
import { cn } from '@/components/ui/cn';

/**
 * CMP-34 `ContentBlock` of `COMPONENT-INVENTORY.md` §1: one section of the reading view.
 *
 * The `content_type` chooses the surface, not a second copy of the body:
 * - `formula` typesets the section's TeX as one display formula and prints the source in the
 *   caption, so the same content is available to a reader who cannot use the visual form;
 * - `diagram` looks for a closed `diagram <key>` fence and renders the matching inline SVG, with
 *   the rest of the body as its description;
 * - every other type renders the body through `MarkdownRenderer`, which owns the sanitised subset
 *   and its scheme allow-list.
 */
export type ContentBlockSection = {
  readonly section_id: string;
  readonly heading: string;
  readonly content_markdown: string;
  readonly content_type: SectionContentType;
};

export type ContentBlockProps = {
  section: ContentBlockSection;
  className?: string;
};

/** The TeX source of a formula section, accepting either bare TeX or one pair of delimiters. */
function formulaSource(body: string): string {
  const trimmed = body.trim();
  if (trimmed.startsWith('$$') && trimmed.endsWith('$$') && trimmed.length > 4) {
    return trimmed.slice(2, -2).trim();
  }
  if (trimmed.startsWith('$') && trimmed.endsWith('$') && trimmed.length > 2) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function ContentBlock({ section, className }: ContentBlockProps) {
  const headingId = `section-${section.section_id}`;
  const diagram =
    section.content_type === 'diagram' ? extractDiagram(section.content_markdown) : null;

  return (
    <article
      aria-labelledby={headingId}
      className={cn('flex flex-col gap-4 rounded-lg border border-border-subtle bg-surface p-5 md:p-6', className)}
    >
      <header className="flex flex-wrap items-center gap-3">
        <h2 id={headingId} className="text-h2 text-text">
          {section.heading}
        </h2>
        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-small text-text-muted">
          {SECTION_CONTENT_TYPE_LABELS[section.content_type]}
        </span>
      </header>

      {section.content_type === 'formula' ? (
        <div className="flex flex-col gap-3">
          <Formula display source={formulaSource(section.content_markdown)} />
          <p className="text-small text-text-muted">
            Sumber:{' '}
            <code className="rounded-sm bg-surface-muted px-1 py-0.5 font-mono text-small text-text">
              {section.content_markdown}
            </code>
          </p>
        </div>
      ) : diagram !== null ? (
        <div className="flex flex-col gap-4">
          <figure className="flex flex-col items-center gap-2">
            <InlineDiagram variant={diagram.key} />
            {diagram.rest === '' ? null : (
              <figcaption className="text-small text-text-muted">
                Diagram {diagram.key === 'series' ? 'rangkaian seri' : 'rangkaian paralel'}.
              </figcaption>
            )}
          </figure>
          {diagram.rest === '' ? null : <MarkdownRenderer body={diagram.rest} />}
        </div>
      ) : (
        <MarkdownRenderer body={section.content_markdown} />
      )}
    </article>
  );
}