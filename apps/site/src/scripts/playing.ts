// Fills the playing-now panels the Worker left as they were: in development, or when it couldn't read the list. What
// goes in is the Worker's own HTML (lib/rows.ts), which escapes every server's text.
import { isPlaying, playingCount, playingRows } from "../lib/rows";
import { fetchServers } from "./api";

const attribute = (element: HTMLElement, name: string) => {
  const value = element.getAttribute(name);
  return isPlaying(value) ? value : undefined;
};

const panels = [...document.querySelectorAll<HTMLElement>("[data-playing]:not([data-filled])")];
if (panels.length > 0) {
  fetchServers().then(({ servers }) => {
    for (const panel of panels) {
      const playing = attribute(panel, "data-playing");
      if (playing) panel.innerHTML = String(playingRows(servers, playing));
    }
    for (const line of document.querySelectorAll<HTMLElement>("[data-playing-count]")) {
      const playing = attribute(line, "data-playing-count");
      if (playing) line.textContent = playingCount(servers, playing);
    }
  }, console.error);
}
