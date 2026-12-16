'use client';

import { useActionState, useEffect, useState } from 'react';
import { firstInvalidField } from '@/components/auth/error-notice';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { ActionResult } from '@/platform/errors/http-map';
import type { CpOption, SubjectOption } from '@/modules/admin';
import type { TeacherModule } from '@/modules/learning';
import {
  MODULE_ORDER_MAX,
  MODULE_ORDER_MIN,
  MODULE_SUMMARY_MAX_LENGTH,
  MODULE_TITLE_MAX_LENGTH,
} from '@/modules/learning/schema';

/**
 * CMP-79 `ModuleMetaForm`: `OP-LEARN-01` on the module list (create) and in the editor (edit).
 *
 * `USER-FLOW.md` UF-09 step 1 opens the draft form on the metadata, so the create mode posts the
 * four fields that make a module exist and nothing else — the CP reference needs a subject to pick
 * from, and the subject of a module is decided when it is created, which is why `cp_mapping_id`
 * appears in the editor's form only.
 *
 * The subject may still be changed in the editor, because `OP-LEARN-01` accepts `subject_id` on an
 * update; doing so drops the CP reference in the same save (the picker is disabled and submits the
 * empty value), so a module can never point at a CP row of the subject it just left.
 *
 * The fields are controlled so a refused save keeps what the teacher typed
 * (`ACCESSIBILITY.md` §4 rule 4), and the summary links to the first refused field (rule 3); the
 * page renders at most one field-bearing form at a time, so the ids also name request fields.
 */
export type ModuleMetaState = ActionResult<{ readonly module_id: string }> | null;

export type ModuleMetaAction = (
  state: ModuleMetaState,
  formData: FormData,
) => Promise<ModuleMetaState>;

export type ModuleMetaFormProps = {
  action: ModuleMetaAction;
  mode: 'create' | 'edit';
  /** The active subjects the create form may choose from. */
  subjects: readonly SubjectOption[];
  /** The module being edited; absent while creating. */
  module?: TeacherModule;
  /** The CP rows of the module's own subject; absent while creating. */
  cpOptions?: readonly CpOption[];
  /** The list or editor the cancel control returns to. */
  cancelHref: string;
};

export function ModuleMetaForm({
  action,
  mode,
  subjects,
  module,
  cpOptions = [],
  cancelHref,
}: ModuleMetaFormProps) {
  const [state, formAction, pending] = useActionState(action, null);
  const [subjectId, setSubjectId] = useState(module?.subject_id ?? subjects[0]?.subject_id ?? '');
  const [title, setTitle] = useState(module?.title ?? '');
  const [summary, setSummary] = useState(module?.summary ?? '');
  const [orderIndex, setOrderIndex] = useState(String(module?.order_index ?? 1));
  const [cpMappingId, setCpMappingId] = useState(module?.cp_mapping_id ?? '');

  const failure = state?.ok === false ? state.error : undefined;
  const invalidField = failure === undefined ? undefined : firstInvalidField(failure);
  useEffect(() => {
    if (invalidField !== undefined) document.getElementById(invalidField)?.focus();
  }, [state, invalidField]);

  const subjectChanged = module !== undefined && subjectId !== module.subject_id;
  const currentCp =
    module?.cp_mapping_id !== null &&
    module?.cp_mapping_id !== undefined &&
    !cpOptions.some((option) => option.cp_mapping_id === module.cp_mapping_id)
      ? [{ value: module.cp_mapping_id, label: 'Rujukan CP saat ini' }]
      : [];
  const cpOptionsList = [
    { value: '', label: 'Tanpa rujukan CP' },
    ...currentCp,
    ...cpOptions.map((option) => ({
      value: option.cp_mapping_id,
      label:
        option.validation_status === 'validated'
          ? `${option.cp_code} · tervalidasi`
          : `${option.cp_code} · sementara`,
    })),
  ];

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h3 className="text-h3 text-text">
          {mode === 'create' ? 'Modul baru' : 'Metadata modul'}
        </h3>
        <p className="text-small text-text-muted">
          {mode === 'create'
            ? 'Modul dibuat sebagai draf dan hanya terlihat oleh Anda sampai diterbitkan.'
            : 'Mata pelajaran dan posisi modul di dalamnya. Rujukan CP opsional.'}
        </p>
      </div>

      {module !== undefined && <input type="hidden" name="module_id" value={module.module_id} />}
      {/*
       * The CP reference travels in a hidden field: the picker below cannot express "clear the
       * reference" on its own, because a disabled control submits nothing and the picker is
       * disabled exactly when the subject has just been changed.
       */}
      <input type="hidden" name="cp_mapping_id" value={subjectChanged ? '' : cpMappingId} />

      <div className="flex flex-col gap-4">
        <Select
          id="subject_id"
          name="subject_id"
          label="Mata pelajaran"
          options={subjects.map((subject) => ({
            value: subject.subject_id,
            label: `${subject.subject_name} (${subject.subject_code})`,
          }))}
          helper={
            subjectChanged
              ? 'Menyimpan mata pelajaran lain menghapus rujukan CP modul ini.'
              : undefined
          }
          error={failure?.fields.subject_id}
          value={subjectId}
          onChange={(event) => setSubjectId(event.target.value)}
        />
        <Input
          id="title"
          name="title"
          label="Judul modul"
          required
          maxLength={MODULE_TITLE_MAX_LENGTH}
          helper={`Maksimal ${MODULE_TITLE_MAX_LENGTH} karakter, misalnya Hukum Ohm.`}
          error={failure?.fields.title}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Textarea
          id="summary"
          name="summary"
          label="Ringkasan"
          maxLength={MODULE_SUMMARY_MAX_LENGTH}
          rows={3}
          helper={`Satu atau dua kalimat. Maksimal ${MODULE_SUMMARY_MAX_LENGTH} karakter.`}
          error={failure?.fields.summary}
          value={summary}
          onChange={(event) => setSummary(event.target.value)}
        />
        <Input
          id="order_index"
          name="order_index"
          label={`Urutan dalam mata pelajaran (${MODULE_ORDER_MIN}–${MODULE_ORDER_MAX})`}
          inputMode="numeric"
          required
          helper="Posisi modul di antara modul lain pada mata pelajaran yang sama."
          error={failure?.fields.order_index}
          value={orderIndex}
          onChange={(event) => setOrderIndex(event.target.value)}
        />
        {mode === 'edit' && (
          <Select
            id="cp_mapping_id"
            name="cp_mapping_id_picker"
            label="Capaian pembelajaran"
            options={cpOptionsList}
            disabled={subjectChanged}
            helper={
              subjectChanged
                ? 'Rujukan CP mengikuti mata pelajaran; simpan dulu, lalu pilih CP-nya.'
                : 'Baris sementara ditandai sampai sekolah mengesahkan rujukannya.'
            }
            error={failure?.fields.cp_mapping_id}
            value={subjectChanged ? '' : cpMappingId}
            onChange={(event) => setCpMappingId(event.target.value)}
          />
        )}
      </div>

      {failure !== undefined && (
        <ErrorBanner
          message={failure.message}
          focusHref={invalidField === undefined ? undefined : `#${invalidField}`}
        />
      )}
      {state?.ok === true && (
        <p role="status" className="text-small text-success">
          Metadata tersimpan.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={pending} loadingLabel="Menyimpan…">
          {mode === 'create' ? 'Buat modul' : 'Simpan metadata'}
        </Button>
        <Button asChild variant="secondary">
          <a href={cancelHref}>Batal</a>
        </Button>
      </div>
    </form>
  );
}