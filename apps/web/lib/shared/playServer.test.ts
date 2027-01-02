import { describe, expect, it } from "vitest";
import * as z from "zod";
import { loadPlayServer } from "./playServer";

const Shape = z.object({ game: z.literal("et"), name: z.string() });
const WORDS = { unreachable: "no answer", stopped: "stopped" };
const answering =
  (body: unknown, status = 200) =>
  async () =>
    Response.json(body, { status });

describe("the server a page joins", () => {
  it("is read as its game's page needs it", async () => {
    const asked: string[] = [];
    const load = await loadPlayServer(Shape, async (url) => {
      asked.push(url);
      return Response.json({ game: "et", name: "Mongoose", more: 1 });
    });
    expect(load).toEqual({ kind: "ready", server: { game: "et", name: "Mongoose" } });
    expect(asked).toEqual(["server.json"]);
  });

  it("is missing, in the page's own words, when it stopped or doesn't answer", async () => {
    const gone = async () => Promise.reject(new TypeError("failed"));
    expect(await loadPlayServer(Shape, gone, WORDS)).toEqual({ kind: "offline", message: "no answer" });
    expect(await loadPlayServer(Shape, answering({}, 503), WORDS)).toEqual({ kind: "offline", message: "stopped" });
  });

  it("isn't another game's", async () => {
    for (const get of [answering({ game: "quake3", name: "Arena" }), answering({}, 404), async () => new Response("<")])
      expect((await loadPlayServer(Shape, get)).kind).toBe("offline");
  });
});
