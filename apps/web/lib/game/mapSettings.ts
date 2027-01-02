// What a map needs from the engine's settings, whatever the player chose. Set as each map loads: before connecting
// for the map the join expects, and as the engine opens the map it actually loads (engine/mapLoads.ts), at every map
// change too. Pure, so it is unit tested.
import type { WebMod } from "@nostalgia/protocol";

/**
 * Maps whose world the engine draws from vertex buffers (`gl_vbo 1`): one draw per texture and lightmap page in view,
 * where the browser's renderer otherwise makes two draws for every surface (docs/game-client.md, Frame rate). That
 * pays off on maps with expensive views. On de_overpass the intro camera barely gained, but turning at spawn went
 * from 80–99 to 146 frames a second. de_aztec is only heavy from the ledges over its river, where it went from 89–94
 * to 167–173. On de_dust2 it ran 10–20% slower, and cs_italy and de_inferno, which stay above 120 without it, gain
 * too little to be here: the WebGL build also skips bullet holes on walls when drawing from vertex buffers.
 *
 * Tower Defence's maps are made heavy: wide streets full of detail. td_dust's worst view asks the browser for 44,000 calls
 * a frame without this, four times de_dust2's.
 *
 * To add a map, write its name here in lower case, once its frame rate with and without shows it gains
 * a lot at the worst view a player can reach.
 */
export const VBO_MAPS: readonly string[] = [
  "csgo_mirage",
  "de_alexandra",
  "de_aztec",
  "de_aztec_go",
  "de_dust2_extra",
  "de_overpass",
  "de_westwood",
  "ffa_mongs",
  "gg_adrenalin",
  "td_aztec",
  "td_castle",
  "td_dust",
  "td_siauliai",
  "td_suburb",
  "td_xen",
];

/**
 * The console commands that set the engine up for `map`. Each map sets them all, so it undoes the map before. Day of
 * Defeat's maps are nearly all heavy, and vertex buffers cost them more of their looks: there the player chooses
 * (Turbo FPS, setup/graphics), and a map leaves that alone.
 */
export function mapCommands(map: string, mod: WebMod): string[] {
  if (mod === "dod") return [];
  return [`gl_vbo ${VBO_MAPS.includes(map.toLowerCase()) ? 1 : 0}`];
}
