// C01-03 unit coverage (supporting `M01 TEST-PLAN` section 1.1, whose unit rows are closed at
// U-101..U-106): the token material of the `verifications` row (`AUTH-RBAC.md` section 2 - opaque,
// SHA-256 digested, single use, fifteen minutes) at the level of what is drawn and what is stored.
// The single-use and expiry behaviour of the row itself is I-104 against the database.

import { describe, expect, it } from 'vitest';
import { sha256Hex } from '@/platform/auth/digest';
import { OPAQUE_TOKEN_BYTES, digestOpaqueToken, mintOpaqueToken } from '@/platform/auth/opaque-token';

describe('the credential-reset token', () => {
  it('draws 256 bits into a base64url value', () => {
    expect(OPAQUE_TOKEN_BYTES).toBe(32);
    expect(mintOpaqueToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('never repeats a draw', () => {
    const draws = Array.from({ length: 64 }, () => mintOpaqueToken());
    expect(new Set(draws).size).toBe(draws.length);
  });

  it('fits the transport bound the schema enforces', () => {
    expect(mintOpaqueToken().length).toBeLessThanOrEqual(128);
  });

  it('stores the lowercase hex SHA-256 and never the token', () => {
    const token = mintOpaqueToken();
    const digest = digestOpaqueToken(token);
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(digest).toBe(sha256Hex(token));
    expect(digestOpaqueToken(token)).toBe(digest);
    expect(digest).not.toContain(token);
    expect(digestOpaqueToken(mintOpaqueToken())).not.toBe(digest);
  });
});
