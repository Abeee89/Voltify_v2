import { z } from 'zod';

/*
 * Transport schemas of the learning operations (`API-SPEC.md` section 5, OP-LEARN-01..07) and the
 * storage policy a section body owes the platform (`SECURITY-CHECKLIST.md` SEC-VAL-03).
 *
 * Every message is the Indonesian sentence a teacher reads, the same convention as
 * `modules/classes/schema.ts`; each limit is exported, so a form that imports it cannot drift from
 * the value the server enforces.
 *
 * The Markdown policy is deliberately dependency-free (`TECH-STACK.md` approves no sanitiser yet):
 * `sanitizeSectionBody` removes the constructs a Markdown renderer would hand to the browser as
 * markup — HTML comments and tags — and the schema refuses a body whose link or image destination
 * carries an executable scheme. A stored body therefore holds no executable markup; the render
 * step owes the same guarantee again (F-144, chapter C02-04).
 */

// --- Limits and closed sets (`API-SPEC.md` section 5) -----------------------

/** OP-LEARN-01: `title` 1–120, `summary` ≤ 500, `order_index` 1–99. */
export const MODULE_TITLE_MIN_LENGTH = 1;
export const MODULE_TITLE_MAX_LENGTH = 120;
export const MODULE_SUMMARY_MAX_LENGTH = 500;
export const MODULE_ORDER_MIN = 1;
export const MODULE_ORDER_MAX = 99;

/** OP-LEARN-02: `heading` 1–120, body ≤ 20000. */
export const SECTION_HEADING_MIN_LENGTH = 1;
export const SECTION_HEADING_MAX_LENGTH = 120;
export const SECTION_BODY_MAX_LENGTH = 20000;

/** OP-LEARN-04: `code` 1–12 matching `TP-\d{2}`, `statement` 1–300. */
export const OBJECTIVE_CODE_PATTERN = /^TP-\d{2}$/;
export const OBJECTIVE_CODE_MAX_LENGTH = 12;
export const OBJECTIVE_STATEMENT_MAX_LENGTH = 300;

/** The closed sets of `DATABASE-CONSTRAINTS.md` section 2 that an author chooses from. */
export const SECTION_CONTENT_TYPES = ['text', 'formula', 'example', 'procedure', 'diagram'] as const;
export const COGNITIVE_LEVELS = ['c1', 'c2', 'c3', 'c4'] as const;
export const MODULE_STATUSES = ['draft', 'published', 'archived'] as const;

/** The sentence OP-LEARN-03 answers when the order is not the module's section set. */
export const SECTION_ORDER_MESSAGE = 'Urutan bagian harus memuat tepat semua bagian modul ini.';

// --- Section body storage policy (SEC-VAL-03) -------------------------------

