// Between the engine and the HUD: takes what the engine tells the page into the match's state, gives it out by its
// parts, and asks the server for what it tells only when asked (the scores, somebody's own numbers, one's starting place).
import { type PackFile, pictureUrl } from "../../shared/packFiles";
import { Store } from "../../shared/store";
import type { OpenHud } from "../session";
import { openQuestion } from "./asks";
import type { Side } from "./classes";
import { endView } from "./end";
import { readLine } from "./lines";
import { liveView } from "./live";
import { readMap } from "./map";
import { type MapPictures, openMapPictures } from "./mapPicture";
import { openMaps } from "./maps";
import { restoreMap } from "./mapTexts";
import { readMarks } from "./marks";
import {
  initialMatch,
  type Match,
  ownSide,
  selfOf,
  withAnswer,
  withConfig,
  withEvent,
  withHitsAsked,
  withHud,
  withLine,
  withMap,
  withMaps,
  withMarks,
  withVoices,
} from "./match";
import { isOver, isWaiting, readHud } from "./numbers";
import { hitsOrder, SCORES, START_NOW, statisticsOrder, voteOrder } from "./orders";
import { orderQueue } from "./orderQueue";
import { openPacks, type PackReader } from "./packs";
import { type Parts, partsOf, steady } from "./parts";
import { radarView, ZOOM, zoomed } from "./radar";
import { both, derived, type Source } from "./source";
import type { EndView, Live, RadarView } from "./view";
import { openVoiceLists } from "./voiceList";

/** Every part of the HUD and the menus that is made out of the match alone, or with what the page holds beside it. */
export interface HudParts extends Parts {
  /** Another with every picture: read it and write to an element or a canvas, never through React. */
  live: Source<Live>;
  /** Another with each snapshot, twenty times a second. radarFrame() makes a picture of it and `live`. */
  radar: Source<RadarView | null>;
  end: Source<EndView | null>;
  /** Addresses of the map's pictures by PictureView.floor; empty, or null in it: there is none (or not in a moment). */
  floors: Source<readonly (string | null)[]>;
}

/** What the drawings of the HUD and of the menus work with: a match (openHud), or a moment of one (preview/hud.ts). */
export interface Hud {
  parts: HudParts;
  /** The whole match, for views that need more than it: joinView, voiceView, teamView (useView in useSource.ts). */
  match: Source<Match>;
  /** Orders for the server (orders.ts, and the `orders` of a view), in their order. */
  send(orders: readonly string[]): void;
  /** Yes or no to what parts.ask shows. */
  answer(yes: boolean): void;
  /** The scores are open: they are kept fresh. */
  board(open: boolean): void;
  /** At the end: whose numbers show; null: one's own. */
  look(client: number | null): void;
  /** The round map shows less, or more. */
  zoom(closer: boolean): void;
  /** How wide the player has set the view, in degrees. */
  view(fov: number): void;
}

/** What the page holds beside the match. */
export interface Beside {
  zoom: Store<number>;
  person: Store<number | null>;
  fov: Store<number>;
  floors: Source<readonly (string | null)[]>;
}
export const beside = (floors: Source<readonly (string | null)[]>): Beside => ({
  zoom: new Store<number>(ZOOM.start),
  person: new Store<number | null>(null),
  fov: new Store<number>(90),
  floors,
});
export function hudParts(match: Source<Match>, { zoom, person, fov, floors }: Beside): HudParts {
  const still = steady(match);
  return {
    ...partsOf(match, still),
    live: derived(both(match, fov), ([state, wide]) => liveView(state, wide)),
    radar: derived(both(still, zoom), ([state, much]) => radarView(state, much)),
    end: derived(both(still, person), ([state, client]) => endView(state, client)),
    floors,
  };
}

/** How often the scores are asked for while they show. The server gives them to a player every second at most. */
const SCORES_MS = 2000;
/** At the end the game asks for the player's own hits first, and an answer doesn't say whose it is: others' wait so long. */
const OWN_HITS_MS = 3000;

