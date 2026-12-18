import Link from 'next/link';
import { cn } from '@/components/ui/cn';

/**
 * CMP-33 `SectionRail` of `COMPONENT-INVENTORY.md` §1.
 *
 * A `nav` of links, never a tab list: each step is a real URL (`?bagian=<sectionId>`), so a reload
 * or a shared link keeps the reader on the same section and the browser's history moves backward
 * and forward through the rail. The current step carries `aria-current="page"`; earlier steps are
 * marked as visited by position, because the rail is always the whole module in order.
 */
export type SectionRailItem = {
  readonly section_id: string;
  readonly heading: string;
  readonly order_index: number;
};

export type SectionRailProps = {
  moduleId: string;
  sections: readonly SectionRailItem[];
  currentSectionId: string;
};

export function SectionRail({ moduleId, sections, currentSectionId }: SectionRailProps) {
  const currentIndex = sections.findIndex((section) => section.section_id === currentSectionId);

  return (
    <nav aria-label="Bagian modul" className="min-w-0">
      <ol className="flex gap-2 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0">
        {sections.map((section, index) => {
          const current = section.section_id === currentSectionId;
          const visited = currentIndex >= 0 && index < currentIndex;
          return (
            <li key={section.section_id} className="shrink-0 md:shrink">
              <Link
                href={`/siswa/modul/${moduleId}?bagian=${section.section_id}`}
                aria-current={current ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-2 rounded-md border px-3 py-2 text-small transition-colors duration-fast ease-out',
                  current
                    ? 'border-primary bg-primary-soft text-primary'
                    : visited
                      ? 'border-border-subtle bg-surface text-success'
                      : 'border-border-subtle bg-surface text-text-muted hover:bg-surface-muted',
                )}
              >
                <span className="font-mono tabular-nums">{section.order_index}</span>
                <span>{section.heading}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}