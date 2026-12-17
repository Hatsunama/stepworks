import type { Game, GameMeta } from "./types.ts";
import { createBike, createSnow } from "./wall/game.ts";
import { createPetri } from "./petri.ts";
import { createVeil, createRime } from "./covers.ts";
import {
  createStepSoup,
  createLung,
  createTotem,
  createFever,
} from "./floorfx.ts";
import {
  createSky,
  createDice,
  createTadpoles,
  createFlea,
  createTiles,
} from "./shapes.ts";
import {
  createComet,
  createSprout,
  createSpark,
  createSigil,
} from "./particles.ts";
import { createSwat } from "./swat.ts";
import {
  createSlimeRiver,
  createSlimeFall,
  createDerby,
} from "./slime.ts";
import {
  createStillglass,
  createTapeGhost,
  createSplitLaw,
  createQuietHunt,
  createMarbleOrgan,
  createSporePlot,
} from "./originalsA.ts";
import {
  createSafeRings,
  createLateSelf,
  createFootLetters,
  createBaton,
  createCrossedWire,
  createPocketWells,
} from "./originalsB.ts";

export const catalog: GameMeta[] = [
  createBike().meta,
  createSnow().meta,
  createPetri().meta,
  createVeil().meta,
  createRime().meta,
  createStepSoup().meta,
  createLung().meta,
  createTotem().meta,
  createFever().meta,
  createSky().meta,
  createDice().meta,
  createTadpoles().meta,
  createFlea().meta,
  createTiles().meta,
  createComet().meta,
  createSprout().meta,
  createSpark().meta,
  createSigil().meta,
  createSwat().meta,
  createSlimeRiver().meta,
  createSlimeFall().meta,
  createDerby().meta,
  createStillglass().meta,
  createTapeGhost().meta,
  createSplitLaw().meta,
  createQuietHunt().meta,
  createMarbleOrgan().meta,
  createSporePlot().meta,
  createSafeRings().meta,
  createLateSelf().meta,
  createFootLetters().meta,
  createBaton().meta,
  createCrossedWire().meta,
  createPocketWells().meta,
];

const factories: Record<string, () => Game> = {
  "ridge-run": createBike,
  "powder-line": createSnow,
  "petri-match": createPetri,
  veil: createVeil,
  rime: createRime,
  "step-soup": createStepSoup,
  "lung-choir": createLung,
  "totem-crack": createTotem,
  "fever-grid": createFever,
  "sky-junk": createSky,
  "dice-riot": createDice,
  "tadpole-dish": createTadpoles,
  "flea-quilt": createFlea,
  "turncoat-tiles": createTiles,
  "comet-ants": createComet,
  "sprout-rain": createSprout,
  "spark-litter": createSpark,
  "sigil-melt": createSigil,
  "swat-choir": createSwat,
  "slime-river": createSlimeRiver,
  "slime-fall": createSlimeFall,
  "stomp-derby": createDerby,
  stillglass: createStillglass,
  "tape-ghost": createTapeGhost,
  "split-law": createSplitLaw,
  "quiet-hunt": createQuietHunt,
  "marble-organ": createMarbleOrgan,
  "spore-plot": createSporePlot,
  "safe-rings": createSafeRings,
  "late-self": createLateSelf,
  "foot-letters": createFootLetters,
  baton: createBaton,
  "crossed-wire": createCrossedWire,
  "pocket-wells": createPocketWells,
};

export function createGame(id: string): Game | null {
  if (!Object.hasOwn(factories, id)) return null;
  const factory = factories[id];
  if (!factory) return null;
  return factory();
}
