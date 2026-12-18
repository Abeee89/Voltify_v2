import 'katex/dist/katex.min.css';
import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { requirePageActor } from '@/app/(public)/_lib/visitor';
import {
  MODULE_STATUS_CLASSES,
  MODULE_STATUS_LABELS,
  formatDate,
} from '@/components/learning/labels';
import { MarkdownRenderer } from '@/components/learning/markdown-renderer';
import { ModuleMetaForm } from '@/components/learning/module-meta-form';
import { ModuleObjectiveEditor } from '@/components/learning/module-objective-editor';
import { ModuleSectionEditor } from '@/components/learning/module-section-editor';
import { ModuleSectionList } from '@/components/learning/module-section-list';
import { ObjectiveList } from '@/components/learning/objective-list';
import { PublishPanel } from '@/components/learning/publish-panel';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { listCpOptions, listSubjectOptions, type CpOption } from '@/modules/admin';
import { getModuleForTeacher, type TeacherModule } from '@/modules/learning';
import { PUBLICATION_GAP_MESSAGES, publicationGaps } from '@/modules/learning/schema';
import { isAppError } from '@/platform/errors/app-error';
import {
  archiveModuleAction,
  deleteSectionAction,
  publishModuleAction,
  reorderSectionsAction,
  saveMetaAction,
  saveObjectiveAction,
  saveSectionAction,
} from '../actions';

export const metadata: Metadata = { title: 'Modul - E-Learning Dasar Listrik' };

/**
 * The module editor (`RD-LEARN-02`, `SITEMAP.md` §3, `USER-FLOW.md` UF-09).
 *
 * One page holds the three things UF-09 steps 1-6 name: the metadata, the objectives, and the
 * sections with their preview, plus the publication panel. Which of them is open is a URL, not
 * client state — `?meta=1`, `?bagian=<id|baru>`, `?tujuan=<id|baru>`, `?pratinjau=1` — so the page
 * stays a server component, a reload keeps the open panel, and exactly one field-bearing form exists
 * at a time, which is what lets its field ids be the `ACCESSIBILITY.md` §4 rule 3 anchors.
 *
 * A module that is not the caller's (a published module of a subject they teach) and a published
 * module of their own both land on the same rule: the frozen operations refuse a published module
 * (`assertEditable`), so the page renders its content and the publication panel, never the forms.
 * Preview is the reading view `UF-09` step 5 asks for — the same `ObjectiveList` and
 * `MarkdownRenderer` the student surface will use from C02-04 on, under a banner that says so.
 */
type SearchParams = {
  readonly pratinjau?: string | string[];
  readonly meta?: string | string[];
  readonly bagian?: string | string[];
  readonly tujuan?: string | string[];
};

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** The CP row of the module, said as the author sees it in the picker. */
function describeCp(record: TeacherModule, options: readonly CpOption[]): string {
  if (record.cp_mapping_id === null) return 'Belum dipilih';
  const option = options.find((row) => row.cp_mapping_id === record.cp_mapping_id);
  if (option === undefined) return 'Rujukan CP di luar mata pelajaran ini';
  return `${option.cp_code} · ${option.validation_status === 'validated' ? 'tervalidasi' : 'sementara'}`;
}

/**
 * The checklist `USER-FLOW.md` UF-09 step 6 shows beside the publish button. It asks the same
 * `publicationGaps` the service refuses on, so the two can never disagree about whether a module is
 * publishable; only the wording differs, because a teacher reading the list wants the section that
 * is empty named rather than the request field the service refuses in.
 */
function missingFor(record: TeacherModule): readonly string[] {
  const gaps = publicationGaps({
    objectives: record.objectives.length,
    sections: record.sections.length,
    blankSections: record.sections.filter((section) => section.content_markdown.trim() === '')
      .length,
  });
  const missing: string[] = [];
  for (const gap of gaps) {
    if (gap === 'content') {
      for (const section of record.sections) {
        if (section.content_markdown.trim() === '') {
          missing.push(`Bagian «${section.heading}» belum memiliki isi.`);
        }
      }
    } else {
      missing.push(PUBLICATION_GAP_MESSAGES[gap]);
    }
  }
  return missing;
}

