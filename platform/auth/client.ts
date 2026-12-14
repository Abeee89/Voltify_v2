/*
 * Browser-side Better Auth client (`AUTH-RBAC.md` section 1). Sign-in screens (C01-04, C01-05)
 * import `authClient` from here; nothing in this module reads a secret, so it is safe in a
 * client bundle. Server code uses `auth.api` from `platform/auth/server.ts` instead.
 *
 * `better-auth/react` is used rather than the vanilla client because the app is React: the same
 * instance provides `useSession` for components and `signIn`/`signOut` for forms. The `username`
 * client plugin is required for `signIn.username()` — students authenticate with `username_nisn`.
 */

'use client';

import { createAuthClient } from 'better-auth/react';
import { usernameClient } from 'better-auth/client/plugins';

export const authClient = createAuthClient({
  plugins: [usernameClient()],
});

/** Staff sign-in (`signIn.email`) and student sign-in (`signIn.username`). */
export const { signIn, signOut, useSession } = authClient;
