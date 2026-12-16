// U-201 (`M02 TEST-PLAN` §1.1): the transport boundary of OP-LEARN-01..04, the storage policy of a
// section body, and the closed sets the M02 migration creates.
//
// `modules/learning/index.ts` reaches `platform/db/client.ts`, which reads the environment while it
// loads, so the two variables it needs are set before the import graph runs and restored after.

import { afterAll, describe, expect, it, vi } from 'vitest';
import type { z } from 'zod';
import {
  COGNITIVE_LEVELS,
  learningFields,
  MODULE_ORDER_MAX,
  MODULE_ORDER_MIN,
  MODULE_STATUSES,
  MODULE_SUMMARY_MAX_LENGTH,
  MODULE_TITLE_MAX_LENGTH,
  reorderSectionsSchema,
  sanitizeSectionBody,
  saveModuleMetaSchema,
  saveObjectiveSchema,
  saveSectionSchema,
  SECTION_BODY_MAX_LENGTH,
  SECTION_CONTENT_TYPES,
  SECTION_ORDER_MESSAGE,
} from '@/modules/learning';
import {
  cognitiveLevel,
  moduleStatus,
  sectionContentType,
  validationStatus,
} from '@/platform/db/schema';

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
  return learningFields(result.error);
}

/** The payload of a parse that must have been accepted. */
function accepted<T>(result: { readonly success: boolean; readonly data?: T }): T {
  if (!result.success || result.data === undefined) throw new Error('the payload was refused');
  return result.data;
}

describe('the closed sets of the M02 migration', () => {
  it('matches the enum values of DATABASE-CONSTRAINTS.md section 2', () => {
    expect(validationStatus.enumValues).toEqual(['provisional', 'validated']);
    expect(moduleStatus.enumValues).toEqual(['draft', 'published', 'archived']);
    expect(sectionContentType.enumValues).toEqual([...SECTION_CONTENT_TYPES]);
    expect(cognitiveLevel.enumValues).toEqual([...COGNITIVE_LEVELS]);
  });

  it('agrees with the copy the transport schemas validate against', () => {
    expect([...MODULE_STATUSES]).toEqual([...moduleStatus.enumValues]);
  });
});

describe('OP-LEARN-01: the metadata of a module', () => {
  it('accepts a trimmed title, an optional summary and a position in the subject', () => {
    const parsed = accepted(
      saveModuleMetaSchema.safeParse({
        subject_id: UUID,
        title: '  Rangkaian Seri dan Paralel  ',
        summary: ' Hukum Ohm dalam dua susunan. ',
        order_index: 3,
      }),
    );
    expect(parsed.title).toBe('Rangkaian Seri dan Paralel');
    expect(parsed.summary).toBe('Hukum Ohm dalam dua susunan.');
    expect(parsed.order_index).toBe(3);
    expect(parsed.module_id).toBeUndefined();
    expect(parsed.cp_mapping_id).toBeUndefined();
  });

  it('reads the position a form sends as text', () => {
    expect(
      accepted(saveModuleMetaSchema.safeParse({ subject_id: UUID, title: 'Daya', order_index: '7' }))
        .order_index,
    ).toBe(7);
  });

  it('refuses an empty title, an over-long title and an over-long summary', () => {
    expect(
      refusalOf(saveModuleMetaSchema.safeParse({ subject_id: UUID, title: '   ', order_index: 1 })),
    ).toEqual({ title: 'Judul modul wajib diisi.' });
    expect(
      refusalOf(
        saveModuleMetaSchema.safeParse({
          subject_id: UUID,
          title: 'X'.repeat(MODULE_TITLE_MAX_LENGTH + 1),
          order_index: 1,
        }),
      ),
    ).toEqual({ title: `Judul modul maksimal ${MODULE_TITLE_MAX_LENGTH} karakter.` });
    expect(
      refusalOf(
        saveModuleMetaSchema.safeParse({
          subject_id: UUID,
          title: 'Daya',
          summary: 'X'.repeat(MODULE_SUMMARY_MAX_LENGTH + 1),
          order_index: 1,
        }),
      ),
    ).toEqual({ summary: `Ringkasan modul maksimal ${MODULE_SUMMARY_MAX_LENGTH} karakter.` });
  });

  it('refuses a position outside one to ninety-nine, and a fraction of a position', () => {
    const message = `Urutan modul ${MODULE_ORDER_MIN}–${MODULE_ORDER_MAX}.`;
    for (const order_index of [0, MODULE_ORDER_MAX + 1]) {
      expect(
        refusalOf(saveModuleMetaSchema.safeParse({ subject_id: UUID, title: 'Daya', order_index })),
      ).toEqual({ order_index: message });
    }
    expect(
      refusalOf(saveModuleMetaSchema.safeParse({ subject_id: UUID, title: 'Daya', order_index: 2.5 })),
    ).toEqual({ order_index: 'Urutan modul harus berupa angka bulat.' });
  });

  it('refuses identifiers that are not UUIDs', () => {
    expect(
      refusalOf(
        saveModuleMetaSchema.safeParse({ subject_id: 'bukan-uuid', title: 'Daya', order_index: 1 }),
      ),
    ).toEqual({ subject_id: 'Pilih mata pelajaran yang valid.' });
    expect(
      refusalOf(
        saveModuleMetaSchema.safeParse({
          subject_id: UUID,
          title: 'Daya',
          order_index: 1,
          module_id: 'x',
        }),
      ),
    ).toEqual({ module_id: 'Modul tidak dikenali.' });
  });
});

