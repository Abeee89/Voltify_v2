import 'katex/dist/katex.min.css';
import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { requirePageActor } from '@/app/(public)/_lib/visitor';
import { CompleteModulePanel } from '@/components/learning/complete-module-panel';
import { CompletionBar } from '@/components/learning/completion-bar';
import { ContentBlock } from '@/components/learning/content-block';
import { CpReference } from '@/components/learning/cp-reference';
import {
  PROGRESS_CLASSES,
  PROGRESS_LABELS,
} from '@/components/learning/labels';
import { ObjectiveList } from '@/components/learning/objective-list';
import { SectionRail } from '@/components/learning/section-rail';
import { SimulationEmbed } from '@/components/simulation/simulation-embed';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { getCpReference } from '@/modules/admin';
import { getModuleProgress } from '@/modules/analytics';
import {
  getModuleForStudent,
  getModuleSequence,
  listModulesForStudent,
  type StudentModule,
} from '@/modules/learning';
import { isAppError } from '@/platform/errors/app-error';
import { completeModuleAction } from '../actions';

export const metadata: Metadata = { title: 'Baca modul - E-Learning Dasar Listrik' };

/**
 * RD-LEARN-01, the student reading view (`USER-FLOW.md` UF-03, `SITEMAP.md` §4).
 *
 * The page is a server component; the only client part is the completion panel on the last
 * section. The current section is `?bagian=<sectionId>`, so the rail, the pager and the browser's
 * own back/forward controls share one URL state. The service re-checks the enrollment on every
 * read, and the module/section pair is read from the same published module.
 *
 * Two legs of UF-03 are owned by later milestones and are not faked here:
 * - the inline simulation harness and its catalog are M03 (`F-138`); the page renders the mount
 *   surface and the full-view link only when a `module_simulation_links` row exists;
 * - the linked assessment needs `assessments` and a topic tag, neither of which M02 has (`F-145`);
 *   the page renders no link rather than guessing one.
 */
type SearchParams = {
  readonly bagian?: string | string[];
};

function MissingModule() {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-h1 text-text">Modul tidak ditemukan</h1>
      <Card variant="flat" className="max-w-(--measure-max)">
        <CardContent className="flex flex-col gap-4">
          <p className="text-body text-text-muted">
            Modul ini tidak ada, belum diterbitkan, atau bukan bagian dari kelas yang Anda ikuti.
          </p>
          <div>
            <Button asChild variant="secondary">
              <Link href="/siswa/modul">Daftar modul</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function EmptyModule({ module }: { module: StudentModule }) {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-h1 text-text">{module.title}</h1>
      <Card variant="flat" className="max-w-(--measure-max)">
        <CardContent className="flex flex-col gap-4">
          <p className="text-body text-text-muted">
            Modul ini belum memiliki bagian yang dapat dibaca.
          </p>
          <div>
            <Button asChild variant="secondary">
              <Link href="/siswa/modul">Daftar modul</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default async function StudentModulePage({
  params,
  searchParams,
}: {
  params: Promise<{ readonly moduleId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  await requirePageActor('student');
  const requestHeaders = await headers();
  const { moduleId } = await params;
  const search = await searchParams;

  let record: StudentModule;
  try {
    record = await getModuleForStudent(requestHeaders, moduleId);
  } catch (error) {
    if (isAppError(error) && error.code === 'NOT_FOUND') return <MissingModule />;
    throw error;
  }
  if (record.sections.length === 0) return <EmptyModule module={record} />;

  const requested = Array.isArray(search.bagian) ? search.bagian[0] : search.bagian;
  const current =
    record.sections.find((section) => section.section_id === requested) ?? record.sections[0];
  const [sequence, cp, progress, modules] = await Promise.all([
    getModuleSequence(requestHeaders, current.section_id),
    record.cp_mapping_id === null
      ? Promise.resolve(null)
      : getCpReference(requestHeaders, record.cp_mapping_id),
    getModuleProgress(requestHeaders, record.module_id),
    listModulesForStudent(requestHeaders),
  ]);

  const completed = progress?.status === 'completed';
  const progressState = progress?.status ?? 'not_started';
  const percent = completed
    ? 100
    : sequence.total <= 0
      ? 0
      : Math.round((sequence.position / sequence.total) * 100);
  const currentSummary = modules.items.find((item) => item.module_id === record.module_id);
  const nextModule =
    currentSummary === undefined
      ? undefined
      : modules.items.find(
          (item) =>
            item.subject_id === currentSummary.subject_id &&
            item.order_index > currentSummary.order_index,
        );

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-h1 text-text">{record.title}</h1>
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-small font-semibold',
              PROGRESS_CLASSES[progressState],
            )}
          >
            {PROGRESS_LABELS[progressState]}
          </span>
        </div>
        {record.summary !== null && record.summary !== '' && (
          <p className="max-w-(--measure-max) text-body text-text-muted">{record.summary}</p>
        )}
        <CompletionBar
          percent={percent}
          label={
            completed
              ? 'Modul selesai'
              : `Bagian ${sequence.position} dari ${sequence.total}`
          }
          className="max-w-(--measure-max)"
        />
        <div>
          <Button asChild variant="secondary" size="sm">
            <Link href="/siswa/modul">Daftar modul</Link>
          </Button>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
        <aside className="flex min-w-0 flex-col gap-6">
          <SectionRail
            moduleId={record.module_id}
            sections={record.sections}
            currentSectionId={current.section_id}
          />
          <CpReference cp={cp} />
        </aside>

        <div className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby="objectives-heading" className="flex flex-col gap-3">
            <h2 id="objectives-heading" className="text-h2 text-text">
              Tujuan pembelajaran
            </h2>
            <ObjectiveList objectives={record.objectives} variant="student" />
          </section>

          <ContentBlock section={current} />

          {record.simulations.map((simulation) => (
            <SimulationEmbed
              key={simulation.simulation_id}
              simulationId={simulation.simulation_id}
              orderIndex={simulation.order_index}
            />
          ))}

          <nav aria-label="Navigasi bagian" className="flex flex-wrap items-center justify-between gap-3">
            {sequence.previous === null ? (
              <span />
            ) : (
              <Button asChild variant="secondary">
                <Link href={`/siswa/modul/${record.module_id}?bagian=${sequence.previous.section_id}`}>
                  Sebelumnya
                </Link>
              </Button>
            )}
            {sequence.next === null ? (
              <CompleteModulePanel
                moduleId={record.module_id}
                sectionId={current.section_id}
                alreadyCompleted={completed}
                action={completeModuleAction}
              />
            ) : (
              <Button asChild>
                <Link href={`/siswa/modul/${record.module_id}?bagian=${sequence.next.section_id}`}>
                  Berikutnya
                </Link>
              </Button>
            )}
          </nav>

          {completed && (
            <Card variant="raised" className="max-w-(--measure-max)">
              <CardHeader>
                <h2 className="text-h2 text-text">Modul berikutnya</h2>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {nextModule === undefined ? (
                  <p className="text-body text-text-muted">
                    Ini modul terakhir pada mata pelajaran ini. Anda dapat membuka daftar modul
                    untuk membaca ulang modul lain.
                  </p>
                ) : (
                  <>
                    <p className="text-body text-text-muted">
                      Lanjutkan ke modul berikutnya pada mata pelajaran yang sama.
                    </p>
                    <div>
                      <Button asChild>
                        <Link href={`/siswa/modul/${nextModule.module_id}`}>
                          Modul berikutnya: {nextModule.title}
                        </Link>
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}