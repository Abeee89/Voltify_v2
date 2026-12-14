import 'server-only';
import { hash, verify, type Options } from '@node-rs/argon2';

/*
 * Argon2id credential hashing (`AUTH-RBAC.md` section 1, F-103). Only the hash is stored
 * (`accounts.password_hash`); the plaintext secret exists in the request and inside this function
 * and nowhere else, so nothing here returns it, logs it or keeps it in a module-level value.
 *
 * Parameters are the OWASP minimum for Argon2id: 19 MiB of memory, two passes, one lane. They are
 * a deliberate constant rather than configuration: a stored hash records the parameters it was
 * produced with inside its own `$argon2id$v=19$m=...,t=...,p=...` header, so verification keeps
 * working after a parameter change and a policy change only affects new hashes.
 */
export const ARGON2ID_PARAMETERS: Options = {
  // `Algorithm.Argon2id`. The package declares its enum as an ambient `const enum`, which
  // `isolatedModules` (and a Next.js build) forbids reading, so the member's value is written out.
  algorithm: 2 as NonNullable<Options['algorithm']>,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

/** Hashes a plaintext secret into its `$argon2id$...` representation. */
export function hashCredential(secret: string): Promise<string> {
  return hash(secret, ARGON2ID_PARAMETERS);
}

/**
 * Verifies a secret against a stored hash. The comparison is Argon2id's own constant-time one.
 * A missing or malformed hash returns `false` instead of throwing: a credential row without a
 * usable hash is a failed sign-in, not a 500.
 */
export async function verifyCredential(
  storedHash: string | null | undefined,
  secret: string,
): Promise<boolean> {
  if (!storedHash) return false;
  try {
    return await verify(storedHash, secret);
  } catch {
    return false;
  }
}
