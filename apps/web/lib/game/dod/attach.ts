// Connects a running Day of Defeat to our screens (components/game/dod): takes over the parts of the game's own HUD the
// page draws, and reads the server's messages into the state all three GoldSrc games share and into this game's own.
import type { Booted } from "../engine/boot";
import { hudTextReader } from "../engine/hudText";
import { playerSource } from "../engine/players";
import { hookUserMessages, type MessageListener } from "../engine/userMessages";
import { parseAnnouncement } from "../match/announce";
import { adminListListener, type MatchLink } from "../match/attach";
import { PRINT, readTextMsg } from "../match/chat";
import { gameWords, type Lexicon } from "../match/lexicon";
import { decode, MessageReader } from "../match/messages";
import { takeRotation } from "../match/rotation";
import { apply, initialState, withAnnouncement, withChat } from "../match/state";
import { MatchStore, Store } from "../match/store";
import { blobUrl, picturesFrom } from "../model/pictures";
import { frontClient, type MapView } from "./client";
import { type PointName, pointNames } from "./flags";
import { decodeFront, type FrontMessage } from "./messages";
import { briefingOf } from "./briefing";
import { overviewPath, overviewPicture } from "./overview";
import { saidDraft } from "./say";
import { applyFront, type Front, initialFront, sideName, withDeath, withNumbers, withPlayer } from "./state";

/** The match as this game's screens see it; its pictures come from the game files the engine has. */
export type FrontLink = Pick<
  MatchLink,
  "store" | "players" | "frames" | "command" | "hooked" | "image" | "model" | "hud"
> & {
  front: Store<Front>;
  /** Reads the client's own numbers into the front, and its lines into the chat. */
  look(): void;
  /** What our side's map shows now. */
  map(): MapView;
  /** The map's picture from above as a URL; undefined for a map without one. */
  overview(map: string): Promise<string | undefined>;
  /** What the map's maker wrote of it; undefined where there is nothing. */
  briefing(map: string): string | undefined;
  /** The points' names on the running map, by their number. */
  names(): ReadonlyMap<number, PointName>;
  /** Forgets the match, as the server changes map. */
  reset(): void;
};

type Heard = {
  store: MatchStore;
  front: Store<Front>;
  /** Our own player's index, once known. */
  me: () => number | undefined;
  rotate: (map: string) => void;
  /** A plugin's HUD text by the name its message gives; undefined for the game's own. */
  hudText: (bytes: Uint8Array) => string | undefined;
  now?: () => number;
};

/** What each message does. Apart from the engine, so a test can send it messages. */
export function frontListeners({ store, front, me, rotate, hudText, now = Date.now }: Heard) {
  const listeners: Record<string, MessageListener> = {};
  const hear = (message: FrontMessage) => {
    front.update((f) => applyFront(f, message, store.get(), now()));
    share(message);
  };
  /** What the shared screens take from it. */
  const share = (message: FrontMessage) => {
    const { name, data } = message;
    switch (name) {
      case "ScoreInfo":
      case "ScoreInfoLong":
      case "ScoreShort":
        store.update((s) => withPlayer(s, front.get(), data.player, { frags: data.frags, deaths: data.deaths }));
        break;
      case "Frags":
        store.update((s) => withPlayer(s, front.get(), data.player, { frags: data.frags }));
        break;
      case "PStatus":
      case "PTeam":
        store.update((s) => withPlayer(s, front.get(), data.player));
        break;
      case "TeamScore": {
        const team = sideName(data.team);
        if (team === "T" || team === "CT") store.update((s) => ({ ...s, teams: { ...s.teams, [team]: data.score } }));
        break;
      }
      case "DeathMsg": {
        store.update((s) => withDeath(s, data, now()));
        if (data.victim !== me()) break;
        const player = data.killer === data.victim ? 0 : data.killer;
        front.update((f) => ({ ...f, killer: { player, weapon: data.weapon, metres: null, health: null } }));
        break;
      }
      case "NosStatus":
        // Counter-Strike's servers send the plugins' numbers in StatusValue: the shared state knows them by that name.
        store.update((s) => apply(s, { name: "StatusValue", data }, now()));
        break;
      default:
    }
  };
  for (const name of Object.keys(decodeFront) as (keyof typeof decodeFront)[]) {
    listeners[name] = (bytes) => {
      hear({ name, data: decodeFront[name](new MessageReader(bytes)) } as FrontMessage);
      return true;
    };
  }
  for (const name of ["Health", "ShowMenu"] as const) {
    listeners[name] = (bytes) => {
      const data = decode[name](new MessageReader(bytes));
      store.dispatch({ name, data } as Parameters<MatchStore["dispatch"]>[0], now());
      return true;
    };
  }
  const adminLists = adminListListener(store);
  listeners.TextMsg = (bytes) => {
    const message = readTextMsg(bytes);
    // The client hands its own lines over with the rest of the chat; the plugins' words to the page stop here.
    if (message.dest !== PRINT.console) return true;
    return takeRotation(store, message, rotate) && adminLists(message);
  };
  // Ultimate Sounds' announcements show in our own letters.
  listeners.HudText = (bytes) => {
    const text = hudText(bytes);
    const shout = text === undefined ? null : parseAnnouncement(text);
    if (!shout) return true;
    store.update((s) => withAnnouncement(s, shout, now()));
    return false;
  };
  return listeners;
}

