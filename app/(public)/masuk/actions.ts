'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { requestReset, signInStaff } from '@/modules/identity';
import { runAction } from '@/platform/errors/http-map';
import type { ResetRequestState } from '@/components/auth/reset-request-form';
import type { SignInState } from '@/components/auth/sign-in-form';

/*
 * The two operations `/masuk` submits. The action is a thin boundary: it reads the form fields,
 * names the operation, and lets the identity module answer - the service validates the same input
 * and raises the `AppError` the envelope carries, so the messages a reader sees come from one
 * catalogue (`API-ERROR-HANDLING.md` section 5).
 */

/** OP-AUTH-02: a teacher or an administrator signs in with an email address and a password. */
export async function signInStaffAction(
  _previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const result = await runAction('OP-AUTH-02', async () =>
    signInStaff(await headers(), {
      email: formData.get('email'),
      secret: formData.get('secret'),
    }),
  );
  if (!result.ok) return result;
  // Outside the run: a redirect is control flow, and the session cookie it carries is set by the
  // response rather than by the value the action would have returned.
  redirect(result.data.redirect);
}

/** OP-AUTH-04: the reset request of `Lupa kata sandi?`. It answers on the page, without a redirect. */
export async function requestResetAction(
  _previous: ResetRequestState,
  formData: FormData,
): Promise<ResetRequestState> {
  return runAction('OP-AUTH-04', async () =>
    requestReset({ identifier: formData.get('identifier') }),
  );
}
