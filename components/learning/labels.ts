import { COGNITIVE_LEVELS, SECTION_CONTENT_TYPES } from '@/modules/learning/schema';
import type { ProgressStatus } from '@/modules/analytics/schema';
import type { SelectOption } from '@/components/ui/select';

/*
 * The Indonesian words of the learning surfaces.
 *
 * `AGENTS.md` §2 keeps source identifiers English and everything a reader sees Indonesian, so the
 * enum values of the schema become words here once, beside the components that show them, instead
 * of at every call site. The files of `components/learning/` import this module; so will the
 * reading view of C02-04, which is why the maps are not private to one component.
 */

export type CognitiveLevel = (typeof COGNITIVE_LEVELS)[number];
export type SectionContentType = (typeof SECTION_CONTENT_TYPES)[number];
export const COGNITIVE_LEVEL_LABELS: Record<CognitiveLevel, string> = {
  c1: 'C1 · Mengingat',
  c2: 'C2 · Memahami',
  c3: 'C3 · Menerapkan',
  c4: 'C4 · Menganalisis',
};

/** `content_type` of a section: the five kinds `OP-LEARN-02` accepts. */
export const SECTION_CONTENT_TYPE_LABELS: Record<SectionContentType, string> = {
  text: 'Teks',
  formula: 'Rumus',
  example: 'Contoh',
  procedure: 'Prosedur',
  diagram: 'Diagram',
};

/** The options of the cognitive-level picker, in the order the schema declares the enum. */
export const COGNITIVE_LEVEL_OPTIONS: readonly SelectOption[] = COGNITIVE_LEVELS.map((value) => ({
  value,
  label: COGNITIVE_LEVEL_LABELS[value],
}));

/** The options of the content-type picker, in the order the schema declares the enum. */
export const SECTION_CONTENT_TYPE_OPTIONS: readonly SelectOption[] = SECTION_CONTENT_TYPES.map(
  (value) => ({ value, label: SECTION_CONTENT_TYPE_LABELS[value] }),
);

/** The words a module's `status` shows as, on a card and in the editor header. */
export const MODULE_STATUS_LABELS = {
  draft: 'Draf',
  published: 'Terbit',
  archived: 'Diarsipkan',
} as const;

/** The tone of a status chip: the word carries the meaning, the colour only repeats it. */
export const MODULE_STATUS_CLASSES = {
  draft: 'bg-warning-soft text-warning',
  published: 'bg-success-soft text-success',
  archived: 'bg-surface-muted text-text-muted',
} as const;

/** The words `student_progress.status` shows as, on a card and in the reading header. */
export const PROGRESS_LABELS: Record<ProgressStatus, string> = {
  not_started: 'Belum dimulai',
  in_progress: 'Sedang dipelajari',
  completed: 'Selesai',
};

/** The tone of a progress chip: the word carries the meaning, the colour only repeats it. */
export const PROGRESS_CLASSES: Record<ProgressStatus, string> = {
  not_started: 'bg-surface-muted text-text-muted',
  in_progress: 'bg-primary-soft text-primary',
  completed: 'bg-success-soft text-success',
};

/**
 * A publication date in the school's time zone, so the server's own zone cannot shift the day a
 * module went live. `published_at` is the only date the authoring surface shows.
 */
export function formatDate(value: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeZone: 'Asia/Jakarta',
  }).format(value);
}