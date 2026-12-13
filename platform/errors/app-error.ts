/*
 * The stable error codes of version 1 (`API-ERROR-HANDLING.md` section 2) with their transport
 * status and their single Indonesian sentence (section 4). Adding, renaming or removing a code
 * is a breaking change (`API-VERSIONING.md` section 2), so this table is frozen data, not an
 * abstraction: it is the only place a status or a user message is written.
 */
export const ERROR_CATALOGUE = {
  BAD_REQUEST: {
    status: 400,
    message: 'Permintaan tidak dapat diproses. Muat ulang halaman lalu coba lagi.',
  },
  AUTH_REQUIRED: {
    status: 401,
    message: 'Sesi Anda telah berakhir. Silakan masuk kembali.',
  },
  FORBIDDEN: {
    status: 403,
    message: 'Anda tidak memiliki akses ke halaman atau tindakan ini.',
  },
  NOT_FOUND: {
    status: 404,
    message: 'Data yang Anda cari tidak ditemukan atau bukan milik Anda.',
  },
  CONFLICT: {
    status: 409,
    message: 'Data sudah ada atau sedang dalam keadaan yang tidak memungkinkan tindakan ini.',
  },
  ASSESSMENT_CLOSED: {
    status: 409,
    message: 'Asesmen sudah ditutup.',
  },
  VALIDATION_FAILED: {
    status: 422,
    message: 'Periksa kembali data yang Anda isi.',
  },
  RATE_LIMITED: {
    status: 429,
    message: 'Terlalu banyak permintaan. Coba lagi nanti.',
  },
  AI_UNAVAILABLE: {
    status: 503,
    message: 'Layanan AI sedang tidak tersedia. Umpan balik sementara ditampilkan.',
  },
  INTERNAL: {
    status: 500,
    message: 'Terjadi kesalahan pada sistem. Sertakan kode permintaan saat melapor.',
  },
} as const;

export type ErrorCode = keyof typeof ERROR_CATALOGUE;

export interface AppErrorOptions {
  /** One Indonesian sentence per request field, or empty (`API-ERROR-HANDLING.md` section 5). */
  fields?: Record<string, string>;
  cause?: unknown;
}

/**
 * Every failure that reaches a handler or an action is an `AppError` (`SDD.md` section 11):
 * a stable machine code, its transport status and the Indonesian sentence the client shows.
 * The message never carries a stack, a SQL string, a provider name or another actor's data.
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly userMessage: string;
  readonly fields: Readonly<Record<string, string>>;

  constructor(code: ErrorCode, options: AppErrorOptions = {}) {
    const entry = ERROR_CATALOGUE[code];
    super(entry.message, { cause: options.cause });
    this.name = 'AppError';
    this.code = code;
    this.status = entry.status;
    this.userMessage = entry.message;
    this.fields = Object.freeze({ ...options.fields });
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}
