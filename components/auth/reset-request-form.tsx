'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Input } from '@/components/ui/input';
import { firstInvalidField, noticeFor } from '@/components/auth/error-notice';
import type { ActionResult } from '@/platform/errors/http-map';

/**
 * `OP-AUTH-04` (`FR-AUTH-006`): the reset request of `WIREFRAME-SPEC.md` section 2, revealed by
 * `Lupa kata sandi?` on either sign-in form (`USER-FLOW.md` UF-13 step 1).
 *
 * The operation answers `accepted: true` for every identifier, so this panel can only say that the
 * request was recorded. It does not claim a delivery: no mail or SMS provider is approved in M01,
 * so the token the operation mints has no channel yet (F-118, `SEED`-independent), and the panel
 * names the remedy that exists today - the teacher or the administrator.
 */
export type ResetRequestState = ActionResult<{ readonly accepted: true }> | null;

export type ResetRequestAction = (
  state: ResetRequestState,
  formData: FormData,
) => Promise<ResetRequestState>;

export type ResetRequestFormProps = {
  action: ResetRequestAction;
  /** Returns to the sign-in form. */
  onCancel: () => void;
};

export function ResetRequestForm({ action, onCancel }: ResetRequestFormProps) {
  const [state, formAction, pending] = useActionState(action, null);
  const [identifier, setIdentifier] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);

  const accepted = state?.ok === true;
  const failure = state?.ok === false ? state.error : undefined;
  const invalidField = failure === undefined ? undefined : firstInvalidField(failure);

  // The panel replaces the form, so focus moves to its heading: a screen reader reads the outcome
  // without a second live region on the page (`COMPONENT-INVENTORY.md` section 8 rule 3).
  useEffect(() => {
    if (accepted) headingRef.current?.focus();
  }, [accepted]);

  if (accepted) {
    return (
      <div className="flex flex-col gap-2">
        <h2 ref={headingRef} tabIndex={-1} className="text-h2 text-text">
          Permintaan reset diterima
        </h2>
        <p className="text-body text-text-muted">
          Bila akun itu ada, permintaannya tercatat. Hubungi guru atau administrator Anda bila
          tautan reset belum Anda terima.
        </p>
        <div>
          <Button type="button" variant="secondary" onClick={onCancel}>
            Kembali ke halaman masuk
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <Input
        id="identifier"
        name="identifier"
        label="NISN, nama pengguna, atau email"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        helper="Wajib diisi."
        error={failure?.fields.identifier}
        value={identifier}
        onChange={(event) => setIdentifier(event.target.value)}
      />

      {failure !== undefined && (
        <ErrorBanner
          message={noticeFor(failure)}
          focusHref={invalidField === undefined ? undefined : `#${invalidField}`}
        />
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" loading={pending} loadingLabel="Memproses…">
          Kirim permintaan reset
        </Button>
        <Button type="button" variant="secondary" size="lg" onClick={onCancel}>
          Batal
        </Button>
      </div>
    </form>
  );
}
