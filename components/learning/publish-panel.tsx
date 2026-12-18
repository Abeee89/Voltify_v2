'use client';

import { useActionState } from 'react';
import { formatDate } from '@/components/learning/labels';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import type { ActionResult } from '@/platform/errors/http-map';

/**
 * CMP-83 `PublishPanel`: the completeness gate of `OP-LEARN-06` and the archive of `OP-LEARN-07`.
 *
 * `USER-FLOW.md` UF-09 step 6 asks for a panel that lists what is missing rather than a button that
 * refuses after the press, so the checklist is computed by the page from the module it already read
 * and the button stays disabled while anything is listed. The service enforces the same gate under
 * a row lock — this panel is the explanation, not the rule.
 *
 * UF-09 step 7 promises a publication result that states whether the material was indexed.
 * M02 writes `material_chunks` with a null embedding (M04 fills it once `BLK-003` closes), so the
 * success sentence names the stored chunk count and says the vector index is still pending.
 *
 * Archiving is offered beside publication because the editor refuses to change a published module
 * and tells the author to archive it first; without this control that sentence would name a step the
 * interface cannot perform.
 */
export type PublishState =
  ActionResult<{
    readonly module_id: string;
    readonly published_at: Date;
    readonly chunk_count: number;
  }> | null;

export type PublishAction = (state: PublishState, formData: FormData) => Promise<PublishState>;

export type ArchiveState = ActionResult<{ readonly ok: true }> | null;

export type ArchiveAction = (state: ArchiveState, formData: FormData) => Promise<ArchiveState>;

export type PublishPanelProps = {
  publishAction: PublishAction;
  archiveAction: ArchiveAction;
  moduleId: string;
  status: 'draft' | 'published' | 'archived';
  /** One sentence per unmet condition, in the order `publishModule` checks them. */
  missing: readonly string[];
  publishedAt: Date | null;
};

export function PublishPanel({
  publishAction,
  archiveAction,
  moduleId,
  status,
  missing,
  publishedAt,
}: PublishPanelProps) {
  const [publishState, publishFormAction, publishing] = useActionState(publishAction, null);
  const [archiveState, archiveFormAction, archiving] = useActionState(archiveAction, null);

  const publishFailure = publishState?.ok === false ? publishState.error : undefined;
  const archiveFailure = archiveState?.ok === false ? archiveState.error : undefined;
  const complete = missing.length === 0;

  return (
    <div className="flex flex-col gap-4">
      {status === 'published' ? (
        <p className="text-body text-text">
          Modul terbit{publishedAt === null ? '' : ` sejak ${formatDate(publishedAt)}`} dan dapat
          dibaca siswa. Modul yang sudah terbit dibekukan; arsipkan modul untuk mengubah isinya.
        </p>
      ) : complete ? (
        <p className="text-body text-text">
          Modul lengkap: satu tujuan pembelajaran dan satu bagian berisi sudah ada. Setelah terbit,
          modul dapat dibaca siswa pada kelas yang mempelajari mata pelajaran ini.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-body text-text">Modul belum dapat diterbitkan:</p>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-body text-text-muted">
            {missing.map((sentence) => (
              <li key={sentence}>{sentence}</li>
            ))}
          </ul>
        </div>
      )}

      {publishFailure !== undefined && <ErrorBanner message={publishFailure.message} />}
      {publishState?.ok === true && (
        <p role="status" className="text-small text-success">
          Modul terbit. {publishState.data.chunk_count} cuplikan materi tersimpan; vektor AI diisi
          pada tahap berikutnya.
        </p>
      )}
      {archiveFailure !== undefined && <ErrorBanner message={archiveFailure.message} />}
      {archiveState?.ok === true && (
        <p role="status" className="text-small text-success">
          Modul diarsipkan dan tidak lagi dapat dibuka siswa.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {status !== 'published' && (
          <form action={publishFormAction}>
            <input type="hidden" name="module_id" value={moduleId} />
            <Button
              type="submit"
              disabled={!complete}
              loading={publishing}
              loadingLabel="Menerbitkan…"
            >
              Terbitkan
            </Button>
          </form>
        )}
        {status === 'published' && (
          <form action={archiveFormAction}>
            <input type="hidden" name="module_id" value={moduleId} />
            <Button
              type="submit"
              variant="secondary"
              loading={archiving}
              loadingLabel="Mengarsipkan…"
            >
              Arsipkan modul
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}