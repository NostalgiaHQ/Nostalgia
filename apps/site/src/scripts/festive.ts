// Runs inline straight after the header (layouts/Site.astro, bundled by build/inline-scripts.ts), so on a festive
// day the mark is dressed before the first paint: docs/DEVELOPMENT.md, "The festive logo". The pages are built ahead of
// time, so the day is read here, from the visitor's own clock and time zone.
import { dressForToday } from "@nostalgia/theme/src/festive/dress.ts";

const host = document.getElementById("brand-mark");
if (host) {
  dressForToday({
    host,
    focus: host.closest("a") ?? host,
    icon: document.querySelector<HTMLLinkElement>('link[rel="icon"][type="image/svg+xml"]'),
    // The mark's size in the header (styles/site.module.scss).
    size: 28,
  });
}
