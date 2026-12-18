'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import type { CompleteModuleState } from '@/components/learning/complete-module-panel';
import { completeModule } from '@/modules/analytics';
import { runAction } from '@/platform/errors/http-map';

/*
 * The completion action of the reading view (`FR-LEARN-005`, `OP-ANALYTICS-01`).
 *
 * `API-SPEC.md` §9 defines `OP-ANALYTICS-01` as the student's event write and has no separate
 * completion identifier; this action therefore records the `module_complete` event under that
 * operation and lets the service enforce the once-only rule. The section identifier is an internal
 * field of this action, not a new frozen request field; the service uses it to verify that the
 * reader is on the module's last section. The rate limit of the row (60 per minute) is not applied:
 * the schema has no counter yet (F-141, the same gap as F-124).
 */

/** A form field as the payload expects it: an absent control is absent, never `null`. */
function field(formData: FormData, name: string): string | undefined {
  const value = formData.get(name);
  return typeof value === 'string' ? value : undefined;
}

export async function completeModuleAction(
  _previous: CompleteModuleState,
  formData: FormData,
): Promise<CompleteModuleState> {
  const moduleId = field(formData, 'module_id');
  const result = await runAction('OP-ANALYTICS-01', async () => {
    const requestHeaders = await headers();
    return completeModule(requestHeaders, {
      module_id: moduleId,
      section_id: field(formData, 'section_id'),
    });
  });

  if (result.ok) {
    revalidatePath('/siswa');
    revalidatePath('/siswa/modul');
    revalidatePath(`/siswa/modul/${result.data.module_id}`);
  }
  return result;
}