"use client";

// The pictures of Tower Defence's creatures and turrets, drawn on the player's computer from the models the server plays
// with: nothing of the game's is shipped with our page.
import {
  CREATURE_LOOKS,
  type CreatureKind,
  turretBody,
  type TurretKind,
  turretModel,
  TURRETS,
} from "@nostalgia/protocol/towerDefence";
import { useEffect, useState } from "react";
import type { ModelLook, Pictures } from "@/lib/game/model/pictures";

export type FaceKind = CreatureKind | TurretKind;
type Pose = { path: string; sequence?: string; frame?: number; yaw?: number; blend?: number; body?: number };

const isTurret = (kind: FaceKind): kind is TurretKind => kind in TURRETS;
/** A turret as it is at its level, and a creature as it walks in the game, unless its look has something better for a picture. */
function poseOf(kind: FaceKind, level: number): Pose {
  if (isTurret(kind)) return { path: turretModel(kind), yaw: 40, body: turretBody(level) };
  const { models, walk, picture } = CREATURE_LOOKS[kind as CreatureKind];
  return { path: models[0], sequence: walk.name, frame: 4, ...picture };
}
const SIDE = 128;

const lookOf = (kind: FaceKind, level: number): ModelLook => ({ width: SIDE, height: SIDE, ...poseOf(kind, level) });

/** The picture of one, once it is drawn; `level` is a turret's. */
export function useFace(pictures: Pick<Pictures, "model"> | undefined, kind: FaceKind, level = 1): string | undefined {
  const [drawn, setDrawn] = useState<{ kind: FaceKind; url: string }>();
  useEffect(() => {
    let gone = false;
    void pictures?.model(lookOf(kind, level)).then((url) => {
      if (url && !gone) setDrawn({ kind, url });
    });
    return () => {
      gone = true;
    };
  }, [pictures, kind, level]);
  return drawn?.kind === kind ? drawn.url : undefined;
}
