// Keeps the screen lit while there is something on it to think about, where the browser can.
let wanted = false;
/** One request at a time, so that one given up before it was granted is given up all the same. */
let turn: Promise<WakeLockSentinel | null> = Promise.resolve(null);

export function keepAwake(on: boolean): void {
  wanted = on;
  turn = turn
    .then(async (held) => {
      if (held && !held.released && wanted) return held;
      await held?.release();
      return wanted && !document.hidden ? navigator.wakeLock.request('screen') : null;
    })
    // There is none here, or the battery is low.
    .catch(() => null);
}

// The browser takes it back whenever the page is hidden.
document.addEventListener('visibilitychange', () => wanted && keepAwake(true));
