// U-311: determinism pair per engine entry (SIMULATION-VALIDATION.md §2,
// ADR-0007 §Verification). Same input twice → byte-identical serialized
// result, in the same process and in a fresh node process.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as resistor from '../../../modules/simulation/engine/resistor.ts';
import * as circuit from '../../../modules/simulation/engine/circuit.ts';
import * as protection from '../../../modules/simulation/engine/protection.ts';
import * as cable from '../../../modules/simulation/engine/cable.ts';
import * as meter from '../../../modules/simulation/engine/meter.ts';
import * as wiring from '../../../modules/simulation/engine/wiring.ts';
import * as power from '../../../modules/simulation/engine/power.ts';
import type {
  CapacitorResult,
  KirchhoffResult,
  SimulationResult,
} from '../../../modules/simulation/engine/types.ts';

interface Entry {
  name: string;
  file: string;
  spec: string;
  run: () => SimulationResult | KirchhoffResult | CapacitorResult;
}

const entries: Entry[] = [
  {
    name: 'computeOhmLaw', file: 'resistor.ts', spec: '{ voltage: 9, resistance: 220 }',
    run: () => resistor.computeOhmLaw({ voltage: 9, resistance: 220 }),
  },
  {
    name: 'computeResistor', file: 'resistor.ts', spec: "{ bands: ['brown','black','red','gold'], voltage: 12, powerRating: 0.25 }",
    run: () => resistor.computeResistor({ bands: ['brown', 'black', 'red', 'gold'], voltage: 12, powerRating: 0.25 }),
  },
  {
    name: 'computeCircuit', file: 'circuit.ts', spec: "{ topology: 'mixed', voltage: 24, r1: 100, r2: 200, r3: 300 }",
    run: () => circuit.computeCircuit({ topology: 'mixed', voltage: 24, r1: 100, r2: 200, r3: 300 }),
  },
  {
    name: 'computeKirchhoff', file: 'circuit.ts', spec: '{ v1: 12, v2: 6, r1: 100, r2: 100, r3: 100 }',
    run: () => circuit.computeKirchhoff({ v1: 12, v2: 6, r1: 100, r2: 100, r3: 100 }),
  },
  {
    name: 'computeProtection', file: 'protection.ts', spec: "{ ratedCurrent: 16, loadState: 'overload', loadMultiplier: 1, leakageMa: 0, reset: false }",
    run: () => protection.computeProtection({ ratedCurrent: 16, loadState: 'overload', loadMultiplier: 1, leakageMa: 0, reset: false }),
  },
  {
    name: 'computeCable', file: 'cable.ts', spec: "{ cableType: 'NYA', loadCurrent: 10, length: 150, crossSection: 1.5, nominalVoltage: 220 }",
    run: () => cable.computeCable({ cableType: 'NYA', loadCurrent: 10, length: 150, crossSection: 1.5, nominalVoltage: 220 }),
  },
  {
    name: 'computeMeter', file: 'meter.ts', spec: "{ mode: 'vdc', rangeIndex: 2, measured: 9, probeError: 'none' }",
    run: () => meter.computeMeter({ mode: 'vdc', rangeIndex: 2, measured: 9, probeError: 'none' }),
  },
  {
    name: 'computeWiring', file: 'wiring.ts', spec: "{ topology: 'intermediate', switches: [true,false,true], phaseToNeutralFault: true }",
    run: () => wiring.computeWiring({ topology: 'intermediate', switches: [true, false, true], phaseToNeutralFault: true }),
  },
  {
    name: 'computePower', file: 'power.ts', spec: "{ load: 'inductive', voltage: 230, current: 5, hoursSteps: 10 }",
    run: () => power.computePower({ load: 'inductive', voltage: 230, current: 5, hoursSteps: 10 }),
  },
  {
    name: 'computeCapacitor', file: 'power.ts', spec: "{ voltage0: 10, resistance: 1000, capacitance: 100, mode: 'charge', samples: 40 }",
    run: () => power.computeCapacitor({ voltage0: 10, resistance: 1000, capacitance: 100, mode: 'charge', samples: 40 }),
  },
];

test('U-311: same-process repeat: ten runs byte-identical', () => {
  for (const e of entries) {
    const first = JSON.stringify(e.run());
    for (let i = 0; i < 9; i++) {
      assert.equal(JSON.stringify(e.run()), first, `${e.name} run ${i} diverged`);
    }
  }
});

test('U-311: fresh-process run byte-identical (node child re-import)', () => {
  for (const e of entries) {
    const local = JSON.stringify(e.run());
    const script = [
      `import { ${e.name} } from './modules/simulation/engine/${e.file}';`,
      `const spec = ${e.spec};`,
      `process.stdout.write(JSON.stringify(${e.name}(spec)));`,
    ].join('\n');
    // The child inherits the repo-root cwd (relative module import resolves).
    const res = spawnSync(
      process.execPath,
      ['--experimental-strip-types', '--no-warnings=ExperimentalWarning', '-e', script],
      { encoding: 'utf8' },
    );
    assert.equal(res.status, 0, `${e.name} child run failed: ${res.stderr}`);
    assert.equal(String(res.stdout).trim(), local, `${e.name} fresh-process output diverged`);
  }
});