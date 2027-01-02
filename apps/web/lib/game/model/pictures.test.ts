import { expect, it } from "vitest";
import { picturesFrom } from "./pictures";

it("looks for a model's textures in the file beside it, whichever way that is written, when a missing file throws", async () => {
  // A model without textures: its counts are all 0.
  const bare = new Uint8Array(244);
  bare.set(new TextEncoder().encode("IDST"));
  bare[4] = 10;
  const asked: string[] = [];
  const read = async (path: string) => {
    asked.push(path);
    if (path !== "valve/models/headcrab.mdl") throw new Error("no such file");
    return bare;
  };
  await picturesFrom(read, async () => "drawn").model({ path: "valve/models/headcrab.mdl", width: 8, height: 8 });
  expect(asked).toEqual(["valve/models/headcrab.mdl", "valve/models/headcrabt.mdl", "valve/models/headcrabT.mdl"]);
});
