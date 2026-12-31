import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { copyEtEngine, copyEtPage, ET_WEB_ENGINE } from "./et";

const repo = resolve(import.meta.dirname, "../../..");
const temp = (name: string) => mkdtempSync(join(tmpdir(), `nostalgia-et-${name}-`));

/** Stands in for the pinned engine, which a test must not download. */
function build(): void {
  const engine = temp("engine");
  writeFileSync(join(engine, "etjs.js"), ET_WEB_ENGINE.hooks.join(" "));
  writeFileSync(join(engine, "etjs.wasm"), "wasm");
  writeFileSync(join(engine, "COPYING.txt"), "GNU GENERAL PUBLIC LICENSE");
  vi.stubEnv(ET_WEB_ENGINE.env, engine);
}

afterEach(() => vi.unstubAllEnvs());

it("puts the page, its engine, its picture and the licences together, and nothing of the game's", async () => {
  build();
  const out = temp("page");
  await copyEtPage(repo, out);
  expect(readdirSync(out, { recursive: true, encoding: "utf8" }).toSorted()).toEqual([
    "art",
    join("art", "etobj.webp"),
    "cabin.LICENSE.txt",
    "etjs.LICENSE.txt",
    "etjs.js",
    "etjs.wasm",
    "index.html",
  ]);
  expect(readFileSync(join(out, "index.html"), "utf8")).toContain('src="play.js"');
});

it("takes the site's page in place of the server's, and gives the desktop client the engine alone", async () => {
  build();
  const [page, client] = [temp("site"), temp("client")];
  await copyEtPage(repo, page, "<!doctype html>of the site");
  expect(readFileSync(join(page, "index.html"), "utf8")).toBe("<!doctype html>of the site");
  await copyEtEngine(repo, client);
  expect(readdirSync(client).toSorted()).toEqual(["cabin.LICENSE.txt", "etjs.LICENSE.txt", "etjs.js", "etjs.wasm"]);
});
