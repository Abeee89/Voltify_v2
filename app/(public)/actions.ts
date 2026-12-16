'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { SIGN_IN_PATH, signOut } from '@/modules/identity';
import { runAction } from '@/platform/errors/http-map';

/**
 * `OP-AUTH-03`: ends the session of the caller and answers the sign-in path. It lives with the
 * public entry points because that is where it lands, and because every member shell needs it and
 * none of them may own the other's copy of it.
 *
 * The operation is idempotent (a missing or unreadable cookie is "nothing to delete"), so the
 * action cannot fail in a way the reader must act on; the envelope is still the contract's shape,
 * and a failure would be the `INTERNAL` of an unreachable break rather than a state to recover
 * from.
 */
export async function signOutAction(): Promise<void> {
  const result = await runAction('OP-AUTH-03', async () => signOut(await headers()));
  if (!result.ok) redirect(SIGN_IN_PATH);
  redirect(result.data.redirect);
}
