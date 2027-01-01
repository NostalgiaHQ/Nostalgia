"use client";

// The square a turret would stand on, and the ground it would reach, drawn over the game where they are (design/
// tower-defence.html, B3): worked out here each frame, so they follow the eye at once. The turret itself, see-through, is the
// server's. What is in our hands covers them, so the tablet is cut out.
import { CELL, type Cell, type TurretKind } from "@nostalgia/protocol/towerDefence";
import { useEffect, useRef } from "react";
import type { ViewSource } from "@/lib/game/engine/view";
import type { ViewModelSource } from "@/lib/game/engine/viewModel";
import type { MatchStore } from "@/lib/game/match/store";
import { aheadOf, baseOf, coverage, middleOf, turretOn, whyNot } from "@/lib/game/td/build";
import type { Place } from "@/lib/game/td/feed";
import { TABLET_MODEL } from "@/lib/game/td/tablet";
import css from "./Td.module.scss";

type Props = { store: MatchStore; view: ViewSource; hands: ViewModelSource; target: Cell; pick: TurretKind };

const LIFT = 2;
/** How much larger than the tablet's glass its case and our hands are. */
const CASE = 1.42;

export function TdGround({ store, view, hands, target: [col, row], pick }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    const pen = el?.getContext("2d");
    if (!el || !pen) return;
    const cell: Cell = [col, row];
    let frame = 0;
    /** Worked out again only when the turrets or the plan change. */
    let known: { turrets: unknown; plan: unknown; edge: Place[] } | null = null;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const { td } = store.get();
      const [width, height] = [el.clientWidth, el.clientHeight];
      if (el.width !== width) el.width = width;
      if (el.height !== height) el.height = height;
      pen.clearRect(0, 0, width, height);
      if (!td || !width) return;
      const turret = turretOn(td, cell);
      if (known?.turrets !== td.turrets || known.plan !== td.plan)
        known = {
          turrets: td.turrets,
          plan: td.plan,
          edge: coverage(td, cell, turret?.kind ?? pick, turret?.level ?? 1),
        };
      const can = turret !== undefined || !whyNot(td, cell);
      const eye = view.read();
      const shape = (ground: readonly Place[], up: number) => {
        pen.beginPath();
        for (const { x, y } of aheadOf(eye, ground, up)) {
          const at = hands.toScreen([x, y, up]);
          if (at) pen.lineTo((0.5 + at.x / 2) * width, (0.5 - at.y / 2) * height);
        }
        pen.closePath();
      };
      if (can) {
        shape(known.edge, LIFT);
        pen.fillStyle = "rgb(92 240 184 / 7%)";
        pen.strokeStyle = "rgb(92 240 184 / 85%)";
        pen.lineWidth = Math.max(1.5, width / 700);
        pen.setLineDash([width / 160, width / 200]);
        pen.fill();
        pen.stroke();
        pen.setLineDash([]);
      }
      const { x, y } = middleOf(td, cell);
      const half = CELL / 2 - 1;
      const corners = [
        { x: x - half, y: y + half },
        { x: x + half, y: y + half },
        { x: x + half, y: y - half },
        { x: x - half, y: y - half },
      ];
      shape(corners, turret ? baseOf(turret.level) + LIFT : LIFT);
      pen.fillStyle = can ? `rgb(92 240 184 / ${turret ? 14 : 30}%)` : "rgb(255 90 70 / 32%)";
      pen.strokeStyle = can ? "#eafff6" : "#ffd9d3";
      pen.lineWidth = Math.max(2, width / 520);
      pen.fill();
      pen.stroke();
      const glass = hands.attachments(TABLET_MODEL)?.map((point) => hands.toScreen(point));
      if (!glass?.every((at) => at !== null)) return;
      const middle = glass.reduce((sum, at) => ({ x: sum.x + at.x / 4, y: sum.y + at.y / 4 }), { x: 0, y: 0 });
      pen.globalCompositeOperation = "destination-out";
      pen.beginPath();
      for (const at of glass)
        pen.lineTo(
          (0.5 + (middle.x + (at.x - middle.x) * CASE) / 2) * width,
          (0.5 - (middle.y + (at.y - middle.y) * CASE) / 2) * height,
        );
      pen.fill();
      pen.globalCompositeOperation = "source-over";
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [store, view, hands, col, row, pick]);
  return <canvas ref={canvas} className={css.ground} aria-hidden="true" />;
}
