'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ModuleMetaState } from '@/components/learning/module-meta-form';
import type { ObjectiveEditorState } from '@/components/learning/module-objective-editor';
import type { SectionOrderState } from '@/components/learning/module-section-list';
import type {
  SectionDeleteState,
  SectionEditorState,
} from '@/components/learning/module-section-editor';
import type { ArchiveState, PublishState } from '@/components/learning/publish-panel';
import {
  archiveModule,
  deleteSection,
  publishModule,
  reorderSections,
  saveModuleMeta,
  saveObjective,
  saveSection,
} from '@/modules/learning';
import { runAction } from '@/platform/errors/http-map';

/*
 * The authoring actions of the teacher surface (`USER-FLOW.md` UF-09, `RD-LEARN-02`).
 *
 * Each one is one frozen operation of `API-SPEC.md` §5, wrapped by `runAction` so a failure leaves
 * as the envelope the form renders and a success revalidates the page it changed. `redirect()` runs
 * after `runAction` has returned: a redirect raised inside it would be caught and flattened into an
 * `INTERNAL` envelope (`platform/errors/http-map.ts`).
 *
 * The per-hour limits of `API-SPEC.md` §12 (60 metadata, 120 section, 5 publication) are not applied
 * here: they need a persisted counter the schema does not have yet (F-141, the same gap as F-124),
 * and an in-memory counter would enforce a different rule per process. The operations are open to
 * authenticated teachers only, which is the authorization half of that row.
 */

/** The author's module list. */
const MODULE_LIST_PATH = '/guru/modul';

function modulePath(moduleId: string): string {
  return `${MODULE_LIST_PATH}/${moduleId}`;
}

/** A form field as the payload expects it: an absent control is absent, never `null`. */
function field(formData: FormData, name: string): string | undefined {
  const value = formData.get(name);
  return typeof value === 'string' ? value : undefined;
}

/** An optional identifier: the empty string is the absent case, not a value to validate. */
function optionalId(value: string | undefined): string | undefined {
  return value === undefined || value === '' ? undefined : value;
}

/**
 * OP-LEARN-01 on the list: the draft `USER-FLOW.md` UF-09 step 1 opens. A success lands on the
 * editor of the module just created, which is where the teacher continues.
 */
export async function createModuleAction(
  _previous: ModuleMetaState,
  formData: FormData,
): Promise<ModuleMetaState> {
  const result = await runAction<{ readonly module_id: string }>('OP-LEARN-01', async () => {
    const requestHeaders = await headers();
    return saveModuleMeta(requestHeaders, {
      subject_id: field(formData, 'subject_id'),
      title: field(formData, 'title'),
      summary: field(formData, 'summary'),
      order_index: field(formData, 'order_index'),
    });
  });

  if (result.ok) {
    revalidatePath(MODULE_LIST_PATH);
    redirect(modulePath(result.data.module_id));
  }
  return result;
}

/** OP-LEARN-01 in the editor: the metadata of an existing draft. */
export async function saveMetaAction(
  _previous: ModuleMetaState,
  formData: FormData,
): Promise<ModuleMetaState> {
  const result = await runAction<{ readonly module_id: string }>('OP-LEARN-01', async () => {
    const requestHeaders = await headers();
    return saveModuleMeta(requestHeaders, {
      module_id: optionalId(field(formData, 'module_id')),
      subject_id: field(formData, 'subject_id'),
      title: field(formData, 'title'),
      summary: field(formData, 'summary'),
      cp_mapping_id: optionalId(field(formData, 'cp_mapping_id')),
      order_index: field(formData, 'order_index'),
    });
  });

  if (result.ok) revalidatePath(modulePath(result.data.module_id));
  return result;
}

/** OP-LEARN-02: one section, added or edited. */
export async function saveSectionAction(
  _previous: SectionEditorState,
  formData: FormData,
): Promise<SectionEditorState> {
  const moduleId = field(formData, 'module_id');
  const result = await runAction<{ readonly section_id: string }>('OP-LEARN-02', async () => {
    const requestHeaders = await headers();
    return saveSection(requestHeaders, {
      section_id: optionalId(field(formData, 'section_id')),
      module_id: moduleId,
      order_index: field(formData, 'order_index'),
      heading: field(formData, 'heading'),
      content_markdown: field(formData, 'content_markdown'),
      content_type: field(formData, 'content_type'),
    });
  });

  if (result.ok && moduleId !== undefined) revalidatePath(modulePath(moduleId));
  return result;
}

/** OP-LEARN-03: the whole section order of one module, in one transaction. */
export async function reorderSectionsAction(
  _previous: SectionOrderState,
  formData: FormData,
): Promise<SectionOrderState> {
  const moduleId = field(formData, 'module_id');
  const result = await runAction<{ readonly ok: true }>('OP-LEARN-03', async () => {
    const requestHeaders = await headers();
    return reorderSections(requestHeaders, {
      module_id: moduleId,
      order: formData.getAll('order'),
    });
  });

  if (result.ok && moduleId !== undefined) revalidatePath(modulePath(moduleId));
  return result;
}

/** OP-LEARN-04: one learning objective, added or edited. */
export async function saveObjectiveAction(
  _previous: ObjectiveEditorState,
  formData: FormData,
): Promise<ObjectiveEditorState> {
  const moduleId = field(formData, 'module_id');
  const result = await runAction<{ readonly objective_id: string }>('OP-LEARN-04', async () => {
    const requestHeaders = await headers();
    return saveObjective(requestHeaders, {
      objective_id: optionalId(field(formData, 'objective_id')),
      module_id: moduleId,
      code: field(formData, 'code'),
      statement: field(formData, 'statement'),
      cognitive_level: field(formData, 'cognitive_level'),
      order_index: field(formData, 'order_index'),
    });
  });

  if (result.ok && moduleId !== undefined) revalidatePath(modulePath(moduleId));
  return result;
}

/** OP-LEARN-05: removing one section of a draft module. */
export async function deleteSectionAction(
  _previous: SectionDeleteState,
  formData: FormData,
): Promise<SectionDeleteState> {
  const moduleId = field(formData, 'module_id');
  const result = await runAction<{ readonly ok: true }>('OP-LEARN-05', async () => {
    const requestHeaders = await headers();
    return deleteSection(requestHeaders, { section_id: field(formData, 'section_id') });
  });

  if (result.ok && moduleId !== undefined) {
    revalidatePath(modulePath(moduleId));
    redirect(modulePath(moduleId));
  }
  return result;
}

/** OP-LEARN-06: the completeness gate of the editor, then publication. */
export async function publishModuleAction(
  _previous: PublishState,
  formData: FormData,
): Promise<PublishState> {
  const moduleId = field(formData, 'module_id');
  const result = await runAction<{
    readonly module_id: string;
    readonly published_at: Date;
    readonly chunk_count: number;
  }>(
    'OP-LEARN-06',
    async () => {
      const requestHeaders = await headers();
      return publishModule(requestHeaders, { module_id: moduleId });
    },
  );

  if (result.ok && moduleId !== undefined) revalidatePath(modulePath(moduleId));
  return result;
}

/** OP-LEARN-07: retiring a published module without deleting its content. */
export async function archiveModuleAction(
  _previous: ArchiveState,
  formData: FormData,
): Promise<ArchiveState> {
  const moduleId = field(formData, 'module_id');
  const result = await runAction<{ readonly ok: true }>('OP-LEARN-07', async () => {
    const requestHeaders = await headers();
    return archiveModule(requestHeaders, { module_id: moduleId });
  });

  if (result.ok && moduleId !== undefined) revalidatePath(modulePath(moduleId));
  return result;
}