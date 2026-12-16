'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { upsertCpMapping } from '@/modules/admin';
import { runAction } from '@/platform/errors/http-map';
import type { CpMappingState } from '@/components/admin/cp-mapping-form';

/** The list URL the form returns to after a successful save. */
const CURRICULUM_PATH = '/admin/kurikulum';

/**
 * OP-ADMIN-06 on the curriculum page (`FR-ADMIN-003`, `USER-FLOW.md` step 5).
 *
 * The form posts every field of the payload; `id` is present only when the row already exists, so
 * the same action creates and replaces. An empty hidden value is the absent case - a form submits
 * `id=''` rather than omitting it - and `upsertCpMappingSchema` would refuse `''` as a UUID, which
 * is why the conversion happens here rather than in the service.
 *
 * A success leaves the form and lands on the list, where the row is visible with its new status; a
 * failure stays on the form with its banner and its field sentences. `redirect()` is called after
 * `runAction` has returned, because a redirect raised inside it would be flattened into an
 * `INTERNAL` envelope (`platform/errors/http-map.ts`).
 */
export async function saveCpMappingAction(
  _previous: CpMappingState,
  formData: FormData,
): Promise<CpMappingState> {
  const result = await runAction<{ readonly id: string }>('OP-ADMIN-06', async () => {
    const requestHeaders = await headers();
    const id = formData.get('id');
    const saved = await upsertCpMapping(requestHeaders, {
      id: typeof id === 'string' && id !== '' ? id : undefined,
      subject_id: formData.get('subject_id'),
      cp_code: formData.get('cp_code'),
      element: formData.get('element'),
      statement: formData.get('statement'),
      validation_status: formData.get('validation_status'),
    });
    return { id: saved.id };
  });

  if (result.ok) {
    revalidatePath(CURRICULUM_PATH);
    redirect(CURRICULUM_PATH);
  }
  return result;
}