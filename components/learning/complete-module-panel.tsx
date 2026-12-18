'use client';

import { useActionState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import type { CompleteModuleResult } from '@/modules/analytics';
import type { ActionResult } from '@/platform/errors/http-map';

/**
 * CMP-38's action half: reaching the last section fires completion once.
 *
 * The panel is a real form so the control still exists without JavaScript; when JavaScript is
 * available the effect submits the form once on mount, which is what "reaching the last section"
 * means for a reader who navigated there. The server enforces the same once-only rule with the
 * unique key and the event insert, so a second submission (a retry, a second tab) is harmless.
 */
export type CompleteModuleState = ActionResult<CompleteModuleResult> | null;

export type CompleteModuleAction = (
  state: CompleteModuleState,
  formData: FormData,
) => Promise<CompleteModuleState>;

export type CompleteModulePanelProps = {
  moduleId: string;
  sectionId: string;
  alreadyCompleted: boolean;
  action: CompleteModuleAction;
};

export function CompleteModulePanel({
  moduleId,
  sectionId,
  alreadyCompleted,
  action,
}: CompleteModulePanelProps) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);

  const completed = alreadyCompleted || state?.ok === true;

  useEffect(() => {
    if (completed || submitted.current) return;
    submitted.current = true;
    formRef.current?.requestSubmit();
  }, [completed]);

  useEffect(() => {
    if (state?.ok === true) router.refresh();
  }, [state, router]);

  if (completed) {
    return (
      <p role="status" className="text-body text-success">
        {alreadyCompleted
          ? 'Modul ini sudah selesai. Kemajuan Anda tersimpan.'
          : 'Modul selesai. Kemajuan Anda tersimpan.'}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {state?.ok === false && <ErrorBanner message={state.error.message} />}
      <form ref={formRef} action={formAction}>
        <input type="hidden" name="module_id" value={moduleId} />
        <input type="hidden" name="section_id" value={sectionId} />
        <Button type="submit" loading={pending} loadingLabel="Menyelesaikan…">
          Selesaikan modul
        </Button>
      </form>
    </div>
  );
}