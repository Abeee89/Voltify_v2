import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePageActor } from '@/app/(public)/_lib/visitor';
import { SimulationHarness } from '@/components/simulation/simulation-harness';
import { getSimulation } from '@/modules/simulation/registry';

/**
 * Student simulation surface (T03-010, RD-SIM-01, `SITEMAP.md` §4).
 *
 * The page is a server component that enforces the student role before the
 * catalog lookup. The harness is the only client part; it owns parameter
 * state, clamping, the formula panel and the URL query deep link. C03-05 adds
 * the persisted catalog/enrollment read in one place.
 */
type SearchParams = Readonly<Record<string, string | string[] | undefined>>;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ readonly simId: string }>;
}): Promise<Metadata> {
  const { simId } = await params;
  const definition = getSimulation(simId);
  return {
    title: definition
      ? `${definition.name} - E-Learning Dasar Listrik`
      : 'Simulasi - E-Learning Dasar Listrik',
  };
}

export default async function StudentSimulationPage({
  params,
  searchParams,
}: {
  params: Promise<{ readonly simId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  await requirePageActor('student');
  const { simId } = await params;
  const definition = getSimulation(simId);
  if (definition === undefined) notFound();

  const search = await searchParams;
  const view = Array.isArray(search.view) ? search.view[0] : search.view;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/siswa/modul" className="text-small text-primary underline">
          Kembali ke modul
        </Link>
      </div>
      <SimulationHarness
        simulationKey={definition.key}
        initialModeId={view}
        initialSearch={search}
      />
    </div>
  );
}