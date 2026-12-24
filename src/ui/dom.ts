// Small helpers for building screens without a framework.
import type { UiCue } from '../audio';

type Child = Node | string | null | undefined | false;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.append(...children.filter((c): c is Node | string => !!c));
  return node;
}

/** An element from markup written in this module's code. Never pass it anything read from a save. */
export function art(markup: string): Element {
  const template = document.createElement('template');
  template.innerHTML = markup.trim();
  return template.content.firstElementChild!;
}

export interface ButtonOptions {
  /** Sound on a press. `none` when what it does makes its own. */
  cue?: UiCue | 'none';
  look?: 'main' | 'plain' | 'grave';
  /** Shown as unavailable. A press only gives the `deny` sound. */
  off?: boolean;
  id?: string;
}

export function button(label: Child | Child[], onPress: () => void, { cue = 'tap', look = 'plain', off = false, id }: ButtonOptions = {}): HTMLButtonElement {
  const node = el('button', { type: 'button', class: `btn ${look}`, 'data-cue': off ? 'deny' : cue }, ...[label].flat());
  if (id) node.dataset.id = id;
  if (off) node.setAttribute('aria-disabled', 'true');
  else node.addEventListener('click', onPress);
  return node;
}

export const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
