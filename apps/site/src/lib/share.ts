// The picture that stands for a page where it is linked or found: on Discord, in a forum, in Google.
import { getImage } from "astro:assets";
import { ART } from "../art";
import type { ArtName } from "./games";

export const SHARE_SIZE = { width: 1200, height: 630 };

/** The address of a page's picture. JPEG, which everything that previews links can show. */
export async function shareImage(art: ArtName, site: URL | undefined): Promise<URL> {
  const picture = await getImage({ src: ART[art].src, ...SHARE_SIZE, fit: "cover", format: "jpg", quality: 80 });
  return new URL(picture.src, site);
}
