'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { changeCredential, homePathForRole, requireSessionActor } from '@/modules/identity';
import { runAction } from '@/platform/errors/http-map';
import type { ChangeCredentialState } from '@/components/auth/change-credential-form';

/**
 * OP-AUTH-06 on `/ganti-sandi` (`FR-AUTH-006`, `USER-FLOW.md` UF-13 step 5).
 *
 * The actor is resolved before the change, with `requireSessionActor` and the option that keeps
 * this one surface open while `must_change_credential` is set (`AUTH-RBAC.md` section 1 rule 4).
 * Its role is what the redirect needs, and reading it first means the destination cannot be
 * affected by the write that follows: the change ends every *other* session of the account and
 * leaves the caller's own in place.
 */
export async function changeCredentialAction(
  _previous: ChangeCredentialState,
  formData: FormData,
): Promise<ChangeCredentialState> {
  const result = await runAction('OP-AUTH-06', async () => {
    const requestHeaders = await headers();
    const before = await requireSessionActor(requestHeaders, { allowDuringCredentialChange: true });
    const ok = await changeCredential(requestHeaders, {
      current: formData.get('current'),
      next: formData.get('next'),
    });
    return { ...ok, role: before.actor.role };
  });
  if (!result.ok) return result;
  redirect(homePathForRole(result.data.role));
}
