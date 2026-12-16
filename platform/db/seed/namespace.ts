import { createHash } from 'node:crypto';

/*
 * Deterministic identifiers (`SEED-DATA-STRATEGY.md` section 6 rule 1): "Identifiers are derived
 * from the namespace UUID and the natural key, so two runs on two machines produce identical keys
 * and a diff between environments is meaningful."
 *
 * The namespace is a fixed random UUID generated once for this project. It is a constant and not a
 * configuration value on purpose: changing it would orphan every row a previous run wrote, which is
 * exactly the property the rule exists to prevent.
 */
export const SEED_NAMESPACE = '4f56bba0-edec-4278-958b-d4bb7162ae3b';

/**
 * The UUIDv5 of the seed namespace and a natural key - the identifier a seeded row carries.
 *
 * UUIDv5 is the RFC's name-based form over SHA-1: the digest of the namespace's 16 bytes followed
 * by the key's UTF-8 bytes, truncated to 16 bytes and stamped with the version (5) and variant
 * (RFC 4122) bits. A natural key is unique per table by construction - an email address, a username,
 * `DDTK`, `2025/2026` - and the human-readable prefix of the key is part of its own shape, so the
 * namespace itself carries no table distinction and two tables cannot collide on one key.
 */
export function seededUuid(naturalKey: string): string {
  const digest = createHash('sha1')
    .update(Buffer.from(SEED_NAMESPACE.replaceAll('-', ''), 'hex'))
    .update(naturalKey, 'utf8')
    .digest()
    .subarray(0, 16);

  digest[6] = ((digest[6] ?? 0) & 0x0f) | 0x50;
  digest[8] = ((digest[8] ?? 0) & 0x3f) | 0x80;

  const hex = digest.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
