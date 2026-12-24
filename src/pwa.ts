/**
 * Offline support: registers the service worker and reports new deploys.
 *
 * This module never shows anything. When a new version is downloaded and waiting it dispatches
 * `vigil:update-ready` on `window`; the UI decides when to offer it and calls `applyUpdate()`.
 */

export const UPDATE_READY = 'vigil:update-ready';

export type UpdateReadyEvent = CustomEvent<{ applyUpdate: typeof applyUpdate }>;

declare global {
  interface WindowEventMap {
    'vigil:update-ready': UpdateReadyEvent;
  }
}

let waiting: ServiceWorker | null = null;

/** Whether a new version is waiting. For UI that starts listening after the event has fired. */
export function updateReady(): boolean {
  return waiting !== null;
}

/** Switch to the waiting version and reload the page. With nothing waiting, just reloads. */
export function applyUpdate(): void {
  const worker = waiting;
  if (!worker || worker.state !== 'installed') {
    location.reload();
    return;
  }
  worker.addEventListener('statechange', () => {
    // 'redundant' means an even newer version replaced this one; reloading is still right.
    if (worker.state === 'activated' || worker.state === 'redundant') location.reload();
  });
  worker.postMessage('skip-waiting');
}

function announce(worker: ServiceWorker): void {
  waiting = worker;
  window.dispatchEvent(new CustomEvent(UPDATE_READY, { detail: { applyUpdate } }));
}

async function register(): Promise<void> {
  const registration = await navigator.serviceWorker.register(new URL('sw.js', document.baseURI));

  const track = (worker: ServiceWorker | null): void => {
    worker?.addEventListener('statechange', () => {
      // With no active worker this is the first install, not an update.
      if (worker.state === 'installed' && registration.active) announce(worker);
    });
  };
  if (registration.waiting && registration.active) announce(registration.waiting);
  track(registration.installing);
  registration.addEventListener('updatefound', () => track(registration.installing));

  // An installed game is resumed far more often than it is loaded, so loading alone would rarely find a deploy.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registration.update().catch(() => {}); // offline: try next time
  });
}

if (import.meta.env.PROD && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  register().catch((error: unknown) => console.warn('Offline play is unavailable:', error));
}
