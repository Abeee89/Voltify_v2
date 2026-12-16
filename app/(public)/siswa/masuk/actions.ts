'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { requestReset, signInStudent } from '@/modules/identity';
import { runAction } from '@/platform/errors/http-map';
import type { ResetRequestState } from '@/components/auth/reset-request-form';
import type { SignInState } from '@/components/auth/sign-in-form';

/*
 * The two operations `/siswa/masuk` submits. Same boundary as the staff route, on `OP-AUTH-01`: the
 * student identifier is the username or the NISN, and the secret is a PIN.
 */

/** OP-AUTH-01: a student signs in with a username or NISN and a PIN. */
export async function signInStudentAction(
  _previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const result = await runAction('OP-AUTH-01', async () =>
    signInStudent(await headers(), {
      identifier: formData.get('identifier'),
      secret: formData.get('secret'),
    }),
  );
  if (!result.ok) return result;
  redirect(result.data.redirect);
}

/** OP-AUTH-04: the reset request, available from either sign-in form. */
export async function requestResetAction(
  _previous: ResetRequestState,
  formData: FormData,
): Promise<ResetRequestState> {
  return runAction('OP-AUTH-04', async () =>
    requestReset({ identifier: formData.get('identifier') }),
  );
}
