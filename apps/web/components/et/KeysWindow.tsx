// Every key and what it does, before the game and from the Esc menu, by the names the player's keyboard has for them.
import { KEY_LIST, type KeyRow } from "@/lib/et/keyList";
import { keyName, type Layout } from "@/lib/et/keyNames";
import { TextWindow } from "../shared/TextWindow";
import css from "./KeysWindow.module.scss";
import { useLayout } from "./useLayout";

const ABOUT = "They are the game’s own.";
/** For a browser that doesn't say what is printed on the keys. */
const BY_PLACE = " They go by their place: on another keyboard, press what is where an English one has them.";

export function KeysWindow({ onClose }: { onClose: () => void }) {
  const layout = useLayout();
  return (
    <TextWindow title="Keys" about={ABOUT + (layout ? "" : BY_PLACE)} label="Keys" wide onClose={onClose}>
      <div className={css.groups}>
        {KEY_LIST.map(({ title, rows }) => (
          <section key={title} className={css.group}>
            <h3>{title}</h3>
            <dl>
              {rows.map((row) => (
                <div key={row.does}>
                  <dt>
                    <Keys row={row} layout={layout} />
                  </dt>
                  <dd>{row.does}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </TextWindow>
  );
}

function Keys({ row: { keys, to }, layout }: { row: KeyRow; layout: Layout | null }) {
  const shown = to ? [keys[0]!, keys.at(-1)!] : keys;
  return shown.map((code, i) => (
    <span key={code}>
      {to && i > 0 && "to "}
      <kbd>{keyName(code, layout)}</kbd>
    </span>
  ));
}
