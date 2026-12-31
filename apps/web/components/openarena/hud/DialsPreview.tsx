"use client";

// OpenArena's HUD over a picture of the game, in one moment of a match at a time (lib/openarena/hud/preview.ts). It is the
// real one, keys and all; what it asks the engine for goes nowhere. The faces are cut from the options page's sheet.
import { useEffect, useMemo, useState } from "react";
import { OPENARENA } from "@/lib/openarena/hud/match";
import { isMoment, MODES, type MomentName, MOMENTS, previewMoment } from "@/lib/openarena/hud/preview";
import { Store } from "@/lib/shared/store";
import css from "../../game/overlay/HudPreview.module.scss";
import { DialsHud } from "./DialsHud";
import look from "./DialsPreview.module.scss";
import type { ArenaLink } from "./read";

const nothing = () => {};
/** The order of the sheet's columns. Its rows are plain, red and blue. */
const SHEET = [
  "major",
  "sarge",
  "kyonshi",
  "liz",
  "tony",
  "skelebot",
  "gargoyle",
  "angelyss",
  "penguin",
  "beret",
  "assassin",
  "merman",
  "sergei",
  "smarine",
  "neko",
];
const ROWS = ["default", "red", "blue"];

/** Cuts a face from the sheet, as the game's packs would give it. */
function facesFrom(sheet: string): ArenaLink["portraits"] {
  let read: Promise<HTMLImageElement> | undefined;
  return async (head) => {
    const [folder = "", skin = "default"] = head.split("/");
    const column = SHEET.indexOf(folder);
    if (column < 0) return null;
    read ??= (async () => {
      const image = new Image();
      image.src = sheet;
      await image.decode();
      return image;
    })();
    const image = await read;
    const size = image.width / SHEET.length;
    const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
    const row = Math.max(0, ROWS.indexOf(skin));
    canvas.getContext("2d")?.drawImage(image, column * size, row * size, size, size, 0, 0, size, size);
    return canvas.toDataURL();
  };
}

export function DialsPreview({ initial, eight: startsEight }: { initial: string; eight: boolean }) {
  const [moment, setMoment] = useState<MomentName>(isMoment(initial) ? initial : "play");
  const [eight, setEight] = useState(startsEight);
  const [ready, setReady] = useState(false);
  const link = useMemo(
    (): ArenaLink => ({
      store: new Store(OPENARENA.initial()),
      portraits: facesFrom("/dev/openarena/back/faces.webp"),
      say: nothing,
      command: nothing,
      board: nothing,
      show: nothing,
    }),
    [],
  );
  useEffect(() => {
    link.store.update(() => previewMoment(moment, Date.now(), eight ? 8 : 4));
    setReady(true);
    if (!ready || !moment.endsWith("scores")) return;
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Tab" }));
    return () => void window.dispatchEvent(new KeyboardEvent("keyup", { code: "Tab" }));
  }, [link, moment, eight, ready]);
  return (
    <main className={css.page}>
      <h1 className={css.title}>OpenArena HUD preview</h1>
      {Object.entries(MODES).map(([mode, { name }]) => (
        <div key={mode} className={css.moments} role="group" aria-label={name}>
          <span className={look.mode}>{name}</span>
          {Object.entries(MOMENTS)
            .filter(([, one]) => one.mode === mode)
            .map(([key, one]) => (
              <button
                key={key}
                type="button"
                className={`btn sm ${key === moment ? "primary" : ""}`}
                aria-pressed={key === moment}
                onClick={() => setMoment(key as MomentName)}
              >
                {one.name}
              </button>
            ))}
        </div>
      ))}
      <label>
        <input type="checkbox" checked={eight} onChange={(e) => setEight(e.target.checked)} /> Eight a side
      </label>
      <div className={`${css.stage} ${look.stage}`} data-stage>
        <img className={css.fill} src={`/dev/openarena/back/${MOMENTS[moment].back}.jpg`} alt="" />
        {ready && (
          <DialsHud
            key={moment}
            link={link}
            paused={false}
            weaponList
            emoticons
            corner={false}
            onTyping={nothing}
            onResume={nothing}
          />
        )}
      </div>
    </main>
  );
}
