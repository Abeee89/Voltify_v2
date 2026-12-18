// U-314 (T03-018): a six-band resistor reads three digits, the multiplier,
// the tolerance and the temperature coefficient from the last four rings.

import { describe, expect, it } from 'vitest';
import { computeResistor } from '../../../modules/simulation/engine/resistor';
import { EngineDomainError } from '../../../modules/simulation/engine/types';

describe('U-314 six-band resistor', () => {
  it('decodes 1 kΩ ±1 % with a 50 ppm/K temperature coefficient', () => {
    const result = computeResistor({
      bands: ['brown', 'black', 'black', 'brown', 'brown', 'red'],
      voltage: 6,
      powerRating: 0.25,
    });

    expect(result.resistance).toBe(1000);
    expect(result.tolerancePercent).toBe(1);
    expect(result.tempcoPpm).toBe(50);
    expect(result.trace.some((row) => row.id === 'F-COD-TEMP' && row.value === 50)).toBe(true);
  });

  it('keeps four- and five-band results free of a temperature coefficient', () => {
    const four = computeResistor({
      bands: ['brown', 'black', 'red', 'gold'],
      voltage: 6,
      powerRating: 0.25,
    });
    const five = computeResistor({
      bands: ['red', 'violet', 'black', 'black', 'brown'],
      voltage: 6,
      powerRating: 0.25,
    });

    expect(four.resistance).toBe(1000);
    expect(four.tolerancePercent).toBe(5);
    expect(four.tempcoPpm).toBeNull();
    expect(five.resistance).toBe(270);
    expect(five.tolerancePercent).toBe(1);
    expect(five.tempcoPpm).toBeNull();
  });

  it('rejects a sixth band that has no temperature-coefficient value', () => {
    expect(() =>
      computeResistor({
        bands: ['brown', 'black', 'black', 'brown', 'brown', 'gold'],
        voltage: 6,
        powerRating: 0.25,
      }),
    ).toThrow(EngineDomainError);
  });
});