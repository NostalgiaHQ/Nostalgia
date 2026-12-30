// The games' cards: the picture at the top of each follows the mode pointed at in its list.
import { followPicture } from "./picture";

for (const card of document.querySelectorAll<HTMLElement>("[data-card]")) {
  const top = card.querySelector<HTMLElement>("[data-card-art]");
  const list = card.querySelector("ul");
  if (top && list) followPicture(list, top);
}
