// Tower Defence's music in the Esc menu: how loud it is.
import { MUSIC_VOLUMES, type MusicChoice } from "@/lib/game/td/music";
import { Pick } from "../setup/controls";
import css from "../setup/PlaySetup.module.scss";

export function MusicRows({ music, onChange }: { music: MusicChoice; onChange: (music: MusicChoice) => void }) {
  return (
    <div className={`${css.rows} ${css.rowsInLine}`}>
      <span>Volume</span>
      <Pick
        label="Volume"
        options={MUSIC_VOLUMES.map(({ id, name }) => ({ value: id, label: name }))}
        value={music.volume}
        onChange={(volume) => onChange({ volume })}
      />
    </div>
  );
}
