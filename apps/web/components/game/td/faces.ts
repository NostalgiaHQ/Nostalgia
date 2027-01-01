"use client";

// The pictures of Tower Defence's creatures and turrets, drawn on the player's computer from the game's own models: nothing
// of the game's is shipped with our page.
import type { CreatureKind, TurretKind } from "@nostalgia/protocol/towerDefence";
import { useEffect, useState } from "react";
import type { ModelLook, Pictures } from "@/lib/game/model/pictures";

export type FaceKind = CreatureKind | TurretKind;
type Pose = { path: string; sequence?: string; frame?: number; yaw?: number; blend?: number };

/** As each walks in the game (nostalgia_td.sma, CREATURE_MODEL). The chicken was made looking to its left. */
const POSES: Record<FaceKind, Pose> = {
  chicken: { path: "cstrike/models/chick.mdl", yaw: -60 },
  headcrab: { path: "valve/models/headcrab.mdl", sequence: "run", frame: 4 },
  houndeye: { path: "valve/models/houndeye.mdl", sequence: "run", frame: 3 },
  zombie: { path: "valve/models/zombie.mdl", sequence: "walk", frame: 8 },
  bullsquid: { path: "valve/models/bullsquid.mdl", sequence: "walk", frame: 4 },
  garg: { path: "valve/models/garg.mdl", sequence: "walk", frame: 6 },
  terrorist: { path: "cstrike/models/player/leet/leet.mdl", sequence: "ref_aim_ak47", blend: 4 },
  grunt: { path: "valve/models/hgrunt.mdl", sequence: "run", frame: 4 },
  vortigaunt: { path: "valve/models/islave.mdl", sequence: "walk1", frame: 4 },
  assassin: { path: "valve/models/hassassin.mdl", sequence: "run", frame: 4 },
  alienGrunt: { path: "valve/models/agrunt.mdl", sequence: "run", frame: 4 },
  gman: { path: "valve/models/gman.mdl", sequence: "walk", frame: 6 },
  gun: { path: "valve/models/sentry.mdl", sequence: "fire", yaw: 40 },
  cannon: { path: "valve/models/miniturret.mdl", sequence: "fire", yaw: 40 },
  frost: { path: "valve/models/sentry.mdl", sequence: "fire", yaw: 40 },
};
const SIDE = 128;

const lookOf = (kind: FaceKind): ModelLook => ({ width: SIDE, height: SIDE, ...POSES[kind] });

/** The picture of one, once it is drawn. */
export function useFace(pictures: Pick<Pictures, "model"> | undefined, kind: FaceKind): string | undefined {
  const [drawn, setDrawn] = useState<{ kind: FaceKind; url: string }>();
  useEffect(() => {
    let gone = false;
    void pictures?.model(lookOf(kind)).then((url) => {
      if (url && !gone) setDrawn({ kind, url });
    });
    return () => {
      gone = true;
    };
  }, [pictures, kind]);
  return drawn?.kind === kind ? drawn.url : undefined;
}
