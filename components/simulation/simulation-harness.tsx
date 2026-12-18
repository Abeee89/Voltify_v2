'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { FormulaPanel } from '@/components/simulation/formula-panel';
import { hazardFor } from '@/components/simulation/hazard-overlay';
import { ModeSwitch, type SimulationSafetyMode } from '@/components/simulation/mode-switch';
import { ParameterControl } from '@/components/simulation/parameter-control';
import { SimulationScene } from '@/components/simulation/simulation-scene';
import { createLiveRegion, type LiveRegionController } from '@/components/simulation/live-region';
import { VersionChip } from '@/components/simulation/version-chip';
import {
  buildSimulationSearch,
  formatParameterValue,
  getSimulation,
  getSimulationMode,
  readSimulationSearch,
  type ParameterSpec,
  type ParameterValues,
  type SimulationDefinition,
  type SimulationModeDefinition,
} from '@/modules/simulation/registry';
import type { SimulationKey, TraceRow } from '@/modules/simulation/engine/types';

type SearchRecord = Record<string, string | string[] | undefined>;

interface HarnessState {
  modeId: string;
  params: ParameterValues;
  result: ParameterValues;
  clampedNames: string[];
  error: boolean;
}

function evaluateDefaults(definition: SimulationDefinition, modeId: string | undefined, search: SearchRecord): HarnessState {
  const mode = getSimulationMode(definition, modeId);
  try {
    const clamped = mode.clamp(readSimulationSearch(mode, search));
    const result = mode.compute(clamped.params);
    return {
      modeId: mode.id,
      params: clamped.params,
      result,
      clampedNames: clamped.clampedNames,
      error: false,
    };
  } catch {
    const modeFallback = getSimulationMode(definition, modeId);
    const clamped = modeFallback.clamp({ ...modeFallback.defaults });
    const result = modeFallback.compute(clamped.params);
    return {
      modeId: modeFallback.id,
      params: clamped.params,
      result,
      clampedNames: [],
      error: true,
    };
  }
}

function labelForName(mode: SimulationModeDefinition, name: string): string {
  return mode.parameters.find((spec) => spec.name === name)?.label ?? name;
}

function announcementValue(spec: ParameterSpec, value: unknown): string {
  if (spec.kind === 'bands' && Array.isArray(value)) return `${value.length} pita`;
  return formatParameterValue(spec, value);
}

