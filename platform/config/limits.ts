/*
 * M01 identity limits and lifetimes (`AUTH-RBAC.md` sections 1, 2 and 7; `API-SPEC.md` sections 3
 * and 12). C01-01 wires the constants; the persisted throttle lands with the identity module
 * (C01-02 for sign-in, C01-03 for the reset request) so a counter survives restarts
 * (`login_attempts` and `verifications` rows, R-103).
 *
 * Session lifetimes are environment values, not constants (`ENVIRONMENT-VARIABLES.md` section 2.3),
 * so they are not here; the values below are frozen policy with no deployment override.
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
  /** Lifetime of one credential-reset token, minutes (`AUTH-RBAC.md` section 2: fifteen). */
  resetTokenMinutes: 15,
  /** Class-code joins per student per hour. */
  joinMaxPerHour: 10,
} as const;

export type Limits = typeof limits;