describe('OP-LEARN-02: the body and the type of a section', () => {
  it('defaults the content type to text and accepts every declared type', () => {
    for (const content_type of SECTION_CONTENT_TYPES) {
      const parsed = accepted(
        saveSectionSchema.safeParse({
          module_id: UUID,
          order_index: 1,
          heading: 'Pendahuluan',
          content_markdown: 'Isi bagian.',
          content_type,
        }),
      );
      expect(parsed.content_type).toBe(content_type);
    }
    expect(
      accepted(
        saveSectionSchema.safeParse({
          module_id: UUID,
          order_index: 1,
          heading: 'Pendahuluan',
          content_markdown: 'Isi bagian.',
        }),
      ).content_type,
    ).toBe('text');
  });

  it('refuses a content type outside the enum and an empty heading', () => {
    expect(
      refusalOf(
        saveSectionSchema.safeParse({
          module_id: UUID,
          order_index: 1,
          heading: 'Pendahuluan',
          content_markdown: 'Isi bagian.',
          content_type: 'video',
        }),
      ),
    ).toEqual({ content_type: 'Pilih jenis konten yang valid.' });
    expect(
      refusalOf(
        saveSectionSchema.safeParse({
          module_id: UUID,
          order_index: 1,
          heading: '  ',
          content_markdown: 'Isi bagian.',
        }),
      ),
    ).toEqual({ heading: 'Judul bagian wajib diisi.' });
  });

  it('refuses a body over the maximum and a body that sanitises to nothing', () => {
    expect(
      refusalOf(
        saveSectionSchema.safeParse({
          module_id: UUID,
          order_index: 1,
          heading: 'Pendahuluan',
          content_markdown: 'x'.repeat(SECTION_BODY_MAX_LENGTH + 1),
        }),
      ),
    ).toEqual({
      content_markdown: `Isi bagian maksimal ${SECTION_BODY_MAX_LENGTH} karakter.`,
    });
    expect(
      refusalOf(
        saveSectionSchema.safeParse({
          module_id: UUID,
          order_index: 1,
          heading: 'Pendahuluan',
          content_markdown: '<br>',
        }),
      ),
    ).toEqual({ content_markdown: 'Isi bagian wajib diisi.' });
  });

  it('refuses a link or image whose scheme executes script', () => {
    for (const body of [
      '[buka](javascript:alert(1))',
      '![gambar](JavaScript:alert(1))',
      '[buka](vbscript:msgbox(1))',
      '[buka]( data:text/html;base64,PHNjcmlwdD4= )',
    ]) {
      expect(
        refusalOf(
          saveSectionSchema.safeParse({
            module_id: UUID,
            order_index: 1,
            heading: 'Pendahuluan',
            content_markdown: body,
          }),
        ),
      ).toEqual({
        content_markdown:
          'Hapus tautan atau gambar dengan skema berbahaya (javascript, vbscript, data).',
      });
    }
  });

  it('stores a body without executable markup and keeps the text around it', () => {
    const parsed = accepted(
      saveSectionSchema.safeParse({
        module_id: UUID,
        order_index: 2,
        heading: 'Hukum Ohm',
        content_markdown:
          'Hukum Ohm\r\n<!-- catatan internal -->\r\n<p>V = I x R</p>\r\n<img src=x onerror="alert(1)">\r\nR < 100 ohm   \r\n',
      }),
    );
    expect(parsed.content_markdown).toBe('Hukum Ohm\n\nV = I x R\n\nR < 100 ohm');
    // The angle bracket of a comparison survives as text; no tag and no handler does.
    expect(parsed.content_markdown).not.toMatch(/<\/?[a-zA-Z!?]/);
    expect(parsed.content_markdown).not.toContain('onerror');
  });

  it('stores the text between two removed tags without its tags', () => {
    expect(
      accepted(
        saveSectionSchema.safeParse({
          module_id: UUID,
          order_index: 1,
          heading: 'Pendahuluan',
          content_markdown: '<script>alert(1)</script>',
        }),
      ).content_markdown,
    ).toBe('alert(1)');
  });

  it('normalises line endings, drops control characters and trims trailing spaces', () => {
    expect(sanitizeSectionBody('a\r\nb\rc\u0007   \n')).toBe('a\nb\nc');
    expect(sanitizeSectionBody('  satu  ')).toBe('satu');
  });
});

