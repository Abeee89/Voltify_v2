// Supporting coverage for T01-007 (`M01 TEST-PLAN` section 1.1 registers U-101..U-106 only, so this
// file is not a new U-ID): the transport boundary of OP-CLASS-01..08 and the code mint.
//
// `modules/classes/index.ts` reaches `platform/db/client.ts`, which reads the environment while it
// loads, so the two variables it needs are set before the import graph runs and restored after.

import { afterAll, describe, expect, it, vi } from 'vitest';
import type { z } from 'zod';
import {
  addStudentSchema,
  archiveClassSchema,
  classFields,
  createClassSchema,
  issueCodeSchema,
  joinClassSchema,
  mintClassCode,
  removeStudentSchema,
  revokeCodeSchema,
  updateClassSchema,
  CLASS_CODE_ALPHABET,
  CLASS_CODE_LENGTH,
  CLASS_NAME_MAX_LENGTH,
  CODE_TTL_DEFAULT_DAYS,
} from '@/modules/classes';

const previousEnvironment = vi.hoisted(() => {
  const saved = {
    DATABASE_URL: process.env.DATABASE_URL,
    AUTH_SECRET: process.env.AUTH_SECRET,
  };
  process.env.DATABASE_URL = 'postgresql://probe:probe@127.0.0.1:1/probe';
  process.env.AUTH_SECRET = 'probe-secret-probe-secret-probe-secret';
  return saved;
});

