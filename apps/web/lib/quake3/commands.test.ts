import { describe, expect, it } from "vitest";
import {
  engineArguments,
  engineSensitivity,
  joinCommands,
  pictureSize,
  resizeCommands,
  viewCommands,
} from "./commands";
import { startSetup } from "./setup";

const RETINA = { width: 1440, height: 900, ratio: 2 };
const setup = { ...startSetup(), name: "Bunny + Hop", sensitivity: 5 };

describe("the picture's size", () => {
  it("follows the window's shape, whatever its height", () => {
    expect(pictureSize({ size: "720" }, RETINA)).toEqual({ width: 1152, height: 720 });
    expect(pictureSize({ size: "1080" }, RETINA)).toEqual({ width: 1728, height: 1080 });
    expect(pictureSize({ size: "native" }, RETINA)).toEqual({ width: 2880, height: 1800 });
    expect(pictureSize({ size: "1080" }, { width: 2560, height: 1080, ratio: 1 })).toEqual({
      width: 2560,
      height: 1080,
    });
  });

  it("is never more than the screen has, nor nothing", () => {
    expect(pictureSize({ size: "1080" }, { width: 1280, height: 720, ratio: 1 })).toEqual({ width: 1280, height: 720 });
    expect(pictureSize({ size: "720" }, { width: 0, height: 0, ratio: 1 })).toEqual({ width: 1, height: 1 });
  });

  it("is set before the renderer starts again", () => {
    expect(resizeCommands({ width: 1152, height: 720 })).toEqual([
      "set r_mode -1",
      "set r_customwidth 1152",
      "set r_customheight 720",
      "vid_restart",
    ]);
  });
});

describe("the mouse", () => {
  // SDL multiplies a move by the picture's width over the canvas's, so this times that has to be the player's choice.
  it.each(["720", "1080", "native"] as const)("turns the view as far at %s as at any other size", (size) => {
    const picture = pictureSize({ size }, RETINA);
    expect(engineSensitivity(5, RETINA, picture) * (picture.width / RETINA.width)).toBeCloseTo(5, 2);
  });
});

describe("what the engine is told", () => {
  it("shows or hides the weapon and sets the view", () => {
    expect(viewCommands({ ...setup, weapon: false, fieldOfView: 110 }, { width: 1280, height: 720, ratio: 1 })).toEqual(
      ["set cg_drawGun 0", "set cg_fov 110", "set sensitivity 5"],
    );
    expect(viewCommands(setup, RETINA)).toContain("set cg_drawGun 1");
  });

  it("has the player's name before it connects", () => {
    const commands = joinCommands(setup, RETINA);
    expect(commands[0]).toBe('set name "Bunny + Hop"');
    expect(commands.at(-1)).toBe("connect 192.0.2.1:27960");
    expect(commands.join()).not.toContain("_oa");
  });

  it("tells the server which browser this is before it connects, where the server can only be told", () => {
    const commands = joinCommands(setup, RETINA, "A".repeat(22));
    expect(commands.indexOf(`setu _oa "${"A".repeat(22)}"`)).toBe(1);
  });

  it("tells the server its password before it connects, where it has one", () => {
    const commands = joinCommands(setup, RETINA, undefined, "dust-friday");
    expect(commands).toContain('setu password "dust-friday"');
    expect(commands.at(-1)).toBe("connect 192.0.2.1:27960");
    expect(joinCommands(setup, RETINA, undefined, 'x";quit').join()).not.toContain("password");
    expect(joinCommands(setup, RETINA).join()).not.toContain("password");
  });

  it("starts on the server's folder of packs, with nothing a player typed among its arguments", () => {
    const args = engineArguments("demoq3", { width: 1728, height: 1080 }).join(" ");
    expect(args).toContain("+set com_basegame demoq3");
    expect(args).toContain("+set r_mode -1 +set r_customwidth 1728 +set r_customheight 1080");
    expect(args).not.toContain("name");
  });

  it("sends fewer packets a second than the bridge takes from a player", () => {
    const args = engineArguments("demoq3", { width: 1, height: 1 });
    expect(Number(args[args.indexOf("cl_maxpackets") + 1])).toBeLessThan(250);
  });
});
