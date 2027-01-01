// The maps' pictures for frag16.com, for its cards (/maps/cs16/de_dust2.webp) and its rows (/maps/cs16/de_dust2.small.webp):
// see lib/frag16/maps.ts for where each game's come from.
import { join } from "node:path";
import type { ListedGame } from "@nostalgia/protocol";
import { MAP_PICTURES } from "@nostalgia/protocol/maps";
import type { APIRoute } from "astro";
import sharp from "sharp";
import { ETCHINGS } from "../../../components/radio/etchings";
import type { EtMap } from "../../../lib/etMaps";
import { MAP_SIZES, PICTURED } from "../../../lib/frag16/maps";

/** An engraving on a dark card, with room around it. */
const engraved = (map: EtMap): Buffer =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="-17 -9 152 95"><path fill="#24231c" d="M-17-9h152v95H-17z"/>` +
      `<g color="#d9cfa8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ETCHINGS[map]}</g></svg>`,
  );

function source(game: ListedGame, map: string): string | Buffer {
  if (game === "cs16") return join(process.cwd(), "..", "site", "public", "maps", MAP_PICTURES[map]!.backdrop);
  if (game === "et") return engraved(map as EtMap);
  return join(process.cwd(), "src", "assets", "maps", game, `${map}.webp`);
}

export const getStaticPaths = () =>
  Object.entries(PICTURED).flatMap(([game, maps]) =>
    maps.flatMap((map) =>
      Object.entries(MAP_SIZES).map(([suffix, size]) => ({
        params: { game, name: map + suffix },
        props: { game, map, size },
      })),
    ),
  );

export const GET: APIRoute = async ({ props }) => {
  const picture = await sharp(source(props.game, props.map)).resize(props.size).webp({ quality: 76 }).toBuffer();
  return new Response(new Uint8Array(picture), { headers: { "Content-Type": "image/webp" } });
};
