// Half-Life's crosshair: a preview over a bit of scene, its shape, colour, size, dark edge and see-through, and whether
// the crowbar has one. The rows are in the Esc menu too, where the preview is the game itself.
import type { CSSProperties } from "react";
import { crosshairFor } from "@/lib/game/halflife/crosshair";
import { SUIT_COLOURS, SUIT_SHAPES, SUIT_SIZES, type SuitCrosshair, suitColour } from "@/lib/game/setup/suitCrosshair";
import { AimMark } from "../halflife/AimMark";
import { Pick, radioKeys, Switch } from "./controls";
import css from "./PlaySetup.module.scss";

const GLOCK = "weapon_9mmhandgun";
/** Weapons whose shapes differ most, for a crosshair that goes by weapon. */
const SHOWN = [GLOCK, "weapon_shotgun", "weapon_gauss"];

export function SuitCrosshairPreview({ crosshair, one = false }: { crosshair: SuitCrosshair; one?: boolean }) {
  const weapons = crosshair.shape === "weapon" && !one ? SHOWN : [GLOCK];
  return (
    <div className={`${css.aim} ${css.suitAim}`} aria-hidden="true">
      {weapons.map((weapon) => {
        const drawing = crosshairFor(crosshair, weapon);
        return drawing && <AimMark key={weapon} drawing={drawing} settings={crosshair} />;
      })}
    </div>
  );
}

type Props = { crosshair: SuitCrosshair; onChange: (crosshair: SuitCrosshair) => void };

/** `inPanel`: in a narrow panel with a frame of its own. */
export function SuitCrosshairRows({ crosshair, onChange, inPanel = false }: Props & { inPanel?: boolean }) {
  const set = (part: Partial<SuitCrosshair>) => onChange({ ...crosshair, ...part });
  return (
    <div className={inPanel ? `${css.rows} ${css.rowsIn}` : css.rows}>
      <span>Shape</span>
      <Pick
        label="Crosshair shape"
        options={SUIT_SHAPES.map((s) => ({ value: s.id, label: s.name }))}
        value={crosshair.shape}
        onChange={(shape) => set({ shape })}
      />
      <span>Colour</span>
      <div
        className={css.swatches}
        role="radiogroup"
        tabIndex={-1}
        aria-label="Crosshair colour"
        onKeyDown={radioKeys(
          SUIT_COLOURS.map((c) => c.id),
          crosshair.colour,
          (colour) => set({ colour }),
        )}
      >
        {SUIT_COLOURS.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            className={css.swatch}
            style={{ "--swatch": suitColour(c.id) } as CSSProperties}
            aria-checked={crosshair.colour === c.id}
            tabIndex={crosshair.colour === c.id ? 0 : -1}
            aria-label={c.name}
            title={c.name}
            onClick={() => set({ colour: c.id })}
          />
        ))}
      </div>
      <span>Size</span>
      <Pick
        label="Crosshair size"
        options={SUIT_SIZES.map((s) => ({ value: s.id, label: s.name }))}
        value={crosshair.size}
        onChange={(size) => set({ size })}
      />
      <span>Dark edge</span>
      <Switch label="Dark edge round the crosshair" on={crosshair.edge} onChange={(edge) => set({ edge })} />
      <span>See-through</span>
      <Switch
        label="See-through crosshair"
        on={crosshair.translucent}
        onChange={(translucent) => set({ translucent })}
      />
      <span>With the crowbar and grenades</span>
      <Switch label="Crosshair with the crowbar and grenades" on={crosshair.bare} onChange={(bare) => set({ bare })} />
    </div>
  );
}

export function SuitCrosshairPicker(props: Props) {
  return (
    <div className={css.drawer}>
      <div>
        <SuitCrosshairPreview crosshair={props.crosshair} />
      </div>
      <SuitCrosshairRows {...props} />
    </div>
  );
}
