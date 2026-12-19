/*
 * AI provider errors (`ADR-0005`, `SDD.md` §8.5).
 *
 * `ProviderError` is raised by adapter calls on timeout or 5xx responses.
 * The layer retries once with a shorter context before raising it, and the
 * fallback path is triggered.
 *
 * @see docs/02-architecture/adr/ADR-0005
 * @see docs/02-architecture/SDD.md §8.5
 */

/** Machine-readable error codes for AI provider failures. */
export enum ProviderErrorCode {
  /** The provider returned a 5xx server error. */
  SERVER_ERROR = 'SERVER_ERROR',
  /** The provider request timed out. */
  TIMEOUT = 'TIMEOUT',
  /** The provider returned a 4xx client error (should not happen). */
  CLIENT_ERROR = 'CLIENT_ERROR',
  /** The provider is unavailable or misconfigured. */
  UNAVAILABLE = 'UNAVAILABLE',
  /** An unknown error occurred. */
  UNKNOWN = 'UNKNOWN',
}

/**
 * Error thrown when a provider call fails.
 *
 * This error is raised by adapter methods (`generateObject`, `streamText`, `embed`)
 * on timeout or 5xx errors. The layer retries once with a shorter context before
 * raising it, and the fallback path is triggered (`FR-AI-014`).
 */
export class ProviderError extends Error {
  constructor(
    public code: ProviderErrorCode,
    message: string,
    public statusCode?: number,
    public cause?: Error
  ) {
    super(message);
    this.name = 'ProviderError';
    Error.captureStackTrace(this, ProviderError);
  }
}

/**
 * Create a ProviderError from an HTTP response.
 */
export function createProviderErrorFromResponse(
  statusCode: number,
  statusText: string,
  cause?: Error
): ProviderError {
  const code =
    statusCode >= 500
      ? ProviderErrorCode.SERVER_ERROR
      : statusCode >= 400
        ? ProviderErrorCode.CLIENT_ERROR
        : ProviderErrorCode.UNKNOWN;

  return new ProviderError(
    code,
    `Provider ${statusCode} ${statusText}${cause ? `: ${cause.message}` : ''}`,
    statusCode,
    cause
  );
}

/**
 * Create a ProviderError for a timeout.
 */
export function createTimeoutError(
  message = 'Provider request timed out'
): ProviderError {
  return new ProviderError(
    ProviderErrorCode.TIMEOUT,
    message,
    undefined,
    undefined
  );
}

/**
 * Create a ProviderError for an unavailable provider.
 */
export function createUnavailableError(
  message = 'Provider is unavailable'
): ProviderError {
  return new ProviderError(
    ProviderErrorCode.UNAVAILABLE,
    message,
    undefined,
    undefined
  );
}
