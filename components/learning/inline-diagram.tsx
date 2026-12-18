import { cn } from '@/components/ui/cn';

/**
 * Inline SVG diagrams for the `diagram` content type (`FR-LEARN-003`).
 *
 * A diagram is referenced from a section body by a fenced block whose info string is its key:
 *
 * ```
 * ```diagram series
 * ```
 * ```
 *
 * The keys are closed and local, so a body can choose a figure without injecting markup, and the
 * SVG is rendered in the same server pass with no external request. An unknown key is left as
 * ordinary Markdown source by `ContentBlock`; the caption beside the figure carries the section's
 * own words.
 */
export const DIAGRAM_KEYS = ['series', 'parallel'] as const;
export type DiagramKey = (typeof DIAGRAM_KEYS)[number];

export function isDiagramKey(value: string): value is DiagramKey {
  return (DIAGRAM_KEYS as readonly string[]).includes(value);
}

/** The first fenced `diagram <key>` block of a body, with the body around it. */
export interface ExtractedDiagram {
  readonly key: DiagramKey;
  readonly rest: string;
}

const DIAGRAM_FENCE_PATTERN = /^```diagram\s+([a-z0-9-]+)\s*$/m;

export function extractDiagram(body: string): ExtractedDiagram | null {
  const lines = body.split('\n');
  const start = lines.findIndex((line) => DIAGRAM_FENCE_PATTERN.test(line.trim()));
  if (start < 0) return null;
  const match = DIAGRAM_FENCE_PATTERN.exec(lines[start]?.trim() ?? '');
  const key = match?.[1];
  if (key === undefined || !isDiagramKey(key)) return null;
  let end = start + 1;
  while (end < lines.length && lines[end]?.trim() !== '```') end += 1;
  const rest = [...lines.slice(0, start), ...lines.slice(end + 1)].join('\n').trim();
  return { key, rest };
}

export type InlineDiagramProps = {
  variant: DiagramKey;
  className?: string;
};

export function InlineDiagram({ variant, className }: InlineDiagramProps) {
  const label =
    variant === 'series'
      ? 'Diagram rangkaian seri: baterai, resistor dan lampu tersusun satu jalur.'
      : 'Diagram rangkaian paralel: dua cabang resistor terhubung sejajar pada sumber.';
  return (
    <svg
      viewBox="0 0 340 150"
      role="img"
      aria-label={label}
      className={cn('h-auto w-full max-w-sm text-text', className)}
    >
      <title>{label}</title>
      <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        {/* battery on the left */}
        <line x1="36" y1="45" x2="36" y2="105" />
        <line x1="30" y1="60" x2="42" y2="60" />
        <line x1="33" y1="70" x2="39" y2="70" />
        {variant === 'series' ? (
          <>
            <path d="M36 45 H300 V105 H36" />
            <rect x="110" y="36" width="60" height="18" />
            <circle cx="235" cy="45" r="14" />
            <line x1="226" y1="54" x2="244" y2="36" />
            <line x1="280" y1="105" x2="280" y2="45" />
          </>
        ) : (
          <>
            <path d="M36 45 H300" />
            <path d="M36 105 H300" />
            <line x1="300" y1="45" x2="300" y2="105" />
            <rect x="140" y="36" width="60" height="18" />
            <rect x="140" y="96" width="60" height="18" />
            <line x1="70" y1="45" x2="70" y2="105" />
          </>
        )}
      </g>
      <g fill="currentColor" fontSize="12" fontFamily="var(--font-sans)">
        <text x="56" y="132">Baterai</text>
        {variant === 'series' ? (
          <>
            <text x="120" y="132">Resistor</text>
            <text x="235" y="132" textAnchor="middle">Lampu</text>
          </>
        ) : (
          <>
            <text x="210" y="55">R1</text>
            <text x="210" y="115">R2</text>
          </>
        )}
      </g>
    </svg>
  );
}