import type { rngOf } from '../../core/rng';
import type { TraitId } from '../../sim/traits';
import type { BattleEvent, Point } from '../../sim/types';
import type { AreaNode } from '../../world/types';
import type { ActStage } from '../acts';
import type { Scene } from '../backdrop-kit';
import type { PortraitArt } from '../portrait-kit';
import type { LightName } from '../sprites';

/** The map to paint a ground for, in CSS pixels. */
export interface Chart {
  w: number;
  h: number;
  /** Where the boss's door is, and whether it is still shut. */
  door: Point;
  isSealed: boolean;
  rng: ReturnType<typeof rngOf>;
}

/** Colours an area may change, each `#rrggbb`. The rest of the game keeps its own. */
export interface Accents {
  /** The vigil line, while nothing is near it. */
  line: string;
  /** What drifts in the air of a chamber. */
  air: LightName;
  /** On the map: worn paths and the steps along them, places, those that can be got to, and the boss's door with the light behind it. */
  path: string;
  steps: string;
  place: string;
  near: string;
  door: string;
  seam: string;
}

/** How an area looks. Everything about one area is in `src/render/areas/<id>`, and one line in ./registry lists it. */
export interface AreaTheme {
  /** By enemy def id. One without a portrait is painted as soot with too many eyes. */
  portraits: Record<string, PortraitArt>;
  /** Behind the field, and behind the Lantern. */
  scene: Scene;
  /** Behind the map: one `<g>` of SVG, with its own styles inline. Ids in it must begin with the area's id. */
  ground(chart: Chart): string;
  accents: Accents;
  /** Places on the map drawn differently from the usual, as what goes inside `iconArt` in `src/ui/art.ts`. */
  icons?: Partial<Record<AreaNode['kind'], string>>;
  /** Portraits of keepers, by name, and of wanderers, by id: what goes inside an SVG with a box of -70 -70 140 145. */
  figures?: Record<string, string>;
  /** What a trait of this area's enemies looks like at work, if it should be more than a change of cells. Gives back the seconds it takes, and must call `stage.change` for each cell. */
  traits?: Partial<Record<TraitId, (event: Extract<BattleEvent, { kind: 'trait' }>, stage: ActStage) => number>>;
}
