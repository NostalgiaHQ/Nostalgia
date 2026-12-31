// The server app and the registry together, over real loopback TCP: the app's game port answers the Worker's probe, and the app's registration goes through the Worker's API to its SQL, and back out on the list.
import http from "node:http";
import net, { type AddressInfo } from "node:net";
import { Duplex } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import {
  DOD_MODES,
  ET_MODES,
  GAME_MODES,
  GameServerList,
  HLDM_MODES,
  OPENARENA_MODES,
  QUAKE3_MODES,
  ServerList,
  UNKNOWN_MODE,
} from "@nostalgia/protocol";
import { listenOnGamePort } from "../../server/src/main/game-port";
import { createRegistry, type Status } from "../../server/src/main/registry";
import {
  CS16_MODES,
  DOD_MODES as DEFEAT_MODES,
  ET_MODES as TERRITORY_MODES,
  GAME_MODES as SERVER_MODES,
  HLDM_MODES as HALFLIFE_MODES,
  QUAKE3_MODES as ARENA_MODES,
} from "../../server/src/shared/modes";
import { type Deps, handle } from "./api";
import type { Dial } from "./probe";
import { probe } from "./probe";
import { memoryDb } from "./testing/db";

const status: Status = {
  name: "Nostalgia Classic",
  map: "de_dust2",
  players: 10,
  bots: 8,
  slots: 16,
  game: "cs16",
  mode: "war3",
  version: "0.1.0",
};

/** Cloudflare's connect(), over node:net. */
const nodeDial: Dial = (hostname, port) => {
  const socket = net.connect(port, hostname);
  const { readable, writable } = Duplex.toWeb(socket);
  return {
    readable: readable as ReadableStream<Uint8Array>,
    writable: writable as WritableStream<Uint8Array>,
    close: async () => void socket.destroy(),
  };
};

/** The app's game port on loopback, answering with `status`. */
const listenForStatus = (port: number, status: () => Status) =>
  listenOnGamePort(port, { status, file: () => undefined }, "127.0.0.1");

async function freePort(): Promise<number> {
  const server = net.createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/** The Worker's API behind a Node HTTP server, as Cloudflare would call it for a host at 127.0.0.1. */
async function serveWorker(deps: Deps) {
  const server = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const request = new Request(`http://127.0.0.1${req.url}`, {
      method: req.method,
      headers: { ...(req.headers as Record<string, string>), "cf-connecting-ip": "127.0.0.1" },
      body: req.method === "GET" || req.method === "DELETE" ? undefined : Buffer.concat(chunks),
    });
    const response = await handle(request, deps);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { base, close: () => new Promise((resolve) => server.close(resolve)) };
}

const cleanups: (() => unknown)[] = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).toReversed()) await cleanup();
});

describe("server app and registry", () => {
  it("the Worker's probe accepts the app's status reply", async () => {
    const port = await freePort();
    const listener = await listenForStatus(port, () => status);
    cleanups.push(() => listener.close());
    const result = await probe(nodeDial, "127.0.0.1", port, "abcdefghijklmnopqrstuvwx");
    expect(result).toEqual({ ok: true, status: { nonce: "abcdefghijklmnopqrstuvwx", ...status } });
  });

  it("knows every mode the app reports, by the same ids", async () => {
    expect(CS16_MODES).toEqual(GAME_MODES);
    expect(ARENA_MODES).toEqual(QUAKE3_MODES);
    expect(HALFLIFE_MODES).toEqual(HLDM_MODES);
    expect(DEFEAT_MODES).toEqual(DOD_MODES);
    expect(TERRITORY_MODES).toEqual(ET_MODES);
    const port = await freePort();
    let mode: Status["mode"] = "classic";
    const listener = await listenForStatus(port, () => ({ ...status, mode }));
    cleanups.push(() => listener.close());
    // A game the list doesn't have is never announced, so its modes mean nothing here.
    const unlisted: readonly string[] = OPENARENA_MODES;
    for (const next of SERVER_MODES) {
      mode = next;
      const result = await probe(nodeDial, "127.0.0.1", port, "abcdefghijklmnopqrstuvwx");
      expect(result).toMatchObject({ ok: true, status: { mode: unlisted.includes(next) ? UNKNOWN_MODE : next } });
    }
  });

  it("registers, appears on the list, and leaves it when it stops", async () => {
    const deps: Deps = {
      db: memoryDb(),
      dial: nodeDial,
      random: (size) => crypto.getRandomValues(new Uint8Array(size)),
      now: Date.now,
      allowPrivate: true,
    };
    const worker = await serveWorker(deps);
    cleanups.push(worker.close);
    const port = await freePort();
    const listener = await listenForStatus(port, () => status);
    cleanups.push(() => listener.close());
    const app = createRegistry({ url: `${worker.base}/api/servers`, log: () => {} });
    cleanups.push(app.offline);

    await app.online(port);
    expect(app.listing()).toEqual({ status: "listed", text: "On Nostalgia's server list" });
    expect(app.address()).toBe("127.0.0.1");
    const listed = ServerList.parse(await (await fetch(`${worker.base}/api/servers`)).json());
    expect(listed.servers).toEqual([
      expect.objectContaining({ address: `127.0.0.1:${port}`, name: "Nostalgia Classic", mode: "war3", players: 10 }),
    ]);

    await app.offline();
    const after = ServerList.parse(await (await fetch(`${worker.base}/api/servers`)).json());
    expect(after.servers).toEqual([]);
  });
});

