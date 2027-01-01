// The settings a player may change before the game and during it. The rarer ones are folded away.
import { FIELD_OF_VIEW, type OpenArenaSetup, SENSITIVITY } from "@/lib/openarena/setup";
import type { Box } from "@/lib/shared/pictureSize";
import { Choice, Row, Slider, Switch } from "../shared/controls";
import { SIZES, sizeNote } from "../shared/sizeNote";
import css from "./Settings.module.scss";

type Props = { setup: OpenArenaSetup; box: Box; onChange: (setup: OpenArenaSetup) => void };

export function Settings({ setup, box, onChange }: Props) {
  const set = (part: Partial<OpenArenaSetup>) => onChange({ ...setup, ...part });
  const { size, note } = sizeNote(setup.size, box);
  return (
    <div className={css.settings}>
      <Row label="Picture size">
        <Choice label="Picture size" options={SIZES} value={setup.size} onChange={(value) => set({ size: value })} />
        <small>
          Draws {size}, {note}
        </small>
      </Row>
      <Row label="Field of view">
        <Slider
          label="Field of view"
          range={FIELD_OF_VIEW}
          value={setup.fieldOfView}
          onChange={(fieldOfView) => set({ fieldOfView })}
          show={(value) => `${value}°`}
        />
      </Row>
      <Row label="Mouse sensitivity">
        <Slider
          label="Mouse sensitivity"
          range={SENSITIVITY}
          value={setup.sensitivity}
          onChange={(sensitivity) => set({ sensitivity })}
          show={(value) => value.toFixed(1)}
        />
      </Row>
      <Row label="Show my weapon">
        <Switch label="Show my weapon" on={setup.weapon} onChange={(weapon) => set({ weapon })} />
      </Row>
      <Row label="FPS counter (F8)">
        <Switch label="FPS counter" on={setup.fps} onChange={(fps) => set({ fps })} />
      </Row>
      <Row label="Nostalgia HUD">
        <Switch label="Nostalgia HUD" on={setup.hud} onChange={(hud) => set({ hud })} />
      </Row>
      {setup.hud && (
        <details className={css.more}>
          <summary>More HUD and chat settings</summary>
          <Row label="List my weapons">
            <Switch label="List my weapons" on={setup.weaponList} onChange={(weaponList) => set({ weaponList })} />
          </Row>
          <Row label="Emoticons in chat">
            <Switch label="Emoticons in chat" on={setup.emotes} onChange={(emotes) => set({ emotes })} />
          </Row>
        </details>
      )}
    </div>
  );
}
