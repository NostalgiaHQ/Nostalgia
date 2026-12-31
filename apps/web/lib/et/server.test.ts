import { describe, expect, it } from "vitest";
import { loadServer } from "./server";

const SERVER = { game: "et", mode: "etobj", name: "Beach", map: "oasis", players: 3, slots: 20, port: 27960 };
const answer = (body: unknown) => async () => new Response(JSON.stringify(body));

describe("the server of an Enemy Territory page", () => {
  it("is read, open to all unless it says otherwise", async () => {
    expect(await loadServer(answer(SERVER))).toEqual({ kind: "ready", server: { ...SERVER, locked: false } });
    expect(await loadServer(answer({ ...SERVER, locked: true }))).toMatchObject({ server: { locked: true } });
  });

  it("is none of another game's", async () => {
    expect((await loadServer(answer({ ...SERVER, game: "quake3", mode: "ffa" }))).kind).toBe("offline");
  });
});
