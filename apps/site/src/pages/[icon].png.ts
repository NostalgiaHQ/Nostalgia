import type { APIRoute } from "astro";
import { type Ground, iconPng, MASKABLE_MARK, TOUCH_MARK } from "../build/icons";

type Icon = { size: number; ground?: Ground };
/** The manifest's background. */
const colour = "#09090b";
const ICONS: Record<string, Icon> = {
  "favicon-96x96": { size: 96 },
  "apple-touch-icon": { size: 180, ground: { colour, mark: TOUCH_MARK } },
  "icon-192x192": { size: 192 },
  "icon-512x512": { size: 512 },
  "icon-maskable-512x512": { size: 512, ground: { colour, mark: MASKABLE_MARK } },
};

export const getStaticPaths = () => Object.entries(ICONS).map(([icon, props]) => ({ params: { icon }, props }));

export const GET: APIRoute<Icon> = async ({ props: { size, ground } }) =>
  new Response(new Uint8Array(await iconPng(size, { ground })), { headers: { "Content-Type": "image/png" } });
