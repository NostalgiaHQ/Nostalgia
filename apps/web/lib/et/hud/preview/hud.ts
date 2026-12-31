// The HUD's link for the preview: a moment that stands still in place of an engine. What the drawings ask of it works as
// far as it can without a server; `sent` hears the orders a real one would get.
import { Store } from "../../../shared/store";
import { openQuestion } from "../asks";
import { beside, type Hud, hudParts } from "../link";
import { type Match, withAnswer } from "../match";
import { voteOrder } from "../orders";
import { zoomed } from "../radar";
import { townPicture } from "./town";

export interface PreviewHud extends Hud {
  match: Store<Match>;
}
export function previewHud(moment: Match, sent: (orders: readonly string[]) => void = () => {}): PreviewHud {
  const match = new Store(moment);
  const held = beside(new Store<readonly (string | null)[]>([townPicture()]));
  return {
    match,
    parts: hudParts(match, held),
    send: sent,
    answer(yes) {
      const question = openQuestion(match.get());
      sent([voteOrder(yes)]);
      match.update((state) => withAnswer(state, question?.key ?? null, yes));
    },
    board: () => {},
    look: (client) => held.person.update(() => client),
    zoom: (closer) => held.zoom.update((zoom) => zoomed(zoom, closer)),
    view: (fov) => held.fov.update(() => fov),
  };
}
