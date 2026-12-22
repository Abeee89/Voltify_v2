/*
 * Tutor stream frames and transport guards (`IMPLEMENTATION-PLAN.md` M07 decisions 7, 9, C07-02).
 *
 * The frame vocabulary is frozen: it mirrors `OP-AI-04` byte for byte on the wire (`API-SPEC.md`
 * §8), so the deferred route file is a thin adapter that serialises what this module emits and
 * holds no decision of its own. The four shapes are:
 *
 * - `{ delta: string }` — one per sentence chunk;
 * - `{ done: true, message_id, chunk_ids }` — exactly one, and always last on a completed turn;
 * - `{ error: 'RATE_LIMITED', retry_after_seconds }` — the quota refusal, no provider contact;
 * - `{ error: 'AI_UNAVAILABLE' }` — a provider failure, no retry.
 *
 * Everything here is pure: no database, environment, provider or React import, so `U-702` and
 * `U-708` exercise the guards, the sentence splitter and the frame builders without a seam.
 *
 * The transport guards of `AUTH-RBAC.md` §8 run before any port is touched: `application/json`
 * content type (`BAD_REQUEST`), an `Origin` equal to the deployment origin (`FORBIDDEN`), and a
 * present session (`AUTH_REQUIRED`). Their order is fixed, because a cross-origin request must
 * learn nothing about the session state it does not already hold.
 */

/** The wire media type of `OP-AI-04` (`API-SPEC.md` §8). */
export const TUTOR_STREAM_MEDIA_TYPE = 'text/event-stream';

/** The only request content type the stream accepts (`AUTH-RBAC.md` §8). */
export const TUTOR_REQUEST_MEDIA_TYPE = 'application/json';

/** One sentence chunk of the answer. */
export interface DeltaFrame {
  readonly delta: string;
}

/** The single terminal frame of a completed turn. */
export interface DoneFrame {
  readonly done: true;
  readonly message_id: number;
  readonly chunk_ids: readonly string[];
}

/** The quota refusal: the stream opens and closes with this frame, no provider contact. */
export interface RateLimitedFrame {
  readonly error: 'RATE_LIMITED';
  readonly retry_after_seconds: number;
}

/** A provider failure. The UI links the page's own material and never auto-retries. */
export interface UnavailableFrame {
  readonly error: 'AI_UNAVAILABLE';
}

/** The frozen four-shape vocabulary of decision 9. */
export type TutorFrame = DeltaFrame | DoneFrame | RateLimitedFrame | UnavailableFrame;

/** How the pipeline ended, returned (never yielded) to an in-module consumer such as `askTutor`. */
export type TutorStreamOutcome =
  | {
      readonly kind: 'done';
      readonly messageId: number;
      readonly chunkIds: readonly string[];
      readonly text: string;
      readonly promptKey: string;
      readonly promptVersion: number;
      readonly guardedAttemptId: string | null;
      readonly outcome: 'success' | 'invalid_output' | 'provider_error' | 'fallback';
      readonly replayed: boolean;
    }
  | {
      readonly kind: 'refused';
      readonly code: 'RATE_LIMITED' | 'AI_UNAVAILABLE';
      readonly retryAfterSeconds?: number;
    };

/** The generator a caller drains: frames out, one outcome returned when it settles. */
export type TutorFrameStream = AsyncGenerator<TutorFrame, TutorStreamOutcome>;

// --- Builders ----------------------------------------------------------------

export function deltaFrame(value: string): DeltaFrame {
  return { delta: value };
}

export function doneFrame(messageId: number, chunkIds: readonly string[]): DoneFrame {
  return { done: true, message_id: messageId, chunk_ids: [...chunkIds] };
}

export function rateLimitedFrame(retryAfterSeconds: number): RateLimitedFrame {
  return { error: 'RATE_LIMITED', retry_after_seconds: retryAfterSeconds };
}

export function unavailableFrame(): UnavailableFrame {
  return { error: 'AI_UNAVAILABLE' };
}