function MissingModule() {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-h1 text-text">Modul tidak ditemukan</h1>
      <Card variant="flat" className="max-w-(--measure-max)">
        <CardContent className="flex flex-col gap-4">
          <p className="text-body text-text-muted">
            Modul ini tidak ada, bukan milik Anda, atau belum diterbitkan. Draf hanya terlihat oleh
            penulisnya.
          </p>
          <div>
            <Button asChild variant="secondary">
              <Link href="/guru/modul">Daftar modul</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default async function ModuleEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ readonly id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  await requirePageActor('teacher');
  const requestHeaders = await headers();
  const { id } = await params;
  const search = await searchParams;

  let record: TeacherModule;
  try {
    record = await getModuleForTeacher(requestHeaders, id);
  } catch (error) {
    if (isAppError(error) && error.code === 'NOT_FOUND') return <MissingModule />;
    throw error;
  }

  const [subjects, cpOptions] = await Promise.all([
    listSubjectOptions(requestHeaders),
    record.is_author
      ? listCpOptions(requestHeaders, record.subject_id)
      : Promise.resolve<readonly CpOption[]>([]),
  ]);
  const subject = subjects.find((row) => row.subject_id === record.subject_id);
  const subjectLabel =
    subject === undefined
      ? 'Mata pelajaran tidak ditemukan'
      : `${subject.subject_name} (${subject.subject_code})`;

  const base = `/guru/modul/${record.module_id}`;
  const previewing = firstValue(search.pratinjau) === '1' || !record.is_author;
  const editable = record.is_author && record.status !== 'published';

  const editingMeta = editable && firstValue(search.meta) === '1';
  const sectionTarget = editable ? firstValue(search.bagian) : undefined;
  const objectiveTarget = editable ? firstValue(search.tujuan) : undefined;
  const revealSection = !editingMeta && sectionTarget !== undefined;
  const revealObjective = !editingMeta && !revealSection && objectiveTarget !== undefined;

  const section = revealSection
    ? record.sections.find((row) => row.section_id === sectionTarget)
    : undefined;
  const objective = revealObjective
    ? record.objectives.find((row) => row.objective_id === objectiveTarget)
    : undefined;

  const nextSectionOrder =
    record.sections.reduce((highest, row) => Math.max(highest, row.order_index), 0) + 1;
  const nextObjectiveOrder =
    record.objectives.reduce((highest, row) => Math.max(highest, row.order_index), 0) + 1;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-h1 text-text">{record.title}</h1>
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-small font-semibold',
              MODULE_STATUS_CLASSES[record.status],
            )}
          >
            {MODULE_STATUS_LABELS[record.status]}
          </span>
        </div>
        <p className="max-w-(--measure-max) text-body text-text-muted">
          {record.summary === null || record.summary === ''
            ? 'Belum ada ringkasan.'
            : record.summary}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="secondary" size="sm">
            <Link href="/guru/modul">Daftar modul</Link>
          </Button>
          {record.is_author &&
            (previewing ? (
              <Button asChild size="sm">
                <Link href={base}>Kembali mengedit</Link>
              </Button>
            ) : (
              <Button asChild variant="secondary" size="sm">
                <Link href={`${base}?pratinjau=1`}>Pratinjau</Link>
              </Button>
            ))}
        </div>
      </header>

      {!record.is_author && (
        <Card variant="flat" className="max-w-(--measure-max)">
          <CardContent>
            <p className="text-body text-text">
              Modul ini ditulis oleh guru lain. Anda dapat membacanya karena Anda mengajar mata
              pelajaran yang sama, tetapi hanya penulisnya yang dapat mengubahnya.
            </p>
          </CardContent>
        </Card>
      )}

      {previewing ? (
        <>
          <Card variant="flat" className="max-w-(--measure-max)">
            <CardContent className="flex flex-col gap-1">
              <p className="text-small font-semibold text-warning">Pratinjau</p>
              <p className="text-body text-text-muted">
                Tampilan ini menunjukkan modul sebagaimana siswa membacanya. Modul baru terlihat
                siswa setelah diterbitkan, dan hanya pada kelas yang mempelajari mata pelajarannya.
              </p>
            </CardContent>
          </Card>

          <section className="flex flex-col gap-3">
            <h2 className="text-h2 text-text">Tujuan pembelajaran</h2>
            <ObjectiveList objectives={record.objectives} />
          </section>

          {record.sections.length === 0 ? (
            <p className="text-body text-text-muted">Belum ada bagian.</p>
          ) : (
            record.sections.map((row, index) => (
              <section key={row.section_id} className="flex flex-col gap-2">
                <h2 className="text-h2 text-text">
                  {index + 1}. {row.heading}
                </h2>
                <MarkdownRenderer body={row.content_markdown} className="max-w-(--measure-max)" />
              </section>
            ))
          )}
        </>
      ) : (
        <>
          {editingMeta ? (
            <Card variant="raised" className="max-w-(--measure-max)">
              <CardContent>
                <ModuleMetaForm
                  action={saveMetaAction}
                  mode="edit"
                  subjects={subjects}
                  module={record}
                  cpOptions={cpOptions}
                  cancelHref={base}
                />
              </CardContent>
            </Card>
          ) : (
            <Card variant="flat">
              <CardHeader>
                <h2 className="text-h2 text-text">Metadata</h2>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <dl className="flex flex-col gap-3 text-body">
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-small text-text-muted">Mata pelajaran</dt>
                    <dd className="text-text">{subjectLabel}</dd>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-small text-text-muted">Urutan dalam mata pelajaran</dt>
                    <dd className="text-text">{record.order_index}</dd>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-small text-text-muted">Capaian pembelajaran</dt>
                    <dd className="text-text">{describeCp(record, cpOptions)}</dd>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-small text-text-muted">Terbit</dt>
                    <dd className="text-text">
                      {record.published_at === null
                        ? 'Belum pernah diterbitkan'
                        : formatDate(record.published_at)}
                    </dd>
                  </div>
                </dl>
                {editable && (
                  <div>
                    <Button asChild variant="secondary" size="sm">
                      <Link href={`${base}?meta=1`}>Ubah metadata</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {revealObjective && (
            <Card variant="raised" className="max-w-(--measure-max)">
              <CardContent>
                <ModuleObjectiveEditor
                  action={saveObjectiveAction}
                  moduleId={record.module_id}
                  objective={objective}
                  nextOrder={nextObjectiveOrder}
                  cancelHref={base}
                />
              </CardContent>
            </Card>
          )}

          <Card variant="flat">
            <CardHeader>
              <h2 className="text-h2 text-text">Tujuan pembelajaran</h2>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <ObjectiveList
                objectives={record.objectives}
                variant="authoring"
                editHrefBase={`${base}?tujuan=`}
              />
              {editable && !revealObjective && (
                <div>
                  <Button asChild variant="secondary" size="sm">
                    <Link href={`${base}?tujuan=baru`}>Tambah tujuan</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {revealSection && (
            <Card variant="raised">
              <CardContent>
                <ModuleSectionEditor
                  saveAction={saveSectionAction}
                  deleteAction={deleteSectionAction}
                  moduleId={record.module_id}
                  section={section}
                  nextOrder={nextSectionOrder}
                  cancelHref={base}
                />
              </CardContent>
            </Card>
          )}

          <Card variant="flat">
            <CardHeader>
              <h2 className="text-h2 text-text">Bagian</h2>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <ModuleSectionList
                moduleId={record.module_id}
                sections={record.sections}
                moveAction={reorderSectionsAction}
                editHrefBase={`${base}?bagian=`}
              />
              {editable && !revealSection && (
                <div>
                  <Button asChild variant="secondary" size="sm">
                    <Link href={`${base}?bagian=baru`}>Tambah bagian</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {record.is_author && (
            <Card variant="flat">
              <CardHeader>
                <h2 className="text-h2 text-text">Penerbitan</h2>
              </CardHeader>
              <CardContent>
                <PublishPanel
                  publishAction={publishModuleAction}
                  archiveAction={archiveModuleAction}
                  moduleId={record.module_id}
                  status={record.status}
                  missing={missingFor(record)}
                  publishedAt={record.published_at}
                />
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}