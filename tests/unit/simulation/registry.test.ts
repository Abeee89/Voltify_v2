// U-313 (T03-019) and U-317 (T03-013): every catalog key resolves one clamp
// and one compute at the current engine version, defaults survive clamping,
// and every snapshot stays within the OP-AI-04 eight-kilobyte contract.

import { describe, expect, it } from 'vitest';
import {
  SIMULATION_CATALOG,
  SIMULATION_KEYS,
  buildSimulationSearch,
  getSimulation,
  getSimulationMode,
  readSimulationSearch,
} from '../../../modules/simulation/registry';
import { engineVersion } from '../../../modules/simulation/engine/version';
import { SNAPSHOT_MAX_BYTES, snapshotBytes, toSnapshot } from '../../../modules/simulation/harness/snapshot';
import type { SimulationInput, SimulationKey, SimulationResult } from '../../../modules/simulation/engine/types';

describe('U-313 simulation registry', () => {
  it('has exactly the eight catalog keys in architecture order', () => {
    expect(SIMULATION_KEYS).toEqual([
      'resistor-color-code',
      'ohm-law',
      'series-parallel',
      'power-energy',
      'meter-reading',
      'cable-sizing',
      'protection-device',
      'wiring-installation',
    ]);
    expect(SIMULATION_CATALOG).toHaveLength(8);
  });

  it('gives every key a name, topic, version, clamp and compute', () => {
    for (const key of SIMULATION_KEYS) {
      const definition = getSimulation(key);
      expect(definition, key).toBeDefined();
      expect(definition?.key).toBe(key);
      expect(definition?.name.length).toBeGreaterThan(0);
      expect(definition?.topicTag.length).toBeGreaterThan(0);
      expect(definition?.engineVersion).toBe(engineVersion);
      expect(definition?.modes.length).toBeGreaterThan(0);
      for (const mode of definition?.modes ?? []) {
        expect(typeof mode.clamp).toBe('function');
        expect(typeof mode.compute).toBe('function');
      }
    }
  });

  it('clamps every default without reporting a clamp and computes it', () => {
    for (const definition of SIMULATION_CATALOG) {
      for (const mode of definition.modes) {
        const clamped = mode.clamp({ ...mode.defaults });
        expect(clamped.clampedNames, `${definition.key}/${mode.id}`).toEqual([]);
        expect(clamped.params).toEqual(mode.defaults);
        expect(() => mode.compute(clamped.params), `${definition.key}/${mode.id}`).not.toThrow();
      }
    }
  });

  it('resolves the two extension modes and leaves unknown keys undefined', () => {
    const circuit = getSimulation('series-parallel');
    const power = getSimulation('power-energy');
    expect(getSimulationMode(circuit!, 'kirchhoff').id).toBe('kirchhoff');
    expect(getSimulationMode(power!, 'capacitor').id).toBe('capacitor');
    expect(getSimulation('not-a-simulation')).toBeUndefined();
  });

  it('round-trips parameters and the extension view through the URL query', () => {
    const definition = getSimulation('series-parallel')!;
    const mode = getSimulationMode(definition, 'kirchhoff');
    const query = buildSimulationSearch(definition, mode, {
      v1: 18,
      v2: 6,
      r1: 100,
      r2: 200,
      r3: 300,
    });
    expect(query).toContain('view=kirchhoff');
    const parsed = readSimulationSearch(mode, Object.fromEntries(new URLSearchParams(query)));
    expect(parsed).toEqual({ v1: 18, v2: 6, r1: 100, r2: 200, r3: 300 });
  });

  it('ignores unknown or malformed query values and keeps defaults', () => {
    const definition = getSimulation('resistor-color-code')!;
    const mode = getSimulationMode(definition, undefined);
    const parsed = readSimulationSearch(mode, {
      voltage: 'not-a-number',
      powerRating: '3',
      bands: 'brown,black,red',
    });
    expect(parsed).toEqual({});
    const clamped = mode.clamp({ ...mode.defaults, ...parsed });
    expect(clamped.params).toEqual(mode.defaults);
  });
});

describe('U-317 snapshot payload', () => {
  it('serializes every catalog mode within eight kilobytes', () => {
    for (const definition of SIMULATION_CATALOG) {
      for (const mode of definition.modes) {
        const clamped = mode.clamp({ ...mode.defaults });
        const result = mode.compute(clamped.params);
        const snapshot = toSnapshot(
          definition.key as SimulationKey,
          engineVersion,
          clamped.params as unknown as SimulationInput,
          result as unknown as SimulationResult,
        );
        expect(snapshot.key).toBe(definition.key);
        expect(snapshot.engineVersion).toBe(engineVersion);
        expect(snapshot.params).toBeTypeOf('object');
        expect(snapshot.result).toBeTypeOf('object');
        expect(snapshotBytes(snapshot), `${definition.key}/${mode.id}`).toBeLessThanOrEqual(
          SNAPSHOT_MAX_BYTES,
        );
      }
    }
  });
});