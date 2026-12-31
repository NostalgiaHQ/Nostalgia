import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PLAIN, zip } from "../../shared/packFixture";
import { CS } from "./config";
import { openHud } from "./link";
import { HUD_NAMES, type HudNumbers } from "./numbers";
import { YOU } from "./preview/people";
import { matchOf } from "./preview/scene";
import { ZOOM } from "./radar";

vi.mock("../../shared/packFiles", async (real) => ({
  ...(await real<typeof import("../../shared/packFiles")>()),
  // A canvas makes it in the page.
  pictureUrl: async () => "blob:picture",
}));

const scene = matchOf({});
const valuesOf = (more: Partial<HudNumbers> = {}) =>
  Int32Array.from(HUD_NAMES, (name) => ({ ...scene.numbers!, ...more })[name]);

/** The HUD of a game in which one plays, and what it asked of the server. */
function open(sends = true) {
  const sent: string[] = [];
  const { hud, hooks } = openHud({
    run: () => {},
    send: (order) => sends && sent.push(order) > 0,
    engine: () => null,
  });
  hooks.onConfig(-1, "town");
  for (const [index, text] of scene.strings) hooks.onConfig(index, text);
  return { hud, hooks, sent };
}
const MAP = {
  name: "town",
  longName: "Town",
  gameType: 2,
  bounds: [0, 1000, 1000, 0],
  layers: [],
  pictures: ["levelshots/town_cc"],
  briefing: { axis: "", allies: "", neutral: "" },
  objectives: [],
  chargeTimes: { axis: [], allies: [] },
  weapons: [],
};

beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
afterEach(() => vi.useRealTimers());

