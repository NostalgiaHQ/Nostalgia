// The fireteam's menu: first the calls to it, and in the last row the fireteam itself: who joins, who leaves, who leads.
// Without one: make one, or ask to join another's.
import { CLASS_NAMES, CLASSES, type ClassName, sideOf } from "./classes";
import { FIRETEAM_SIZE, type Fireteam, type Player } from "./config";
import { fireteamOf, type Match, playerOf, selfOf, sideOfPlayer } from "./match";
import { applyOrder, type MateAct, mateOrder, teamCallOrder, teamOrder } from "./orders";
import type { ListRow, ListView } from "./view";
import {
  callRow,
  CLASS_CALLS,
  CLASS_LETTERS,
  digit,
  isVoiceList,
  openRow,
  TEAM_CALLS,
  TEAM_PREFIX,
  voiceView,
} from "./voice";

const YOURS = "your fireteam";
/** Players on one page of a list: the ninth row turns it, the tenth goes back. */
const PAGE = 8;

const row = (n: number, letter: string, text: string, order: string, more = ""): ListRow => ({
  key: digit(n),
  letter,
  sign: null,
  text,
  more,
  locked: false,
  act: { is: "send", orders: [order] },
});

const matesOf = (state: Match, team: Fireteam): Player[] =>
  team.clients
    .filter((client) => client !== selfOf(state))
    .map((client) => playerOf(state, client))
    .filter((player) => player !== null);

function callsList(state: Match, team: Fireteam): ListView {
  const mates = matesOf(state, team);
  const rows = TEAM_CALLS.map((call, n) => callRow(call, n, teamCallOrder(call[1]), true));
  for (const cls of CLASS_NAMES) {
    const named = mates.filter((mate) => mate.cls === cls).map(({ name }) => name);
    if (!named.length) continue;
    rows.push(openRow(rows.length, CLASS_LETTERS[cls], CLASSES[cls].name, cls, named.join(", "), cls));
  }
  rows.push(openRow(rows.length, "G", "All other calls", `${TEAM_PREFIX}groups`, "", "voice"));
  const leads = team.leader === selfOf(state);
  rows.push(openRow(rows.length, "", "The fireteam", "fireteam", leads ? "invite, leave" : "propose, leave", "team"));
  return { opens: "fireteam", title: team.name, to: YOURS, rows, back: null };
}

function classList(state: Match, team: Fireteam, cls: ClassName): ListView {
  const named = matesOf(state, team).filter((mate) => mate.cls === cls);
  return {
    opens: "fireteam",
    title: CLASSES[cls].name,
    to: named.map(({ name }) => name).join(", "),
    rows: CLASS_CALLS[cls].map((call, n) => callRow(call, n, teamCallOrder(call[1], cls))),
    back: "calls",
  };
}

function ownList(state: Match, team: Fireteam): ListView {
  const leads = team.leader === selfOf(state);
  const rows = leads
    ? [
        openRow(0, "I", "Invite a player", "invite"),
        openRow(1, "K", "Remove a player", "kick"),
        openRow(2, "W", "Warn a player", "warn"),
        openRow(3, "A", "Make leader", "admin"),
        row(
          4,
          "P",
          team.closed ? "Make open" : "Make private",
          teamOrder("privacy"),
          team.closed ? "now private" : "now open",
        ),
        row(5, "D", "Disband", teamOrder("disband")),
        row(6, "L", "Leave", teamOrder("leave")),
      ]
    : [openRow(0, "P", "Propose a player", "propose"), row(1, "L", "Leave", teamOrder("leave"))];
  const leader = playerOf(state, team.leader)?.name;
  return {
    opens: "fireteam",
    title: team.name,
    to: leads ? "you lead" : leader ? `${leader} leads` : "",
    rows,
    back: "calls",
  };
}

const PEOPLE: Readonly<Record<MateAct, string>> = {
  invite: "Invite",
  propose: "Propose",
  kick: "Remove",
  warn: "Warn",
  admin: "Make leader",
};
const isPeople = (id: string): id is MateAct => Object.hasOwn(PEOPLE, id);

/** The players one may do it with: those without a fireteam, or one's own. A bot can't lead. */
export function peopleFor(state: Match, act: MateAct): readonly Player[] {
  const self = selfOf(state);
  const team = fireteamOf(state, self);
  const bots = new Set(state.scores?.list.filter(({ bot }) => bot).map(({ client }) => client));
  if (act !== "invite" && act !== "propose")
    return team ? matesOf(state, team).filter(({ client }) => act !== "admin" || !bots.has(client)) : [];
  const side = sideOfPlayer(state, self);
  return [...state.players.values()]
    .filter(({ client, team: of }) => client !== self && sideOf(of) === side && !fireteamOf(state, client))
    .toSorted((a, b) => a.client - b.client);
}

function peopleList(state: Match, act: MateAct, page: number): ListView {
  const all = peopleFor(state, act);
  const bots = new Set(state.scores?.list.filter(({ bot }) => bot).map(({ client }) => client));
  const pages = Math.max(1, Math.ceil(all.length / PAGE));
  const at = page % pages;
  const rows: ListRow[] = all.slice(at * PAGE, (at + 1) * PAGE).map(({ client, name, cls, bot }, n) => ({
    ...row(n, "", name, mateOrder(act, client), bot || bots.has(client) ? "bot" : ""),
    sign: cls,
  }));
  if (pages > 1) rows.push(openRow(8, "", "More", `${act}:${at + 1}`));
  const without = act === "invite" || act === "propose" ? " without a team" : "";
  return {
    opens: "fireteam",
    title: PEOPLE[act],
    to: `${all.length || "nobody"}${without}`,
    rows,
    back: "fireteam",
  };
}

function noneList(state: Match): ListView {
  const side = sideOfPlayer(state, selfOf(state));
  const teams = state.fireteams.filter(({ leader }) => sideOfPlayer(state, leader) === side);
  return {
    opens: "fireteam",
    title: "Fireteam",
    to: "",
    rows: [
      row(0, "C", "Make one", teamOrder("create")),
      ...teams.map((team, n): ListRow => {
        const full = team.clients.length >= FIRETEAM_SIZE;
        return {
          ...row(n + 1, n === 0 ? "A" : "", `Ask to join ${team.name}`, applyOrder(team.slot)),
          more: `${team.clients.length} of ${FIRETEAM_SIZE}`,
          // One may ask a private one too: its leader answers.
          sign: team.closed ? "lock" : null,
          locked: full,
          act: full ? { is: "none" } : { is: "send", orders: [applyOrder(team.slot)] },
        };
      }),
    ],
    back: null,
  };
}

/** A list by its name: "calls" opens it; "invite:2" is the third page of the players. */
export function teamView(state: Match, id: string): ListView {
  const team = fireteamOf(state, selfOf(state));
  if (!team) return noneList(state);
  const [name = "", page] = id.split(":");
  if (isPeople(name)) return peopleList(state, name, Number(page) || 0);
  if (name === "fireteam") return ownList(state, team);
  if ((CLASS_NAMES as readonly string[]).includes(name)) return classList(state, team, name as ClassName);
  const voice = name.startsWith(TEAM_PREFIX) ? name.slice(TEAM_PREFIX.length) : "";
  if (isVoiceList(voice)) return voiceView(state, voice, true);
  return callsList(state, team);
}