/** The page's HUD for a session (session.ts). */
export const openHud: OpenHud<Hud> = (game) => {
  const match = new Store(initialMatch());
  const floors = new Store<readonly (string | null)[]>([]);
  const held = beside(floors);
  const orders = orderQueue(game.send);
  let files: PackReader | null = null;
  let pictures: MapPictures | null = null;
  let open = false;
  let asked = -Infinity;
  /** Whose starting place is known: the side, and the start it was asked before. */
  let startOf: { side: Side | null; waits: boolean } = { side: null, waits: false };
  let overSince: number | null = null;
  /** Whose hits are still to be asked for, and whose were. */
  let looks: number[] = [];
  const looked = new Set<number>();

  async function showMap(): Promise<void> {
    const { map } = match.get();
    if (!map || !pictures) return floors.update(() => []);
    const made = await pictures.floors(map.pictures);
    // The next map may have come meanwhile.
    if (match.get().map === map) floors.update(() => made);
  }

  /** What is in the player's packs of the map. */
  async function ofPacks(json: string): Promise<void> {
    const { map } = match.get();
    const whole = map && files && (await restoreMap(json, map.name, files));
    if (whole && match.get().map === map) match.update((state) => withMap(state, readMap(whole)));
    await showMap();
  }

  function askScores(state: Match, now: number): void {
    const over = state.numbers !== null && isOver(state.numbers);
    if ((!open && !over) || now - asked < SCORES_MS || !game.send(SCORES)) return;
    asked = now;
    if (ownSide(state)) game.send(statisticsOrder(selfOf(state)));
  }

  /** The server tells one's starting place when it is asked: on joining a side, and with each wait for the next start. */
  function askStart(state: Match): void {
    const side = ownSide(state);
    const waits = state.numbers !== null && isWaiting(state.numbers);
    const again = side !== null && (side !== startOf.side || (waits && !startOf.waits));
    if (again && !game.send(START_NOW)) return;
    startOf = { side, waits };
  }

  function askLooks(state: Match, now: number): void {
    const over = state.numbers !== null && isOver(state.numbers);
    if (!over) {
      overSince = null;
      looks = [];
      looked.clear();
      if (held.person.get() !== null) held.person.update(() => null);
      return;
    }
    overSince ??= now;
    const [client] = looks;
    if (client === undefined || (!state.end.hits.has(selfOf(state)) && now - overSince < OWN_HITS_MS)) return;
    if (!game.send(statisticsOrder(client)) || !game.send(hitsOrder(client))) return;
    looks.shift();
    match.update((before) => withHitsAsked(before, client));
  }

  const hud: Hud = {
    parts: hudParts(match, held),
    match,
    send: orders.add,
    answer(yes) {
      const state = match.get();
      const question = openQuestion(state);
      if (!question && state.voted) return;
      orders.add([voteOrder(yes)]);
      match.update((before) => withAnswer(before, question?.key ?? null, yes));
    },
    board(next) {
      open = next;
      if (open) askScores(match.get(), Date.now());
    },
    look(client) {
      held.person.update(() => client);
      if (client === null || client === selfOf(match.get()) || looked.has(client)) return;
      looked.add(client);
      looks.push(client);
      askLooks(match.get(), Date.now());
    },
    zoom: (closer) => held.zoom.update((zoom) => zoomed(zoom, closer)),
    view: (fov) => held.fov.update(() => fov),
  };

  return {
    hud,
    hooks: {
      onHud(values) {
        const numbers = readHud(values);
        if (!numbers) return;
        match.update((state) => withHud(state, numbers));
        const now = Date.now();
        askScores(match.get(), now);
        askStart(match.get());
        askLooks(match.get(), now);
      },
      onMarks(values) {
        const marks = readMarks(values);
        if (marks) match.update((state) => withMarks(state, marks));
      },
      onEvent: (kind, a, b, c, d, text) => match.update((state) => withEvent(state, kind, a, b, c, d, text)),
      onConfig(index, text) {
        if (index < 0) {
          orders.clear();
          startOf = { side: null, waits: false };
          floors.update(() => []);
        }
        match.update((state) => withConfig(state, index, text));
      },
      onServerCommand(text) {
        const line = readLine(text);
        if (line) match.update((state) => withLine(state, line));
      },
      onMap(json) {
        match.update((state) => withMap(state, readMap(json)));
        void ofPacks(json);
      },
      onPacks(packs: readonly PackFile[]) {
        const opened = openPacks(packs);
        files = opened;
        pictures = openMapPictures(opened, { show: pictureUrl, drop: (address) => URL.revokeObjectURL(address) });
        void showMap();
        void openVoiceLists(opened).then((voices) => {
          if (voices) match.update((state) => withVoices(state, voices));
        });
        void openMaps(opened).then((maps) => match.update((state) => withMaps(state, maps)));
      },
    },
  };
};