describe("the HUD's link", () => {
  it("makes the parts out of what the engine's hooks tell", () => {
    const { hud, hooks } = open();
    expect(hud.parts.own.get()).toBeNull();
    const heard = vi.fn();
    hud.parts.own.subscribe(heard);
    hooks.onHud(valuesOf());
    expect(hud.parts.own.get()).toMatchObject({ health: 84, cls: "engineer" });
    expect(heard).toHaveBeenCalledTimes(1);
    hooks.onEvent("death", 9, 8, YOU, 0, "");
    expect(hud.parts.kills.get()).toHaveLength(1);
    hooks.onServerCommand('chat "^7Fox^7: ^2hello" 1 0');
    expect(hud.parts.talk.get()).toMatchObject([{ text: "hello" }]);
    hooks.onMap(JSON.stringify(MAP));
    expect(hud.parts.radar.get()!.picture).toMatchObject({ map: "town" });
    hooks.onMarks(new Int32Array([1, scene.time, 0, 0, 1, 2, 5, 6, 7, scene.time]));
    expect(hud.match.get().marks.requests).toHaveLength(1);
  });

  it("shows a map's name with the letters its own files have", async () => {
    const { hud, hooks } = open();
    const arena = Uint8Array.from('longname "W\u00fcrzburg Radar"', (letter) => letter.charCodeAt(0));
    hooks.onPacks!([zip({ "scripts/radar.arena": arena })]);
    hooks.onMap(JSON.stringify({ ...MAP, name: "radar", longName: "W\uFFFDrzburg Radar" }));
    await vi.waitFor(() => expect(hud.match.get().map!.title).toBe("Würzburg Radar"));
  });

  it("passes over what it can't read", () => {
    const { hud, hooks } = open();
    hooks.onHud(new Int32Array([9, 9]));
    hooks.onMarks(new Int32Array([9]));
    hooks.onServerCommand("something new");
    hooks.onMap("{");
    expect(hud.match.get()).toMatchObject({ numbers: null, map: null, talk: [] });
  });

  it("asks for the scores while they are open, every two seconds", () => {
    const { hud, hooks, sent } = open();
    hooks.onHud(valuesOf());
    sent.length = 0;
    hud.board(true);
    expect(sent).toEqual(["score", `sgstats ${YOU}`]);
    hooks.onHud(valuesOf());
    expect(sent).toHaveLength(2);
    vi.advanceTimersByTime(2000);
    hooks.onHud(valuesOf());
    expect(sent).toHaveLength(4);
    hud.board(false);
    vi.advanceTimersByTime(2000);
    hooks.onHud(valuesOf());
    expect(sent).toHaveLength(4);
  });

  it("asks where one starts on joining a side, and with each wait", () => {
    const { hooks, sent } = open();
    const starts = () => sent.filter((order) => order === "getspawnpt").length;
    hooks.onHud(valuesOf({ team: 3 }));
    expect(starts()).toBe(0);
    hooks.onHud(valuesOf());
    hooks.onHud(valuesOf());
    expect(starts()).toBe(1);
    hooks.onHud(valuesOf({ moveFlags: 16384 }));
    hooks.onHud(valuesOf({ moveFlags: 16384 }));
    expect(starts()).toBe(2);
    hooks.onHud(valuesOf());
    hooks.onHud(valuesOf({ team: 1 }));
    expect(starts()).toBe(3);
  });

  it("asks again when the engine could not send", () => {
    let sends = false;
    const sent: string[] = [];
    const { hooks } = openHud({ run: () => {}, send: (order) => sends && sent.push(order) > 0, engine: () => null });
    hooks.onHud(valuesOf());
    expect(sent).toEqual([]);
    sends = true;
    hooks.onHud(valuesOf());
    expect(sent).toEqual(["getspawnpt"]);
  });

  it("answers the question that is open, and else the vote, once", () => {
    const { hud, hooks, sent } = open();
    hooks.onHud(valuesOf());
    hooks.onConfig(CS.voteText, "nextmap");
    hooks.onConfig(CS.voteTime, String(scene.time));
    hooks.onServerCommand("invitation 1");
    sent.length = 0;
    hud.answer(true);
    expect(hud.match.get().voted).toBeNull();
    hud.answer(false);
    hud.answer(true);
    expect(sent).toEqual(["vote yes", "vote no"]);
    expect(hud.parts.ask.get()).toMatchObject({ said: "no" });
  });

  it("at the end asks where somebody hit once one's own is known", () => {
    const { hud, hooks, sent } = open();
    const over = valuesOf({ moveType: 5, gameState: 3 });
    hooks.onHud(over);
    sent.length = 0;
    hud.look(8);
    expect(sent).toEqual([]);
    hooks.onServerCommand("imws 1 2 3 4");
    hooks.onHud(over);
    expect(sent).toEqual(["sgstats 8", "imws 8"]);
    hooks.onServerCommand("imws 5 5 5 5");
    expect(hud.match.get().end.hits.get(8)).toMatchObject({ head: 5 });
    expect(hud.parts.end.get()!.person).toMatchObject({ client: 8 });
    // Asked for already.
    hud.look(8);
    expect(sent).toHaveLength(2);
    hooks.onHud(valuesOf());
    expect(hud.parts.end.get()).toBeNull();
  });

  it("does not wait for one's own hits for good", () => {
    const { hud, hooks, sent } = open();
    const over = valuesOf({ moveType: 5 });
    hooks.onHud(over);
    hud.look(8);
    vi.advanceTimersByTime(3000);
    hooks.onHud(over);
    expect(sent).toContain("imws 8");
  });

  it("makes the map's picture out of the packs, and takes it away with the map", async () => {
    vi.useRealTimers();
    const { hud, hooks } = open();
    hooks.onPacks!([zip({ "levelshots/town_cc.tga": PLAIN })]);
    hooks.onMap(JSON.stringify(MAP));
    await vi.waitFor(() => expect(hud.parts.floors.get()).toEqual(["blob:picture"]));
    hooks.onConfig(-1, "next");
    expect(hud.parts.floors.get()).toEqual([]);
  });

  it("holds how much the round map shows, and how wide one sees", () => {
    const { hud, hooks } = open();
    hooks.onHud(valuesOf());
    hud.zoom(true);
    expect(hud.parts.radar.get()!.zoom).toBeCloseTo(ZOOM.start * ZOOM.step);
    hud.view(105);
    expect(hud.parts.live.get().fov).toBe(105);
  });
});
