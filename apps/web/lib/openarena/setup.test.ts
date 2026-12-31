import { describe, expect, it } from "vitest";
import { CHARACTERS, characterOf, FACE_COLUMNS } from "./characters";
import { characterCommands } from "./game";
import { MAP_PACKS, mapTitle } from "./maps";
import { loadServer, placeIn } from "./server";
import { keepSetup, readSetup, SETUP_KEY, startSetup } from "./setup";

const kept = (value: unknown) => ({ getItem: (key: string) => (key === SETUP_KEY ? JSON.stringify(value) : null) });

describe("the characters", () => {
  it("each have a face and a name of their own", () => {
    expect(CHARACTERS).toHaveLength(14);
    for (const key of ["id", "name", "face", "colour"] as const)
      expect(new Set(CHARACTERS.map((one) => one[key])).size).toBe(CHARACTERS.length);
    for (const { face } of CHARACTERS) expect(face).toBeLessThan(FACE_COLUMNS);
  });

  it("are who the player is with teams and without", () => {
    expect(characterCommands({ character: "liz" })).toEqual([
      "set model liz",
      "set headmodel liz",
      "set team_model liz",
      "set team_headmodel liz",
    ]);
  });
});

describe("the setup", () => {
  it("starts a new player as any of the characters", () => {
    expect(startSetup(() => 0).character).toBe("liz");
    expect(startSetup(() => 0.999).character).toBe("tony");
  });

  it("is kept, and takes no character the game lacks", () => {
    let text = "";
    const setup = { ...startSetup(() => 0), character: "neko", fieldOfView: 107, sensitivity: 3.4 };
    keepSetup({ setItem: (_key, value) => void (text = value) }, setup);
    expect(readSetup(kept(JSON.parse(text)))).toEqual(setup);
    const odd = readSetup(kept({ ...setup, character: 'liz;quit "', fieldOfView: 500 }), () => 0);
    expect(odd.character).toBe("liz");
    expect(odd.fieldOfView).toBe(130);
    expect(odd.name).toBe(setup.name);
    expect(characterOf("nobody").id).toBe("liz");
  });
});

describe("the maps", () => {
  it("are known by their own names and their packs", () => {
    expect(mapTitle("oa_shouse")).toBe("Strange House");
    expect(mapTitle("constructor")).toBe("constructor");
    expect(MAP_PACKS.mapOf({ name: "oa-3-map-pul1duel-oa.pk3" })).toBe("pul1duel-oa");
    for (const name of ["oa-1-common.pk3", "zz-nostalgia-openarena.pk3"]) expect(MAP_PACKS.mapOf({ name })).toBeNull();
  });
});

describe("the server", () => {
  const SERVER = { game: "openarena", mode: "oaffa", name: "A", map: "oa_dm1", players: 1, slots: 8, port: 27960 };
  const load = (body: object) => loadServer(async () => Response.json(body));

  it("says which map comes next, where it knows", async () => {
    expect(placeIn(await load({ ...SERVER, next: "oa_dm2" }))).toEqual({ map: "oa_dm1", next: "oa_dm2" });
    expect(placeIn(await load(SERVER))).toEqual({ map: "oa_dm1", next: null });
  });

  it("is refused with a map that is no file's name, or another game", async () => {
    expect((await load({ ...SERVER, map: 'x"; quit' })).kind).toBe("offline");
    expect((await load({ ...SERVER, game: "quake3" })).kind).toBe("offline");
    expect(placeIn(await load({}))).toBeNull();
  });
});
