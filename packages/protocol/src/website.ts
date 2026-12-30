// Nostalgia's website: where the server list, the play page and the guides are, and what the apps link to. The one place
// that names the domain in code. No dependencies, so Nostalgia Server's Node tests and its image build read this file as
// it is.
import { REPOSITORY } from "./releases.ts";

export const WEBSITE_HOST = "nostalgia-games-server.download";
export const WEBSITE = `https://${WEBSITE_HOST}`;

/** What the apps' logo opens, in its menu's order. */
export const WEBSITE_LINKS = [
  { label: "Website", note: WEBSITE_HOST, href: `${WEBSITE}/` },
  { label: "Server list", href: `${WEBSITE}/servers/` },
  { label: "Guides", href: `${WEBSITE}/docs/` },
  { label: "GitHub", href: REPOSITORY },
] as const satisfies readonly { label: string; note?: string; href: string }[];

/** `url` when it's a page of the website; undefined for anything else, a look-alike host or plain HTTP too. */
export function websiteLink(url: string): string | undefined {
  try {
    const { protocol, hostname, username, password, port } = new URL(url);
    const ours = hostname === WEBSITE_HOST || hostname.endsWith(`.${WEBSITE_HOST}`);
    return protocol === "https:" && ours && !username && !password && !port ? url : undefined;
  } catch {
    return undefined;
  }
}
