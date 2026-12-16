'use client';

import { useActionState, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Input } from '@/components/ui/input';
import { firstInvalidField, noticeFor } from '@/components/auth/error-notice';
import { ResetLinkProblem } from '@/components/auth/reset-link-problem';
import type { ActionResult } from '@/platform/errors/http-map';

/**
 * `OP-AUTH-05` (`FR-AUTH-006`): the confirmation screen of the reset link, `/reset-sandi`
 * (`USER-FLOW.md` UF-13 steps 2-3, `WIREFRAME-SPEC.md` section 2).
 *
 * The token travels in the link and is carried into the submission as a hidden field; the
 * operation claims it only when the form is submitted, so a reload of the page does not burn it. A
 * link that is expired, already used or never issued is answered with `VALIDATION_FAILED`, which
 * the banner shows while the secret field keeps its value.
 *
 * The helper text below the field states the floor of both policies, because the form does not know
 * whose credential it is setting: a student's secret may be a PIN of six digits, and any password
 * needs eight characters (`AUTH-RBAC.md` section 1).
 */
export type ResetConfirmState = ActionResult<{ readonly redirect: string }> | null;

export type ResetConfirmAction = (
  state: ResetConfirmState,
  formData: FormData,
) => Promise<ResetConfirmState>;

export type ResetConfirmFormProps = {
  action: ResetConfirmAction;
  /** The opaque token of the link. */
  token: string;
};

export function ResetConfirmForm({ action, token }: ResetConfirmFormProps) {
  const [state, formAction, pending] = useActionState(action, null);
  const [secret, setSecret] = useState('');

  const failure = state?.ok === false ? state.error : undefined;
  // A refused token names `token`, a hidden field with no control: the refusal is a page-level one
  // (`ResetLinkProblem`), and the secret field keeps what the reader typed for the rest.
  const tokenProblem = failure?.fields.token;
  const invalidField =
    failure === undefined || tokenProblem !== undefined ? undefined : firstInvalidField(failure);

  useEffect(() => {
    if (invalidField !== undefined) document.getElementById(invalidField)?.focus();
  }, [state, invalidField]);

  if (tokenProblem !== undefined) {
    return <ResetLinkProblem message={tokenProblem} />;
  }

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <input type="hidden" name="token" value={token} />
      <Input
        id="secret"
        name="secret"
        label="Kata sandi baru"
        type="password"
        autoComplete="new-password"
        required
        helper="PIN minimal 6 angka, atau kata sandi minimal 8 karakter."
        error={failure?.fields.secret}
        value={secret}
        onChange={(event) => setSecret(event.target.value)}
      />

      {failure !== undefined && (
        <ErrorBanner
          message={noticeFor(failure)}
          focusHref={invalidField === undefined ? undefined : `#${invalidField}`}
        />
      )}

      <Button type="submit" size="lg" loading={pending} loadingLabel="Memproses…">
        Simpan kata sandi
      </Button>
    </form>
  );
}
