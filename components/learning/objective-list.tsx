import Link from 'next/link';
import { COGNITIVE_LEVEL_LABELS, type CognitiveLevel } from '@/components/learning/labels';

/**
 * CMP-36 `ObjectiveList` of `COMPONENT-INVENTORY.md` §1.
 *
 * One `ul`, one `li` per objective, the code and the statement as the item's own text. The variant
 * decides what the author sees and the reader does not: the teacher's list carries the cognitive
 * level and an `Ubah` link, the student's list carries neither, because the level is an authoring
 * attribute and `USER-FLOW.md` UF-03 shows the student the objectives as a plain list.
 *
 * `editHrefBase` is a string rather than a callback: this component is rendered inside a client
 * component as well as a server one, and a function prop cannot cross that boundary.
 */
export type ObjectiveListItem = {
  readonly objective_id: string;
  readonly code: string;
  readonly statement: string;
  readonly cognitive_level: CognitiveLevel;
};

export type ObjectiveListProps = {
  objectives: readonly ObjectiveListItem[];
  variant?: 'student' | 'authoring';
  /** Authoring only: each `Ubah` link is this prefix followed by the objective identifier. */
  editHrefBase?: string;
};

export function ObjectiveList({
  objectives,
  variant = 'student',
  editHrefBase,
}: ObjectiveListProps) {
  if (objectives.length === 0) {
    return <p className="text-body text-text-muted">Belum ada tujuan pembelajaran.</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {objectives.map((objective) => (
        <li key={objective.objective_id} className="flex flex-col gap-1">
          <span className="flex flex-wrap items-baseline gap-2">
            <span className="font-semibold text-text">{objective.code}</span>
            {variant === 'authoring' && (
              <span className="rounded-full bg-surface-muted px-2 py-0.5 text-small text-text-muted">
                {COGNITIVE_LEVEL_LABELS[objective.cognitive_level]}
              </span>
            )}
            {variant === 'authoring' && editHrefBase !== undefined && (
              <Link
                href={`${editHrefBase}${objective.objective_id}`}
                className="text-small text-primary underline"
              >
                Ubah
              </Link>
            )}
          </span>
          <span className="text-body text-text">{objective.statement}</span>
        </li>
      ))}
    </ul>
  );
}