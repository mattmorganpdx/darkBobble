import { HEARTBEAT } from './tuning';
import type { Cue } from './types';

/** The pulse as the clot nears the vigil line, 0 to 1. Null while there is nothing to fear. */
export function heartbeat(danger: number): { interval: number; cue: Cue } | null {
  if (!(danger >= HEARTBEAT.from)) return null;
  const near = Math.min(1, (danger - HEARTBEAT.from) / (1 - HEARTBEAT.from));
  const interval = HEARTBEAT.slow + (HEARTBEAT.fast - HEARTBEAT.slow) * near;
  const gain = 0.12 + 0.14 * near;
  return {
    interval,
    cue: {
      key: 'heartbeat',
      priority: 1,
      notes: [
        { voice: 'thud', at: 0, length: 0.2, gain, midi: 45, to: 33, wet: 0.05 },
        { voice: 'thud', at: Math.min(0.2, interval * 0.3), length: 0.24, gain: gain * 0.65, midi: 41, to: 31, wet: 0.05 },
      ],
    },
  };
}
