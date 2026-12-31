// The best in each field at the end of a match: the server's list (configstring 37) in our words.
import type { Art } from "./art";
import { sideOf } from "./classes";
import { type Match, playerOf, selfOf, sideOfPlayer } from "./match";
import { written } from "./pieces";
import { rankName } from "./skills";
import { whole } from "./text";
import type { AwardView } from "./view";
import { CS } from "./config";

type Shown = "rank" | "number" | "percent";
interface Field {
  sign: Art;
  field: string;
  shown?: Shown;
}
/** In the server's order. */
const FIELDS: readonly Field[] = [
  { sign: "medal", field: "Highest rank", shown: "rank" },
  { sign: "charge", field: "Most XP" },
  { sign: "tick", field: "Most medals" },
  { sign: "lightweapons", field: "Most kills" },
  { sign: "team", field: "Helped most" },
  { sign: "battlesense", field: "Battle Sense" },
  { sign: "engineering", field: "Engineering" },
  { sign: "firstaid", field: "First Aid" },
  { sign: "signals", field: "Signals" },
  { sign: "lightweapons", field: "Light Weapons" },
  { sign: "heavyweapons", field: "Heavy Weapons" },
  { sign: "disguise", field: "Covert Ops" },
  { sign: "binoculars", field: "Accuracy", shown: "percent" },
  { sign: "head", field: "Headshots", shown: "percent" },
  { sign: "heart", field: "Most time alive", shown: "percent" },
  { sign: "dynamite", field: "Most damage" },
  { sign: "artillery", field: "Bodies blown up" },
  { sign: "grenade", field: "Own mistakes" },
  { sign: "lost", field: "Most deaths" },
  { sign: "wounded", field: "Team kills" },
  { sign: "star", field: "Best newcomer" },
];
/** A server that rates the players has one more, after the rank. */
const RATING: Field = { sign: "medal", field: "Highest rating" };
const GROUP = 3;

/** Of the highest rank the server says only whose it is: which one is in the player's own text. */
function valueOf(state: Match, client: number, value: string, shown: Shown): string {
  if (shown === "rank") {
    const rank = playerOf(state, client)?.rank ?? null;
    return rank === null ? "" : rankName(rank, sideOfPlayer(state, client));
  }
  const number = written(Math.round(Number(value) || 0));
  return shown === "percent" ? `${number} %` : number;
}

export function awardsView(state: Match): readonly AwardView[] {
  const words = (state.strings.get(CS.awards) ?? "").trim().split(/\s+/);
  const groups = Math.floor(words.length / GROUP);
  if (groups < FIELDS.length) return [];
  const fields = groups > FIELDS.length ? [FIELDS[0]!, RATING, ...FIELDS.slice(1)] : FIELDS;
  return fields.map(({ sign, field, shown = "number" }, i) => {
    const client = whole(words[i * GROUP], -1);
    const value = words[i * GROUP + 1] ?? "";
    const team = whole(words[i * GROUP + 2]);
    const name = playerOf(state, client)?.name ?? "";
    return name
      ? {
          sign,
          field,
          name,
          side: sideOf(team),
          you: client === selfOf(state),
          value: valueOf(state, client, value, shown),
        }
      : { sign, field, name: "", side: null, you: false, value: "" };
  });
}
