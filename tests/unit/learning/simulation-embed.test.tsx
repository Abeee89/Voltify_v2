// U-209 (allocated by chapter C02-04): CMP-84 `SimulationEmbed` mount surface. The simulation
// catalog is M03's (`F-138`), so this unit proves the mount contract the reading view can already
// guarantee: the embed names the simulation, carries the order for the later harness, and links to
// the stable deep link `/siswa/simulasi/<simulationId>` without embedding a second state owner.

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  SimulationEmbed,
  buildSimulationHref,
} from '@/components/simulation/simulation-embed';

const SIMULATION_ID = '00000000-0000-4000-8000-000000000123';

describe('SimulationEmbed (CMP-39)', () => {
  it('builds the deep link of the simulation harness', () => {
    expect(buildSimulationHref(SIMULATION_ID)).toBe(`/siswa/simulasi/${SIMULATION_ID}`);
  });

  it('renders a mount surface with its identity, order and full-view link', () => {
    const html = renderToStaticMarkup(
      <SimulationEmbed simulationId={SIMULATION_ID} orderIndex={2} />,
    );
    expect(html).toContain('data-testid="simulation-embed"');
    expect(html).toContain(`data-simulation-id="${SIMULATION_ID}"`);
    expect(html).toContain('data-order-index="2"');
    expect(html).toContain('Simulasi terkait');
    expect(html).toContain(`href="/siswa/simulasi/${SIMULATION_ID}"`);
    expect(html).toContain('Buka penuh');
  });
});