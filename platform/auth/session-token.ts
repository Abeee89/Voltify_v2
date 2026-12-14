import { randomBytes } from 'node:crypto';
import { sha256Hex } from './digest';

/*
 * Session token material (`AUTH-RBAC.md` section 2, `DATA-DICTIONARY.md` section 2).
 *
 * The token is an opaque 256-bit random value delivered in the `__Host-sid` cookie; the database
 * holds `SHA-256(token)` in `sessions.token_hash` and never the token itself. A database dump
 * therefore contains no usable credential, and the cookie is the only place the token exists.
 *
 * The digest is hex (64 characters) and the token is base64url (43 characters), so the two are
 * distinguishable by shape. `normalizeSessionTokenKey` uses that distinction to stay idempotent:
 * a value that already is a digest is passed through, which is what the lookup paths need, because
 * a row read back from the database carries the digest in the `token` field and is sometimes fed
 * back into a lookup (an expired session cleanup, for example).
 */
export const SESSION_TOKEN_BYTES = 32;

/** Mints a fresh 256-bit session token (43 base64url characters, no padding). */
export function mintSessionToken(): string {
  return randomBytes(SESSION_TOKEN_BYTES).toString('base64url');
}

/** Returns the lowercase hex SHA-256 digest of a session token. */
export function digestSessionToken(token: string): string {
  return sha256Hex(token);
}

/** True when the value already is a stored session token digest. */
export function isSessionTokenDigest(value: string): boolean {
  return /^[0-9a-f]{64}$/.test(value);
}

/** Maps a token or an existing digest to the value that `sessions.token_hash` holds. */
export function normalizeSessionTokenKey(value: string): string {
  return isSessionTokenDigest(value) ? value : digestSessionToken(value);
}
