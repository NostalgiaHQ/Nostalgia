import { describe, expect, it, vi } from "vitest";
import { PLAIN, zip } from "../../shared/packFixture";
import { openBriefing, readBriefing } from "./briefing";
import { brass, openMapPictures, toned } from "./mapPicture";
import { openPacks, packOf } from "./packs";
import { tokens } from "./script";
import { openVoiceLists, readVoiceList, sayingOf } from "./voiceList";

const bytes = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));

describe("files out of the player's packs", () => {
  it("come from the last pack that has them, in any letters", async () => {
    const packs = openPacks([
      zip({ "scripts/a.txt": bytes("old"), "scripts/b.txt": bytes("only here") }),
      zip({ "Scripts/A.txt": bytes("new") }, true),
    ]);
    expect(await packs.text("scripts/a.txt")).toBe("new");
    expect(await packs.text("SCRIPTS/B.TXT")).toBe("only here");
    expect(await packs.text("scripts/c.txt")).toBeNull();
  });

  it("are read out of bytes the page holds, in the game's old letters", async () => {
    const pack = packOf(zip({ "a.txt": bytes("K\u00f6ln") }).bytes);
    expect(await openPacks([pack]).text("a.txt")).toBe("Köln");
  });

  it("may be as large as a map's picture, and no larger", async () => {
    const packs = openPacks([zip({ "map.tga": new Uint8Array(4_194_348), "film.tga": new Uint8Array(5_000_000) })]);
    expect((await packs.read("map.tga"))!.length).toBe(4_194_348);
    expect(await packs.read("film.tga")).toBeNull();
  });

  it("are missing where a pack is broken", async () => {
    const broken = packOf(new Uint8Array(40));
    expect(await openPacks([broken, zip({ "a.txt": bytes("here") })]).text("a.txt")).toBe("here");
  });
});

describe("the game's scripts", () => {
  it("are words, with quoted parts as one, and without comments", () => {
    expect(tokens('one "two words" // no\n/* nor\nthis */ three "" ')).toEqual(["one", "two words", "\n", "three", ""]);
  });
});

describe("the voice lists", () => {
  const script = `english // the voice
FindMedic
{
  sound/a.wav "Medic, ^1please!" icon
  sound/b.wav "Over here!"
}
Empty
{
}
Cut
{
  sound/c.wav "Half`;

  it("give each call its sayings", () => {
    const list = readVoiceList(script);
    expect([...list]).toEqual([["findmedic", ["Medic, please!", "Over here!"]]]);
  });

  it("say the one the caller picked, or one by the server's dice", () => {
    const list = readVoiceList(script);
    expect([0, 0.49, 0.5, 1].map((random) => sayingOf(list, "FindMedic", random, -1))).toEqual([
      "Medic, please!",
      "Medic, please!",
      "Over here!",
      "Over here!",
    ]);
    expect(sayingOf(list, "FindMedic", 0, 1)).toBe("Over here!");
    expect(sayingOf(list, "FindMedic", 0, 9)).toBe("Medic, please!");
    expect(sayingOf(list, "Nothing", 0, 0)).toBeNull();
  });

  it("are both there, or neither", async () => {
    const axis = { "scripts/wm_axis_chat.voice": bytes(script) };
    expect(await openVoiceLists(openPacks([zip(axis)]))).toBeNull();
    const both = zip({ ...axis, "scripts/wm_allies_chat.voice": bytes(script) });
    expect((await openVoiceLists(openPacks([both])))!.allies.size).toBe(1);
  });
});

describe("the texts of a map", () => {
  const script = `wm_mapdescription allied "Take the gate.*Then the yard."
wm_mapdescription axis "Hold the gate."
wm_mapdescription neutral "A gate."
wm_objective_allied_desc 2 "Secondary:*The yard."
wm_objective_allied_desc 1 "Primary:*The gate."
wm_objective_axis_desc 1 "Primary:*Hold it."
wm_objective_axis_desc 99 "Too many"
wm_other 1 "x"`;

  it("are read for both sides and for who watches", () => {
    expect(readBriefing(script)).toEqual({
      task: { allies: "Take the gate. Then the yard.", axis: "Hold the gate.", watch: "A gate." },
      objectives: [
        { axis: ["Primary:", "Hold it."], allies: ["Primary:", "The gate."] },
        { axis: [], allies: ["Secondary:", "The yard."] },
      ],
    });
  });

  it("are asked for by a map's name only", async () => {
    const packs = openPacks([zip({ "maps/town.objdata": bytes(script) })]);
    expect((await openBriefing(packs, "town"))!.objectives).toHaveLength(2);
    expect(await openBriefing(packs, "other")).toBeNull();
    expect(await openBriefing(packs, "../town")).toBeNull();
  });
});

describe("the map's picture", () => {
  it("is in brass from its darkest to its lightest, whatever its own were", () => {
    expect(brass(0)).toEqual([16, 12, 7]);
    expect(brass(255)).toEqual([240, 224, 188]);
    expect(brass(-5)).toEqual(brass(0));
    const pixels = new Uint8ClampedArray([100, 100, 100, 255, 120, 120, 120, 0]);
    const made = toned({ width: 2, height: 1, pixels }).pixels;
    expect([...made]).toEqual([...brass(0), 255, ...brass(255), 255]);
  });

  it("keeps a little of its own colour", () => {
    const pixels = new Uint8ClampedArray([0, 0, 255, 255, 28, 28, 28, 255]);
    const [red, , blue] = toned({ width: 2, height: 1, pixels }).pixels;
    // As light as the grey one beside it, and yet bluer.
    expect(blue! - red!).toBeGreaterThan(20);
  });

  it("is made once for each floor, and only out of the game's own folder for them", async () => {
    const packs = openPacks([zip({ "levelshots/town_cc.tga": PLAIN })]);
    const show = vi.fn(async () => "blob:town");
    const pictures = openMapPictures(packs, { show, drop: () => {} });
    expect(await pictures.floors(["levelshots/town_cc", "levelshots/town_cc", "levelshots/none"])).toEqual([
      "blob:town",
      "blob:town",
      null,
    ]);
    expect(await pictures.floors(["levelshots/town_cc"])).toEqual(["blob:town"]);
    expect(show).toHaveBeenCalledTimes(1);
    expect(await pictures.floors(["maps/town", "levelshots/../x"])).toEqual([null, null]);
  });

  it("is given back when the map changes, but for a floor both maps have", async () => {
    const packs = openPacks([
      zip({ "levelshots/town_cc.tga": PLAIN, "levelshots/both_cc.tga": PLAIN, "levelshots/gate_cc.tga": PLAIN }),
    ]);
    let made = 0;
    const show = vi.fn(async () => `blob:${++made}`);
    const drop = vi.fn();
    const pictures = openMapPictures(packs, { show, drop });
    const [town, both] = await pictures.floors(["levelshots/town_cc", "levelshots/both_cc"]);
    expect(drop).not.toHaveBeenCalled();
    expect((await pictures.floors(["levelshots/both_cc", "levelshots/gate_cc"]))[0]).toBe(both);
    expect(drop.mock.calls).toEqual([[town]]);
    // The town again: its picture is made anew.
    expect((await pictures.floors(["levelshots/town_cc"]))[0]).not.toBe(town);
    expect(drop).toHaveBeenCalledTimes(3);
  });
});
