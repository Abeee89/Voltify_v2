import 'server-only';
import { logger, type LogRole } from '@/platform/obs/logger';
import { newRequestId } from '@/platform/obs/request-id';
import { AppError, isAppError, type ErrorCode } from './app-error';

/*
 * The one place a failure becomes an envelope (`API-ERROR-HANDLING.md` section 1) and the one
 * place the request log line of `SDD.md` section 11 is written.
 *
 * A route handler returns the envelope as an HTTP body and a server action returns it as its
 * value; the shape, the codes and the Indonesian messages are identical, so one client mapping
 * serves both (`API-ERROR-HANDLING.md` section 1). The catalogue message is the only user-facing
 * text here: a code never reaches a screen, and a failure that is not an `AppError` leaves as
 * `INTERNAL` with the request identifier alone (section 6).
 */

/** The `error` object of a failure envelope. `fields` is always present, a fieldless failure included. */
export interface ErrorBody {
  readonly code: ErrorCode;
  readonly message: string;
  readonly fields: Record<string, string>;
}

export interface SuccessEnvelope<T> {
  readonly ok: true;
  readonly data: T;
  readonly request_id: string;
}

export interface FailureEnvelope {
  readonly ok: false;
  readonly error: ErrorBody;
  readonly request_id: string;
}

/** What an entry point answers: the envelope of `API-ERROR-HANDLING.md` section 1. */
export type ActionResult<T> = SuccessEnvelope<T> | FailureEnvelope;

/** What an action learns about the request it serves while it runs. */
export interface ActionContext {
  /** The identifier of this request, in its envelope and in every log line of it. */
  readonly requestId: string;
  /**
   * Names the actor of the request for its log line. A guard calls it as soon as the session is
   * resolved, so a refusal that happens after the guard names the same actor as a success does.
   */
  setActor(actor: { readonly userId: string; readonly role: LogRole }): void;
}

/** The success envelope of `API-ERROR-HANDLING.md` section 1. */
export function successEnvelope<T>(data: T, requestId: string): SuccessEnvelope<T> {
  return { ok: true, data, request_id: requestId };
}

/** The failure envelope of an `AppError`, whatever layer raised it. */
export function failureEnvelope(error: AppError, requestId: string): FailureEnvelope {
  return {
    ok: false,
    error: { code: error.code, message: error.userMessage, fields: { ...error.fields } },
    request_id: requestId,
  };
}

/**
 * Runs one entry point: generates the request identifier, calls `run`, answers with the success
 * envelope, and maps every failure to its envelope while writing the request log line (`SDD.md`
 * section 11, `API-ERROR-HANDLING.md` section 7).
 *
 * A throw that is not an `AppError` is an `INTERNAL`: the envelope carries the code, the catalogue
 * message and the identifier only, and the line that explains it is the `error`-level one written
 * below. `redirect()` is control flow rather than a failure, so an action calls it *after* this
 * helper has returned; a redirect raised inside `run` would be caught here and flattened into an
 * `INTERNAL` envelope.
 */
export async function runAction<T>(
  route: string,
  run: (context: ActionContext) => Promise<T>,
): Promise<ActionResult<T>> {
  const requestId = newRequestId();
  const startedAt = Date.now();
  let actor: { readonly userId: string; readonly role: LogRole } | undefined;
  const context: ActionContext = {
    requestId,
    setActor: (value) => {
      actor = value;
    },
  };

  try {
    const data = await run(context);
    logger.info('action', {
      requestId,
      route,
      userId: actor?.userId,
      role: actor?.role,
      outcome: 'ok',
      durationMs: Date.now() - startedAt,
    });
    return successEnvelope(data, requestId);
  } catch (error) {
    const failure = isAppError(error) ? error : new AppError('INTERNAL', { cause: error });
    const line = {
      requestId,
      route,
      userId: actor?.userId,
      role: actor?.role,
      outcome: failure.code,
      durationMs: Date.now() - startedAt,
      errorCode: failure.code,
    };
    if (failure.code === 'INTERNAL') logger.error('action', line);
    else logger.warn('action', line);
    return failureEnvelope(failure, requestId);
  }
}
