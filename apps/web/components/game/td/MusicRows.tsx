// Tower Defence's music in the Esc menu: which theme, and how loud.
import { MUSIC_THEMES, MUSIC_VOLUMES, type MusicChoice } from "@/lib/game/td/music";
import { Pick } from "../setup/controls";
import css from "../setup/PlaySetup.module.scss";

export function MusicRows({ music, onChange }: { music: MusicChoice; onChange: (music: MusicChoice) => void }) {
  return (
    <div className={`${css.rows} ${css.rowsInLine}`}>
      <span>Theme</span>
      <Pick
        label="Theme"
        options={MUSIC_THEMES.map(({ id, name }) => ({ value: id, label: name }))}
        value={music.theme}
        onChange={(theme) => onChange({ ...music, theme })}
      />
      <span>Volume</span>
      <Pick
        label="Volume"
        options={MUSIC_VOLUMES.map(({ id, name }) => ({ value: id, label: name }))}
        value={music.volume}
        onChange={(volume) => onChange({ ...music, volume })}
      />
    </div>
  );
}
