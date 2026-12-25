// What runs in the page to measure it, before any of the game's own code. The game knows nothing of it.

/**
 * Looks at every animation frame. By `mode`: `time` only times them, `heap` adds what each leaves for the collector, and
 * `count` what it asks of the canvas. The last two slow a frame down, so they are not done at once.
 */
export function probe({ mode }) {
  const count = mode === 'count';
  const now = performance.now.bind(performance);
  const state = (window.__perf = { on: false, frames: [], long: [], canvases: [], calls: 0, gradients: 0, texts: 0, pixels: 0, heap: 0 });
  const raf = window.requestAnimationFrame.bind(window);
  let current = null;
  window.requestAnimationFrame = (run) =>
    raf((t) => {
      const began = now();
      if (current?.t !== t) {
        current = { t, began, script: 0, calls: 0, gradients: 0, texts: 0, pixels: 0, heap: 0 };
        if (count) state.calls = state.gradients = state.texts = state.pixels = 0;
        if (mode === 'heap') state.heap = performance.memory.usedJSHeapSize;
        if (state.on) state.frames.push(current);
      }
      run(t);
      current.script += now() - began;
      if (count) {
        const { calls, gradients, texts, pixels } = state;
        Object.assign(current, { calls, gradients, texts, pixels });
      }
      // Below nothing if there was a collection in the middle of it.
      if (mode === 'heap') current.heap = performance.memory.usedJSHeapSize - state.heap;
    });
  new PerformanceObserver((list) => {
    for (const { startTime, duration } of list.getEntries()) state.long.push({ at: startTime, ms: duration });
  }).observe({ type: 'longtask', buffered: true });

  const create = document.createElement.bind(document);
  document.createElement = (name, ...rest) => {
    const made = create(name, ...rest);
    if (name === 'canvas') state.canvases.push(new WeakRef(made));
    return made;
  };

  if (!count) return;
  const proto = CanvasRenderingContext2D.prototype;
  for (const name of Object.getOwnPropertyNames(proto)) {
    const { value } = Object.getOwnPropertyDescriptor(proto, name);
    if (typeof value !== 'function') continue;
    proto[name] = function (...args) {
      state.calls++;
      if (name.endsWith('Gradient')) state.gradients++;
      else if (name === 'measureText' || name === 'fillText' || name === 'strokeText') state.texts++;
      else if (name === 'drawImage' || name === 'fillRect') {
        const [w, h] = name === 'fillRect' ? args.slice(2) : args.length === 9 ? args.slice(7) : args.length === 5 ? args.slice(3) : [args[0].width, args[0].height];
        const m = this.getTransform();
        state.pixels += Math.min(Math.abs(w * h * (m.a * m.d - m.b * m.c)), this.canvas.width * this.canvas.height);
      }
      return value.apply(this, args);
    };
  }
}

/** For pictures: chance that is the same every time, and a clock that only moves by `__pass(ms)`. */
export function stopClock() {
  let a = 12345;
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const STEP = 1000 / 30;
  let now = 0;
  let ids = 0;
  const later = window.setTimeout.bind(window);
  /** @type {Map<number, { at: number, run: () => void, every?: number }>} */
  const timers = new Map();
  let frames = new Map();
  performance.now = () => now;
  Date.now = () => now;
  window.setTimeout = (run, ms = 0, ...rest) => (timers.set(++ids, { at: now + Math.max(0, ms), run: () => run(...rest) }), ids);
  window.setInterval = (run, ms = 0, ...rest) => (timers.set(++ids, { at: now + ms, run: () => run(...rest), every: Math.max(1, ms) }), ids);
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id);
  window.requestAnimationFrame = (run) => (frames.set(++ids, run), ids);
  window.cancelAnimationFrame = (id) => void frames.delete(id);
  window.__pass = async (ms) => {
    for (const end = now + ms; now < end - 0.01; ) {
      now = Math.min(end, now + STEP);
      for (const [id, timer] of [...timers].filter(([, t]) => t.at <= now).sort(([, x], [, y]) => x.at - y.at)) {
        if (timer.every) timer.at += timer.every;
        else timers.delete(id);
        timer.run();
        await null;
      }
      const due = frames;
      frames = new Map();
      for (const run of due.values()) run(now);
      // Promises, and what comes over the wire, have their turn.
      await new Promise((done) => later(done, 0));
    }
  };
}
