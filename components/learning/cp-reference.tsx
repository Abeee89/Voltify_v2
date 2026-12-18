import { VALIDATION_MARKER } from '@/components/admin/cp-mapping-row';
import type { CpReference as CpReferenceRecord } from '@/modules/admin';

/**
 * The CP row of the reading view (`FR-LEARN-002`, CMP-36's companion row).
 *
 * It is a labelled row, not an item of the objective list, because a capaian pembelajaran is the
 * curriculum reference the module serves, not one of the module's own learning objectives. A
 * provisional row carries the frozen marker as text, exactly as the curriculum page does.
 */
export type CpReferenceProps = {
  cp: CpReferenceRecord | null;
};

export function CpReference({ cp }: CpReferenceProps) {
  return (
    <section aria-labelledby="cp-reference-heading" className="flex flex-col gap-3">
      <h2 id="cp-reference-heading" className="text-h2 text-text">
        Capaian pembelajaran
      </h2>
      {cp === null ? (
        <p className="text-body text-text-muted">
          Modul ini belum merujuk capaian pembelajaran pada mata pelajarannya.
        </p>
      ) : (
        <dl className="grid gap-x-6 gap-y-3 rounded-md border border-border-subtle bg-surface p-4 md:grid-cols-2">
          <div className="flex flex-col gap-1">
            <dt className="text-small text-text-muted">Kode</dt>
            <dd className="font-mono tabular-nums text-text">{cp.cp_code}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-small text-text-muted">Elemen</dt>
            <dd className="text-body text-text">
              {cp.element === '' ? 'Belum ada rujukan resmi' : cp.element}
            </dd>
          </div>
          <div className="flex flex-col gap-1 md:col-span-2">
            <dt className="text-small text-text-muted">Pernyataan</dt>
            <dd className="text-body text-text">{cp.statement}</dd>
          </div>
        </dl>
      )}
      {cp?.validation_status === 'provisional' && (
        <p className="text-small font-semibold text-warning">{VALIDATION_MARKER}</p>
      )}
    </section>
  );
}