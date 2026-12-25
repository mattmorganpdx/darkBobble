// Holds the screen that is up, and what may lie over any of them: the fade, questions, and the offer of a new version.
import { button, el, wait } from './dom';
import { Cloth } from './cloth';

export type ScreenName = 'title' | 'origins' | 'map' | 'lantern' | 'levelup' | 'equipment' | 'pick' | 'merchant' | 'smith' | 'infuse' | 'wanderer' | 'oaths' | 'oath' | 'travel' | 'well' | 'floor' | 'chamber' | 'death' | 'victory' | 'closing' | 'descent';

export interface Screen {
  name: ScreenName;
  el: HTMLElement;
  /** Shows the shaft behind it. */
  cloth?: boolean;
}

export interface Question {
  title: string;
  body: string[];
  yes: string;
  no: string;
  /** A `yes` that costs something, but is no disaster. What it does makes its own sound. */
  mild?: boolean;
}

/** Milliseconds each way. The curtain's transition in ui.css matches. */
const FADE = 300;
/** Milliseconds a wait may last before anything is said of it. */
const MOMENT = 250;
/** Where a new version may be offered. */
const CALM: readonly ScreenName[] = ['title', 'map', 'lantern', 'closing', 'descent', 'well', 'floor'];

export class Shell {
  private readonly stage = el('main', { class: 'stage' });
  private readonly curtain = el('div', { class: 'curtain down' });
  private readonly said = el('div', { class: 'said', role: 'status' });
  private readonly cloth = new Cloth();
  private readonly offer: HTMLElement;
  private offered = false;
  /** Whose walls hang behind the screens from the next one on: an `AreaDef.theme`. */
  theme = '';
  private closeSheet: (() => void) | null = null;
  private turn: Promise<void> = Promise.resolve();

  constructor(
    private readonly root: HTMLElement,
    applyUpdate: () => void,
  ) {
    this.offer = el(
      'aside',
      { class: 'offer', 'aria-label': 'Update' },
      el('span', {}, 'A new version is ready'),
      button('Later', () => this.offerUpdate(false), { cue: 'back', id: 'later' }),
      button('Reload', applyUpdate, { cue: 'confirm', look: 'main', id: 'reload' }),
    );
    this.offer.hidden = true;
    root.append(this.cloth.el, el('div', { class: 'column' }, this.offer, this.stage), this.curtain, this.said);
    root.dataset.fading = 'true';
    // The battle's keys are listened for on the window. A key meant for a button or a slider must not reach it.
    root.addEventListener('keydown', (e) => e.stopPropagation());
    addEventListener('resize', () => !this.cloth.el.hidden && this.cloth.paint(this.theme));
  }

  get name(): ScreenName | undefined {
    return this.root.dataset.screen as ScreenName | undefined;
  }

  /** Fades to black, puts up what `make` returns, and fades back. Runs after any fade already under way. */
  fadeTo(make: () => Screen): Promise<void> {
    this.root.dataset.fading = 'true';
    this.turn = this.turn.then(async () => {
      this.curtain.classList.add('down');
      if (this.name) await wait(FADE);
      this.put(make());
      // Two frames, so the new screen is drawn before the curtain lifts.
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      this.curtain.classList.remove('down');
      this.root.dataset.fading = 'false';
    });
    return this.turn;
  }

  /** Swaps the screen at once: a redraw, or something laid over the field. */
  put(screen: Screen): void {
    this.closeSheet?.();
    this.cloth.el.hidden = !screen.cloth;
    if (screen.cloth) this.cloth.paint(this.theme);
    // A redraw of the same screen keeps its place and its focus.
    const again = this.name === screen.name;
    const top = again ? this.stage.querySelector('.scrolls')?.scrollTop : undefined;
    const focused = again ? (document.activeElement as HTMLElement | null)?.dataset?.id : undefined;
    this.root.dataset.screen = screen.name;
    this.stage.replaceChildren(screen.el);
    if (top) this.stage.querySelector('.scrolls')!.scrollTop = top;
    if (focused) this.stage.querySelector<HTMLElement>(`[data-id="${focused}"]`)?.focus({ preventScroll: true });
    this.showOffer();
  }

  /** When every fade asked for so far is over. */
  settled(): Promise<void> {
    return this.turn;
  }

  /** For screen readers. */
  say(text: string): void {
    this.said.textContent = text;
  }

  offerUpdate(ready: boolean): void {
    this.offered = ready;
    this.showOffer();
  }

  private showOffer(): void {
    this.offer.hidden = !this.offered || !this.name || !CALM.includes(this.name);
  }

  /** Lays a panel over the screen. Returns what closes it; Escape does too. */
  sheet(label: string, content: Node[], onClose: () => void = () => {}): () => void {
    this.closeSheet?.();
    const panel = el('section', { class: 'panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': label, tabindex: '-1' }, ...content);
    const veil = el('div', { class: 'veil' }, panel);
    const back = document.activeElement;
    const close = (): void => {
      if (this.closeSheet !== close) return;
      this.closeSheet = null;
      removeEventListener('keydown', onKey, true);
      veil.remove();
      this.stage.inert = false;
      if (back instanceof HTMLElement && back !== document.body) back.focus({ preventScroll: true });
      onClose();
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      close();
    };
    addEventListener('keydown', onKey, true);
    this.closeSheet = close;
    this.stage.inert = true;
    this.stage.after(veil);
    panel.focus({ preventScroll: true });
    return close;
  }

  /**
   * Until `work` is over nothing on the screen can be pressed. If it takes longer than a moment a panel says so, and closing
   * that stops the waiting, though not the work.
   */
  hold(work: Promise<unknown>, { title, body, no }: Pick<Question, 'title' | 'body' | 'no'>): Promise<'done' | 'failed' | 'left'> {
    return new Promise((tell) => {
      const back = document.activeElement;
      let close = (): void => {};
      let isOver = false;
      const end = (how: 'done' | 'failed' | 'left'): void => {
        if (isOver) return;
        isOver = true;
        clearTimeout(timer);
        close();
        this.stage.inert = false;
        if (back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true });
        tell(how);
      };
      const timer = setTimeout(() => {
        close = this.sheet(title, [el('h2', {}, title), ...body.map((line) => el('p', {}, line)), el('div', { class: 'buttons' }, button(no, () => close(), { cue: 'back', id: 'stay' }))], () => end('left'));
      }, MOMENT);
      this.stage.inert = true;
      work.then(() => end('done'), () => end('failed'));
    });
  }

  ask({ title, body, yes, no, mild }: Question): Promise<boolean> {
    return new Promise((answer) => {
      let agreed = false;
      const close = this.sheet(
        title,
        [
          el('h2', {}, title),
          ...body.map((line) => el('p', {}, line)),
          el(
            'div',
            { class: 'buttons' },
            button(no, () => close(), { cue: 'back', id: 'no' }),
            button(yes, () => ((agreed = true), close()), { cue: mild ? 'none' : 'confirm', look: mild ? 'main' : 'grave', id: 'yes' }),
          ),
        ],
        () => answer(agreed),
      );
    });
  }
}