/** True for the two frames that close a turn without a stored pair. */
export function isErrorFrame(frame: TutorFrame): frame is RateLimitedFrame | UnavailableFrame {
  return 'error' in frame;
}

/**
 * Serialises one frame as a server-sent event. The adapter writes the returned string and nothing
 * else, so the wire shape exists in exactly one place.
 */
export function encodeFrame(frame: TutorFrame): string {
  return `data: ${JSON.stringify(frame)}\n\n`;
}

// --- Sentence chunking (decision 9) -----------------------------------------

/** A sentence ends at `.`, `!`, `?` or `…` followed by whitespace or the end of the text. */
const SENTENCE_END = /[.!?…]+(?=\s|$)/g;

/**
 * Splits a provider delta stream into sentence chunks. A provider may emit token-level or
 * multi-sentence deltas; the frame contract says one `{ delta }` per sentence, so the splitter
 * holds the trailing fragment until the sentence closes and `flush()` releases the remainder.
 */
export class TutorSentenceSplitter {
  private buffer = '';

  /** Appends a delta and returns every sentence it completed, in order. */
  push(delta: string): string[] {
    this.buffer += delta;
    const sentences: string[] = [];
    let consumed = 0;
    SENTENCE_END.lastIndex = 0;
    let match = SENTENCE_END.exec(this.buffer);
    while (match !== null) {
      const end = match.index + match[0].length;
      const sentence = this.buffer.slice(consumed, end).trim();
      if (sentence.length > 0) sentences.push(sentence);
      consumed = end;
      match = SENTENCE_END.exec(this.buffer);
    }
    if (consumed > 0) this.buffer = this.buffer.slice(consumed);
    return sentences;
  }

  /** The unterminated remainder, if any. Called once when the provider stream ends. */
  flush(): string | null {
    const rest = this.buffer.trim();
    this.buffer = '';
    return rest.length > 0 ? rest : null;
  }
}

// --- Transport guards (decision 7 step 2, `AUTH-RBAC.md` §8) -----------------

export type TransportRefusal = 'BAD_REQUEST' | 'FORBIDDEN' | 'AUTH_REQUIRED';

export interface TransportInput {
  /** The request `Content-Type` header, as received. */
  readonly contentType: string | null | undefined;
  /** The request `Origin` header, as received; a browser always sends one on a cross-origin POST. */
  readonly origin: string | null | undefined;
  /** Whether the request carried a valid session (`requireSessionActor` succeeded). */
  readonly sessionPresent: boolean;
  /** The deployment origin the request must match (`PUBLIC_SITE_URL`). */
  readonly deploymentOrigin: string;
}

export type TransportVerdict =
  | { readonly ok: true }
  | { readonly ok: false; readonly code: TransportRefusal };

function baseMediaType(value: string): string {
  return (value.split(';')[0] ?? '').trim().toLowerCase();
}

function normalizeOrigin(value: string): string {
  return value.trim().replace(/\/+$/, '').toLowerCase();
}

/**
 * The three transport checks, in the fixed order of `AUTH-RBAC.md` §8: content type, origin,
 * session. The first failure wins, and every failure happens before any port is touched
 * (`A-09`, `SEC-CSRF-02`).
 */
export function checkTransport(input: TransportInput): TransportVerdict {
  if (input.contentType === null || input.contentType === undefined) {
    return { ok: false, code: 'BAD_REQUEST' };
  }
  if (baseMediaType(input.contentType) !== TUTOR_REQUEST_MEDIA_TYPE) {
    return { ok: false, code: 'BAD_REQUEST' };
  }

  if (input.origin === null || input.origin === undefined || input.origin.trim() === '') {
    return { ok: false, code: 'FORBIDDEN' };
  }
  if (normalizeOrigin(input.origin) !== normalizeOrigin(input.deploymentOrigin)) {
    return { ok: false, code: 'FORBIDDEN' };
  }

  if (!input.sessionPresent) return { ok: false, code: 'AUTH_REQUIRED' };

  return { ok: true };
}
