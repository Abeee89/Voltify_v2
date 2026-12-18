// U-316 (T03-018): `reset` survives the clamp, so a tripped breaker can be
// closed while the load stays in its faulted configuration.

import { describe, expect, it } from 'vitest';
import { computeProtection } from '../../../modules/simulation/engine/protection';
import { clampProtection } from '../../../modules/simulation/harness/clamp';

describe('U-316 protection reset passthrough', () => {
  it('passes reset=true through the clamp and closes a faulted breaker', () => {
    const clamped = clampProtection({
      ratedCurrent: 16,
      loadState: 'short',
      loadMultiplier: 1,
      leakageMa: 0,
      reset: true,
    });

    expect(clamped.params.reset).toBe(true);
    expect(clamped.params.loadState).toBe('short');
    expect(computeProtection(clamped.params).tripState).toBe('closed');
  });

  it('defaults reset to false and still trips on a short circuit', () => {
    const clamped = clampProtection({
      ratedCurrent: 16,
      loadState: 'short',
      loadMultiplier: 1,
      leakageMa: 0,
    });

    expect(clamped.params.reset).toBe(false);
    expect(computeProtection(clamped.params).tripState).toBe('tripped');
  });
});