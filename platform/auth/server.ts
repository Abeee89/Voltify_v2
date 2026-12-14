/*
 * Better Auth server instance (`ADR-0004`, `AUTH-RBAC.md` sections 1-2). C01-01 owns the
 * wiring and the capability check; the identity module (C01-02) owns credentials, sessions,
 * revocation and the persisted throttle, and imports `auth` from here.
 *
 * Decisions visible in this configuration:
 * - Drizzle adapter over the M01 tables: Better Auth's models are singular (`user`, `session`,
 *   `account`, `verification`) and the tables are plural, so the map below is explicit. Logical
 *   fields are mapped to the physical snake_case columns of `platform/db/schema`.
 * - `advanced.database.generateId` returns a UUID because every M01 primary key is `uuid`;
 *   Better Auth's default identifier is a random string that the column would reject.
 * - Session lifetime: one global `session.expiresIn` exists, so it is the longest lifetime and
 *   `databaseHooks.session.create.before` writes the role's own `expires_at` (`session-lifetime.ts`).
 *   Session refresh is disabled so a row keeps the lifetime of the role that created it.
 * - Cookie: `__Host-sid`, HttpOnly, Secure, SameSite=Lax (`AUTH-RBAC.md` section 2). Better Auth
 *   prepends `__Secure-` to every cookie name when it considers itself secure, which would make
 *   the name `__Secure-__Host-sid`; `useSecureCookies: false` suppresses that prefix and the
 *   `__Host-` name then forces `Secure`, `Path=/` and no `Domain` in better-call's serializer.
 * - `rateLimit` is off: `AUTH-RBAC.md` section 2 requires counters persisted in `login_attempts`,
 *   and an in-memory limiter is useless on serverless instances (R-103). C01-02 adds it.
 * - `emailAndPassword.password` hooks are Argon2id (`credential-hash.ts`), so scrypt is never
 *   used (F-103 closed). The session token is minted and digested in `session-token-store.ts`,
 *   so `sessions.token_hash` holds `SHA-256(token)` and the token lives only in the cookie (F-102).
 * - `advanced.database.validateSchema` is off because Better Auth expects `user.email_verified`
 *   and `user.image`, which the M01 data design deliberately omits (F-104).
 */

import 'server-only';
import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { username } from 'better-auth/plugins/username';
import { eq } from 'drizzle-orm';
import { getEnv } from '@/platform/config/env';
import { db } from '@/platform/db/client';
import { accounts, sessions, users, verifications } from '@/platform/db/schema';
import { hashCredential, verifyCredential } from './credential-hash';
import { withSessionTokenDigest } from './session-token-store';
import {
  sessionCookieMaxAgeSeconds,
  sessionExpiresAt,
  type SessionRole,
} from './session-lifetime';

const env = getEnv();

/** The session cookie name required by `AUTH-RBAC.md` section 2. */
export const SESSION_COOKIE_NAME = '__Host-sid';

/** `users_username_shape`: six to twenty ASCII alphanumerics. */
const USERNAME_PATTERN = /^[A-Za-z0-9]{6,20}$/;

/** The role of a user row, or `undefined` when the row is gone. */
async function roleOf(userId: string): Promise<SessionRole | undefined> {
  const [row] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return row?.role;
}

export const auth = betterAuth({
  appName: 'E-Learning Dasar Listrik',
  secret: env.AUTH_SECRET,
  baseURL: env.PUBLIC_SITE_URL,

  database: withSessionTokenDigest(
    drizzleAdapter(db, {
      provider: 'pg',
      schema: {
        user: users,
        session: sessions,
        account: accounts,
        verification: verifications,
      },
    }),
  ),

  advanced: {
    database: {
      generateId: () => crypto.randomUUID(),
      validateSchema: false,
    },
    useSecureCookies: false,
    cookies: {
      session_token: { name: SESSION_COOKIE_NAME },
    },
  },

  emailAndPassword: {
    enabled: true,
    // Teachers, admins and students are created by the admin module (C01-05), never by sign-up.
    disableSignUp: true,
    password: {
      hash: hashCredential,
      verify: ({ hash, password }) => verifyCredential(hash, password),
    },
  },

  user: {
    // Physical columns are snake_case (`platform/db/schema`): a logical field with no mapping is
    // looked up under its camelCase name and the lookup fails (F-104 records the same gap for
    // the two fields the M01 data design has no column for).
    fields: {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
    additionalFields: {
      // `input: false`: a client can never set its own role, status or reset flag.
      role: { type: 'string', required: false, input: false },
      status: { type: 'string', required: false, input: false },
      mustChangeCredential: {
        type: 'boolean',
        required: false,
        input: false,
        fieldName: 'must_change_credential',
      },
    },
  },

  session: {
    expiresIn: sessionCookieMaxAgeSeconds(env),
    // A row keeps the lifetime of the role that created it until it expires or is deleted.
    disableSessionRefresh: true,
    fields: {
      token: 'token_hash',
      userId: 'user_id',
      expiresAt: 'expires_at',
      ipAddress: 'ip_hash',
      userAgent: 'user_agent',
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
    additionalFields: {
      // `sessions.revoked_at` (`AUTH-RBAC.md` section 2) is the platform's own revocation marker;
      // the library does not know it. Declaring it here lets the guard read it from the session it
      // already loads, instead of paying a second query on every request (F-106).
      revokedAt: { type: 'date', required: false, input: false, fieldName: 'revoked_at' },
    },
  },

  account: {
    fields: {
      userId: 'user_id',
      providerId: 'provider_id',
      accountId: 'account_id',
      password: 'password_hash',
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
  },

  verification: {
    fields: {
      value: 'token_hash',
      expiresAt: 'expires_at',
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
  },

  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          // Fail closed: an unreadable role gets the shortest lifetime (admin, 8 hours).
          const role = (await roleOf(session.userId)) ?? 'admin';
          return { data: { ...session, expiresAt: sessionExpiresAt(role, env) } };
        },
      },
    },
  },

  rateLimit: { enabled: false },

  plugins: [
    username({
      displayUsername: false,
      usernameValidator: (value) => USERNAME_PATTERN.test(value),
      schema: { user: { fields: { username: 'username_nisn' } } },
    }),
    // Must stay last: it copies the Set-Cookie headers of an API call into the Next.js response.
    nextCookies(),
  ],
});

export type Auth = typeof auth;
