// Servers (design/desktop-games.html, Stage): the picked server fills the window, with its facts and Join; one list of
// every game's servers is on the right, pinned ones on top; the game modes are in the dock. The list is the site's, with
// each server's ping and players asked of it over UDP. Arrows move, Enter or a double-click joins, Esc goes back to
// Who's playing?.
import { useEffect, useRef, useState } from "react";
import { LockIcon, PinIcon, PlayIcon, SearchIcon } from "@/components/Icons";
import { ago, count, GAMES } from "../../../../site/src/lib/servers";
import type { ClientApi } from "../../shared/api";
import { Backdrop } from "./Backdrop";
import { pingLevel, pingText, playersText } from "./format";
import css from "./Launcher.module.scss";
import { filterRows, type ServerRow, serverRows, type Shown, stepRow } from "./list";
import { ModeDock } from "./ModeDock";
import { HOME_PICTURE, modeName, rowThumb, scenePictures } from "./modes";
import { useServers } from "./useServers";

type Props = {
  api: ClientApi;
  pins: readonly string[];
  onTogglePin: (address: string) => void;
  onSwitch: () => void;
  onJoin: (row: ServerRow) => void;
  /** A window is open over the screen: its keys wait. */
  busy: boolean;
};

const GAME_TABS = [
  { game: undefined, name: "All" },
  { game: "cs16", name: "Counter-Strike" },
  { game: "quake3", name: "Quake III" },
  { game: "hldm", name: "Half-Life" },
  { game: "dod", name: "Day of Defeat" },
] as const;

