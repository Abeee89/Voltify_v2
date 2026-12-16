'use client';

import Link from 'next/link';
import { useActionState, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Input } from '@/components/ui/input';
import { firstInvalidField, noticeFor } from '@/components/auth/error-notice';
import type { ActionResult } from '@/platform/errors/http-map';

/**
 * `OP-CLASS-06` (`FR-AUTH-003`): the join screen, `/gabung` (`USER-FLOW.md` UF-02,
 * `WIREFRAME-SPEC.md` section 2).
 *
 * The code is typed as it is printed: the field uppercases what the student types, and the operation
 * normalises it again, so a code read aloud from a whiteboard works. One code is one enrollment
 * (`class_enrollments_live_unique`), and a second attempt is the `CONFLICT` whose field message says
 * so, with the typed code still in the field for correction.
 *
 * On success the panel names the class and its teacher before offering the way in. The teacher name
 * comes from the enrollment read of `RD-CLASS-02`, because the frozen response of the operation
 * carries the class alone (F-132).
 */
export type JoinClassState = ActionResult<{
  readonly class_id: string;
  readonly class_name: string;
  readonly teacher_name: string;
}> | null;

export type JoinClassAction = (state: JoinClassState, formData: FormData) => Promise<JoinClassState>;

export type JoinFormProps = {
  action: JoinClassAction;
};

export function JoinForm({ action }: JoinFormProps) {
  const [state, formAction, pending] = useActionState(action, null);
  const [code, setCode] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);

  const joined = state?.ok === true ? state.data : undefined;
  const failure = state?.ok === false ? state.error : undefined;
  const invalidField = failure === undefined ? undefined : firstInvalidField(failure);

  // The success panel replaces the form, so focus moves to its heading (`ACCESSIBILITY.md`
  // section 4 rule 3 for the failure case, and the same courtesy for the outcome that is not a
  // failure).
  useEffect(() => {
    if (joined !== undefined) headingRef.current?.focus();
  }, [joined]);

  useEffect(() => {
    if (invalidField !== undefined) document.getElementById(invalidField)?.focus();
  }, [state, invalidField]);

  if (joined !== undefined) {
    return (
      <div className="flex flex-col gap-2">
        <h2 ref={headingRef} tabIndex={-1} className="text-h2 text-text">
          {joined.class_name}
        </h2>
        <p className="text-body text-text-muted">Guru: {joined.teacher_name}</p>
        <div>
          <Button asChild size="lg">
            <Link href="/siswa">Mulai belajar</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <Input
        id="code"
        name="code"
        label="Kode kelas"
        type="code"
        required
        maxLength={6}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        helper="Enam karakter huruf atau angka dari guru Anda."
        error={failure?.fields.code}
        value={code}
        onChange={(event) => setCode(event.target.value.toUpperCase())}
      />

      {failure !== undefined && (
        <ErrorBanner
          message={noticeFor(failure)}
          focusHref={invalidField === undefined ? undefined : `#${invalidField}`}
        />
      )}

      <Button type="submit" size="lg" loading={pending} loadingLabel="Memproses…">
        Gabung kelas
      </Button>
    </form>
  );
}
