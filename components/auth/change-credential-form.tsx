'use client';

import { useActionState, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Input } from '@/components/ui/input';
import { firstInvalidField, noticeFor } from '@/components/auth/error-notice';
import type { ActionResult } from '@/platform/errors/http-map';

/**
 * `OP-AUTH-06` (`FR-AUTH-006`): the credential change, `/ganti-sandi`
 * (`USER-FLOW.md` UF-13 steps 4-5, `WIREFRAME-SPEC.md` section 2).
 *
 * This is the one screen a session with `must_change_credential` may reach, and every role may
 * reach it with a current secret: a student changes a PIN, staff change a password. The operation
 * clears the flag and ends every *other* session of the account, so the form itself stays valid
 * while the tabs that were open elsewhere stop working.
 *
 * `forced` only changes what the page explains: the flag is the server's, and a reader who arrives
 * here on their own is told nothing about a state they are not in.
 */
export type ChangeCredentialState = ActionResult<{
  readonly ok: true;
  readonly role: 'admin' | 'teacher' | 'student';
}> | null;

export type ChangeCredentialAction = (
  state: ChangeCredentialState,
  formData: FormData,
) => Promise<ChangeCredentialState>;

export type ChangeCredentialFormProps = {
  action: ChangeCredentialAction;
  /** Whether the session arrived here because `must_change_credential` is set. */
  forced: boolean;
};

export function ChangeCredentialForm({ action, forced }: ChangeCredentialFormProps) {
  const [state, formAction, pending] = useActionState(action, null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');

  const failure = state?.ok === false ? state.error : undefined;
  const invalidField = failure === undefined ? undefined : firstInvalidField(failure);

  useEffect(() => {
    if (invalidField !== undefined) document.getElementById(invalidField)?.focus();
  }, [state, invalidField]);

  return (
    <form action={formAction} className="flex flex-col gap-6">
      {forced && (
        <p className="text-body text-text-muted">
          Anda harus mengganti kata sandi sebelum melanjutkan. Halaman lain belum dapat dibuka
          sampai perubahan ini tersimpan.
        </p>
      )}

      <div className="flex flex-col gap-4">
        <Input
          id="current"
          name="current"
          label="Kata sandi saat ini"
          type="password"
          autoComplete="current-password"
          required
          helper="Wajib diisi."
          error={failure?.fields.current}
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
        />
        <Input
          id="next"
          name="next"
          label="Kata sandi baru"
          type="password"
          autoComplete="new-password"
          required
          helper="PIN minimal 6 angka, atau kata sandi minimal 8 karakter."
          error={failure?.fields.next}
          value={next}
          onChange={(event) => setNext(event.target.value)}
        />
      </div>

      {failure !== undefined && (
        <ErrorBanner
          message={noticeFor(failure)}
          focusHref={invalidField === undefined ? undefined : `#${invalidField}`}
        />
      )}

      <Button type="submit" size="lg" loading={pending} loadingLabel="Memproses…">
        Simpan kata sandi baru
      </Button>
    </form>
  );
}
