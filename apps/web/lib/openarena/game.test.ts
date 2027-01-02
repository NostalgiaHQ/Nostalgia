import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Transport } from "../game/transport/types";
import { CONFIG } from "../quake3/hud/servertext";
import type { EngineHooks, EngineStart } from "../quake3/engine";
import { PLACE_WAIT_MS, type SessionDeps } from "../quake3/session";
import { STATE } from "../shared/connection";
import type { Place } from "../shared/mapPacks";
import { openSession } from "./game";
import { type OpenArenaSetup, startSetup } from "./setup";

const BOX = { width: 1440, height: 900, ratio: 2 };
const LIST = {
  base: "baseoa",
  packs: ["oa-1-common", "oa-3-map-oa_dm1", "oa-3-map-oa_dm2", "oa-3-map-oa_dm3", "zz-code"].map((name) => ({
    name: `${name}.pk3`,
    size: 1,
    tag: "t",
  })),
};
const pack = (map: string) => `oa-3-map-${map}.pk3`;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function open(place: Place, over: Partial<SessionDeps<OpenArenaSetup>> = {}) {
  const transport: Transport = {
    ready: Promise.resolve(),
    send: () => {},
    onDatagram: () => {},
    onClose: () => {},
    close: () => {},
  };
  const engine: { hooks?: EngineHooks; start?: EngineStart; first?: string[] } = {};
  /** What the engine got after it started. */
  const added: string[] = [];
  const session = openSession({
    setup: { ...startSetup(() => 0), name: "Moth", character: "penguin" },
    adminKey: "k3y",
    box: BOX,
    transport,
    fetchEngine: async () => ({ start: async () => {}, code: {} as WebAssembly.Module }),
    listPacks: async () => LIST,
    loadPacks: async ({ packs }, install, { progress }) => {
      for (const one of packs) install(one, new Uint8Array(1));
      progress({ received: 1, total: 1, download: 1, name: null });
    },
    startEngine: async (_program, _size, start, hooks) => {
      Object.assign(engine, { hooks, start, first: [...start.files.keys()] });
      hooks.onStore?.((name) => void added.push(name));
    },
    place: async () => place,
    ...over,
  });
  const frame = () => {
    const commands: string[] = [];
    for (let next = engine.hooks!.nextCommand(); next; next = engine.hooks!.nextCommand()) commands.push(next);
    return commands;
  };
  const states = (...all: number[]) => all.forEach((state) => engine.hooks!.onState(state, 0));
  const play = async () => {
    await vi.advanceTimersByTimeAsync(0);
    const said = frame();
    states(STATE.connecting, STATE.loading, STATE.primed, STATE.active);
    return said;
  };
  /** The engine leaves the server over a map it has no file of. */
  const miss = async (map: string) => {
    states(STATE.disconnected);
    expect(frame()).toEqual(["com_errorMessage"]);
    engine.hooks!.line(`"com_errorMessage" is:"Couldn't load maps/${map}.bsp^7" default:"^7"`);
    await vi.advanceTimersByTimeAsync(0);
  };
  return { session, engine, added, frame, states, play, miss };
}

describe("a game of OpenArena", () => {
  it("starts with the packs of the server's map alone, as the player's character", async () => {
    const { engine, play } = open({ map: "oa_dm1", next: null });
    const said = await play();
    expect(engine.first).toEqual(["oa-1-common.pk3", pack("oa_dm1"), "zz-code.pk3"]);
    expect(engine.start?.settings).toContainEqual(["cg_leiEnhancement", "0"]);
    expect(said).toContain("set team_model penguin");
    expect(said.at(-1)).toMatch(/^connect /);
  });

  it("brings the next map's pack while this one plays", async () => {
    const { added, play } = open({ map: "oa_dm1", next: "oa_dm2" });
    await play();
    expect(added).toEqual([]);
    await vi.advanceTimersByTimeAsync(PLACE_WAIT_MS);
    expect(added).toEqual([pack("oa_dm2")]);
  });

  it("brings the pack of a map that players vote on", async () => {
    const { engine, added, play } = open({ map: "oa_dm1", next: null });
    await play();
    engine.hooks!.onConfig(CONFIG.vote, "Change map to: oa_dm3?");
    engine.hooks!.onConfig(CONFIG.voteEnds, "20000");
    await vi.advanceTimersByTimeAsync(0);
    expect(added).toEqual([pack("oa_dm3")]);
  });

  it("fetches the pack of a map it didn't know of, and joins again", async () => {
    const { session, added, frame, states, play, miss } = open({ map: "oa_dm1", next: null });
    await play();
    await miss("oa_dm2");
    expect(added).toEqual([pack("oa_dm2")]);
    expect(session.snapshot()).toMatchObject({ step: "map", played: true, files: { download: 1 } });
    const said = frame();
    expect(said[0]).toBe("vid_restart");
    expect(said.at(-1)).toMatch(/^connect /);
    // The engine is still disconnected until it reads that.
    states(STATE.disconnected, STATE.connecting, STATE.loading, STATE.active);
    expect(session.snapshot().step).toBe("playing");
    await miss("oa_dm3");
    expect(session.snapshot().step).toBe("map");
  });

  it("gives up on a map that is missing even with its pack, and on one without a pack", async () => {
    const twice = open({ map: "oa_dm1", next: null });
    await twice.play();
    await twice.miss("oa_dm2");
    twice.frame();
    twice.states(STATE.connecting, STATE.loading);
    await twice.miss("oa_dm2");
    expect(twice.session.snapshot().reason).toBe("Couldn't load maps/oa_dm2.bsp.");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const none = open({ map: "oa_dm1", next: null });
    await none.play();
    await none.miss("mine");
    expect(none.session.snapshot().reason).toMatch(/^This server is on mine/);
    error.mockRestore();
  });

  it("says when the server can't tell its map", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { session } = open({ map: "oa_dm1", next: null }, { place: async () => null });
    await vi.advanceTimersByTimeAsync(0);
    expect(session.snapshot().reason).toMatch(/which map/);
    error.mockRestore();
  });
});
