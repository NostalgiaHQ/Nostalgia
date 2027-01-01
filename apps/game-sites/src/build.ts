// The files of lib/identity.ts, made as the site is built: a site's icons from its mark, and its pictures.
import { join } from "node:path";
import { type FromSite, LIST_SITE } from "@nostalgia/protocol/gameSites";
import { faviconIco, iconPng, MASKABLE_MARK, TOUCH_MARK } from "@nostalgia/site/src/build/icons";
import type { ArtName } from "@nostalgia/site/src/lib/games";
import { markSvg } from "@nostalgia/theme/src/gameMarks";
import sharp from "sharp";
import { colourOf, files, manifest, SHARE_SIZE, SHOT_SIZE, SHOTS } from "./lib/identity";
import { LIST_MARK } from "./lib/frag16/mark";
import { modesOf } from "./lib/view";

/** The site's mark, as its vector icon has it. */
const markOf = (site: FromSite): string => (site.id === LIST_SITE.id ? LIST_MARK : markSvg(site.game));
/** The picture of a link to the site: its game's first mode. Every game's page has one of its own, in assets. */
export const shareArt = (site: FromSite): ArtName | null => (site.id === LIST_SITE.id ? null : modesOf(site)[0]!.art);

/** The mark with its own colours in place of the page's custom properties, which the PNG renderer doesn't know. */
const plainMark = (site: FromSite): string => markOf(site).replace(/var\(--[\w-]+, (#[0-9a-f]+)\)/gi, "$1");

const ASSETS = {
  art: join(process.cwd(), "..", "server", "src", "assets", "art"),
  shots: join(process.cwd(), "..", "site", "src", "assets", "shots", "game"),
};
const LIST_SHARE = join(process.cwd(), "src", "assets", "frag16-share.webp");
const jpeg = (path: string, size: { width: number; height: number }) =>
  sharp(path).resize(size.width, size.height, { fit: "cover" }).jpeg({ quality: 80 }).toBuffer();

type File = { type: string; make: () => Promise<Buffer> | string };

/** Every file of a site's, by its address. */
export function filesOf(site: FromSite): Record<string, File> {
  const own = files(site);
  const mark = plainMark(site);
  const colour = colourOf(site);
  const shot = SHOTS[site.id];
  const art = shareArt(site);
  const png = (size: number, share?: number): File => ({
    type: "image/png",
    make: () => iconPng(size, { mark, ground: share === undefined ? undefined : { colour, mark: share } }),
  });
  return {
    [own.svg]: { type: "image/svg+xml", make: () => markOf(site) },
    [own.ico]: { type: "image/x-icon", make: () => faviconIco(mark) },
    [own.search]: png(96),
    [own.touch]: png(180, TOUCH_MARK),
    [own.small]: png(192),
    [own.large]: png(512),
    [own.maskable]: png(512, MASKABLE_MARK),
    [own.manifest]: { type: "application/manifest+json", make: () => JSON.stringify(manifest(site)) },
    [own.share]: {
      type: "image/jpeg",
      make: () => jpeg(art ? join(ASSETS.art, `${art}.webp`) : LIST_SHARE, SHARE_SIZE),
    },
    [own.shot]: { type: "image/jpeg", make: () => jpeg(join(ASSETS[shot.from], `${shot.name}.webp`), SHOT_SIZE) },
  };
}
