import 'server-only';

/*
 * The request identifier of `API-ERROR-HANDLING.md` section 7: one value per request, returned in
 * the envelope of that request and written into every log line of it, so an operator can join a
 * failure report to the line that explains it. It is generated here rather than read from a header
 * because every entry point in this application is a Next.js route or server action, and the
 * platform terminates the connection itself (`SEC-AUDIT-04`: a client cannot choose a value that
 * correlates two of its own requests).
 */

/** A fresh request identifier: a version 4 UUID from the platform CSPRNG. */
export function newRequestId(): string {
  return crypto.randomUUID();
}
