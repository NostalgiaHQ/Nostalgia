import { describe, expect, it } from "vitest";
import {
  engineArguments,
  enginePicture,
  GAME_CODE,
  joinCommands,
  nameCommand,
  SERVER_ADDRESS,
  viewCommands,
} from "./commands";
import { bindCommands } from "./keys";
import { startSetup } from "./setup";

const setup = { ...startSetup(), name: "Mole" };

describe("the engine's arguments", () => {
  const all = engineArguments({ width: 3840, height: 2160 });
  const settings = new Map(
    all
      .join(" ")
      .split("+")
      .slice(1)
      .map((command) => {
        const [, name = "", ...value] = command.trim().split(" ");
        return [name, value.join(" ")];
      }),
  );

  it("fit in what it takes: 96 commands, and 1,024 letters with the end of the text", () => {
    expect(all.filter((part) => part === "+set").length).toBeLessThanOrEqual(96);
    expect(all.join(" ").length).toBeLessThan(1024);
    // It splits them at each plus sign, and takes a space or a quote for the end of a value.
    expect(all.filter((part) => part !== "+set" && /[+\s"]/.test(part))).toEqual([]);
    expect(all).not.toContain("");
  });

  it("start the game's own code, at the picture's size, with a frame at each refresh of the screen", () => {
    expect(settings.get("fs_game")).toBe(GAME_CODE);
    expect([settings.get("r_customwidth"), settings.get("r_customheight")]).toEqual(["3840", "2160"]);
    expect(settings.get("com_maxfps")).toBe("125");
    expect(settings.get("sv_master1")).toBe("");
  });

  it("hold nothing a player typed: a plus sign would end it", () => {
    expect(all.join(" ")).not.toContain("name ");
    expect(all.join(" ")).not.toContain("password");
  });
});

describe("the picture's size", () => {
  it("is even, and never smaller than the engine starts with", () => {
    expect(enginePicture({ width: 1729, height: 1081 })).toEqual({ width: 1728, height: 1080 });
    expect(enginePicture({ width: 90, height: 60 })).toEqual({ width: 320, height: 200 });
  });
});

describe("the player's settings", () => {
  it("go to the game in its own measures", () => {
    expect(viewCommands({ ...setup, weapon: false, inverted: true, volume: 35, sensitivity: 2.5 })).toEqual([
      "set cg_drawGun 0",
      "set cg_fov 90",
      "set sensitivity 2.5",
      "set m_pitch -0.022",
      "set s_volume 0.35",
    ]);
    expect(nameCommand({ name: "^1Big Mole" })).toBe('set name "^1Big Mole"');
  });
});

describe("the join", () => {
  it("tells the name, the settings and the keys before it connects", () => {
    const commands = joinCommands(setup);
    expect(commands[0]).toBe('set name "Mole"');
    expect(commands).toEqual(expect.arrayContaining([...viewCommands(setup), ...bindCommands()]));
    expect(commands.at(-1)).toBe(`connect ${SERVER_ADDRESS}`);
    expect(commands.join("\n")).not.toMatch(/password|_oa/);
  });

  it("gives only the server the browser's secret and the server's password", () => {
    const commands = joinCommands(setup, "k3y", "friends-only");
    expect(commands).toContain('setu _oa "k3y"');
    expect(commands).toContain('setu password "friends-only"');
    // One that would end early is left out, and the server says so.
    expect(joinCommands(setup, "k3y", 'a"b').join("\n")).not.toContain("password");
  });
});