/** Undefined when the client isn't our build: Day of Defeat then keeps its own HUD. */
export function attachFront(booted: Booted, rotate: (map: string) => void): FrontLink | undefined {
  const { runtime, engine } = booted;
  const client = runtime && frontClient(runtime);
  if (!client) return undefined;
  const store = new MatchStore();
  const front = new Store(initialFront());
  const players = playerSource(runtime);
  let own: number | undefined;
  const me = () => (own ??= players?.read().find((p) => p.me)?.index);

  const readGameFile = (path: string) => engine.em!.FS.readFile(`/rodir/${path}`) as Uint8Array;
  const listeners = frontListeners({
    store,
    front,
    me,
    rotate,
    hudText: (() => {
      const read = hudTextReader(runtime);
      return (bytes: Uint8Array) => read(bytes)?.text;
    })(),
  });
  const hooks = hookUserMessages(runtime, listeners, (error) => console.warn("[game] HUD message:", error));
  client.take();

  const look = () => {
    front.update((f) => withNumbers(f, client.read()));
    const lines = client.lines();
    if (lines.length === 0) return;
    const names = new Map(players?.read().map((p) => [p.index, p.name]));
    for (const line of lines) {
      const said = saidDraft(
        line,
        (index) => names.get(index),
        (index) => sideName(front.get().standings[index]?.team),
      );
      if (said) store.update((s) => withChat(s, said, Date.now()));
    }
  };
  look();

  let words: Lexicon | undefined;
  let named: { points: Front["points"]; names: ReadonlyMap<number, PointName> } | undefined;
  const overviews = new Map<string, Promise<string | undefined>>();
  const pictures = picturesFrom(async (path) => readGameFile(path), blobUrl, "dod");
  return {
    store,
    front,
    players,
    look,
    map: () => client.map(),
    overview(map) {
      let picture = overviews.get(map);
      if (!picture) {
        picture = (async () => {
          const path = overviewPath(map);
          return path && blobUrl(overviewPicture(readGameFile(path)));
        })().catch(() => undefined);
        overviews.set(map, picture);
      }
      return picture;
    },
    briefing(map) {
      try {
        return briefingOf(new TextDecoder("windows-1252").decode(readGameFile(`dod/maps/${map}.txt`)));
      } catch {
        return undefined;
      }
    },
    names() {
      const { points } = front.get();
      const known = named?.points.length === points.length && points.every((p, i) => named!.points[i]!.x === p.x);
      if (!named || !known)
        named = {
          points,
          names: pointNames(client.entities(), points, (token) =>
            (words ??= gameWords(readGameFile, "dod")).word(token),
          ),
        };
      return named.names;
    },
    reset() {
      store.update(initialState);
      front.update(initialFront);
      named = undefined;
    },
    frames: booted.frames,
    command: (text) => engine.Cmd_ExecuteString(text),
    hooked: hooks.hooked,
    image: pictures.image,
    model: pictures.model,
    hud: pictures.hud,
  };
}
