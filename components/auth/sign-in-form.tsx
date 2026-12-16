'use client';

import { useActionState, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Input } from '@/components/ui/input';
import type { ActionResult } from '@/platform/errors/http-map';
import { ResetRequestForm, type ResetRequestAction } from '@/components/auth/reset-request-form';
import { firstInvalidField, signInNotice } from '@/components/auth/error-notice';

/**
 * The sign-in form of `WIREFRAME-SPEC.md` section 2 and `USER-FLOW.md` UF-01.
 *
 * One component serves both authenticated entry points: the student form asks for the username or
 * NISN and a PIN (`OP-AUTH-01`), the staff form for an email address and a password
 * (`OP-AUTH-02`), and everything else - the error banner above the button, the reveal toggle, the
 * submitting label, the reset link and the focus rule - is identical, so a teacher recognises the
 * screen.
 *
 * The two fields are controlled, which is what `ACCESSIBILITY.md` section 4 rule 4 requires: a
 * failed submission never clears what the reader typed, and a React 19 form action resets
 * uncontrolled fields when it completes.
 */
export type SignInState = ActionResult<{
  readonly redirect: string;
  readonly mustChangeCredential: boolean;
}> | null;

export type SignInAction = (state: SignInState, formData: FormData) => Promise<SignInState>;

export type SignInFormProps = {
  mode: 'student' | 'staff';
  action: SignInAction;
  /** `OP-AUTH-04`, the panel the `Lupa kata sandi?` control reveals. */
  resetAction: ResetRequestAction;
};

export function SignInForm({ mode, action, resetAction }: SignInFormProps) {
  const [state, formAction, pending] = useActionState(action, null);
  const [identifier, setIdentifier] = useState('');
  const [secret, setSecret] = useState('');
  const [resetting, setResetting] = useState(false);

  const failure = state?.ok === false ? state.error : undefined;
  const invalidField = failure === undefined ? undefined : firstInvalidField(failure);

  // `ACCESSIBILITY.md` section 4 rule 3: the summary links to the first invalid field and the form
  // moves focus there. The banner itself is announced by its `role="alert"`.
  useEffect(() => {
    if (invalidField !== undefined) document.getElementById(invalidField)?.focus();
  }, [state, invalidField]);

  if (resetting) {
    return <ResetRequestForm action={resetAction} onCancel={() => setResetting(false)} />;
  }

  const student = mode === 'student';

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <Input
          id={student ? 'identifier' : 'email'}
          name={student ? 'identifier' : 'email'}
          label={student ? 'Nama pengguna atau NISN' : 'Email'}
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          helper="Wajib diisi."
          error={failure?.fields[student ? 'identifier' : 'email']}
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
        />
        <Input
          id="secret"
          name="secret"
          label={student ? 'PIN' : 'Kata sandi'}
          type="password"
          inputMode={student ? 'numeric' : undefined}
          autoComplete="current-password"
          required
          helper="Wajib diisi."
          error={failure?.fields.secret}
          value={secret}
          onChange={(event) => setSecret(event.target.value)}
        />
      </div>

      {failure !== undefined && (
        <ErrorBanner
          message={signInNotice(failure, mode)}
          focusHref={invalidField === undefined ? undefined : `#${invalidField}`}
        />
      )}

      <div className="flex flex-col gap-2">
        <Button type="submit" size="lg" loading={pending} loadingLabel="Memproses…">
          Masuk
        </Button>
        <Button
          type="button"
          variant="quiet"
          size="sm"
          className="self-start"
          onClick={() => setResetting(true)}
        >
          Lupa kata sandi?
        </Button>
      </div>
    </form>
  );
}
