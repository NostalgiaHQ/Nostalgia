import { afterEach, expect, it, vi } from "vitest";
import { fetchProgram } from "./engineProgram";

const canvas = { getContext: () => ({ getExtension: () => null }) };
afterEach(() => vi.unstubAllGlobals());

const load = (signal = new AbortController().signal) =>
  fetchProgram("etl", ["webgl"], "https://host.example/play/", signal);

it("an engine that can't be fetched is told in our words, and not in the browser's", async () => {
  vi.stubGlobal("document", { createElement: () => canvas });
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("Failed to fetch");
  });
  vi.spyOn(WebAssembly, "compileStreaming").mockImplementation(async (code) => (await code) as never);
  await expect(load()).rejects.toThrow("The game's engine didn't load. Check your connection, then play again.");
  const left = new AbortController();
  left.abort(new Error("left"));
  await expect(load(left.signal)).rejects.toThrow("left");
});
