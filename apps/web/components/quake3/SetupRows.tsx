// The settings a player may change before the game and during it: the picture's size with what it costs, the weapon,
// the field of view, the mouse and the HUD.
import type { Box } from "@/lib/shared/pictureSize";
import { FIELD_OF_VIEW, type Quake3Setup, SENSITIVITY } from "@/lib/quake3/setup";
import { Row, Slider, Switch } from "../shared/controls";
import { PictureSize } from "../shared/PictureSize";

type Props = { setup: Quake3Setup; box: Box; onChange: (setup: Quake3Setup) => void };

export function SetupRows({ setup, box, onChange }: Props) {
  const set = (part: Partial<Quake3Setup>) => onChange({ ...setup, ...part });
  return (
    <>
      <PictureSize value={setup.size} box={box} onChange={(size) => set({ size })} />
      <Row label="Show my weapon">
        <Switch label="Show my weapon" on={setup.weapon} onChange={(weapon) => set({ weapon })} />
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
      <Row label="FPS counter (F8)">
        <Switch label="FPS counter" on={setup.fps} onChange={(fps) => set({ fps })} />
      </Row>
      <Row label="Nostalgia HUD">
        <Switch label="Nostalgia HUD" on={setup.hud} onChange={(hud) => set({ hud })} />
      </Row>
      {setup.hud && (
        <>
          <Row label="List my weapons">
            <Switch label="List my weapons" on={setup.weaponList} onChange={(weaponList) => set({ weaponList })} />
          </Row>
          <Row label="Emoticons in chat">
            <Switch label="Emoticons in chat" on={setup.emotes} onChange={(emotes) => set({ emotes })} />
          </Row>
        </>
      )}
    </>
  );
}
