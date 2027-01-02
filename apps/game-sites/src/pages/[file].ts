// Each site's icons, manifest and pictures (src/build.ts), at addresses with its name: /quake.svg, /quake.webmanifest.
import { GAME_SITES, LIST_SITE } from "@nostalgia/protocol/gameSites";
import type { APIRoute } from "astro";
import { filesOf } from "../build";

export const getStaticPaths = () =>
  [...Object.values(GAME_SITES), LIST_SITE].flatMap((site) =>
    Object.keys(filesOf(site)).map((path) => ({ params: { file: path.slice(1) }, props: { site, path } })),
  );

export const GET: APIRoute = async ({ props }) => {
  const { type, make } = filesOf(props.site)[props.path]!;
  const made = await make();
  return new Response(typeof made === "string" ? made : new Uint8Array(made), { headers: { "Content-Type": type } });
};
