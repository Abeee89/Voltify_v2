'use client';

import { useActionState, useEffect, useState } from 'react';
import { firstInvalidField } from '@/components/auth/error-notice';
import { SECTION_CONTENT_TYPE_OPTIONS, SECTION_CONTENT_TYPE_LABELS } from '@/components/learning/labels';
import { MarkdownRenderer } from '@/components/learning/markdown-renderer';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { ActionResult } from '@/platform/errors/http-map';
import type { TeacherModuleSection } from '@/modules/learning';
import { SECTION_BODY_MAX_LENGTH, SECTION_HEADING_MAX_LENGTH } from '@/modules/learning/schema';
import type { SectionContentType } from '@/components/learning/labels';

/**
 * CMP-80 `ModuleSectionEditor`: `OP-LEARN-02` and `OP-LEARN-05` for one section.
 *
 * `USER-FLOW.md` UF-09 step 2 asks for a Markdown field, a content-type selector and a live preview,
 * so the body is controlled and `MarkdownRenderer` (CMP-37, the same component the reading view
 * uses) renders beside the field on every keystroke. The body is sanitised by the renderer and again
 * by `saveSectionSchema`, which is what lets the preview show exactly what the student will read
 * without storing anything different.
 *
 * Deleting is the second form of this panel rather than a control on the list: UF-09 gives the
 * section its own editor, and a destructive button beside the field the author is typing into is
 * easier to hit by accident than one below a heading that names the section.
 */
export type SectionEditorState = ActionResult<{ readonly section_id: string }> | null;

export type SectionEditorAction = (
  state: SectionEditorState,
  formData: FormData,
) => Promise<SectionEditorState>;

export type SectionDeleteState = ActionResult<{ readonly ok: true }> | null;

export type SectionDeleteAction = (
  state: SectionDeleteState,
  formData: FormData,
) => Promise<SectionDeleteState>;

export type ModuleSectionEditorProps = {
  saveAction: SectionEditorAction;
  deleteAction: SectionDeleteAction;
  moduleId: string;
  /** The section being edited; absent while adding. */
  section?: TeacherModuleSection;
  /** The position a new section takes when nothing else exists. */
  nextOrder: number;
  /** The editor URL the cancel control returns to. */
  cancelHref: string;
};

export function ModuleSectionEditor({
  saveAction,
  deleteAction,
  moduleId,
  section,
  nextOrder,
  cancelHref,
}: ModuleSectionEditorProps) {
  const [state, saveFormAction, pending] = useActionState(saveAction, null);
  const [deleteState, deleteFormAction, deletePending] = useActionState(deleteAction, null);

  const [heading, setHeading] = useState(section?.heading ?? '');
  const [orderIndex, setOrderIndex] = useState(String(section?.order_index ?? nextOrder));
  const [contentType, setContentType] = useState<SectionContentType>(
    section?.content_type ?? 'text',
  );
  const [body, setBody] = useState(section?.content_markdown ?? '');

  const failure = state?.ok === false ? state.error : undefined;
  const invalidField = failure === undefined ? undefined : firstInvalidField(failure);
  useEffect(() => {
    if (invalidField !== undefined) document.getElementById(invalidField)?.focus();
  }, [state, invalidField]);

  const deleteFailure = deleteState?.ok === false ? deleteState.error : undefined;

  return (
    <div className="flex flex-col gap-6">
      <form action={saveFormAction} className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h3 className="text-h3 text-text">
            {section === undefined ? 'Bagian baru' : `Ubah bagian «${section.heading}»`}
          </h3>
          <p className="text-small text-text-muted">
            Pratinjau di sebelah kanan memakai perender yang sama dengan halaman siswa.
          </p>
        </div>

        <input type="hidden" name="module_id" value={moduleId} />
        {section !== undefined && <input type="hidden" name="section_id" value={section.section_id} />}

        <div className="flex flex-col gap-4">
          <Input
            id="heading"
            name="heading"
            label="Judul bagian"
            required
            maxLength={SECTION_HEADING_MAX_LENGTH}
            helper={`Maksimal ${SECTION_HEADING_MAX_LENGTH} karakter.`}
            error={failure?.fields.heading}
            value={heading}
            onChange={(event) => setHeading(event.target.value)}
          />
          <Input
            id="order_index"
            name="order_index"
            label="Urutan bagian"
            inputMode="numeric"
            required
            helper="Angka 1 dan seterusnya; urutan yang sudah dipakai ditolak."
            error={failure?.fields.order_index}
            value={orderIndex}
            onChange={(event) => setOrderIndex(event.target.value)}
          />
          <Select
            id="content_type"
            name="content_type"
            label="Jenis konten"
            options={SECTION_CONTENT_TYPE_OPTIONS}
            helper={`Jenis yang tersimpan: ${SECTION_CONTENT_TYPE_LABELS[contentType]}.`}
            error={failure?.fields.content_type}
            value={contentType}
            onChange={(event) => setContentType(event.target.value as SectionContentType)}
          />
          <Textarea
            id="content_markdown"
            name="content_markdown"
            label="Isi bagian (Markdown)"
            required
            maxLength={SECTION_BODY_MAX_LENGTH}
            rows={12}
            helper={`Maksimal ${SECTION_BODY_MAX_LENGTH} karakter. Judul, daftar, kode, dan tautan didukung.`}
            error={failure?.fields.content_markdown}
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-2 rounded-md border border-border-subtle bg-surface-muted p-4">
          <p className="text-small font-semibold text-text-muted">Pratinjau</p>
          <MarkdownRenderer body={body} className="rounded-md bg-surface p-4" />
        </div>

        {failure !== undefined && (
          <ErrorBanner
            message={failure.message}
            focusHref={invalidField === undefined ? undefined : `#${invalidField}`}
          />
        )}
        {state?.ok === true && (
          <p role="status" className="text-small text-success">
            Bagian tersimpan.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={pending} loadingLabel="Menyimpan…">
            Simpan bagian
          </Button>
          <Button asChild variant="secondary">
            <a href={cancelHref}>Batal</a>
          </Button>
        </div>
      </form>

      {section !== undefined && (
        <form action={deleteFormAction} className="flex flex-col gap-3 border-t border-border-subtle pt-4">
          <input type="hidden" name="section_id" value={section.section_id} />
          <p className="text-small text-text-muted">
            Menghapus bagian ini menghilangkan isinya dari modul. Hanya modul draf yang dapat
            diubah.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="danger" loading={deletePending} loadingLabel="Menghapus…">
              Hapus bagian ini
            </Button>
          </div>
          {deleteFailure !== undefined && <ErrorBanner message={deleteFailure.message} />}
        </form>
      )}
    </div>
  );
}