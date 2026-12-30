import { gameMods } from "@nostalgia/protocol";
import { describe, expect, it } from "vitest";
import { GAME_CLIENTS } from "./gameClients";
import { setupCommands, defaultSetup } from "./setup/setup";

describe("what each game's client takes of ours", () => {
  it("shows a frame counter in every game: our screens' or the engine's, never both", () => {
    for (const mod of gameMods) {
      const commands = setupCommands({ ...defaultSetup("Player"), fps: true }, false, mod);
      expect(commands).toContain(`cl_showfps ${GAME_CLIENTS[mod].fpsCounter ? 0 : 1}`);
    }
  });
});
