"use client";

// The menus that show a part of the match as it is, while their keys are held: the large map and the scores.
import { useEffect, useMemo } from "react";
import type { Hud } from "@/lib/et/hud/link";
import { derived } from "@/lib/et/hud/source";
import { useSource } from "@/lib/et/hud/useSource";
import { Chart } from "./Chart";
import { HudCorners } from "./HudCorners";
import { Scores } from "./Scores";

export function ChartMenu({ hud: { parts } }: { hud: Hud }) {
  const view = useSource(parts.chart);
  const floors = useSource(parts.floors);
  if (!view) return null;
  return (
    <>
      <Chart view={view} floors={floors} live={parts.live} />
      <HudCorners parts={parts} />
    </>
  );
}

/** Keeps the scores fresh while it is open. */
export function ScoresMenu({ hud }: { hud: Hud }) {
  const view = useSource(hud.parts.scores);
  const own = useSource(useMemo(() => derived(hud.parts.own, (one) => (one && !one.through ? one.cls : null)), [hud]));
  useEffect(() => {
    hud.board(true);
    return () => hud.board(false);
  }, [hud]);
  return view && <Scores view={view} cls={own} />;
}