/** A link or image destination whose scheme executes script. No `/g`: `test` must stay stateless. */
const UNSAFE_DESTINATION_PATTERN = /]\(\s*<?\s*(?:javascript|vbscript|data)\s*:/i;
const HTML_COMMENT_PATTERN = /<!--[\s\S]*?-->/g;
const HTML_TAG_PATTERN = /<\/?[a-zA-Z][^>]*>/g;
const HTML_DECLARATION_PATTERN = /<\/?[!?][^>]*>/g;
/** Everything below U+0020 except tab (U+0009) and line feed (U+000A). */
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g;

/**
 * The stored form of a section body: line endings normalised, control characters, HTML comments
 * and HTML tags removed, trailing spaces dropped, the whole body trimmed. Markdown, formula text
 * and comparison signs such as `R < 100` survive untouched; the database check
 * `module_sections_non_empty_body` sees the result, so a body that was nothing but a tag is
 * refused by the schema instead of reaching the insert.
 */
export function sanitizeSectionBody(source: string): string {
  return source
    .replace(/\r\n?/g, '\n')
    .replace(CONTROL_CHARACTER_PATTERN, '')
    .replace(HTML_COMMENT_PATTERN, '')
    .replace(HTML_TAG_PATTERN, '')
    .replace(HTML_DECLARATION_PATTERN, '')
    .replace(/[ \t]+$/gm, '')
    .trim();
}

// --- Operations (OP-LEARN-01..07) ------------------------------------------

/** OP-LEARN-01: module metadata, created by its author or edited while it is not published. */
export const saveModuleMetaSchema = z.object({
  module_id: z.uuid('Modul tidak dikenali.').optional(),
  subject_id: z.uuid('Pilih mata pelajaran yang valid.'),
  title: z
    .string('Judul modul wajib diisi.')
    .trim()
    .min(MODULE_TITLE_MIN_LENGTH, 'Judul modul wajib diisi.')
    .max(MODULE_TITLE_MAX_LENGTH, `Judul modul maksimal ${MODULE_TITLE_MAX_LENGTH} karakter.`),
  summary: z
    .string('Ringkasan modul tidak valid.')
    .trim()
    .max(
      MODULE_SUMMARY_MAX_LENGTH,
      `Ringkasan modul maksimal ${MODULE_SUMMARY_MAX_LENGTH} karakter.`,
    )
    .optional(),
  cp_mapping_id: z.uuid('Capaian pembelajaran tidak dikenali.').optional(),
  order_index: z.coerce
    .number('Urutan modul harus berupa angka.')
    .int('Urutan modul harus berupa angka bulat.')
    .min(MODULE_ORDER_MIN, `Urutan modul ${MODULE_ORDER_MIN}–${MODULE_ORDER_MAX}.`)
    .max(MODULE_ORDER_MAX, `Urutan modul ${MODULE_ORDER_MIN}–${MODULE_ORDER_MAX}.`),
});

/** OP-LEARN-02: one ordered section of one module. */
export const saveSectionSchema = z.object({
  section_id: z.uuid('Bagian tidak dikenali.').optional(),
  module_id: z.uuid('Modul tidak dikenali.'),
  order_index: z.coerce
    .number('Urutan bagian harus berupa angka.')
    .int('Urutan bagian harus berupa angka bulat.')
    .min(1, 'Urutan bagian minimal 1.'),
  heading: z
    .string('Judul bagian wajib diisi.')
    .trim()
    .min(SECTION_HEADING_MIN_LENGTH, 'Judul bagian wajib diisi.')
    .max(
      SECTION_HEADING_MAX_LENGTH,
      `Judul bagian maksimal ${SECTION_HEADING_MAX_LENGTH} karakter.`,
    ),
  content_markdown: z
    .string('Isi bagian wajib diisi.')
    .max(
      SECTION_BODY_MAX_LENGTH,
      `Isi bagian maksimal ${SECTION_BODY_MAX_LENGTH} karakter.`,
    )
    .refine(
      (value) => !UNSAFE_DESTINATION_PATTERN.test(value),
      'Hapus tautan atau gambar dengan skema berbahaya (javascript, vbscript, data).',
    )
    .transform(sanitizeSectionBody)
    .refine((value) => value.length > 0, 'Isi bagian wajib diisi.'),
  content_type: z.enum(SECTION_CONTENT_TYPES, 'Pilih jenis konten yang valid.').default('text'),
});

/** OP-LEARN-03: the full section order of one module. */
export const reorderSectionsSchema = z.object({
  module_id: z.uuid('Modul tidak dikenali.'),
  order: z
    .array(z.uuid('Bagian tidak dikenali.'), 'Urutan bagian tidak valid.')
    .refine((ids) => new Set(ids).size === ids.length, SECTION_ORDER_MESSAGE),
});

/** OP-LEARN-04: one learning objective of one module. */
export const saveObjectiveSchema = z.object({
  objective_id: z.uuid('Tujuan pembelajaran tidak dikenali.').optional(),
  module_id: z.uuid('Modul tidak dikenali.'),
  code: z
    .string('Kode tujuan pembelajaran wajib diisi.')
    .trim()
    .max(
      OBJECTIVE_CODE_MAX_LENGTH,
      `Kode tujuan pembelajaran maksimal ${OBJECTIVE_CODE_MAX_LENGTH} karakter.`,
    )
    .regex(OBJECTIVE_CODE_PATTERN, 'Gunakan format TP-01.'),
  statement: z
    .string('Rumusan tujuan pembelajaran wajib diisi.')
    .trim()
    .min(1, 'Rumusan tujuan pembelajaran wajib diisi.')
    .max(
      OBJECTIVE_STATEMENT_MAX_LENGTH,
      `Rumusan tujuan pembelajaran maksimal ${OBJECTIVE_STATEMENT_MAX_LENGTH} karakter.`,
    ),
  cognitive_level: z.enum(COGNITIVE_LEVELS, 'Pilih tingkat kognitif yang valid.'),
  order_index: z.coerce
    .number('Urutan tujuan pembelajaran harus berupa angka.')
    .int('Urutan tujuan pembelajaran harus berupa angka bulat.')
    .min(1, 'Urutan tujuan pembelajaran minimal 1.'),
});

/** OP-LEARN-05: removing one section of a draft module. */
export const deleteSectionSchema = z.object({
  section_id: z.uuid('Bagian tidak dikenali.'),
});

/** OP-LEARN-06: making a complete module visible to students. */
export const publishModuleSchema = z.object({
  module_id: z.uuid('Modul tidak dikenali.'),
});

/** OP-LEARN-07: retiring a module without deleting its content. */
export const archiveModuleSchema = z.object({
  module_id: z.uuid('Modul tidak dikenali.'),
});

/**
 * `MODULE-MAP.md` section 3 names the authoring surface `saveModule()`; `API-SPEC.md` section 5
 * splits it into five frozen operations, so the facade dispatches on `kind` and each operation
 * stays callable on its own (F-143).
 */
export const saveModuleSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('meta'), ...saveModuleMetaSchema.shape }),
  z.object({ kind: z.literal('section'), ...saveSectionSchema.shape }),
  z.object({ kind: z.literal('objective'), ...saveObjectiveSchema.shape }),
  z.object({ kind: z.literal('reorder'), ...reorderSectionsSchema.shape }),
  z.object({ kind: z.literal('delete-section'), ...deleteSectionSchema.shape }),
]);

