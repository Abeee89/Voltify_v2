// Polite live-region throttling for the simulation harness (U-318,
// SIMULATION-UI-STANDARD.md §2). Pure helper so the timing contract is unit
// tested without a DOM clock.

export type AnnouncementSource = 'drag' | 'key';

export interface LiveRegionController {
  /**
   * Returns the message to publish, or null when a drag event would exceed
   * four announcements in one second. Every keyboard event is published.
   */
  announce(message: string, source?: AnnouncementSource): string | null;
}

export function createLiveRegion(now: () => number = () => Date.now()): LiveRegionController {
  let timestamps: number[] = [];

  return {
    announce(message, source = 'drag') {
      const current = now();
      timestamps = timestamps.filter((timestamp) => current - timestamp < 1000);
      if (source === 'key') {
        timestamps.push(current);
        return message;
      }
      if (timestamps.length >= 4) return null;
      timestamps.push(current);
      return message;
    },
  };
}