export function ServersScreen({ api, pins, onTogglePin, onSwitch, onJoin, busy }: Props) {
  const { view, probes, loading, refresh } = useServers(api, pins);
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState<Shown>({});
  const [selected, setSelected] = useState<string | undefined>(undefined);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(tick);
  }, []);

  const rows = filterRows(serverRows(view?.servers ?? [], probes, pins), { query, ...shown });
  const current = rows.find((r) => r.address === selected) ?? rows[0];
  const pinned = rows.filter((r) => r.pinned);
  const rest = rows.filter((r) => !r.pinned);

  // The page takes the picked server's colour.
  const mode = current?.mode;
  useEffect(() => {
    const root = document.documentElement;
    if (mode) root.dataset.mode = mode;
    return () => void delete root.dataset.mode;
  }, [mode]);

  const keys = useRef({ rows, current, query });
  keys.current = { rows, current, query };
  useEffect(() => {
    if (busy) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      const { rows: list, current: row, query: typed } = keys.current;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const next = stepRow(list, row?.address, e.key === "ArrowDown" ? 1 : -1);
        setSelected(next);
        if (next) document.getElementById(rowId(next))?.scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter" && row && joinsOnEnter(e.target)) {
        e.preventDefault();
        onJoin(row);
      } else if (e.key === "Escape") {
        if (typed) setQuery("");
        else onSwitch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onJoin, onSwitch]);

  const people = (view?.servers ?? []).reduce((n, s) => n + Math.max(0, s.players - s.bots), 0);
  const canRefresh = !loading && view !== null && now >= view.refreshAt;
  const row = (r: ServerRow) => (
    <Row
      key={r.address}
      row={r}
      picked={r === current}
      onPick={() => setSelected(r.address)}
      onJoin={() => onJoin(r)}
    />
  );

  return (
    <>
      <Backdrop pictures={current ? scenePictures(current) : [HOME_PICTURE]} mode={current?.mode} soft={!current} />
      <div className={css.main}>
        {current ? (
          <section key={current.address} className={css.now} aria-label={current.name}>
            <p className={css.line}>
              {GAMES[current.game].name}
              {current.mode !== "unknown" && `, ${modeName(current.mode)}`}
            </p>
            <h1>{current.name}</h1>
            <dl>
              <div>
                <dt>Map</dt>
                <dd>{current.map || "Not known"}</dd>
              </div>
              <div>
                <dt>Players</dt>
                <dd>{playersText(current)}</dd>
              </div>
              <div>
                <dt>Ping</dt>
                <dd>{pingText(current.ping)}</dd>
              </div>
            </dl>
            <div className={css.acts}>
              <button type="button" className="btn primary lg" onClick={() => onJoin(current)}>
                {current.locked ? <LockIcon /> : <PlayIcon />}
                {current.locked ? "Enter password" : "Join"}
              </button>
              <button
                type="button"
                className="btn lg"
                aria-pressed={current.pinned}
                title={current.pinned ? "Take it off the top of the list" : "Keep it at the top of the list"}
                onClick={() => onTogglePin(current.address)}
              >
                <PinIcon />
                {current.pinned ? "Unpin" : "Pin"}
              </button>
            </div>
            <p className={css.address}>
              {current.address}
              {current.country && ` · ${current.country}`}
              {!current.listed && " · not on the server list now"}
            </p>
          </section>
        ) : (
          <span />
        )}
        <section className={css.panel} aria-label="Servers">
          <label className={css.search}>
            <SearchIcon />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search servers, maps or modes"
              aria-label="Search servers, maps or modes"
              spellCheck={false}
            />
          </label>
          <div className={css.games} role="group" aria-label="Game">
            {GAME_TABS.map(({ game, name }) => (
              <button
                key={name}
                type="button"
                aria-pressed={shown.game === game && (game !== undefined || !shown.mode)}
                onClick={() => setShown(game ? { game } : {})}
              >
                {name}
              </button>
            ))}
          </div>
          <div className={css.rows}>
            {pinned.length > 0 && (
              <>
                <h2>Pinned</h2>
                <ul>{pinned.map(row)}</ul>
                {rest.length > 0 && <h2>All servers</h2>}
              </>
            )}
            <ul>{rest.map(row)}</ul>
            {rows.length === 0 && (
              <p className={css.empty}>
                {view?.error && !view.servers.length
                  ? view.error
                  : loading && !view
                    ? "Asking for servers…"
                    : query || shown.game || shown.mode
                      ? "No server matches."
                      : "No servers online right now."}
              </p>
            )}
          </div>
          <footer className={css.foot}>
            <span>
              {view && view.generatedAt > 0 && (
                <>
                  {count(view.servers.length, "server")}, {count(people, "player")} · {ago(view.generatedAt, now)}
                </>
              )}
              {view?.error && view.servers.length > 0 && <span className={css.problem}> {view.error}</span>}
            </span>
            <button type="button" className="btn" disabled={!canRefresh} onClick={refresh}>
              Refresh
            </button>
          </footer>
        </section>
      </div>
      <ModeDock shown={shown} onShow={setShown} />
    </>
  );
}

type RowProps = { row: ServerRow; picked: boolean; onPick: () => void; onJoin: () => void };

function Row({ row, picked, onPick, onJoin }: RowProps) {
  const picture = rowThumb(row);
  return (
    <li>
      <button
        id={rowId(row.address)}
        type="button"
        className={css.row}
        aria-current={picked}
        onClick={onPick}
        onDoubleClick={onJoin}
      >
        <span className={css.icon} data-mode={row.mode}>
          {picture && <img src={picture} alt="" />}
        </span>
        <span className={css.words}>
          <b>{row.name}</b>
          <small>
            {[modeName(row.mode), row.locked && "Password", row.map, row.country].filter(Boolean).join(" · ")}
          </small>
        </span>
        <span className={css.numbers}>
          <b>
            {row.players}/{row.slots}
          </b>
          <small data-level={typeof row.ping === "number" ? pingLevel(row.ping) : undefined}>
            {pingText(row.ping)}
          </small>
        </span>
      </button>
    </li>
  );
}

/** Enter joins from the list, the search or nowhere in particular; on any other button it presses that button. */
const joinsOnEnter = (target: EventTarget | null) =>
  !(target instanceof HTMLButtonElement) || target.classList.contains(css.row ?? "");

const rowId = (address: string) => `server-${address.replaceAll(/[^\w-]/g, "_")}`;