export type SaveModuleMeta = z.infer<typeof saveModuleMetaSchema>;
export type SaveSection = z.infer<typeof saveSectionSchema>;
export type ReorderSections = z.infer<typeof reorderSectionsSchema>;
export type SaveObjective = z.infer<typeof saveObjectiveSchema>;
export type DeleteSection = z.infer<typeof deleteSectionSchema>;
export type PublishModule = z.infer<typeof publishModuleSchema>;
export type ArchiveModule = z.infer<typeof archiveModuleSchema>;
export type SaveModuleInput = z.infer<typeof saveModuleSchema>;

/**
 * OP-LEARN-03, as a pure predicate: the submitted order must be a permutation of the module's
 * section identifiers. Returns the sentence for the `order` field when the two sets differ and
 * `undefined` when the order is acceptable, so the rule is testable without a database (U-202).
 */
export function sectionOrderProblem(
  order: readonly string[],
  sectionIds: readonly string[],
): string | undefined {
  if (order.length !== sectionIds.length) return SECTION_ORDER_MESSAGE;
  const submitted = new Set(order);
  if (submitted.size !== order.length) return SECTION_ORDER_MESSAGE;
  for (const id of sectionIds) {
    if (!submitted.has(id)) return SECTION_ORDER_MESSAGE;
  }
  return undefined;
}

/**
 * Maps the issues of a failed parse to `AppError.fields`: one Indonesian sentence per request
 * field, first issue wins, in the order the schema declares its fields. Same helper, same reason,
 * as `modules/classes/schema.ts`.
 */
export function learningFields(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field !== 'string' || field in fields) continue;
    fields[field] = issue.message;
  }
  return fields;
}

/**
 * The publication gate of `OP-LEARN-06` (`USER-FLOW.md` UF-09 step 6), decided from what a module
 * already carries rather than from its rows: the service counts them in one query, the editor keeps
 * its checklist, and both ask this function, so the rule has one home instead of two (U-203).
 *
 * `content` means "a section exists but its body is blank"; `sections` means there is none at all.
 * They are distinct because the service refuses per request field, and only `sections` names that
 * field: a blank body is a defect of the section that exists.
 */
export const PUBLICATION_GAP_MESSAGES = {
  objectives: 'Modul harus memiliki minimal satu tujuan pembelajaran.',
  sections: 'Modul harus memiliki minimal satu bagian.',
  content: 'Setiap bagian harus memiliki isi.',
} as const;

export type PublicationGap = keyof typeof PUBLICATION_GAP_MESSAGES;

export function publicationGaps(carried: {
  readonly objectives: number;
  readonly sections: number;
  readonly blankSections: number;
}): readonly PublicationGap[] {
  const gaps: PublicationGap[] = [];
  if (carried.objectives < 1) gaps.push('objectives');
  if (carried.sections < 1) gaps.push('sections');
  else if (carried.blankSections > 0) gaps.push('content');
  return gaps;
}
