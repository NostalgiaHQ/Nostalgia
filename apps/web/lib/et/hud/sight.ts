// Through a scope or the binoculars, and with the mortar set up: what is drawn around the picture's middle.
import { classOf } from "./classes";
import type { Match } from "./match";
import { bearing, elevationOf, headingOf, isOver, turned } from "./numbers";
import { fading, requests } from "./things";
import type { SightView } from "./view";

const ZOOM = { scope: 1, binoculars: 2 } as const;
/** The mortar's own numbers say so. */
const MORTAR = 2;
/** How far the mortar turns to each side, up and down from where it was set up, in degrees. */
const TURNS = 30;
const UP = 30;
const DOWN = 20;
/** The marks of the last shot stay so long, then they fade. */
const SHOT_MS = 5000;
const SHOT_FADES_MS = 3000;
/** Of mortarImpactTime: no shell was fired from here. */
const NO_SHELL = -2;

export function sightView(state: Match): SightView | null {
  const n = state.numbers;
  if (!n || isOver(n)) return null;
  if (n.zoom === ZOOM.scope) return { kind: "scope" };
  if (n.zoom === ZOOM.binoculars) return { kind: "binoculars", calls: classOf(n.class) === "fieldops" };
  if (n.crosshairShown !== MORTAR) return null;
  const heading = headingOf(n.mortarYaw);
  const up = elevationOf(n.mortarPitch);
  const share = n.shotAt > 0 && n.mortarImpactTime > NO_SHELL ? fading(n.time - n.shotAt, SHOT_MS, SHOT_FADES_MS) : 0;
  return {
    kind: "mortar",
    turns: { from: turned(heading - TURNS), to: turned(heading + TURNS) },
    ups: { from: up - DOWN, to: up + UP },
    last:
      share > 0
        ? { heading: headingOf(n.shotYaw), up: elevationOf(n.shotPitch), outside: n.impactOutside !== 0, share }
        : null,
    asks: requests(state).map(({ key, name, at, share: left }) => ({
      key,
      name,
      heading: bearing(n, at),
      share: left,
    })),
  };
}