afterAll(() => {
  for (const [key, value] of Object.entries(previousEnvironment)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

const UUID = '6f1f1d1a-3f1e-4a6f-9a2f-1b2c3d4e5f60';
const OTHER_UUID = '2b2b2b2b-4c4c-4d4d-8e8e-5f5f5f5f5f5f';

type ParseResult = { readonly success: true } | { readonly success: false; readonly error: z.ZodError };

/** The field map of a parse that must have been refused. */
function refusalOf(result: ParseResult): Record<string, string> {
  if (result.success) throw new Error('the payload was accepted');
  return classFields(result.error);
}

/** The payload of a parse that must have been accepted. */
function accepted<T>(result: { readonly success: boolean; readonly data?: T }): T {
  if (!result.success || result.data === undefined) throw new Error('the payload was refused');
  return result.data;
}

describe('OP-CLASS-01: the class a teacher creates', () => {
  it('accepts a trimmed name with a subject and an academic year', () => {
    const parsed = accepted(
      createClassSchema.safeParse({
        name: '  X TITL 1  ',
        subject_id: UUID,
        academic_year_id: OTHER_UUID,
      }),
    );
    expect(parsed.name).toBe('X TITL 1');
    expect(parsed.teacher_id).toBeUndefined();
  });

  it('accepts the owning teacher an administrator has to name', () => {
    const parsed = accepted(
      createClassSchema.safeParse({
        name: 'X TITL 2',
        subject_id: UUID,
        academic_year_id: OTHER_UUID,
        teacher_id: UUID,
      }),
    );
    expect(parsed.teacher_id).toBe(UUID);
  });

  it('refuses an empty name, a name over the maximum, and an identifier that is not a UUID', () => {
    expect(
      refusalOf(
        createClassSchema.safeParse({ name: '   ', subject_id: UUID, academic_year_id: OTHER_UUID }),
      ),
    ).toEqual({ name: 'Nama kelas wajib diisi.' });

    expect(
      refusalOf(
        createClassSchema.safeParse({
          name: 'X'.repeat(CLASS_NAME_MAX_LENGTH + 1),
          subject_id: UUID,
          academic_year_id: OTHER_UUID,
        }),
      ),
    ).toEqual({ name: `Nama kelas maksimal ${CLASS_NAME_MAX_LENGTH} karakter.` });

    expect(
      refusalOf(
        createClassSchema.safeParse({
          name: 'X TITL 3',
          subject_id: 'bukan-uuid',
          academic_year_id: OTHER_UUID,
        }),
      ),
    ).toEqual({ subject_id: 'Pilih mata pelajaran yang valid.' });
  });
});

describe('OP-CLASS-02/03/05/08: the identifiers of the owner operations', () => {
  it('requires a UUID class identifier', () => {
    expect(updateClassSchema.safeParse({ class_id: UUID, name: 'X TITL 1' }).success).toBe(true);
    expect(refusalOf(updateClassSchema.safeParse({ class_id: 'x', name: 'X' }))).toEqual({
      class_id: 'Kelas tidak dikenali.',
    });
    expect(archiveClassSchema.safeParse({ class_id: UUID }).success).toBe(true);
    expect(revokeCodeSchema.safeParse({ code_id: UUID }).success).toBe(true);
    expect(removeStudentSchema.safeParse({ enrollment_id: UUID }).success).toBe(true);
    expect(refusalOf(removeStudentSchema.safeParse({}))).toEqual({
      enrollment_id: 'Data siswa di kelas tidak dikenali.',
    });
  });
});

describe('OP-CLASS-04: the lifetime of a join code', () => {
  it('defaults to fourteen days and accepts the two ends of the range', () => {
    expect(accepted(issueCodeSchema.safeParse({ class_id: UUID })).ttl_days).toBe(
      CODE_TTL_DEFAULT_DAYS,
    );
    expect(accepted(issueCodeSchema.safeParse({ class_id: UUID, ttl_days: 1 })).ttl_days).toBe(1);
    expect(accepted(issueCodeSchema.safeParse({ class_id: UUID, ttl_days: 30 })).ttl_days).toBe(30);
  });

  it('reads the lifetime a form sends as text', () => {
    expect(accepted(issueCodeSchema.safeParse({ class_id: UUID, ttl_days: '7' })).ttl_days).toBe(7);
  });

  it('refuses zero, thirty-one and a fraction of a day', () => {
    expect(refusalOf(issueCodeSchema.safeParse({ class_id: UUID, ttl_days: 0 }))).toEqual({
      ttl_days: 'Masa berlaku kode 1–30 hari.',
    });
    expect(refusalOf(issueCodeSchema.safeParse({ class_id: UUID, ttl_days: 31 }))).toEqual({
      ttl_days: 'Masa berlaku kode 1–30 hari.',
    });
    expect(issueCodeSchema.safeParse({ class_id: UUID, ttl_days: 2.5 }).success).toBe(false);
  });

  it('defaults the rotate flag to false', () => {
    expect(accepted(issueCodeSchema.safeParse({ class_id: UUID })).rotate).toBe(false);
    expect(accepted(issueCodeSchema.safeParse({ class_id: UUID, rotate: true })).rotate).toBe(true);
  });
});

describe('OP-CLASS-06: the code a student types', () => {
  it('trims and upper-cases the code, because the stored one is upper case', () => {
    expect(accepted(joinClassSchema.safeParse({ code: '  ab12cd ' })).code).toBe('AB12CD');
  });

  it('refuses a code of the wrong length or shape', () => {
    const message = `Kode kelas terdiri dari ${CLASS_CODE_LENGTH} huruf atau angka.`;
    expect(refusalOf(joinClassSchema.safeParse({ code: 'AB12C' }))).toEqual({ code: message });
    expect(refusalOf(joinClassSchema.safeParse({ code: 'AB12CDE' }))).toEqual({ code: message });
    expect(refusalOf(joinClassSchema.safeParse({ code: 'AB12-D' }))).toEqual({ code: message });
    expect(refusalOf(joinClassSchema.safeParse({}))).toEqual({ code: 'Kode kelas wajib diisi.' });
  });
});

describe('OP-CLASS-07: the identifier of the student a teacher adds', () => {
  it('accepts six to twenty alphanumerics, trimmed', () => {
    expect(
      accepted(addStudentSchema.safeParse({ class_id: UUID, username_nisn: ' 123456 ' })).username_nisn,
    ).toBe('123456');
    expect(
      addStudentSchema.safeParse({ class_id: UUID, username_nisn: 'a'.repeat(20) }).success,
    ).toBe(true);
  });

  it('refuses five characters and a space inside the identifier', () => {
    const message = 'Gunakan 6–20 karakter huruf atau angka tanpa spasi.';
    expect(refusalOf(addStudentSchema.safeParse({ class_id: UUID, username_nisn: '12345' }))).toEqual(
      { username_nisn: message },
    );
    expect(
      refusalOf(addStudentSchema.safeParse({ class_id: UUID, username_nisn: '123 456' })),
    ).toEqual({ username_nisn: message });
  });
});

describe('the join code mint', () => {
  it('draws the declared length from the declared alphabet', () => {
    const code = mintClassCode();
    expect(code).toHaveLength(CLASS_CODE_LENGTH);
    for (const character of code) expect(CLASS_CODE_ALPHABET).toContain(character);
  });

  it('never repeats a code in two hundred draws', () => {
    const drawn = new Set(Array.from({ length: 200 }, () => mintClassCode()));
    expect(drawn.size).toBe(200);
  });
});

describe('the field map of a failed parse', () => {
  it('keeps the first issue per field, in the order the schema declares them', () => {
    expect(
      refusalOf(createClassSchema.safeParse({ name: '', subject_id: 'x', academic_year_id: 'y' })),
    ).toEqual({
      name: 'Nama kelas wajib diisi.',
      subject_id: 'Pilih mata pelajaran yang valid.',
      academic_year_id: 'Pilih tahun ajaran yang valid.',
    });
  });
});
