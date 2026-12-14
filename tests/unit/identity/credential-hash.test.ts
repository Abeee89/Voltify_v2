// U-106 (`M01 TEST-PLAN` section 1.1, `AUTH-RBAC.md` section 1): credentials are hashed with
// Argon2id at the OWASP minimum, the stored string carries the parameters it was produced with,
// verification is the library's constant-time comparison, and no plaintext survives the call.

import { describe, expect, it } from 'vitest';
import {
  ARGON2ID_PARAMETERS,
  hashCredential,
  verifyCredential,
} from '@/platform/auth/credential-hash';

const SECRET = 'rahasia-guru-2026';

describe('U-106: Argon2id credential hashing', () => {
  it('hashes one secret into two different Argon2id strings at the policy parameters', async () => {
    const first = await hashCredential('123456');
    const second = await hashCredential('123456');

    expect(first).not.toBe(second);
    expect(first).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(second).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(ARGON2ID_PARAMETERS).toMatchObject({
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1,
    });
  });

  it('writes its own parameters into the hash, so a later policy change keeps old hashes valid', async () => {
    const hash = await hashCredential(SECRET);
    // $argon2id$v=19$m=19456,t=2,p=1$<salt>$<digest>
    expect(hash.split('$')[1]).toBe('argon2id');
    expect(hash.split('$')[3]).toBe('m=19456,t=2,p=1');
  });

  it('stores no plaintext: the hash does not contain the secret', async () => {
    const hash = await hashCredential(SECRET);
    expect(hash).not.toContain(SECRET);
  });

  it('verifies the stored hash for the right secret and refuses another one', async () => {
    const hash = await hashCredential('123456');
    expect(await verifyCredential(hash, '123456')).toBe(true);
    expect(await verifyCredential(hash, '123457')).toBe(false);
    expect(await verifyCredential(hash, '')).toBe(false);
  });

  it('refuses a missing or malformed stored hash instead of throwing', async () => {
    expect(await verifyCredential(null, '123456')).toBe(false);
    expect(await verifyCredential(undefined, '123456')).toBe(false);
    expect(await verifyCredential('', '123456')).toBe(false);
    expect(await verifyCredential('$argon2id$v=19$m=19456,t=2,p=1$not-a-real-encoding', '123456')).toBe(
      false,
    );
  });
});
