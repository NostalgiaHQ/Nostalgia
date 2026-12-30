// Each site's icon: /cstrike.svg, /quake.svg and /halflife.svg.
import { GAME_SITES } from "@nostalgia/protocol/gameSites";
import type { APIRoute } from "astro";
import { markSvg } from "@nostalgia/theme/src/gameMarks";

export const getStaticPaths = () =>
  Object.values(GAME_SITES).map((site) => ({ params: { icon: site.id }, props: { site } }));
export const GET: APIRoute = ({ props }) =>
  new Response(markSvg(props.site.id), { headers: { "Content-Type": "image/svg+xml" } });
