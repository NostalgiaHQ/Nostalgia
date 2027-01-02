import { expect, it, vi } from "vitest";
import { adminKeyName } from "@/lib/game/adminKey";
import { loadServer } from "@/lib/quake3/server";
import { fakeHost } from "../../../browser-client/src/direct/fakeHost";
import { openClientPage } from "./directPage";

const address = "85.12.34.56:27960";
const base = "https://85.12.34.56:27023/servers/27960/";
const live = { game: "quake3", mode: "q3tdm", name: "Arena", map: "q3dm7", players: 3, slots: 8, port: 27960 };
const game = {
  id: "quake3",
  modes: [{ id: "q3tdm", name: "Team Deathmatch", picture: "q3tdm" }],
  load: loadServer,
} as const;

const storage = (kept: Record<string, string> = {}) =>
  ({
    getItem: (name: string) => kept[name] ?? null,
    setItem: (name: string, text: string) => void (kept[name] = text),
    removeItem: (name: string) => void delete kept[name],
  }) as unknown as Storage;

const open = (server: object, { locked, kept }: { locked?: boolean; kept?: Record<string, string> } = {}) => {
  const api = { platform: "darwin", app: { quit: vi.fn() }, game: { checkPassword: vi.fn() } };
  const caches = { open: async () => ({ match: async () => undefined }) as never };
  const desk = { host: fakeHost(base, server), api, storage: storage(kept), tab: storage(), caches };
  return openClientPage(game, { address, base, profile: "me", locked }, desk);
};

it("joins as the profile the launcher picked, with that profile's own secret for the server", async () => {
  const secret = "p".repeat(22);
  const page = await open(live, {
    kept: { [adminKeyName(address, "me")]: secret, [adminKeyName(address)]: "b".repeat(22) },
  });
  expect(page.kind === "ready" && page.session().adminKey).toBe(secret);
});

it("asks for a password where the list or the server says there is one", async () => {
  const password = { ask: expect.anything() };
  expect(await open(live)).toMatchObject({ screen: { password: undefined } });
  expect(await open(live, { locked: true })).toMatchObject({ screen: { password } });
  expect(await open({ ...live, locked: true })).toMatchObject({ screen: { password } });
});

it("leads back to the launcher, and can quit the app", async () => {
  expect(await open(live)).toMatchObject({
    screen: { exit: { href: "index.html" }, client: { quit: { keys: "⌘Q" } }, picture: "art/q3tdm.webp" },
  });
});

it("refuses a host that answers for another server", async () => {
  expect(await open({ ...live, port: 27961 })).toMatchObject({ kind: "offline" });
});
