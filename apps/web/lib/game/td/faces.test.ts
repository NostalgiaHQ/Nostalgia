import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TURRET_KINDS, turretBody, turretModel, UPGRADES } from "@nostalgia/protocol/towerDefence";
import { expect, it } from "vitest";
import { parseModel } from "../model/mdl";
import { drawModel } from "../model/picture";

const NATIVE = join(import.meta.dirname, "../../../../server/native/td");

it.each(TURRET_KINDS)("the %s's picture is its own at every level", (kind) => {
  const model = parseModel(new Uint8Array(readFileSync(join(NATIVE, turretModel(kind).split("/").at(-1)!))));
  const pictures = Array.from({ length: UPGRADES.levels }, (_, i) => {
    const { data } = drawModel(model, { width: 48, height: 48, yaw: 40, body: turretBody(i + 1) });
    expect(data.some((value) => value > 0)).toBe(true);
    return Buffer.from(data).toString("base64");
  });
  expect(new Set(pictures).size).toBe(UPGRADES.levels);
});
