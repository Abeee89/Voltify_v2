import 'server-only';
import { z } from 'zod';

/*
 * Server-side configuration (`ENVIRONMENT-VARIABLES.md` section 1) behind the `server-only`
 * marker of `SEC-SECR-01`: importing this module from a client component fails the build.
 *
 * Validation is lazy. `parseEnv()` is pure and is what a test drives; `getEnv()` parses the
 * process environment on first use, so a build without secrets still succeeds and a
 * misconfigured runtime fails on its first request instead of falling back silently.
 */

/** The log level alone, so `platform/obs` never needs the full configuration to log. */
export const logLevelSchema = z.enum(['debug', 'info', 'warn', 'error']);
export type LogLevel = z.infer<typeof logLevelSchema>;

/**
 * A seed-only variable, absent from a runtime that never seeds: the template leaves it empty and an
 * empty value means "not set" (`SEED-DATA-STRATEGY.md` section 3). A value that is present is
 * validated like any other.
 */
const blankAsAbsent = <T extends z.ZodType>(inner: T) =>
  z.preprocess((value) => (typeof value === 'string' && value.trim() === '' ? undefined : value), inner.optional());

export const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  AUTH_SECRET: z.string().min(1),
  AI_PROVIDER_ACTIVE: z.string().min(1).default('stub'),
  AI_MODEL: z.string().min(1).default("stub-model"),
  AI_API_KEY: z.string().min(1),
  AI_BASE_URL: z.string().url().optional().default("https://api.openai.com/v1"),
  AI_QUOTA_STUDENT_DAILY: z.coerce.number().int().nonnegative().default(10),
  AI_QUOTA_CLASS_DAILY: z.coerce.number().int().nonnegative().default(100),
  AI_FEEDBACK_MASTERY_THRESHOLD_PERCENT: z.coerce.number().int().min(0).max(100).default(75),
  EXPORT_LIMIT_PER_HOUR: z.coerce.number().int().positive().default(5),
  PUBLIC_SITE_URL: z.url().default('http://localhost:3000'),
  LOG_LEVEL: logLevelSchema.default('info'),
  SESSION_STUDENT_DAYS: z.coerce.number().int().positive().default(30),
  SESSION_TEACHER_DAYS: z.coerce.number().int().positive().default(7),
  SESSION_ADMIN_HOURS: z.coerce.number().int().positive().default(8),

  // The administrator the reference seed creates (`SEED-DATA-STRATEGY.md` section 3). Optional:
  // only a seeding run needs them, and the seed itself names whichever one is missing.
  SEED_ADMIN_NAME: blankAsAbsent(z.string()),
  SEED_ADMIN_EMAIL: blankAsAbsent(z.email()),
  SEED_ADMIN_SECRET: blankAsAbsent(z.string()),
});

export type Env = z.infer<typeof envSchema>;

/** A startup failure: it names every variable that is missing or invalid and never a value. */
export class EnvError extends Error {
  readonly keys: readonly string[];

  constructor(keys: readonly string[], cause?: unknown) {
    super(`Invalid environment configuration: ${keys.join(', ')}`, { cause });
    this.name = 'EnvError';
    this.keys = keys;
  }
}

export function parseEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const keys = [
      ...new Set(result.error.issues.map((issue) => issue.path.join('.') || '(root)')),
    ];
    throw new EnvError(keys, result.error);
  }
  return result.data;
}

let cached: Env | undefined;

export function getEnv(): Env {
  cached ??= parseEnv();
  return cached;
}

/**
 * A malformed `LOG_LEVEL` must not silence or break logging inside a request, so this reader
 * falls back to `info`; `envSchema` still reports it at startup (`ENVIRONMENT-VARIABLES.md` 2.1).
 */
export function logLevel(source: Record<string, string | undefined> = process.env): LogLevel {
  const parsed = logLevelSchema.safeParse(source.LOG_LEVEL);
  return parsed.success ? parsed.data : 'info';
}