it("lists a Quake III Arena server beside Counter-Strike's, apart from the list released clients read", async () => {
  const deps: Deps = {
    db: memoryDb(),
    dial: nodeDial,
    random: (size) => crypto.getRandomValues(new Uint8Array(size)),
    now: Date.now,
    allowPrivate: true,
  };
  const worker = await serveWorker(deps);
  cleanups.push(worker.close);
  const url = `${worker.base}/api/servers`;
  const duel = { name: "Duels", map: "q3tourney2", game: "quake3", mode: "q3duel", edition: "demo" } as const;
  for (const reply of [status, { ...status, ...duel }]) {
    const port = await freePort();
    const listener = await listenForStatus(port, () => reply);
    cleanups.push(() => listener.close());
    const app = createRegistry({ url, log: () => {} });
    cleanups.push(app.offline);
    await app.online(port);
    expect(app.listing()?.status).toBe("listed");
  }
  const all = GameServerList.parse(await (await fetch(`${url}?games=all`)).json());
  expect(all.servers.map((server) => server.name).toSorted()).toEqual(["Duels", "Nostalgia Classic"]);
  expect(all.servers.find((server) => server.game === "quake3")).toMatchObject(duel);
  const first = ServerList.parse(await (await fetch(url)).json());
  expect(first.servers.map((server) => server.name)).toEqual(["Nostalgia Classic"]);
});

it("routes two games on one host, keeping pins from registration through a heartbeat", async () => {
  const deps: Deps = {
    db: memoryDb(),
    dial: nodeDial,
    random: (n) => crypto.getRandomValues(new Uint8Array(n)),
    now: Date.now,
    allowPrivate: true,
  };
  const worker = await serveWorker(deps);
  cleanups.push(worker.close);
  const url = worker.base + "/api/servers";
  const servicePort = await freePort();
  const services = { servicePort, fingerprints: ["a".repeat(64), "b".repeat(64)] };
  const routes = new Map(
    [27015, 27016].map((port) => [
      port,
      { status: () => ({ ...status, ...services, name: String(port) }), file: () => undefined },
    ]),
  );
  const listener = await listenOnGamePort(servicePort, routes, "127.0.0.1");
  cleanups.push(() => listener.close());
  for (const port of routes.keys()) {
    const app = createRegistry({ url, log: () => {} });
    cleanups.push(app.offline);
    await app.online(port, () => services);
    expect(app.listing()?.status).toBe("listed");
  }
  const now = Date.now() + 240000;
  const { sweep } = await import("./heartbeat");
  expect((await sweep({ ...deps, now: () => now })).ok).toBe(2);
  const list = ServerList.parse(await (await fetch(url)).json());
  expect(list.servers).toMatchObject(
    [27015, 27016].map((port) => ({ ...services, name: String(port), address: "127.0.0.1:" + port })),
  );
});
