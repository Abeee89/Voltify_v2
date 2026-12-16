import Link from 'next/link';
import { cn } from '@/components/ui/cn';
import { TableCell, TableRow } from '@/components/ui/table';
import type { CpMappingEntry } from '@/modules/admin';

/**
 * CMP-69 `CpMappingRow` of `COMPONENT-INVENTORY.md` section 2: one CP row of the administrative
 * curriculum page (`FR-ADMIN-003`, RD-ADMIN-01).
 *
 * The row's two states are the column's: `provisional` and `validated`. A provisional row carries
 * the marker of `BLK-001` as text inside the row itself - never as a colour, a hover title or an
 * icon - because the sentence is the obligation: the curriculum data shown to a student is not yet
 * confirmed by the school, and the reader has to see it wherever the row appears. The marker is the
 * frozen literal `REQUIRING SCHOOL VALIDATION` of the plan and `COMPONENT-INVENTORY.md`; the page
 * explains it in Indonesian once, above the list.
 *
 * `layout="card"` is the same row as a block, which is the mobile fallback CMP-19 names: the admin
 * page renders the table above `md` and these cards below it, so the content is not scrolled
 * sideways on a phone. Both layouts read one `CpMappingEntry`, so a field cannot drift between them.
 */
export const VALIDATION_MARKER = 'REQUIRING SCHOOL VALIDATION';

export type CpMappingRowProps = {
  /** The CP row to render. */
  mapping: CpMappingEntry;
  /** The page URL that reveals the edit form for this row (`?cp=<id>`). */
  editHref: string;
  /** `row` inside CMP-19, `card` for the mobile fallback. */
  layout?: 'row' | 'card';
};

const STATUS_LABEL: Record<CpMappingEntry['validation_status'], string> = {
  provisional: 'Sementara',
  validated: 'Tervalidasi',
};

function ElementText({ element }: { element: string }) {
  return element === '' ? (
    <span className="text-text-muted">Belum ada rujukan resmi</span>
  ) : (
    <>{element}</>
  );
}

function StatusText({ status }: { status: CpMappingEntry['validation_status'] }) {
  return (
    <>
      <p className="text-body text-text">{STATUS_LABEL[status]}</p>
      {status === 'provisional' && (
        <p className="text-small font-semibold text-warning">{VALIDATION_MARKER}</p>
      )}
    </>
  );
}

/** The row's edit control: a link, because the form it reveals is a page URL, not client state. */
function EditLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="text-small text-primary underline" aria-label={label}>
      Ubah
    </Link>
  );
}

export function CpMappingRow({ mapping, editHref, layout = 'row' }: CpMappingRowProps) {
  const editLabel = `Ubah CP ${mapping.cp_code}`;
  if (layout === 'card') {
    return (
      <article className="flex flex-col gap-2 rounded-md border border-border-subtle bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-measure tabular-nums text-text">{mapping.cp_code}</p>
          <EditLink href={editHref} label={editLabel} />
        </div>
        <div className="text-body text-text">
          <ElementText element={mapping.element} />
        </div>
        <p className="text-body text-text">{mapping.statement}</p>
        <StatusText status={mapping.validation_status} />
      </article>
    );
  }

  return (
    <TableRow>
      <TableCell className="font-mono text-measure tabular-nums">{mapping.cp_code}</TableCell>
      <TableCell className={cn('max-w-(--measure-max)')}>
        <ElementText element={mapping.element} />
      </TableCell>
      <TableCell className="max-w-(--measure-max)">{mapping.statement}</TableCell>
      <TableCell>
        <StatusText status={mapping.validation_status} />
      </TableCell>
      <TableCell>
        <EditLink href={editHref} label={editLabel} />
      </TableCell>
    </TableRow>
  );
}