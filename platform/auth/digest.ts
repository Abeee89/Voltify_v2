import { createHash } from 'node:crypto';

/*
 * Digest helpers (`AUTH-RBAC.md` sections 2 and 7). The platform stores digests, never the value a
 * digest was taken from: a session cookie token, a throttle identifier and a throttle IP all
 * reach their table as `SHA-256`.
 */

/** Lowercase hex SHA-256 of a UTF-8 value. */
export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}
