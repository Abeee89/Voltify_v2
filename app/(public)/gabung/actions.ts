'use server';

import { headers } from 'next/headers';
import { listOwnEnrollments, joinClass } from '@/modules/classes';
import { AppError } from '@/platform/errors/app-error';
import { runAction } from '@/platform/errors/http-map';
import type { JoinClassState } from '@/components/auth/join-form';

/**
 * OP-CLASS-06 on the join screen (`FR-AUTH-003`, `USER-FLOW.md` UF-02).
 *
 * The operation answers with the class alone, and the screen promises the teacher as well, so the
 * enrollment is read back through RD-CLASS-02 in the same request (F-132). The read is of the
 * caller's own enrollments, which is why the name it returns belongs to a class the caller has just
 * joined and no other.
 */
export async function joinClassAction(
  _previous: JoinClassState,
  formData: FormData,
): Promise<JoinClassState> {
  return runAction('OP-CLASS-06', async () => {
    const requestHeaders = await headers();
    const joined = await joinClass(requestHeaders, { code: formData.get('code') });
    const enrollments = await listOwnEnrollments(requestHeaders);
    const enrollment = enrollments.find((row) => row.class_id === joined.class_id);
    if (enrollment === undefined) {
      // The enrollment was written by the call above, so its absence here is a broken invariant
      // rather than a state the student can act on; `runAction` answers `INTERNAL` with the
      // request identifier an operator can look up.
      throw new AppError('INTERNAL');
    }
    return {
      class_id: joined.class_id,
      class_name: joined.class_name,
      teacher_name: enrollment.teacher_name,
    };
  });
}
