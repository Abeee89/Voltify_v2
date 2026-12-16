import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { requirePageActor } from '@/app/(public)/_lib/visitor';
import { formatDate } from '@/components/learning/labels';
import { ModuleCard } from '@/components/learning/module-card';
import { ModuleMetaForm } from '@/components/learning/module-meta-form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { listSubjectOptions, type SubjectOption } from '@/modules/admin';
import { listModulesForTeacher, type TeacherModuleSummary } from '@/modules/learning';
import { createModuleAction } from './actions';

export const metadata: Metadata = { title: 'Modul - E-Learning Dasar Listrik' };

/**
 * The author's module list (`RD-LEARN-02`, `SITEMAP.md` §3, `FR-LEARN-006`).
 *
 * `USER-FLOW.md` UF-09 step 1 opens here and gives the page one action: `Modul baru`, which reveals
 * the metadata form. The reveal is a URL (`?baru=1`) rather than client state, so the page stays a
 * server component, the state survives a reload, and the form's field ids can double as the
 * `ACCESSIBILITY.md` §4 rule 3 anchors.
 *
 * The list is the caller's own work in every status — the drafts this page exists for, the published
 * modules students can read, and the archived ones — grouped under the subject whose row lives in
 * `modules/admin`, because that module owns the `subjects` table.
 */
type SearchParams = {
  readonly baru?: string | string[];
};

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

type ModuleGroup = {
  readonly subjectId: string;
  readonly label: string;
  readonly modules: readonly TeacherModuleSummary[];
};

/** One group per subject the author wrote in, ordered by the subject's label. */
function groupBySubject(
  items: readonly TeacherModuleSummary[],
  subjects: ReadonlyMap<string, SubjectOption>,
): readonly ModuleGroup[] {
  const groups = new Map<string, TeacherModuleSummary[]>();
  for (const item of items) {
    const group = groups.get(item.subject_id);
    if (group === undefined) groups.set(item.subject_id, [item]);
    else group.push(item);
  }
  return [...groups.entries()]
    .map(([subjectId, modules]) => {
      const subject = subjects.get(subjectId);
      return {
        subjectId,
        label:
          subject === undefined
            ? 'Mata pelajaran lain'
            : `${subject.subject_name} (${subject.subject_code})`,
        modules,
      };
    })
    .sort((left, right) => left.label.localeCompare(right.label, 'id'));
}

export default async function ModuleListPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requirePageActor('teacher');
  const requestHeaders = await headers();
  const [{ items }, subjects] = await Promise.all([
    listModulesForTeacher(requestHeaders),
    listSubjectOptions(requestHeaders),
  ]);
  const params = await searchParams;

  const creating = firstValue(params.baru) === '1';
  const activeSubjects = subjects.filter((subject) => subject.is_active);
  const groups = groupBySubject(
    items,
    new Map(subjects.map((subject) => [subject.subject_id, subject])),
  );

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 text-text">Modul</h1>
        <p className="max-w-(--measure-max) text-body text-text-muted">
          Modul yang Anda tulis, pada tiap status. Draf hanya terlihat oleh Anda sampai diterbitkan.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {creating ? (
            <Button asChild variant="secondary">
              <Link href="/guru/modul">Tutup formulir</Link>
            </Button>
          ) : (
            <Button asChild>
              <Link href="/guru/modul?baru=1">Modul baru</Link>
            </Button>
          )}
        </div>
      </header>

      {creating && activeSubjects.length === 0 && (
        <Card variant="flat" className="max-w-(--measure-max)">
          <CardHeader>
            <h2 className="text-h2 text-text">Belum ada mata pelajaran</h2>
          </CardHeader>
          <CardContent>
            <p className="text-body text-text-muted">
              Modul ditulis di dalam satu mata pelajaran, dan belum ada mata pelajaran aktif yang
              terdaftar. Minta admin menambahkan mata pelajaran terlebih dahulu.
            </p>
          </CardContent>
        </Card>
      )}

      {creating && activeSubjects.length > 0 && (
        <Card variant="raised" className="max-w-(--measure-max)">
          <CardContent>
            <ModuleMetaForm
              action={createModuleAction}
              mode="create"
              subjects={activeSubjects}
              cancelHref="/guru/modul"
            />
          </CardContent>
        </Card>
      )}

      {items.length === 0 ? (
        <Card variant="flat" className="max-w-(--measure-max)">
          <CardHeader>
            <h2 className="text-h2 text-text">Belum ada modul</h2>
          </CardHeader>
          <CardContent>
            <p className="text-body text-text-muted">
              Anda belum menulis modul. Mulai dengan `Modul baru`: modul dibuat sebagai draf, dan
              hanya siswa yang mempelajari mata pelajarannya yang dapat membukanya setelah terbit.
            </p>
          </CardContent>
        </Card>
      ) : (
        groups.map((group) => (
          <section key={group.subjectId} className="flex flex-col gap-3">
            <h2 className="text-h2 text-text">{group.label}</h2>
            <ul className="flex flex-col gap-3">
              {group.modules.map((module) => (
                <li key={module.module_id}>
                  <ModuleCard
                    href={`/guru/modul/${module.module_id}`}
                    title={module.title}
                    summary={module.summary}
                    status={module.status}
                    meta={
                      module.published_at === null
                        ? `urutan ${module.order_index}`
                        : `urutan ${module.order_index} · terbit ${formatDate(module.published_at)}`
                    }
                    counts={{ objectives: module.objective_count, sections: module.section_count }}
                    variant={module.status === 'archived' ? 'archived' : 'teacher'}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}