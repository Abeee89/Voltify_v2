// U-318 (T03-020): one polite live region; at most four announcements per
// second while dragging and one announcement per key press.

import { describe, expect, it } from 'vitest';
import { createLiveRegion } from '../../../components/simulation/live-region';

describe('U-318 live region throttle', () => {
  it('publishes at most four drag announcements in one second', () => {
    let clock = 0;
    const region = createLiveRegion(() => clock);

    expect(region.announce('1')).toBe('1');
    expect(region.announce('2')).toBe('2');
    expect(region.announce('3')).toBe('3');
    expect(region.announce('4')).toBe('4');
    expect(region.announce('5')).toBeNull();

    clock = 1001;
    expect(region.announce('6')).toBe('6');
  });

  it('publishes every key press even when the drag budget is full', () => {
    const clock = 0;
    const region = createLiveRegion(() => clock);

    for (let i = 0; i < 4; i += 1) expect(region.announce(`drag-${i}`)).not.toBeNull();
    expect(region.announce('key-1', 'key')).toBe('key-1');
    expect(region.announce('key-2', 'key')).toBe('key-2');
  });

  it('does not let an old window suppress a new one', () => {
    let clock = 0;
    const region = createLiveRegion(() => clock);
    for (let i = 0; i < 4; i += 1) region.announce(`drag-${i}`);

    clock = 2000;
    expect(region.announce('fresh')).toBe('fresh');
  });
});