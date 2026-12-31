import { describe, expect, it } from "vitest";
import { memoryStorage, openProfileBook } from "../../../../web/lib/game/setup/profileBook";
import { newDraft } from "../../../../web/lib/game/setup/profileDraft";
import { MAX_PROFILES } from "../../../../web/lib/game/setup/profiles";
import { defaultSetup, withProfile } from "../../../../web/lib/game/setup/setup";
import { startSetup as startEt } from "../../../../web/lib/et/setup";
import { isCharacter } from "../../../../web/lib/openarena/characters";
import { startSetup } from "../../../../web/lib/quake3/setup";
import { forgetOwn, keepSettings, makeProfile, openSettings } from "./profileSettings";

const PICTURE = "data:image/png;base64,iVBORw0KGgo=";

/** Quake III Arena's settings before anyone changed them. */
const quake3 = (name: string) => ({ ...startSetup(), name });
/** And Enemy Territory's. */
const et = (name: string) => ({ ...startEt(), name });
/** And OpenArena's, whose character comes by chance. */
const openarena = (name: string) => expect.objectContaining({ name, fieldOfView: 90, sensitivity: 5 });

const openBook = () => openProfileBook({ local: memoryStorage(), session: memoryStorage(), server: "client" });

describe("a profile's settings window", () => {
  it("opens a new profile in its settings window, so it's set up before it plays", () => {
    const book = openBook();
    const opened = makeProfile(book, memoryStorage(), { ...newDraft([]), name: "  Ana ", ask: true }, undefined);
    const [made] = book.list();
    expect(opened).toEqual({
      id: made!.id,
      setup: defaultSetup("Ana"),
      picture: null,
      quake3: quake3("Ana"),
      et: et("Ana"),
      openarena: openarena("Ana"),
    });
    expect(made!.password).toEqual({ kind: "ask" });
  });

  it("opens a copy with the settings and spray picture it copied", () => {
    const book = openBook();
    const tuned = { ...withProfile(defaultSetup("Dad"), "best"), spray: { kind: "picture" as const } };
    const dad = book.add({ name: "Dad", avatar: { kind: "initials", colour: "sand" }, password: { kind: "none" } })!;
    book.save(dad.id, { setup: tuned }, PICTURE);
    const opened = makeProfile(book, memoryStorage(), { ...newDraft(book.list()), name: "Twin", copy: true }, dad);
    expect(opened).toMatchObject({ setup: { ...tuned, name: "Twin" }, picture: PICTURE });
    expect(opened!.id).not.toBe(dad.id);
  });

  it("keeps every game's settings on Done, copies them to a copy, and forgets them with the profile", () => {
    const book = openBook();
    const local = memoryStorage();
    const dad = makeProfile(book, local, { ...newDraft([]), name: "Dad" }, undefined)!;
    keepSettings(book, local, {
      ...dad,
      setup: withProfile(dad.setup, "best"),
      quake3: { ...dad.quake3, fieldOfView: 110 },
      et: { ...dad.et, fieldOfView: 105 },
      openarena: { ...dad.openarena, fieldOfView: 120, character: "merman" },
    });
    expect(openSettings(book, local, dad.id)).toMatchObject({
      setup: withProfile(defaultSetup("Dad"), "best"),
      quake3: { fieldOfView: 110 },
      et: { fieldOfView: 105 },
      openarena: { fieldOfView: 120, character: "merman" },
    });
    const draft = { ...newDraft(book.list()), name: "Twin" };
    const twin = makeProfile(book, local, { ...draft, copy: true }, book.list()[0]);
    expect(twin?.quake3).toEqual({ ...quake3("Twin"), fieldOfView: 110 });
    expect(twin?.et).toEqual({ ...et("Twin"), fieldOfView: 105 });
    expect(twin?.openarena).toMatchObject({ name: "Twin", fieldOfView: 120, character: "merman" });
    const kid = makeProfile(book, local, { ...draft, name: "Kid" }, book.list()[0]);
    expect(kid?.quake3).toEqual(quake3("Kid"));
    expect(kid?.et).toEqual(et("Kid"));
    expect(kid?.openarena).toEqual(openarena("Kid"));
    expect(isCharacter(kid?.openarena.character)).toBe(true);
    forgetOwn(local, dad.id);
    expect(openSettings(book, local, dad.id)).toMatchObject({
      quake3: quake3("Dad"),
      et: et("Dad"),
      openarena: openarena("Dad"),
    });
  });

  it("starts from the defaults when the draft doesn't ask to copy", () => {
    const book = openBook();
    const dad = book.add({ name: "Dad", avatar: { kind: "initials", colour: "sand" }, password: { kind: "none" } })!;
    book.save(dad.id, { setup: withProfile(defaultSetup("Dad"), "best") });
    expect(makeProfile(book, memoryStorage(), { ...newDraft(book.list()), name: "Kid" }, dad)?.setup).toEqual(
      defaultSetup("Kid"),
    );
  });

  it("opens nothing when the profile can't be kept", () => {
    const book = openBook();
    for (let i = 0; i < MAX_PROFILES; i++)
      book.add({ name: `Player ${i}`, avatar: { kind: "initials", colour: "sand" }, password: { kind: "none" } });
    expect(
      makeProfile(book, memoryStorage(), { ...newDraft(book.list()), name: "One more" }, undefined),
    ).toBeUndefined();
  });

  it("opens a kept profile as it is, and nothing for one that's gone", () => {
    const book = openBook();
    const ana = book.add({ name: "Ana", avatar: { kind: "initials", colour: "sand" }, password: { kind: "none" } })!;
    expect(openSettings(book, memoryStorage(), ana.id)).toEqual({
      id: ana.id,
      setup: defaultSetup("Ana"),
      picture: null,
      quake3: quake3("Ana"),
      et: et("Ana"),
      openarena: openarena("Ana"),
    });
    expect(openSettings(book, memoryStorage(), "gone")).toBeUndefined();
  });
});
