import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

/**
 * The module embed mount of `FR-LEARN-004` (`SIMULATION-MODULES.md` §4, CMP-39's page slot).
 *
 * M02 creates `module_simulation_links` but no `simulations` catalog (`F-138`), and M03 owns the
 * `SimulationHarness`. This component is the surface the reading view renders when a link exists:
 * it names the linked simulation and offers the full view at `/siswa/simulasi/<simId>`. The deep
 * link is the URL contract the M03 harness honours: its parameter state lives in the query string,
 * not in a client store, so the transition from an inline instance to the full view keeps it.
 */
export function buildSimulationHref(simulationId: string): string {
  return `/siswa/simulasi/${encodeURIComponent(simulationId)}`;
}

export type SimulationEmbedProps = {
  simulationId: string;
  orderIndex: number;
};

export function SimulationEmbed({ simulationId, orderIndex }: SimulationEmbedProps) {
  const headingId = `simulation-${simulationId}`;
  return (
    <section
      aria-labelledby={headingId}
      data-testid="simulation-embed"
      data-simulation-id={simulationId}
      data-order-index={orderIndex}
    >
      <Card variant="flat">
        <CardHeader>
          <h2 id={headingId} className="text-h2 text-text">
            Simulasi terkait
          </h2>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-body text-text-muted">
            Modul ini terhubung dengan simulasi. Buka tampilan penuh untuk mencoba parameter; keadaan
            parameter dibawa melalui alamat halaman.
          </p>
          <div>
            <Button asChild variant="secondary">
              <Link href={buildSimulationHref(simulationId)}>Buka penuh</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}