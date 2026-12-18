// U-315 (T03-018): the meter range index is clamped per mode, and the
// harness names `rangeIndex` when it changes the requested range.

import { describe, expect, it } from 'vitest';
import { computeMeter, METER_RANGES } from '../../../modules/simulation/engine/meter';
import { clampMeter } from '../../../modules/simulation/harness/clamp';

describe('U-315 meter range clamp', () => {
  it('clamps each mode to its own last range', () => {
    for (const mode of ['vdc', 'vac', 'ohm', 'ma'] as const) {
      const max = METER_RANGES[mode].length - 1;
      const clamped = clampMeter({
        mode,
        rangeIndex: 99,
        measured: 1,
        probeError: 'none',
      });

      expect(clamped.params.rangeIndex).toBe(max);
      expect(clamped.clampedNames).toContain('rangeIndex');
      expect(() => computeMeter(clamped.params)).not.toThrow();
    }
  });

  it('leaves an in-range index untouched and unmentioned', () => {
    const clamped = clampMeter({
      mode: 'vdc',
      rangeIndex: 2,
      measured: 9,
      probeError: 'none',
    });

    expect(clamped.params.rangeIndex).toBe(2);
    expect(clamped.clampedNames).not.toContain('rangeIndex');
  });

  it('uses range zero when the index is absent', () => {
    const clamped = clampMeter({ mode: 'vac', measured: 9, probeError: 'none' });
    expect(clamped.params.rangeIndex).toBe(0);
    expect(clamped.clampedNames).not.toContain('rangeIndex');
  });
});