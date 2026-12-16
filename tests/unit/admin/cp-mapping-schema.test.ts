// U-201 of `M02 TEST-PLAN` section 1.1, the administrative half: "schema rules: ... `cp_mappings`
// `validation_status` transition rule - a `validated` row without a non-empty official `element`
// fails". The learning half of the same row (module objective code, section content type) lives in
// `tests/unit/learning/learning-schema.test.ts`; this file is the CP mapping third of it, because
// the schema is the admin module's (`FR-ADMIN-003`, OP-ADMIN-06).
//
// `M02/CHAPTER-MAP.md` section 1 attributes the transition rule to `U-203`, while `TEST-PLAN.md`
// and `IMPLEMENTATION-PLAN.md` both define U-203 as the publication completeness gate of T02-004.
// The two documents that define the suite win, so the rule stays under U-201 and the chapter report
// records the cell as a plan-set inconsistency (F-146).
//
// Pure schema: no database, no environment, no server-only import.

import { describe, expect, it } from 'vitest';
import { validationStatus } from '@/platform/db/schema';
import {
  adminFields,
  CP_CODE_MAX_LENGTH,
  CP_ELEMENT_MAX_LENGTH,
  CP_STATEMENT_MAX_LENGTH,
  upsertCpMappingSchema,
  VALIDATED_NEEDS_ELEMENT_MESSAGE,
  VALIDATION_STATUSES,
} from '@/modules/admin/schema';

const SUBJECT = '4c8a2b0e-6f3d-4a1c-9e77-2d5b8c1f0a31';
const OTHER_SUBJECT = '9a1d4f62-3c58-4b0d-8e21-7f6c9a3b5d48';
const ROW = 'd3f0b7c4-2e19-4a8b-9c53-6b1e8d204f7a';

const base = {
  subject_id: SUBJECT,
  cp_code: 'CP-DDTK-01',
  element: '',
  statement: 'Peserta didik mampu menerapkan hukum Ohm pada rangkaian listrik sederhana.',
  validation_status: 'provisional',
} as const;

function refusal(input: unknown): Record<string, string> {
  const parsed = upsertCpMappingSchema.safeParse(input);
  if (parsed.success) throw new Error('the payload was expected to be refused');
  return adminFields(parsed.error);
}

function accepted(input: unknown) {
  const parsed = upsertCpMappingSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(`the payload was unexpected: ${JSON.stringify(parsed.error.issues)}`);
  }
  return parsed.data;
}

describe('OP-ADMIN-06: the CP row payload', () => {
  it('accepts a provisional row whose element has no official reference yet', () => {
    expect(accepted(base)).toEqual({
      subject_id: SUBJECT,
      cp_code: 'CP-DDTK-01',
      element: '',
      statement: base.statement,
      validation_status: 'provisional',
    });
  });

  it('trims the code, the element and the statement', () => {
    const parsed = accepted({
      ...base,
      cp_code: '  CP-DDTK-02  ',
      element: '  Elektronika  ',
      statement: '  Menjelaskan besaran listrik.  ',
    });
    expect(parsed.cp_code).toBe('CP-DDTK-02');
    expect(parsed.element).toBe('Elektronika');
    expect(parsed.statement).toBe('Menjelaskan besaran listrik.');
  });

  it('accepts the row identifier when it names the row being replaced, and none otherwise', () => {
    expect(accepted({ ...base, id: ROW }).id).toBe(ROW);
    expect(accepted(base).id).toBeUndefined();
  });

  it('refuses a row identifier that is not a UUID', () => {
    expect(refusal({ ...base, id: 'cp-1' })).toEqual({ id: 'CP tidak dikenali.' });
  });

  it('refuses a subject identifier that is not a UUID', () => {
    expect(refusal({ ...base, subject_id: 'ddtk' })).toEqual({
      subject_id: 'Mata pelajaran tidak dikenali.',
    });
  });

  it('refuses an empty or blank CP code, and one longer than the bound', () => {
    const empty = 'Kode CP wajib diisi.';
    const tooLong = `Kode CP maksimal ${CP_CODE_MAX_LENGTH} karakter.`;
    expect(refusal({ ...base, cp_code: '' })).toEqual({ cp_code: empty });
    expect(refusal({ ...base, cp_code: '   ' })).toEqual({ cp_code: empty });
    expect(refusal({ ...base, cp_code: 'C'.repeat(CP_CODE_MAX_LENGTH + 1) })).toEqual({
      cp_code: tooLong,
    });
  });

  it('accepts a CP code at the bound itself', () => {
    expect(accepted({ ...base, cp_code: 'C'.repeat(CP_CODE_MAX_LENGTH) }).cp_code).toHaveLength(
      CP_CODE_MAX_LENGTH,
    );
  });

  it('refuses an empty statement, and one longer than two thousand characters', () => {
    const empty = 'Rumusan CP wajib diisi.';
    expect(refusal({ ...base, statement: '' })).toEqual({ statement: empty });
    expect(refusal({ ...base, statement: '   ' })).toEqual({ statement: empty });
    expect(
      refusal({ ...base, statement: 'x'.repeat(CP_STATEMENT_MAX_LENGTH + 1) }),
    ).toEqual({ statement: `Rumusan CP maksimal ${CP_STATEMENT_MAX_LENGTH} karakter.` });
  });

  it('refuses an element longer than the transport bound', () => {
    expect(refusal({ ...base, element: 'e'.repeat(CP_ELEMENT_MAX_LENGTH + 1) })).toEqual({
      element: `Elemen maksimal ${CP_ELEMENT_MAX_LENGTH} karakter.`,
    });
  });

  it('refuses a validation status outside the two the column carries', () => {
    expect(refusal({ ...base, validation_status: 'approved' })).toEqual({
      validation_status: 'Status validasi tidak dikenali.',
    });
  });

  it('keeps the payload enum equal to the database enum', () => {
    expect([...VALIDATION_STATUSES]).toEqual([...validationStatus.enumValues]);
  });
});

describe('OP-ADMIN-06: the transition to validated', () => {
  it('refuses validated without an official reference in the element', () => {
    expect(refusal({ ...base, validation_status: 'validated' })).toEqual({
      element: VALIDATED_NEEDS_ELEMENT_MESSAGE,
    });
  });

  it('refuses validated when the element is only whitespace', () => {
    expect(refusal({ ...base, element: '   ', validation_status: 'validated' })).toEqual({
      element: VALIDATED_NEEDS_ELEMENT_MESSAGE,
    });
  });

  it('accepts validated once the reference is present', () => {
    const parsed = accepted({
      ...base,
      subject_id: OTHER_SUBJECT,
      element: 'Keputusan Kepala Sekolah No. 12/2026, elemen elektronika dasar',
      validation_status: 'validated',
    });
    expect(parsed.validation_status).toBe('validated');
    expect(parsed.subject_id).toBe(OTHER_SUBJECT);
  });

  it('names the field the service must answer with, not a bare sentence', () => {
    const fields = refusal({ ...base, validation_status: 'validated' });
    expect(Object.keys(fields)).toEqual(['element']);
  });
});