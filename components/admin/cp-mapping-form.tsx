'use client';

import { useActionState, useEffect, useState } from 'react';
import { firstInvalidField } from '@/components/auth/error-notice';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { ActionResult } from '@/platform/errors/http-map';
import type { CpMappingEntry } from '@/modules/admin';
import {
  CP_CODE_MAX_LENGTH,
  CP_ELEMENT_MAX_LENGTH,
  CP_STATEMENT_MAX_LENGTH,
  VALIDATED_NEEDS_ELEMENT_MESSAGE,
} from '@/modules/admin/schema';

/**
 * CMP-78 `CpMappingForm`: the form that writes one CP row (`OP-ADMIN-06`, `FR-ADMIN-003`).
 *
 * `USER-FLOW.md` step 5 gives the curriculum page one job - marking a CP row validated with the
 * official reference in the element field - so the form is that job and nothing else: the status
 * select opens on the row's current value, the element field carries the reference, and the
 * transition rule refuses a `validated` save without one on both sides (this form shows the
 * sentence, `upsertCpMappingSchema` enforces it, the server answers `VALIDATION_FAILED { element }`).
 *
 * The four fields are controlled so a refused save keeps what the administrator typed
 * (`ACCESSIBILITY.md` section 4 rule 4), the summary links to the first invalid field and the form
 * moves focus there (rule 3), and the ids are the request field names, so `#cp_code` is a real
 * anchor. The page renders at most one form at a time, which is what keeps those ids unique.
 */
export type CpMappingState = ActionResult<{ readonly id: string }> | null;

export type CpMappingAction = (state: CpMappingState, formData: FormData) => Promise<CpMappingState>;

export type CpMappingFormProps = {
  action: CpMappingAction;
  /** The subject the row belongs to; always known, from the row or from the page URL. */
  subjectId: string;
  /** The subject's name, for the form's heading. */
  subjectName: string;
  /** The row being replaced, absent when the form creates a new one. */
  mapping?: CpMappingEntry;
  /** The list URL the cancel control returns to. */
  cancelHref: string;
};

const STATUS_OPTIONS = [
  { value: 'provisional', label: 'Sementara (menunggu validasi sekolah)' },
  { value: 'validated', label: 'Tervalidasi' },
] as const;

export function CpMappingForm({
  action,
  subjectId,
  subjectName,
  mapping,
  cancelHref,
}: CpMappingFormProps) {
  const [state, formAction, pending] = useActionState(action, null);
  const [cpCode, setCpCode] = useState(mapping?.cp_code ?? '');
  const [element, setElement] = useState(mapping?.element ?? '');
  const [statement, setStatement] = useState(mapping?.statement ?? '');
  const [status, setStatus] = useState<CpMappingEntry['validation_status']>(
    mapping?.validation_status ?? 'provisional',
  );

  const failure = state?.ok === false ? state.error : undefined;
  const invalidField = failure === undefined ? undefined : firstInvalidField(failure);

  useEffect(() => {
    if (invalidField !== undefined) document.getElementById(invalidField)?.focus();
  }, [state, invalidField]);

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h3 className="text-h3 text-text">{mapping === undefined ? 'Tambah CP' : 'Ubah CP'}</h3>
        <p className="text-small text-text-muted">{subjectName}</p>
      </div>

      <input type="hidden" name="subject_id" value={subjectId} />
      {mapping !== undefined && <input type="hidden" name="id" value={mapping.id} />}

      <div className="flex flex-col gap-4">
        <Input
          id="cp_code"
          name="cp_code"
          label="Kode CP"
          required
          maxLength={CP_CODE_MAX_LENGTH}
          spellCheck={false}
          autoCapitalize="characters"
          helper="Kode dari dokumen resmi, misalnya CP-DDTK-01."
          error={failure?.fields.cp_code}
          value={cpCode}
          onChange={(event) => setCpCode(event.target.value)}
        />
        <Input
          id="element"
          name="element"
          label="Elemen kurikulum"
          maxLength={CP_ELEMENT_MAX_LENGTH}
          helper="Rujukan resmi. Wajib diisi sebelum CP divalidasi."
          error={failure?.fields.element}
          value={element}
          onChange={(event) => setElement(event.target.value)}
        />
        <Textarea
          id="statement"
          name="statement"
          label="Rumusan CP"
          required
          maxLength={CP_STATEMENT_MAX_LENGTH}
          rows={5}
          helper={`Maksimal ${CP_STATEMENT_MAX_LENGTH} karakter.`}
          error={failure?.fields.statement}
          value={statement}
          onChange={(event) => setStatement(event.target.value)}
        />
        <Select
          id="validation_status"
          name="validation_status"
          label="Status validasi"
          options={STATUS_OPTIONS}
          helper={VALIDATED_NEEDS_ELEMENT_MESSAGE}
          error={failure?.fields.validation_status}
          value={status}
          onChange={(event) =>
            setStatus(event.target.value as CpMappingEntry['validation_status'])
          }
        />
      </div>

      {failure !== undefined && (
        <ErrorBanner
          message={failure.message}
          focusHref={invalidField === undefined ? undefined : `#${invalidField}`}
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={pending} loadingLabel="Menyimpan…">
          Simpan CP
        </Button>
        <Button asChild variant="secondary">
          <a href={cancelHref}>Batal</a>
        </Button>
      </div>
    </form>
  );
}