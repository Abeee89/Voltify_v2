/*
 * M01 rate-limit configuration (`AUTH-RBAC.md` section 7, `API-SPEC.md` sections 3–4).
 * C01-01 wires the constants; the persisted throttle itself lands with the identity module
 * (C01-02) so the counter survives restarts (`login_attempts` table, R-103).
 */

export const limits = {
  /** Failed sign-ins for one identifier that trigger the lockout window. */
  loginMaxFailures: 5,
  /** Rolling window, minutes, for the failure counter. */
  loginWindowMinutes: 10,
  /** How long the identifier stays locked after the failures. */
  loginLockMinutes: 10,
  /** Password-reset requests per identifier per hour. */
  resetMaxPerHour: 3,
  /** Class-code joins per student per hour. */
  joinMaxPerHour: 10,
} as const;

export type Limits = typeof limits;