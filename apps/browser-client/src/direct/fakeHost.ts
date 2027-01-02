// A server's host for the tests of the pages that connect by themselves: what it says of its server, one pack of files,
// and the connection a game would play on.
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { vi } from "vitest";
import type { Transport } from "@/lib/game/transport/types";

const transport: Transport = {
  ready: Promise.resolve(),
  send: () => {},
  onDatagram: () => {},
  onClose: () => {},
  close: () => {},
};

/** The host at `base`. `server` is its server.json, or undefined while it is silent. */
export function fakeHost(base: string, server: object | undefined) {
  const pack = new Uint8Array(64).fill(7);
  const host = {
    server,
    pack,
    transport,
    /** Every address the page asked for. */
    asked: [] as string[],
    open: vi.fn(() => transport),
    get: async (url: string): Promise<Response> => {
      host.asked.push(url);
      const path = url.slice(base.length);
      if (path === "server.json") return host.server ? Response.json(host.server) : Promise.reject(Error("silent"));
      if (path === "files.json")
        return Response.json({
          base: "baseoa",
          packs: [{ name: "pak0.pk3", size: pack.length, tag: bytesToHex(sha256(pack)) }],
        });
      return new Response(pack, { headers: { "Content-Length": String(pack.length) } });
    },
  };
  return host;
}
