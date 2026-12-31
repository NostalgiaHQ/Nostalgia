// The files of lib/identity.ts, made as the site is built: a site's icons from its mark, and its pictures.
import { join } from "node:path";
import type { GameSite } from "@nostalgia/protocol/gameSites";
import { faviconIco, iconPng, MASKABLE_MARK, TOUCH_MARK } from "@nostalgia/site/src/build/icons";
import { markSvg } from "@nostalgia/theme/src/gameMarks";
import sharp from "sharp";
import { colourOf, files, manifest, SHARE_SIZE, SHOT_SIZE, SHOTS } from "./lib/identity";
import { modesOf } from "./lib/view";

/** The mark with its own colours in place of the page's custom properties, which the PNG renderer doesn't know. */
const plainMark = (site: GameSite): string => markSvg(site.game).replace(/var\(--[\w-]+, (#[0-9a-f]+)\)/gi, "$1");

const ASSETS = {
  art: join(process.cwd(), "..", "server", "src", "assets", "art"),
  shots: join(process.cwd(), "..", "site", "src", "assets", "shots", "game"),
};
const jpeg = (path: string, size: { width: number; height: number }) =>
  sharp(path).resize(size.width, size.height, { fit: "cover" }).jpeg({ quality: 80 }).toBuffer();

type File = { type: string; make: () => Promise<Buffer> | string };

/** Every file of a site's, by its address. */
export function filesOf(site: GameSite): Record<string, File> {
  const own = files(site);
  const mark = plainMark(site);
  const colour = colourOf(site);
  const shot = SHOTS[site.id];
  const png = (size: number, share?: number): File => ({
    type: "image/png",
    make: () => iconPng(size, { mark, ground: share === undefined ? undefined : { colour, mark: share } }),
  });
  return {
    [own.svg]: { type: "image/svg+xml", make: () => markSvg(site.game) },
    [own.ico]: { type: "image/x-icon", make: () => faviconIco(mark) },
    [own.search]: png(96),
    [own.touch]: png(180, TOUCH_MARK),
    [own.small]: png(192),
    [own.large]: png(512),
    [own.maskable]: png(512, MASKABLE_MARK),
    [own.manifest]: { type: "application/manifest+json", make: () => JSON.stringify(manifest(site)) },
    [own.share]: {
      type: "image/jpeg",
      make: () => jpeg(join(ASSETS.art, `${modesOf(site)[0]!.art}.webp`), SHARE_SIZE),
    },
    [own.shot]: { type: "image/jpeg", make: () => jpeg(join(ASSETS[shot.from], `${shot.name}.webp`), SHOT_SIZE) },
  };
}