function UnavailableSimulation({ definition }: { definition: SimulationDefinition }) {
  return (
    <div className="flex flex-col gap-6" data-testid="simulation-harness" data-simulation={definition.key}>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-caption uppercase tracking-wide text-text-muted">Simulasi</p>
          <h1 className="text-h1 text-text">{definition.name}</h1>
        </div>
        <VersionChip version={definition.engineVersion} />
      </header>
      <Card variant="flat" className="max-w-(--measure-max)">
        <CardContent className="flex flex-col gap-3">
          <p className="text-body-strong text-text">Simulasi tidak tersedia</p>
          <p className="text-body text-text-muted">
            Simulasi ini belum tersedia pada tahap saat ini. Gunakan simulasi lain yang sudah aktif.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export interface SimulationHarnessProps {
  simulationKey: SimulationKey;
  initialModeId?: string;
  initialSearch: SearchRecord;
}

export function SimulationHarness(props: SimulationHarnessProps) {
  const definition = getSimulation(props.simulationKey);

  if (definition === undefined) {
    return (
      <Card variant="flat" className="max-w-(--measure-max)">
        <CardContent>
          <p className="text-body-strong text-text">Simulasi tidak tersedia</p>
        </CardContent>
      </Card>
    );
  }
  if (!definition.available) return <UnavailableSimulation definition={definition} />;
  return <HarnessInner definition={definition} {...props} />;
}

function HarnessInner({
  definition,
  initialModeId,
  initialSearch,
}: SimulationHarnessProps & { definition: SimulationDefinition }) {
  const [state, setState] = useState<HarnessState>(() =>
    evaluateDefaults(definition, initialModeId, initialSearch),
  );
  const [safetyMode, setSafetyMode] = useState<SimulationSafetyMode>('safe');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [announcement, setAnnouncement] = useState({ text: '', sequence: 0 });
  const keyboardRef = useRef(false);
  const liveRegionRef = useRef<LiveRegionController | null>(null);
  const hazardAnnouncedRef = useRef<string | null>(null);

  const activeMode = getSimulationMode(definition, state.modeId);

  const publish = useCallback((message: string, source: 'drag' | 'key' = 'drag') => {
    if (!message) return;
    if (liveRegionRef.current === null) liveRegionRef.current = createLiveRegion();
    const published = liveRegionRef.current.announce(message, source);
    if (published !== null) {
      setAnnouncement((previous) => ({ text: published, sequence: previous.sequence + 1 }));
    }
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const query = buildSimulationSearch(definition, activeMode, state.params);
    const next = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', next);
  }, [activeMode, definition, state.params]);

  const hazard = hazardFor(definition.key, state.result);
  const hazardKey = hazard === null ? null : `${hazard.kind}:${hazard.text}`;

  useEffect(() => {
    if (hazardKey === null) {
      hazardAnnouncedRef.current = null;
      return;
    }
    if (safetyMode !== 'k3' || hazard === null) return;
    if (hazardAnnouncedRef.current === hazardKey) return;
    hazardAnnouncedRef.current = hazardKey;
    publish(hazard.text, 'key');
  }, [hazard, hazardKey, publish, safetyMode]);

  function handleModeChange(nextModeId: string) {
    const mode = getSimulationMode(definition, nextModeId);
    try {
      const clamped = mode.clamp({ ...mode.defaults });
      const result = mode.compute(clamped.params);
      setState({
        modeId: mode.id,
        params: clamped.params,
        result,
        clampedNames: clamped.clampedNames,
        error: false,
      });
      publish(`Mode simulasi: ${mode.label}`, 'key');
    } catch {
      setState((previous) => ({ ...previous, error: true }));
      publish('Perhitungan tidak tersedia untuk kombinasi ini', 'key');
    }
  }

  function handleReset() {
    const mode = getSimulationMode(definition, state.modeId);
    try {
      const clamped = mode.clamp({ ...mode.defaults });
      const result = mode.compute(clamped.params);
      setState({
        modeId: mode.id,
        params: clamped.params,
        result,
        clampedNames: clamped.clampedNames,
        error: false,
      });
      publish('Parameter dikembalikan ke nilai awal', 'key');
    } catch {
      setState((previous) => ({ ...previous, error: true }));
    }
  }

  function handleResetProtection() {
    if (definition.key !== 'protection-device') return;
    const mode = getSimulationMode(definition, state.modeId);
    try {
      const clamped = mode.clamp({ ...state.params, reset: true });
      const result = mode.compute(clamped.params);
      setState((previous) => ({
        ...previous,
        params: { ...clamped.params, reset: false },
        result,
        clampedNames: [],
        error: false,
      }));
      publish('Pengaman listrik direset', 'key');
    } catch {
      setState((previous) => ({ ...previous, error: true }));
    }
  }

  function handleValueChange(spec: ParameterSpec, value: unknown, sourceOverride?: 'drag' | 'key') {
    const mode = getSimulationMode(definition, state.modeId);
    const raw = { ...state.params, [spec.name]: value };
    const source = sourceOverride ?? (keyboardRef.current ? 'key' : 'drag');
    try {
      const clamped = mode.clamp(raw);
      const result = mode.compute(clamped.params);
      setState({
        modeId: mode.id,
        params: clamped.params,
        result,
        clampedNames: clamped.clampedNames,
        error: false,
      });
      if (clamped.clampedNames.length > 0) {
        const names = clamped.clampedNames.map((name) => labelForName(mode, name)).join(', ');
        publish(`Nilai dibatasi ke batas aman: ${names}`, source);
      } else {
        publish(`${spec.label}: ${announcementValue(spec, clamped.params[spec.name])}`, source);
      }
    } catch {
      setState((previous) => ({ ...previous, error: true }));
      publish('Perhitungan tidak tersedia untuk kombinasi ini', 'key');
    }
  }

  const nudgeSpec = activeMode.parameters.find(
    (spec): spec is Extract<ParameterSpec, { kind: 'range' }> => spec.kind === 'range',
  );

  function handleSceneKeyDown(event: ReactKeyboardEvent<SVGSVGElement>) {
    if (nudgeSpec === undefined) return;
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const current = typeof state.params[nudgeSpec.name] === 'number'
      ? (state.params[nudgeSpec.name] as number)
      : nudgeSpec.min;
    let next = current;
    if (event.key === 'Home') next = nudgeSpec.min;
    else if (event.key === 'End') next = nudgeSpec.max;
    else if (event.key === 'PageUp') next = current + nudgeSpec.step * 10;
    else if (event.key === 'PageDown') next = current - nudgeSpec.step * 10;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = current + nudgeSpec.step;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = current - nudgeSpec.step;
    next = Math.min(nudgeSpec.max, Math.max(nudgeSpec.min, next));
    handleValueChange(nudgeSpec, next, 'key');
  }

  const trace = Array.isArray(state.result.trace) ? (state.result.trace as TraceRow[]) : [];
  const clampedText =
    state.clampedNames.length > 0
      ? `Nilai dibatasi ke batas aman: ${state.clampedNames.map((name) => labelForName(activeMode, name)).join(', ')}`
      : '';
  const liveText = `${announcement.text}${announcement.sequence % 2 === 1 ? '\u200B' : ''}`;

  return (
    <div
      className="flex flex-col gap-6"
      data-testid="simulation-harness"
      data-simulation={definition.key}
      data-simulation-mode={activeMode.id}
      data-safety-mode={safetyMode}
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-caption uppercase tracking-wide text-text-muted">Simulasi</p>
          <h1 className="text-h1 text-text">{definition.name}</h1>
          <p className="max-w-(--measure-max) text-body text-text-muted">{activeMode.description}</p>
        </div>
        <VersionChip version={definition.engineVersion} />
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="flex flex-col gap-3 lg:col-span-7" aria-labelledby="simulation-scene-heading">
          <h2 id="simulation-scene-heading" className="text-h2 text-text">
            Arena simulasi
          </h2>
          <SimulationScene
            simulationKey={definition.key}
            modeId={activeMode.id}
            params={state.params}
            result={state.result}
            hazardMode={safetyMode === 'k3'}
            reducedMotion={reducedMotion}
            onSceneKeyDown={handleSceneKeyDown}
          />
          {clampedText ? (
            <p className="rounded-md border border-warning bg-warning-soft px-3 py-2 text-small text-text" data-testid="simulation-clamped">
              {clampedText}
            </p>
          ) : null}
          {state.error ? (
            <p className="rounded-md border border-danger bg-danger-soft px-3 py-2 text-small text-text" data-testid="simulation-engine-error">
              Perhitungan tidak tersedia untuk kombinasi ini
            </p>
          ) : null}
        </section>

        <section className="lg:col-span-5" aria-labelledby="simulation-controls-heading">
          <Card variant="flat">
            <CardHeader>
              <h2 id="simulation-controls-heading" className="text-h2 text-text">
                Kontrol parameter
              </h2>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              {definition.modes.length > 1 ? (
                <div className="flex flex-col gap-2">
                  <label htmlFor="simulation-view-mode" className="text-small font-medium text-text">
                    Mode simulasi
                  </label>
                  <select
                    id="simulation-view-mode"
                    className="h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-body text-text"
                    value={activeMode.id}
                    onChange={(event) => handleModeChange(event.target.value)}
                    onKeyDown={() => { keyboardRef.current = true; }}
                    onKeyUp={() => { keyboardRef.current = false; }}
                  >
                    {definition.modes.map((mode) => (
                      <option key={mode.id} value={mode.id}>
                        {mode.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              {activeMode.parameters.map((spec) => (
                <ParameterControl
                  key={spec.name}
                  spec={spec}
                  value={state.params[spec.name]}
                  onChange={(next) => handleValueChange(spec, next)}
                  onKeyActivity={(active) => { keyboardRef.current = active; }}
                />
              ))}
            </CardContent>
          </Card>
        </section>
      </div>

      <ModeSwitch value={safetyMode} onChange={setSafetyMode} />

      <FormulaPanel trace={trace} />

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" onClick={handleReset}>
          Atur ulang
        </Button>
        {definition.key === 'protection-device' ? (
          <Button type="button" variant="secondary" onClick={handleResetProtection}>
            Reset pengaman
          </Button>
        ) : null}
      </div>

      <p
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        data-testid="simulation-announcement"
      >
        {liveText}
      </p>
    </div>
  );
}