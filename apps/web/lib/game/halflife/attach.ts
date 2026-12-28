// Connects a running Half-Life to the suit's HUD (components/game/halflife): takes over the parts of the game's own HUD
// the page draws, and reads the server's messages into the state both GoldSrc games share and into the suit's own.
import type { Booted } from "../engine/boot";
import { hudTextReader } from "../engine/hudText";
import { playerSource } from "../engine/players";
import { hookUserMessages, type MessageListener } from "../engine/userMessages";
import { blobUrl, picturesFrom } from "../model/pictures";
import { parseAnnouncement } from "../match/announce";
import { adminListListener, type MatchLink } from "../match/attach";
import { type ChatContext, readTextMsg, textMsgLine } from "../match/chat";
import { gameWords, type Lexicon } from "../match/lexicon";
import { decode, MessageReader, type MessageName } from "../match/messages";
import { takeRotation } from "../match/rotation";
import { initialState, withAnnouncement, withChat } from "../match/state";
import { MatchStore, Store } from "../match/store";
import { inAmber } from "./amber";
import { followCannon } from "./cannon";
import { suitClient, type SuitClient } from "./client";
import { decodeSuit, type SuitMessage } from "./messages";
import { applySuit, chatDraft, initialSuit, sideOf, type Suit, withDeath, withNumbers, withSides } from "./state";

/** The match as the suit's HUD sees it; its pictures come from the game files the engine has. */
export type SuitLink = Pick<
  MatchLink,
  "store" | "players" | "frames" | "command" | "hooked" | "image" | "model" | "hud"
> & {
  suit: Store<Suit>;
  /** Reads the client's own numbers into the suit: the open weapon list, the time left, who is watched, the cannon. */
  look(): void;
  /** Forgets the match, as the server changes map. */
  reset(): void;
};

/** The messages both games send alike. */
const SHARED = ["Health", "Battery", "AmmoX", "ScoreInfo", "ShowMenu", "StatusText", "StatusValue"] as const;
type Shared = (typeof SHARED)[number] & MessageName;

/** Those the page shows and the game shouldn't: its own menu would sit on ours, and it has no use for our plugins' numbers. */
export function replacedBySuit(store: MatchStore, name: Shared): boolean {
  if (name === "ShowMenu") return store.get().menu !== null || store.get().pendingMenu !== "";
  return name === "StatusText" || name === "StatusValue";
}

type Heard = {
  store: MatchStore;
  suit: Store<Suit>;
  chat: ChatContext;
  rotate: (map: string) => void;
  /** A plugin's HUD text by the name its message gives; undefined for the game's own. */
  hudText: (bytes: Uint8Array) => string | undefined;
  now?: () => number;
};

/** What each message does. Apart from the engine, so a test can send it messages. */
export function suitListeners({ store, suit, chat, rotate, hudText, now = Date.now }: Heard) {
  const listeners: Record<string, MessageListener> = {};
  const sides = (players: readonly number[] = []) => store.update((s) => withSides(s, suit.get(), players));
  const hear = (message: SuitMessage) => suit.update((s) => applySuit(s, message, now()));

  for (const name of Object.keys(decodeSuit) as (keyof typeof decodeSuit)[]) {
    listeners[name] = (bytes) => {
      hear({ name, data: decodeSuit[name](new MessageReader(bytes)) } as SuitMessage);
      return true;
    };
  }
  for (const name of SHARED) {
    const own = listeners[name];
    listeners[name] = (bytes) => {
      const data = decode[name](new MessageReader(bytes));
      store.dispatch({ name, data } as Parameters<MatchStore["dispatch"]>[0], now());
      own?.(bytes);
      if (name === "ScoreInfo") sides([(data as ReturnType<typeof decode.ScoreInfo>).player]);
      return !replacedBySuit(store, name);
    };
  }
  for (const name of ["TeamNames", "TeamInfo"] as const) {
    const own = listeners[name]!;
    listeners[name] = (bytes) => {
      own(bytes);
      sides();
      return true;
    };
  }
  listeners.DeathMsg = (bytes) => {
    const death = decodeSuit.DeathMsg(new MessageReader(bytes));
    store.update((s) => withDeath(s, death, now()));
    return true;
  };
  listeners.SayText = (bytes) => {
    const said = chatDraft(decodeSuit.SayText(new MessageReader(bytes)), chat.nameOf, chat.teamOf);
    if (said) store.update((s) => withChat(s, said, now()));
    return false;
  };
  const adminLists = adminListListener(store);
  listeners.TextMsg = (bytes) => {
    const message = readTextMsg(bytes);
    if (!takeRotation(store, message, rotate) || !adminLists(message)) return false;
    const line = textMsgLine(message, chat);
    if (line) store.update((s) => withChat(s, line, now()));
    return !line;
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

/** The client's numbers and the cannon's wait, read into the suit; the sides follow the game's mode, which one of them is. */
export function lookAt(
  client: Pick<SuitClient, "read" | "cannonWait">,
  store: MatchStore,
  suit: Store<Suit>,
  cannon: ReturnType<typeof followCannon>,
  now = Date.now(),
): void {
  const { teamplay } = suit.get().numbers;
  suit.update((s) => {
    const next = withNumbers(s, client.read());
    const wait = next.reload > 0 ? cannon(client.cannonWait(), next.reload, now) : null;
    return wait === next.cannon ? next : { ...next, cannon: wait };
  });
  if (suit.get().numbers.teamplay !== teamplay) store.update((s) => withSides(s, suit.get()));
}

/** Undefined when the client isn't our build: Half-Life then keeps its own HUD. */
export function attachSuit(booted: Booted, rotate: (map: string) => void): SuitLink | undefined {
  const { runtime, engine } = booted;
  const client = runtime && suitClient(runtime);
  if (!client) return undefined;
  const store = new MatchStore();
  const suit = new Store(initialSuit());
  const players = playerSource(runtime);

  const readGameFile = (path: string) => engine.em!.FS.readFile(`/rodir/${path}`) as Uint8Array;
  let lexicon: Lexicon | undefined;
  const listeners = suitListeners({
    store,
    suit,
    rotate,
    chat: {
      words: { word: (token) => (lexicon ??= gameWords(readGameFile, "valve")).word(token) },
      nameOf: (index) => players?.read().find((p) => p.index === index)?.name,
      teamOf: (index) => sideOf(suit.get(), index),
    },
    hudText: (() => {
      const read = hudTextReader(runtime);
      return (bytes: Uint8Array) => read(bytes)?.text;
    })(),
  });
  const hooks = hookUserMessages(runtime, listeners, (error) => console.warn("[game] HUD message:", error));
  client.take();
  const cannon = followCannon();
  const look = () => lookAt(client, store, suit, cannon);
  look();
  const read = async (path: string) => readGameFile(path);
  const pictures = picturesFrom(read, blobUrl, "valve");
  const amber = picturesFrom(read, (picture) => blobUrl(inAmber(picture)), "valve");
  return {
    store,
    suit,
    players,
    look,
    reset() {
      store.update(initialState);
      suit.update(initialSuit);
    },
    frames: booted.frames,
    command: (text) => engine.Cmd_ExecuteString(text),
    hooked: hooks.hooked,
    image: pictures.image,
    model: pictures.model,
    hud: amber.hud,
  };
}
