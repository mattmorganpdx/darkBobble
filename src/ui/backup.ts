// A sheet to take the save out of the browser and to bring one in. What may come in is decided in src/world/backup.ts.
import { ORIGINS } from '../data/origins';
import { BACKUP_MOST, exportSave, readBackup, replaceSave, setAside, type Refusal } from '../world/backup';
import type { GameState } from '../world/types';
import { button, el } from './dom';
import type { OptionsHost } from './options';
import { heading } from './pieces';
import { askToKeep, isKeptForGood, isLasting } from './storage';
import { placeOf } from './title';
import { count, plural } from './words';

const REFUSALS: Record<Refusal, string> = {
  empty: 'There is nothing in it.',
  foreign: 'That is not a save of this game.',
  damaged: 'It is a save, but part of it is missing or changed. Copy the whole of it, from the first word to the last letter.',
  newer: 'It is from a later version of the game than this one. Reload the game to renew it, then try again.',
  unusable: 'It is a save, but this game cannot make sense of what is in it.',
};
const UNCHANGED = 'Nothing has been changed.';

const summary = (state: GameState): string => `${ORIGINS[state.character.origin].name}, level ${count(state.character.level)}, ${placeOf(state)}${state.cycle > 1 ? `, cycle ${count(state.cycle)}` : ''}. ${plural(state.character.lifetimeMotes, 'mote')} freed.`;

export function backupSheet(host: OptionsHost, back: () => void): void {
  const { shell, audio, storage } = host;
  const game = host.game();
  let then = back;
  const again = (): void => backupSheet(host, back);
  const told = el('p', { class: 'told', role: 'status' });
  const tell = (text: string, isBad = false): void => {
    told.textContent = text;
    told.classList.toggle('bad', isBad);
    if (text) told.scrollIntoView({ block: 'nearest' });
  };

  /** Asks, if there is anything to lose, and puts it in the place of the present one. */
  const take = async (state: GameState, from: string): Promise<void> => {
    const present = host.game();
    then = () => {};
    if (present) {
      const sure = await shell.ask({
        title: 'Put it in place of yours?',
        body: [`${from}: ${summary(state)}`, `The one you have: ${summary(present)}`, 'Yours will be set aside, and can be put back from here until another is brought in.'],
        yes: 'Replace mine',
        no: 'Keep mine',
      });
      if (!sure) return again();
    }
    if (!replaceSave(state, present, storage)) {
      await shell.ask({ title: 'There is no room for it', body: ['The browser would not store both it and the Vigil you have.', UNCHANGED], yes: 'Try again', no: 'Leave it', mild: true }).then((retry) => (retry ? take(state, from) : again()));
      return;
    }
    audio.ui('lantern');
    host.adopt(state);
  };
  const bring = (text: string, from: string): void => {
    const read = readBackup(text);
    if ('state' in read) return void take(read.state, from);
    audio.ui('deny');
    tell(`${REFUSALS[read.why]} ${UNCHANGED}`, true);
  };

  const file = el('input', { type: 'file', hidden: '', 'data-id': 'file' });
  file.addEventListener('change', () => {
    const [chosen] = file.files ?? [];
    // So that the same one may be chosen again.
    const reset = (): void => void (file.value = '');
    if (!chosen) return;
    if (chosen.size > BACKUP_MOST) return reset(), tell(`${REFUSALS.foreign} ${UNCHANGED}`, true);
    chosen.text().then((text) => bring(text, 'The one in the file'), () => tell(`The file could not be read. ${UNCHANGED}`, true)).finally(reset);
  });
  const pasted = el('textarea', { rows: '3', placeholder: 'ashen-vigil 1 …', 'aria-label': 'A save, as text', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'data-id': 'paste' });

  const out = (state: GameState): HTMLElement[] => {
    const text = exportSave(state);
    const shown = el('textarea', { rows: '3', readonly: '', 'aria-label': 'Your save, as text', 'data-id': 'text' });
    shown.value = text;
    shown.addEventListener('focus', () => shown.select());
    return [
      el('p', { class: 'about' }, summary(state)),
      el(
        'div',
        { class: 'pair' },
        button('Save a file', () => {
          const day = new Date().toLocaleDateString('sv');
          const link = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: `ashen-vigil-level-${state.character.level}-${day}.txt` });
          link.click();
          setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
          void askToKeep().then(tellKept);
          tell('The file is with your downloads.');
        }, { id: 'export' }),
        button('Copy text', () => {
          const byHand = (): void => (shown.focus(), shown.select(), tell('The browser would not copy it. It is chosen below, for you to copy.', true));
          if (!navigator.clipboard) return byHand();
          navigator.clipboard.writeText(text).then(() => tell('Copied. Paste it somewhere that lasts.'), byHand);
        }, { id: 'copy' }),
      ),
      shown,
    ];
  };

  const kept = el('p', { class: 'about kept' });
  const tellKept = async (): Promise<void> => {
    const isKept = isLasting(storage) ? await isKeptForGood() : false;
    kept.textContent = !isLasting(storage)
      ? 'This browser is not keeping your save at all. Back it up before you close the page.'
      : isKept
        ? 'This browser has promised to keep your save.'
        : 'This browser keeps your save, but may clear it if it runs short of room, or if you stay away for long.';
  };
  void tellKept();

  const aside = setAside(storage);
  const close = shell.sheet(
    'Your save',
    [
      el('h2', {}, 'Your save'),
      el(
        'div',
        { class: 'options scrolls' },
        kept,
        ...(game ? [heading('Back it up'), ...out(game)] : []),
        heading('Bring one back'),
        file,
        button('Open a file', () => file.click(), { id: 'import' }),
        pasted,
        button('Bring back what is pasted', () => bring(pasted.value, 'The one you pasted'), { cue: 'none', id: 'take' }),
        ...(aside ? [heading('Set aside'), el('p', { class: 'about' }, summary(aside)), button('Put it back', () => void take(aside, 'The one set aside'), { id: 'aside' })] : []),
      ),
      told,
      el('div', { class: 'buttons' }, button('Back', () => close(), { cue: 'back', look: 'main', id: 'close' })),
    ],
    () => then(),
  );
}
