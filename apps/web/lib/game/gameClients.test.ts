import { webMods } from "@nostalgia/protocol";
import { describe, expect, it } from "vitest";
import { setupCommands, defaultSetup } from "./setup/setup";

describe("what each game's client takes of ours", () => {
  it("leaves the frame counter to our screens in every game, so the engine never draws a second one", () => {
    for (const mod of webMods) {
      const commands = setupCommands({ ...defaultSetup("Player"), fps: true }, false, mod);
      expect(commands.filter((command) => command.startsWith("cl_showfps"))).toEqual(["cl_showfps 0"]);
    }
  });
});
