import { expect, it } from "vitest";
import { CS16_FILES } from "./client";
import { pack } from "./fixtures";
import { packNames, withoutFiles } from "./pack";

it("leaves files out of a pack, and the rest as they were", () => {
  const files = { "maps/tr_1.bsp": "training", "sound/radio/go.wav": "go go go", "maps/tr_2.bsp": "more", "a.cfg": "" };
  const made = withoutFiles(pack(files), /^maps\/tr_/);
  expect(packNames(made)).toEqual(["sound/radio/go.wav", "a.cfg"]);
  // The same bytes as a pack that never held them, so its pin holds on every machine.
  expect(made).toEqual(pack({ "sound/radio/go.wav": "go go go", "a.cfg": "" }));
});

it("keeps a pack whole when nothing is left out, and refuses what isn't one", () => {
  const whole = pack({ "a.cfg": "1", "b.cfg": "2" });
  expect(withoutFiles(whole, /^none$/)).toEqual(whole);
  expect(() => withoutFiles(new Uint8Array(100), /x/)).toThrow(/zip/);
  expect(() => withoutFiles(new Uint8Array(3), /x/)).toThrow(/zip/);
});

it("takes the training missions out of Counter-Strike's pack, and nothing a server plays", () => {
  const { without } = CS16_FILES.find(({ path }) => path === "extras.pk3")!.madeFrom!;
  const gone = ["maps/tr_1a.bsp", "sound/training/cstrain1.wav"];
  const kept = ["maps/de_train.bsp", "sound/radio/go.wav", "gfx/shell/splash.bmp", "BotChatter.db"];
  expect([...gone, ...kept].filter((file) => without.test(file))).toEqual(gone);
});
