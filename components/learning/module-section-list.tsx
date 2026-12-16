'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { SECTION_CONTENT_TYPE_LABELS } from '@/components/learning/labels';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import type { ActionResult } from '@/platform/errors/http-map';
import type { TeacherModuleSection } from '@/modules/learning';

/**
 * CMP-82 `ModuleSectionList`: the sections of a module in their order, with the reorder control.
 *
 * `USER-FLOW.md` UF-09 step 3 asks for reordering, and `OP-LEARN-03` takes the whole new order in
 * one transaction, so each row carries two buttons — up and down — that post the permuted list
 * rather than a delta. The buttons are the keyboard path the step requires; `WIREFRAME-SPEC.md`
 * names no drag handle for this screen, and a drop target that cannot be reached without a mouse
 * would duplicate the same operation with a second, untested route (F-152).
 *
 * The list is an `ol`, because the position is part of what it shows, and the accessible name of a
 * move button names the section it moves, so a screen reader does not hear eight buttons called
 * "Naik".
 */
export type SectionOrderState = ActionResult<{ readonly ok: true }> | null;

export type SectionOrderAction = (
  state: SectionOrderState,
  formData: FormData,
) => Promise<SectionOrderState>;

export type ModuleSectionListProps = {
  moduleId: string;
  sections: readonly TeacherModuleSection[];
  moveAction: SectionOrderAction;
  /** Prefix of each `Ubah` link; the section identifier is appended to it. */
  editHrefBase: string;
};

function permute(
  order: readonly string[],
  from: number,
  to: number,
): readonly string[] {
  const next = [...order];
  const [moved] = next.splice(from, 1);
  if (moved !== undefined) next.splice(to, 0, moved);
  return next;
}

function MoveControls({
  action,
  moduleId,
  order,
  index,
  heading,
}: {
  action: SectionOrderAction;
  moduleId: string;
  order: readonly string[];
  index: number;
  heading: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const failure = state?.ok === false ? state.error : undefined;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <form action={formAction}>
          <input type="hidden" name="module_id" value={moduleId} />
          {permute(order, index, index - 1).map((id) => (
            <input key={id} type="hidden" name="order" value={id} />
          ))}
          <Button
            type="submit"
            variant="quiet"
            size="sm"
            disabled={index === 0 || pending}
            aria-label={`Naikkan bagian «${heading}»`}
          >
            Naik
          </Button>
        </form>
        <form action={formAction}>
          <input type="hidden" name="module_id" value={moduleId} />
          {permute(order, index, index + 1).map((id) => (
            <input key={id} type="hidden" name="order" value={id} />
          ))}
          <Button
            type="submit"
            variant="quiet"
            size="sm"
            disabled={index === order.length - 1 || pending}
            aria-label={`Turunkan bagian «${heading}»`}
          >
            Turun
          </Button>
        </form>
      </div>
      {failure !== undefined && <ErrorBanner message={failure.message} />}
    </div>
  );
}

export function ModuleSectionList({
  moduleId,
  sections,
  moveAction,
  editHrefBase,
}: ModuleSectionListProps) {
  if (sections.length === 0) {
    return <p className="text-body text-text-muted">Belum ada bagian.</p>;
  }

  const order = sections.map((section) => section.section_id);

  return (
    <ol className="flex flex-col gap-4">
      {sections.map((section, index) => (
        <li
          key={section.section_id}
          className="flex flex-col gap-2 border-t border-border-subtle pt-4 first:border-t-0 first:pt-0"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="flex flex-wrap items-baseline gap-2">
              <span className="font-semibold text-text">
                {index + 1}. {section.heading}
              </span>
              <span className="text-small text-text-muted">
                {SECTION_CONTENT_TYPE_LABELS[section.content_type]}
              </span>
            </span>
            <Link
              href={`${editHrefBase}${section.section_id}`}
              className="text-small text-primary underline"
            >
              Ubah
            </Link>
          </div>
          <MoveControls
            action={moveAction}
            moduleId={moduleId}
            order={order}
            index={index}
            heading={section.heading}
          />
        </li>
      ))}
    </ol>
  );
}