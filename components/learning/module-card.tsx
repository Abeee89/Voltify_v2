import Link from 'next/link';
import { CompletionBar } from '@/components/learning/completion-bar';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import {
  MODULE_STATUS_CLASSES,
  MODULE_STATUS_LABELS,
  PROGRESS_CLASSES,
  PROGRESS_LABELS,
} from '@/components/learning/labels';
import type { ProgressStatus } from '@/modules/analytics/schema';

/**
 * CMP-32 `ModuleCard` of `COMPONENT-INVENTORY.md` §1.
 *
 * The whole card is one link, which is what makes it reachable by keyboard as one thing rather than
 * as a title with a hidden overlay. The teacher variants speak about publication (`Draf`, `Terbit`,
 * `Diarsipkan`); the student variant speaks about the reader's progress (`Belum dimulai`, `Sedang
 * dipelajari`, `Selesai`) and shows the CMP-38 bar. Status is always text and never colour alone.
 */
export type StudentModuleProgress = {
  readonly state: ProgressStatus;
  readonly percent: number;
};
export type ModuleCardProps = {
  /** The module's authoring page or reading view. */
  href: string;
  title: string;
  summary?: string | null;
  /** The position line, e.g. `Dasar-Dasar Teknik Ketenagalistrikan · urutan 3`. */
  meta: string;
  status: 'draft' | 'published' | 'archived';
  /** Drafts and published modules: what the module already contains. */
  counts?: { readonly objectives: number; readonly sections: number };
  variant?: 'teacher' | 'archived' | 'student';
  /** Student variant only: the caller's progress on this module. */
  progress?: StudentModuleProgress;
};

export function ModuleCard({
  href,
  title,
  summary,
  meta,
  status,
  counts,
  variant = 'teacher',
  progress,
}: ModuleCardProps) {
  const studentProgress = variant === 'student' ? (progress ?? { state: 'not_started', percent: 0 }) : null;
  return (
    <Card variant={variant === 'archived' ? 'flat' : 'interactive'} asChild>
      <Link href={href} className="px-5 md:px-6">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-h3 text-text">{title}</span>
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-small font-semibold',
              studentProgress === null
                ? MODULE_STATUS_CLASSES[status]
                : PROGRESS_CLASSES[studentProgress.state],
            )}
          >
            {studentProgress === null
              ? MODULE_STATUS_LABELS[status]
              : PROGRESS_LABELS[studentProgress.state]}
          </span>
        </span>
        <span className="text-small text-text-muted">{meta}</span>
        {summary !== null && summary !== undefined && summary !== '' && (
          <span className="text-body text-text-muted">{summary}</span>
        )}
        {studentProgress !== null && (
          <CompletionBar
            percent={studentProgress.percent}
            label={`Kemajuan modul: ${PROGRESS_LABELS[studentProgress.state]}`}
          />
        )}
        <span className="text-small text-text-muted">{meta}</span>
        {summary !== null && summary !== undefined && summary !== '' && (
          <span className="text-body text-text-muted">{summary}</span>
        )}
        {counts !== undefined && studentProgress === null && (
          <span className="text-small text-text-muted">
            {counts.objectives} tujuan pembelajaran · {counts.sections} bagian
          </span>
        )}
      </Link>
    </Card>
  );
}