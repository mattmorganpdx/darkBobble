// Going to an area that may not be loaded. Almost always it is, or comes before anybody notices.
import { isLoaded, loadAreas } from '../areas';
import type { Shell } from './shell';

const STAY = 'Stay here';
const WAITING = { title: 'The way is long', body: ['The light has gone ahead, and has not come back yet.'], no: STAY };
const TITLE = 'The light does not reach';
const FAILED = { title: TITLE, body: ['What lies that way could not be fetched. There may be no connection.', 'Nothing is lost. You are where you were.'], yes: 'Try again', no: STAY, mild: true };
/** The files of an older version are gone from the server once there is a new one, and only a reload finds the new ones. */
const STALE = { title: TITLE, body: ['What lies that way could not be fetched, twice now. The game may have been renewed since you opened it.', 'Your Vigil is kept, and a reload goes on from where you are.'], yes: 'Reload', no: STAY, mild: true };

/**
 * Whether these areas are there to go to. If not, the player has been told, and has chosen to stay: change nothing. Ask before
 * the state is changed, so that a save is never in an area that could not be had. `reload` is `null` if that would lose the Vigil.
 */
export async function reach(shell: Shell, areas: string[], reload: () => (() => void) | null): Promise<boolean> {
  for (let tries = 1; !areas.every(isLoaded); tries++) {
    const how = await shell.hold(loadAreas(areas), WAITING);
    if (how === 'left') return false;
    if (how === 'done') continue;
    const renew = tries > 1 && navigator.onLine ? reload() : null;
    if (!(await shell.ask(renew ? STALE : FAILED))) return false;
    if (renew) {
      renew();
      return false;
    }
  }
  return true;
}
