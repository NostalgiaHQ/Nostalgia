"use client";

// The pictures of Tower Defence's creatures and turrets, drawn on the player's computer from the game's own models: nothing
// of the game's is shipped with our page.
import { CREATURE_LOOKS, type CreatureKind, type TurretKind } from "@nostalgia/protocol/towerDefence";
import { useEffect, useState } from "react";
import type { ModelLook, Pictures } from "@/lib/game/model/pictures";
import { OWN_FACES } from "./ownFaces";

export type FaceKind = CreatureKind | TurretKind;
type Pose = { path: string; sequence?: string; frame?: number; yaw?: number; blend?: number };

const TURRET_POSES: Partial<Record<FaceKind, Pose>> = {
  gun: { path: "valve/models/sentry.mdl", sequence: "fire", yaw: 40 },
  cannon: { path: "valve/models/miniturret.mdl", sequence: "fire", yaw: 40 },
  frost: { path: "valve/models/sentry.mdl", sequence: "fire", yaw: 40 },
};
/** A creature as it walks in the game, unless its look has something better for a picture. */
function poseOf(kind: FaceKind): Pose {
  const turret = TURRET_POSES[kind];
  if (turret) return turret;
  const { models, walk, picture } = CREATURE_LOOKS[kind as CreatureKind];
  return { path: models[0], sequence: walk.name, frame: 4, ...picture };
}
const SIDE = 128;

const lookOf = (kind: FaceKind): ModelLook => ({ width: SIDE, height: SIDE, ...poseOf(kind) });

/** The picture of one, once it is drawn. */
export function useFace(pictures: Pick<Pictures, "model"> | undefined, kind: FaceKind): string | undefined {
  const [drawn, setDrawn] = useState<{ kind: FaceKind; url: string }>();
  const own = (OWN_FACES as Partial<Record<FaceKind, string>>)[kind];
  useEffect(() => {
    if (own) return;
    let gone = false;
    void pictures?.model(lookOf(kind)).then((url) => {
      if (url && !gone) setDrawn({ kind, url });
    });
    return () => {
      gone = true;
    };
  }, [pictures, kind, own]);
  return own ?? (drawn?.kind === kind ? drawn.url : undefined);
}
