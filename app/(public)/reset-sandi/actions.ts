'use server';

import { redirect } from 'next/navigation';
import { confirmReset } from '@/modules/identity';
import { runAction } from '@/platform/errors/http-map';
import type { ResetConfirmState } from '@/components/auth/reset-confirm-form';

/**
 * OP-AUTH-05 on `/reset-sandi` (`FR-AUTH-006`, `USER-FLOW.md` UF-13 steps 2-3).
 *
 * The token is submitted with the new secret, so a page reload does not burn the link; the
 * operation owns the single-use claim and answers `VALIDATION_FAILED` for a token that is expired,
 * already used or never issued. On success the answer is the sign-in path, because the reset has
 * revoked every session of the account and its owner must sign in with the secret they just set.
 */
export async function resetConfirmAction(
  _previous: ResetConfirmState,
  formData: FormData,
): Promise<ResetConfirmState> {
  const result = await runAction('OP-AUTH-05', async () =>
    confirmReset({
      token: formData.get('token'),
      secret: formData.get('secret'),
    }),
  );
  if (!result.ok) return result;
  redirect(result.data.redirect);
}
