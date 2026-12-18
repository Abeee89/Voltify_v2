import type { KeyboardEvent, ReactNode } from 'react';
import { HazardOverlay, hazardFor } from '@/components/simulation/hazard-overlay';
import type { ParameterValues } from '@/modules/simulation/registry';
import type {
  CableInput,
  CableResult,
  CapacitorInput,
  CapacitorResult,
  CircuitInput,
  CircuitResult,
  KirchhoffInput,
  KirchhoffResult,
  MeterInput,
  MeterResult,
  OhmLawInput,
  OhmLawResult,
  PowerInput,
  PowerResult,
  ProtectionInput,
  ProtectionResult,
  ResistorInput,
  ResistorResult,
  SimulationKey,
  WiringInput,
  WiringResult,
} from '@/modules/simulation/engine/types';
import { CableScene } from './scenes/cable-scene';
import { CircuitScene } from './scenes/circuit-scene';
import { OhmLawScene } from './scenes/ohm-law-scene';
import { MeterScene } from './scenes/meter-scene';
import { PowerScene } from './scenes/power-scene';
import { ProtectionScene } from './scenes/protection-scene';
import { ResistorScene } from './scenes/resistor-scene';
import { WiringScene } from './scenes/wiring-scene';

export interface SimulationSceneProps {
  simulationKey: SimulationKey;
  modeId: string;
  params: ParameterValues;
  result: ParameterValues;
  hazardMode: boolean;
  reducedMotion: boolean;
  onSceneKeyDown?: (event: KeyboardEvent<SVGSVGElement>) => void;
}

export function SimulationScene({
  simulationKey,
  modeId,
  params,
  result,
  hazardMode,
  reducedMotion,
  onSceneKeyDown,
}: SimulationSceneProps) {
  const shared = { hazardMode, reducedMotion, onSceneKeyDown };
  let scene: ReactNode = null;

  if (simulationKey === 'ohm-law') {
    scene = (
      <OhmLawScene
        {...shared}
        params={params as unknown as OhmLawInput}
        result={result as unknown as OhmLawResult}
      />
    );
  } else if (simulationKey === 'resistor-color-code') {
    scene = (
      <ResistorScene
        {...shared}
        params={params as unknown as ResistorInput}
        result={result as unknown as ResistorResult}
      />
    );
  } else if (simulationKey === 'series-parallel') {
    scene = (
      <CircuitScene
        {...shared}
        modeId={modeId}
        params={params as unknown as CircuitInput | KirchhoffInput}
        result={result as unknown as CircuitResult | KirchhoffResult}
      />
    );
  } else if (simulationKey === 'power-energy') {
    scene = (
      <PowerScene
        {...shared}
        modeId={modeId}
        params={params as unknown as PowerInput | CapacitorInput}
        result={result as unknown as PowerResult | CapacitorResult}
      />
    );
  } else if (simulationKey === 'cable-sizing') {
    scene = (
      <CableScene
        {...shared}
        params={params as unknown as CableInput}
        result={result as unknown as CableResult}
      />
    );
  } else if (simulationKey === 'protection-device') {
    scene = (
      <ProtectionScene
        {...shared}
        params={params as unknown as ProtectionInput}
        result={result as unknown as ProtectionResult}
      />
    );
  } else if (simulationKey === 'meter-reading') {
    scene = (
      <MeterScene
        {...shared}
        params={params as unknown as MeterInput}
        result={result as unknown as MeterResult}
      />
    );
  } else if (simulationKey === 'wiring-installation') {
    scene = (
      <WiringScene
        {...shared}
        params={params as unknown as WiringInput}
        result={result as unknown as WiringResult}
      />
    );
  }
  if (scene === null) return null;

  const notice = hazardMode ? hazardFor(simulationKey, result) : null;
  return (
    <div
      data-testid="simulation-scene"
      data-scene-key={simulationKey}
      data-scene-mode={modeId}
      className="relative overflow-hidden rounded-md border border-border-subtle bg-surface-muted p-3 pb-14"
    >
      {scene}
      {notice ? <HazardOverlay notice={notice} /> : null}
    </div>
  );
}