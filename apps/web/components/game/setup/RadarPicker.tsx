// The radar's size and shape (design/radar-size-shape.html, 4A): the radar itself over a bit of scene, and the two rows.
// The rows are in the Esc menu too, where the picture is the game itself.
import type { GameClient } from "@/lib/game/gameClients";
import { loadingArt } from "@/lib/game/loadingArt";
import { RADAR_SHAPES, RADAR_SIZES, type RadarStyle } from "@/lib/game/setup/radarStyle";
import { FrontRadarPreview } from "../dod/FrontRadarPreview";
import { RadarPreview } from "../overlay/RadarPreview";
import { Pick } from "./controls";
import css from "./PlaySetup.module.scss";

type Props = { radar: RadarStyle; onChange: (radar: RadarStyle) => void };

/** `inPanel`: in a narrow panel with a frame of its own. */
export function RadarRows({ radar, onChange, inPanel = false }: Props & { inPanel?: boolean }) {
  return (
    <div className={inPanel ? `${css.rows} ${css.rowsInLine}` : css.rows}>
      <span>Size</span>
      <Pick
        label="Radar size"
        options={RADAR_SIZES.map((s) => ({ value: s.id, label: s.name }))}
        value={radar.size}
        onChange={(size) => onChange({ ...radar, size })}
      />
      <span>Shape</span>
      <Pick
        label="Radar shape"
        options={RADAR_SHAPES.map((s) => ({ value: s.id, label: s.name }))}
        value={radar.shape}
        onChange={(shape) => onChange({ ...radar, shape })}
      />
    </div>
  );
}

type PickerProps = Props & {
  /** Which of our HUDs the radar is in. */
  hud: GameClient["hud"];
  pictures: string | undefined;
  /** The FPS counter is on, so it shows under Counter-Strike's radar as it will in the game. */
  fps: boolean;
};

export function RadarPicker({ hud, pictures, fps, ...rows }: PickerProps) {
  // The stylesheet's scene is Counter-Strike's; Day of Defeat has its own wallpaper.
  const scene = hud === "front" ? loadingArt("dodobj", pictures).image : null;
  return (
    <div className={`${css.drawer} ${css.radarDrawer}`} data-hud={hud}>
      <div>
        <div
          className={`${css.aim} ${css.radarScene}`}
          style={scene ? { backgroundImage: `url("${scene}")`, backgroundSize: "cover" } : undefined}
        >
          {hud === "front" ? (
            <FrontRadarPreview look={rows.radar} pictures={pictures} />
          ) : (
            <RadarPreview look={rows.radar} pictures={pictures} fps={fps} />
          )}
        </div>
      </div>
      <RadarRows {...rows} />
    </div>
  );
}
