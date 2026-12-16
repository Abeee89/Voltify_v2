'use client';

import { useActionState, useEffect, useState } from 'react';
import { firstInvalidField } from '@/components/auth/error-notice';
import {
  COGNITIVE_LEVEL_OPTIONS,
  COGNITIVE_LEVEL_LABELS,
  type CognitiveLevel,
} from '@/components/learning/labels';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { ActionResult } from '@/platform/errors/http-map';
import type { TeacherModuleObjective } from '@/modules/learning';
import { OBJECTIVE_CODE_MAX_LENGTH, OBJECTIVE_STATEMENT_MAX_LENGTH } from '@/modules/learning/schema';

/**
 * CMP-81 `ModuleObjectiveEditor`: `OP-LEARN-04` for one learning objective.
 *
 * `USER-FLOW.md` UF-09 step 4 gives the form one rule to explain — the `TP-\d{2}` code and the
 * cognitive level — so the helper text states the pattern instead of leaving the author to discover
 * it through a refusal. There is no delete control: the frozen operation set of `API-SPEC.md` §5 has
 * no objective delete, so an objective is corrected rather than removed (F-150).
 */
export type ObjectiveEditorState = ActionResult<{ readonly objective_id: string }> | null;

export type ObjectiveEditorAction = (
  state: ObjectiveEditorState,
  formData: FormData,
) => Promise<ObjectiveEditorState>;

export type ModuleObjectiveEditorProps = {
  action: ObjectiveEditorAction;
  moduleId: string;
  /** The objective being edited; absent while adding. */
  objective?: TeacherModuleObjective;
  /** The position a new objective takes when nothing else exists. */
  nextOrder: number;
  /** The editor URL the cancel control returns to. */
  cancelHref: string;
};

export function ModuleObjectiveEditor({
  action,
  moduleId,
  objective,
  nextOrder,
  cancelHref,
}: ModuleObjectiveEditorProps) {
  const [state, formAction, pending] = useActionState(action, null);
  const [code, setCode] = useState(objective?.code ?? '');
  const [statement, setStatement] = useState(objective?.statement ?? '');
  const [level, setLevel] = useState<CognitiveLevel>(objective?.cognitive_level ?? 'c1');
  const [orderIndex, setOrderIndex] = useState(String(objective?.order_index ?? nextOrder));

  const failure = state?.ok === false ? state.error : undefined;
  const invalidField = failure === undefined ? undefined : firstInvalidField(failure);
  useEffect(() => {
    if (invalidField !== undefined) document.getElementById(invalidField)?.focus();
  }, [state, invalidField]);

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h3 className="text-h3 text-text">
          {objective === undefined ? 'Tujuan baru' : `Ubah tujuan «${objective.code}»`}
        </h3>
        <p className="text-small text-text-muted">
          Tujuan pembelajaran mengikuti kode TP dari dokumen kurikulum sekolah.
        </p>
      </div>

      <input type="hidden" name="module_id" value={moduleId} />
      {objective !== undefined && (
        <input type="hidden" name="objective_id" value={objective.objective_id} />
      )}

      <div className="flex flex-col gap-4">
        <Input
          id="code"
          name="code"
          label="Kode tujuan pembelajaran"
          required
          maxLength={OBJECTIVE_CODE_MAX_LENGTH}
          spellCheck={false}
          autoCapitalize="characters"
          helper="Dua digit setelah TP, misalnya TP-01 atau TP-06."
          error={failure?.fields.code}
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
        <Textarea
          id="statement"
          name="statement"
          label="Rumusan tujuan"
          required
          maxLength={OBJECTIVE_STATEMENT_MAX_LENGTH}
          rows={3}
          helper={`Maksimal ${OBJECTIVE_STATEMENT_MAX_LENGTH} karakter, satu kalimat yang dapat diamati.`}
          error={failure?.fields.statement}
          value={statement}
          onChange={(event) => setStatement(event.target.value)}
        />
        <Select
          id="cognitive_level"
          name="cognitive_level"
          label="Tingkat kognitif"
          options={COGNITIVE_LEVEL_OPTIONS}
          helper={`Tersimpan sebagai ${COGNITIVE_LEVEL_LABELS[level]}.`}
          error={failure?.fields.cognitive_level}
          value={level}
          onChange={(event) => setLevel(event.target.value as CognitiveLevel)}
        />
        <Input
          id="order_index"
          name="order_index"
          label="Urutan tujuan"
          inputMode="numeric"
          required
          helper="Angka 1 dan seterusnya."
          error={failure?.fields.order_index}
          value={orderIndex}
          onChange={(event) => setOrderIndex(event.target.value)}
        />
      </div>

      {failure !== undefined && (
        <ErrorBanner
          message={failure.message}
          focusHref={invalidField === undefined ? undefined : `#${invalidField}`}
        />
      )}
      {state?.ok === true && (
        <p role="status" className="text-small text-success">
          Tujuan tersimpan.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={pending} loadingLabel="Menyimpan…">
          Simpan tujuan
        </Button>
        <Button asChild variant="secondary">
          <a href={cancelHref}>Batal</a>
        </Button>
      </div>
    </form>
  );
}