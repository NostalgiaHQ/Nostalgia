// The radar's size and shape (design/radar-size-shape.html, 4A): the radar itself over a bit of scene, and the two rows.
// The rows are in the Esc menu too, where the picture is the game itself.
import { RADAR_SHAPES, RADAR_SIZES, type RadarStyle } from "@/lib/game/setup/radarStyle";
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

/** `fps`: the FPS counter is on, so it shows under the radar as it will in the game. */
export function RadarPicker({ pictures, fps, ...rows }: Props & { pictures: string | undefined; fps: boolean }) {
  return (
    <div className={`${css.drawer} ${css.radarDrawer}`}>
      <div>
        <div className={`${css.aim} ${css.radarScene}`}>
          <RadarPreview look={rows.radar} pictures={pictures} fps={fps} />
        </div>
      </div>
      <RadarRows {...rows} />
    </div>
  );
}
