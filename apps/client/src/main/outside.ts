// Pages the window may open in the browser: the site's own, and Nostalgia's repository on GitHub, where an update's
// installer and its release are (shared/updates.ts). Anything else opens nowhere.
import { REPOSITORY, repositoryLink } from "@nostalgia/protocol/releases";
import { websiteLink } from "@nostalgia/protocol/website";

/** `url` when the browser may open it; undefined otherwise. */
export function outsideLink(url: string): string | undefined {
  if (url === REPOSITORY) return url;
  return repositoryLink(url) ?? websiteLink(url);
}
