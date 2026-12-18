import katex from 'katex';
import { cn } from '@/components/ui/cn';

/**
 * CMP-35 `Formula` of `COMPONENT-INVENTORY.md` §1: KaTeX `htmlAndMathml` output.
 *
 * KaTeX is the approved math typesetter of `TECH-STACK.md` §1 and runs on the server (the reading
 * page and the authoring preview are server components), so the student receives the rendered
 * formula with its MathML branch and the original TeX source in the annotation. `trust: false`
 * keeps `\href`, `\url` and raw HTML commands inert; `throwOnError: false` turns a malformed
 * formula into KaTeX's own error text instead of failing the page.
 *
 * The KaTeX stylesheet is imported by the two route entry points that can render a formula
 * (`/siswa/modul/[moduleId]` and `/guru/modul/[id]`), so its fonts are not part of a page that has
 * no formula. The fallback is the source text, which is what a reader can still use if KaTeX
 * refuses it.
 */
export type FormulaProps = {
  /** The TeX source, without the surrounding `$` or `$$`. */
  source: string;
  /** Display mode for a standalone block, inline for a formula inside a sentence. */
  display?: boolean;
  className?: string;
};

function renderFormula(source: string, display: boolean): string | null {
  const tex = source.trim();
  if (tex === '') return null;
  try {
    return katex.renderToString(tex, {
      displayMode: display,
      output: 'htmlAndMathml',
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    return null;
  }
}

export function Formula({ source, display = false, className }: FormulaProps) {
  const html = renderFormula(source, display);
  if (html === null) {
    return (
      <code
        className={cn(
          'rounded-sm bg-surface-muted px-1 py-0.5 font-mono text-small text-text',
          className,
        )}
      >
        {source}
      </code>
    );
  }

  return (
    <span
      className={cn(display ? 'block overflow-x-auto py-2' : 'inline-block align-baseline', className)}
      // KaTeX builds this string from TeX with `trust: false`; no user HTML is passed through.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}