describe('OP-LEARN-03: the order of a module', () => {
  it('refuses the same section twice inside one order', () => {
    expect(refusalOf(reorderSectionsSchema.safeParse({ module_id: UUID, order: [UUID, UUID] }))).toEqual(
      { order: SECTION_ORDER_MESSAGE },
    );
  });

  it('accepts an order of distinct section identifiers, including an empty one', () => {
    expect(
      accepted(reorderSectionsSchema.safeParse({ module_id: UUID, order: [UUID, OTHER_UUID] })).order,
    ).toEqual([UUID, OTHER_UUID]);
    expect(accepted(reorderSectionsSchema.safeParse({ module_id: UUID, order: [] })).order).toEqual([]);
  });

  it('refuses an order entry that is not a UUID', () => {
    expect(refusalOf(reorderSectionsSchema.safeParse({ module_id: UUID, order: ['x'] }))).toEqual({
      order: 'Bagian tidak dikenali.',
    });
  });
});

describe('OP-LEARN-04: the code and the level of an objective', () => {
  const base = {
    module_id: UUID,
    statement: 'Menerapkan hukum Ohm pada rangkaian sederhana.',
    cognitive_level: 'c3',
    order_index: 1,
  };

  it('accepts a TP code of two digits and every declared level', () => {
    for (const code of ['TP-01', 'TP-12', 'TP-99']) {
      expect(accepted(saveObjectiveSchema.safeParse({ ...base, code })).code).toBe(code);
    }
    for (const cognitive_level of COGNITIVE_LEVELS) {
      expect(
        accepted(saveObjectiveSchema.safeParse({ ...base, code: 'TP-01', cognitive_level }))
          .cognitive_level,
      ).toBe(cognitive_level);
    }
  });

  it('refuses a code that does not match TP-\\d{2}', () => {
    for (const code of ['TP-1', 'TP-123', 'tp-01', 'Tujuan-01']) {
      expect(refusalOf(saveObjectiveSchema.safeParse({ ...base, code }))).toEqual({
        code: 'Gunakan format TP-01.',
      });
    }
  });

  it('refuses an unknown cognitive level and an oversized statement', () => {
    expect(
      refusalOf(saveObjectiveSchema.safeParse({ ...base, code: 'TP-01', cognitive_level: 'c5' })),
    ).toEqual({ cognitive_level: 'Pilih tingkat kognitif yang valid.' });
    expect(
      refusalOf(
        saveObjectiveSchema.safeParse({
          ...base,
          code: 'TP-01',
          statement: 'x'.repeat(301),
        }),
      ),
    ).toEqual({ statement: 'Rumusan tujuan pembelajaran maksimal 300 karakter.' });
  });
});

describe('the field map of a failed parse', () => {
  it('keeps the first issue per field, in the order the schema declares them', () => {
    expect(
      refusalOf(
        saveModuleMetaSchema.safeParse({ subject_id: 'x', title: '', order_index: 0, module_id: 'y' }),
      ),
    ).toEqual({
      module_id: 'Modul tidak dikenali.',
      subject_id: 'Pilih mata pelajaran yang valid.',
      title: 'Judul modul wajib diisi.',
      order_index: `Urutan modul ${MODULE_ORDER_MIN}–${MODULE_ORDER_MAX}.`,
    });
  });
});
