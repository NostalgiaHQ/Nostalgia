import { expect, it, vi } from "vitest";
import { inviteLink } from "../place";
import { loadServer } from "@/lib/quake3/server";
import { loadServer as loadEt } from "@/lib/et/server";
import { directPlace, hostGet, loadPlace } from "./join";

const address = "85.12.34.56:27960";
const pins = ["a".repeat(64), "b".repeat(64)];
const live = { game: "quake3", mode: "q3tdm", name: "Arena", map: "q3dm7", players: 3, slots: 8, port: 27960 };
const entry = {
  id: "one",
  address,
  country: "LT",
  name: "Arena",
  map: "q3dm7",
  players: 3,
  bots: 0,
  slots: 8,
  game: "quake3",
  mode: "q3tdm",
  edition: "demo",
  version: "1",
  since: 1,
  checkedAt: 1,
  servicePort: 27023,
  fingerprints: pins,
};
const list = (...servers: object[]) => vi.fn(async () => Response.json({ servers, generatedAt: 1 }));
const search = (server = address) =>
  new URL(inviteLink("https://nostalgia-games-server.download/play/quake3/", server)).search;

it("finds an invite's server on the list of every game, and asks its host over the direct connection", async () => {
  const get = list({ ...entry, address: "85.12.34.56:27015", game: "cs16", mode: "zombie", edition: undefined }, entry);
  const place = await directPlace("quake3", search(), get);
  expect(get).toHaveBeenCalledWith("/api/servers?games=all", expect.anything());
  expect(place).toMatchObject({ address, fingerprints: pins, base: "https://85.12.34.56:27023/servers/27960/" });

  const host = vi.fn(async () => Response.json(live));
  expect(await loadPlace(loadServer, host, place!)).toMatchObject({
    kind: "ready",
    server: { mode: "q3tdm", players: 3 },
  });
  expect(host).toHaveBeenCalledWith(`${place!.base}server.json`, expect.anything());
  await hostGet(host, place!)("files/pak0.pk3?v=1&at=0");
  expect(host).toHaveBeenLastCalledWith(`${place!.base}files/pak0.pk3?v=1&at=0`, expect.anything());
});

it("takes no other game's server, none the list doesn't have, and none without web play", async () => {
  expect(await directPlace("quake3", search(), list({ ...entry, game: "cs16", mode: "classic" }))).toBeUndefined();
  expect(await directPlace("quake3", search("1.2.3.4:27960"), list(entry))).toBeUndefined();
  expect(await directPlace("quake3", search("evil.test:27960"), list(entry))).toBeUndefined();
  expect(await directPlace("quake3", search(), list({ ...entry, fingerprints: undefined }))).toBeUndefined();
  expect(await directPlace("quake3", search(), async () => new Response(null, { status: 500 }))).toBeUndefined();
});

it("tells a player, not a host, why a server can't be joined", async () => {
  const place = { base: "https://85.12.34.56:27023/servers/27960/", port: 27960 };
  const offline = async (get: () => Promise<Response>) => {
    const load = await loadPlace(loadServer, get, place);
    return load.kind === "offline" ? load.message : load.kind;
  };
  expect(await offline(() => Promise.reject(Error()))).toMatch(/didn't answer\. Try again/);
  expect(await offline(async () => Response.json({ ...live, port: 27961 }))).toMatch(/unexpected reply/);
  expect(await offline(async () => new Response(null, { status: 404 }))).toMatch(/404/);
});

it("finds each game's own server alone, and reads what its host says in the game's own words", async () => {
  const beach = { ...entry, game: "et", mode: "etobj", edition: undefined, name: "Beach", map: "oasis" };
  expect(await directPlace("quake3", search(), list(beach))).toBeUndefined();
  const place = await directPlace("et", search(), list(beach));
  expect(place).toMatchObject({ address, entry: { game: "et", mode: "etobj" } });
  const said = { game: "et", mode: "etobj", name: "Beach", map: "oasis", players: 3, slots: 20, port: 27960 };
  expect(await loadPlace(loadEt, async () => Response.json(said), place!)).toMatchObject({
    kind: "ready",
    server: { map: "oasis", locked: false },
  });
  expect(await loadPlace(loadEt, async () => Response.json(live), place!)).toMatchObject({ kind: "offline" });
});
