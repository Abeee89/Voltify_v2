import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { MODULE_STATUS_CLASSES, MODULE_STATUS_LABELS } from '@/components/learning/labels';

/**
 * CMP-32 `ModuleCard` of `COMPONENT-INVENTORY.md` §1, teacher variants.
 *
 * The whole card is one link, which is what makes it reachable by keyboard as one thing rather than
 * as a title with a hidden overlay. The status is text and never colour alone: a draft says `Draf`
 * and how much it already carries, a published module says `Terbit` and when it went live, an
 * archived module says `Diarsipkan` and carries no counts, because nothing about it is pending.
 *
 * The inventory also names a `student` variant with a progress bar; the reading surface that needs
 * it is chapter C02-04's, and it is added there rather than guessed here.
 */
export type ModuleCardProps = {
  /** The module's authoring page. */
  href: string;
  title: string;
  summary?: string | null;
  /** The position line, e.g. `Dasar-Dasar Teknik Ketenagalistrikan · urutan 3`. */
  meta: string;
  status: 'draft' | 'published' | 'archived';
  /** Drafts and published modules: what the module already contains. */
  counts?: { readonly objectives: number; readonly sections: number };
  variant?: 'teacher' | 'archived';
};

export function ModuleCard({
  href,
  title,
  summary,
  meta,
  status,
  counts,
  variant = 'teacher',
}: ModuleCardProps) {
  return (
    <Card variant={variant === 'archived' ? 'flat' : 'interactive'} asChild>
      <Link href={href} className="px-5 md:px-6">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-h3 text-text">{title}</span>
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-small font-semibold',
              MODULE_STATUS_CLASSES[status],
            )}
          >
            {MODULE_STATUS_LABELS[status]}
          </span>
        </span>
        <span className="text-small text-text-muted">{meta}</span>
        {summary !== null && summary !== undefined && summary !== '' && (
          <span className="text-body text-text-muted">{summary}</span>
        )}
        {counts !== undefined && (
          <span className="text-small text-text-muted">
            {counts.objectives} tujuan pembelajaran · {counts.sections} bagian
          </span>
        )}
      </Link>
    </Card>
  );
}