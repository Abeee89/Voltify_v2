import 'server-only';
import { logLevel, type LogLevel } from '@/platform/config/env';

/*
 * Structured logging (`SDD.md` section 11, `API-ERROR-HANDLING.md` section 7): one JSON object
 * per line with `requestId`, `route`, `userId`, `role`, `outcome` and `durationMs`.
 *
 * `LogFields` is a closed set on purpose: a request body, an answer text, a chat message, a
 * secret or a full IP address has no key here, so the type system refuses it (`SEC-AUDIT-04`).
 */
export type LogRole = 'admin' | 'teacher' | 'student';

export interface LogFields {
  requestId?: string;
  route?: string;
  userId?: string;
  role?: LogRole;
  outcome?: string;
  durationMs?: number;
  errorCode?: string;
}

const LEVEL_ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

const SINK: Record<LogLevel, (line: string) => void> = {
  debug: (line) => console.log(line),
  info: (line) => console.log(line),
  warn: (line) => console.warn(line),
  error: (line) => console.error(line),
};

export function log(level: LogLevel, message: string, fields: LogFields = {}): void {
  if (LEVEL_ORDER[level] < LEVEL_ORDER[logLevel()]) return;
  SINK[level](JSON.stringify({ level, time: new Date().toISOString(), message, ...fields }));
}

export const logger = {
  debug: (message: string, fields?: LogFields) => log('debug', message, fields),
  info: (message: string, fields?: LogFields) => log('info', message, fields),
  warn: (message: string, fields?: LogFields) => log('warn', message, fields),
  error: (message: string, fields?: LogFields) => log('error', message, fields),
};
