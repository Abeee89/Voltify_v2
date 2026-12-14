import { randomBytes } from 'node:crypto';
import { sha256Hex } from './digest';

/*
 * Opaque single-use token material for the `verifications` table (`AUTH-RBAC.md` section 2,
 * `DATA-DICTIONARY.md` section 2): the credential-reset token of OP-AUTH-04/OP-AUTH-05 today.
 *
 * Same shape and same rule as the session token of `session-token.ts`: the value is a 256-bit
 * random draw in base64url, the table holds only its hex SHA-256 in `verifications.token_hash`,
 * and the plaintext exists in the request and in the delivery channel and nowhere else. `digest.ts`
 * owns the one digest function, this module names the token's own use of it, so a future
 * notification or class-code token can reuse the primitive without borrowing session vocabulary.
 */
export const OPAQUE_TOKEN_BYTES = 32;

/** Mints a fresh 256-bit opaque token (43 base64url characters, no padding). */
export function mintOpaqueToken(): string {
  return randomBytes(OPAQUE_TOKEN_BYTES).toString('base64url');
}

/** Returns the lowercase hex SHA-256 digest that `verifications.token_hash` holds. */
export function digestOpaqueToken(token: string): string {
  return sha256Hex(token);
}
