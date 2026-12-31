"use client";

// The page that plays OpenArena (design/openarena-play.html, B Select screen): the player picks one of the game's
// characters, whose colour the page takes, and their settings; then waits, plays, and has the Esc menu. In glass, as every
// page of Nostalgia's; a page whose root has data-costume="openarena" wears the select screen itself (_costume.scss).
// What it does around the game is every id Tech 3 page's (components/shared/useGameScreen.ts).
import { type CSSProperties, useEffect, useState, useSyncExternalStore } from "react";
import type { PasswordDoor } from "@/lib/game/serverPassword";
import { characterOf } from "@/lib/openarena/characters";
import type { OpenArenaSession } from "@/lib/openarena/game";
import { OPENARENA } from "@/lib/openarena/hud/match";
import { mapTitle } from "@/lib/openarena/maps";
import type { OpenArenaSetup } from "@/lib/openarena/setup";
import { guardKeys } from "@/lib/quake3/input";
import type { Box } from "@/lib/shared/pictureSize";
import type { Now } from "@/lib/shared/places";
import type { ScreenServer } from "@/lib/shared/screen";
import type { Brand } from "../game/Brand";
import { LogoIcon } from "../Icons";
import { PasswordForm } from "../join/PasswordForm";
import { AdminMenu } from "../quake3/AdminMenu";
import { GamePills } from "../shared/GamePills";
import { type Licence, LicenceWindow } from "../shared/LicenceWindow";
import { useGameScreen } from "../shared/useGameScreen";
import { Cast } from "./Cast";
import { Figure } from "./Figure";
import { DialsHud } from "./hud/DialsHud";
import { Menu } from "./Menu";
import css from "./Select.module.scss";
import { SetupForm } from "./SetupForm";
import { WaitPanel } from "./WaitPanel";

export type OpenArenaScreenProps = {
  server: ScreenServer;
  /** The mode's picture, or null for one that isn't painted: the scene then has the mode's colours. */
  picture: string | null;
  /** The folder of the characters' pictures (apps/play/src/openarena/art). */
  art: string;
  setup: OpenArenaSetup;
  /** The licence that has to come with the files the server sends. */
  licence: Licence;
  /** Keeps the setup for the next game. */
  keep: (setup: OpenArenaSetup) => void;
  /** Starts the game on `canvas`. Called once. */
  open: (setup: OpenArenaSetup, box: Box, canvas: HTMLCanvasElement, password?: string) => OpenArenaSession;
  /** For a server with a password: asked for before anything of the game loads. */
  password?: PasswordDoor;
  /** The server's map and players now, or null when it can't say. */
  look: () => Promise<Now | null>;
  invite: string;
  exit: { href: string; label: string };
  /** Whose page this is, where it isn't Nostalgia's own. */
  brand?: Brand;
  /** What the game client does its own way: the player has chosen and pressed Join before this page opens. */
  client?: { quit: { run: () => void; keys?: string } };
};

const nothing = () => () => {};
/** Whose files the licence is about, and where their sources are. */
const FILES =
  "OpenArena is a free game: its code, art, sounds and maps are the OpenArena team’s, and come to you under this licence. " +
  "The sources, with Nostalgia’s changes, are at github.com/NostalgiaHQ/Nostalgia-openarena.";

/** The chosen character's colours, for the styles. */
export function coloursOf(character: string): CSSProperties {
  const { colour, light, ink, height, name } = characterOf(character);
  return {
    "--c": colour,
    "--c-light": light,
    "--c-ink": ink,
    "--figure": height,
    "--letters": name.length,
  } as CSSProperties;
}

export function OpenArenaScreen(props: OpenArenaScreenProps) {
  const { server, picture, art, licence, invite, exit, brand, client } = props;
  const screen = useGameScreen({
    ...props,
    now: server,
    guard: guardKeys,
    client: client !== undefined,
    starts: client !== undefined,
  });
  const { canvas, session, view, ask, setup, box, now, playing, menu, reading, read, corner } = screen;
  const hud = session?.hud;
  const match = useSyncExternalStore(hud?.store.subscribe ?? nothing, () => hud?.store.get());
  const ours = match !== undefined && OPENARENA.ours(match);
  /** The game knows a new map before the server's page does. */
  const map = mapTitle((view.played && match?.rules?.map) || now.map);
  const waiting = session !== null && !playing && view.step !== "ended";
  const between = waiting && view.played;
  // Until the server says which map comes, the game still names the one that ended.
  const [ended, setEnded] = useState<string | null>(null);
  useEffect(() => {
    if (playing) setEnded(map);
  }, [playing, map]);
  const coming = between && map === ended ? null : map;
  const choosing = !session && ask.kind === "open" && !client;
  const { name } = characterOf(setup.character);
  return (
    <main className={css.screen} style={coloursOf(setup.character)}>
      {/* SDL finds the canvas by this id. */}
      <canvas ref={canvas} id="canvas" className={css.canvas} aria-label="OpenArena" />
      {!playing && (
        <div className={css.scene} data-step={waiting ? "wait" : "setup"}>
          <div className={css.wall}>{picture && <img src={picture} alt="" />}</div>
          <Figure art={art} of={setup.character} className={css.figure} />
          <p className={css.giant} aria-hidden="true">
            {name}
          </p>
          <header className={css.top}>
            <span className={css.brand}>
              {brand?.mark ?? <LogoIcon />}
              {brand?.name ?? "Nostalgia"}
            </span>
            <nav className={css.links}>
              <button type="button" onClick={() => read("licence")}>
                Licence<span className={css.wide}>&nbsp;and credits</span>
              </button>
              {!session && (
                <a href={exit.href} aria-label={exit.label}>
                  {!brand && <span className={css.wide}>{exit.label}</span>}
                  <span className={brand ? undefined : css.narrow}>Back</span>
                </a>
              )}
            </nav>
          </header>
          <div className={css.hero}>
            <h1>{between ? (coming ?? "The next map") : server.name}</h1>
            <p>{between ? `${coming ? "The next map on" : "On"} ${server.name}` : `${server.modeName} on ${map}`}</p>
            {!waiting && (
              <p>
                {now.players} of {server.slots} players
              </p>
            )}
          </div>
          {choosing && (
            <Cast
              art={art}
              value={setup.character}
              className={css.cast}
              onChange={(character) => screen.change({ ...setup, character })}
            />
          )}
          {ask.kind === "asking" ? (
            <section className={css.slab} aria-label={`Join ${server.name}`}>
              <PasswordForm
                ask={ask}
                onSubmit={screen.submit}
                back={
                  <a className={css.button} href={exit.href}>
                    Back
                  </a>
                }
                join={css.enter ?? ""}
                button={css.button ?? ""}
              />
            </section>
          ) : choosing ? (
            <SetupForm
              setup={setup}
              box={box}
              full={screen.full ? server.slots : null}
              onChange={screen.change}
              onPlay={(chosen) => void screen.play(chosen)}
            />
          ) : view.step === "ended" ? (
            <section className={css.slab} role="alert">
              <h2>The game has ended</h2>
              <p className={css.reason}>{view.reason}</p>
              {/* The engine starts once in a page's life. */}
              <button type="button" className={css.play} onClick={() => window.location.reload()}>
                Play again
              </button>
              <a className={css.button} href={exit.href}>
                {exit.label}
              </a>
            </section>
          ) : (
            waiting && <WaitPanel view={view} server={server.name} map={coming} onCancel={screen.leave} />
          )}
        </div>
      )}
      {reading === "licence" && <LicenceWindow licence={licence} about={FILES} onClose={() => read(null)} />}
      {/* Before the HUD, whose keys must come after the bar's. */}
      {playing && hud && (
        <AdminMenu
          link={hud}
          paused={menu}
          ask={screen.adminAsk}
          typing={screen.typing}
          onOpen={screen.onBar}
          onResume={screen.takeMouse}
        />
      )}
      {playing && hud && ours && setup.hud && (
        <DialsHud
          link={hud}
          paused={menu}
          weaponList={setup.weaponList}
          emoticons={setup.emotes}
          corner={corner}
          onTyping={screen.onTyping}
          onResume={screen.takeMouse}
        />
      )}
      {playing && (
        <GamePills
          fps={view.fps}
          ping={view.ping}
          hidden={menu}
          ours={ours && setup.hud}
          corner={corner}
          taken={screen.taken}
          hint={screen.hint}
          onMenu={screen.openMenu}
        />
      )}
      {playing && menu && (
        <Menu
          server={server.name}
          map={map}
          art={art}
          fps={view.fps}
          ping={view.ping}
          setup={setup}
          box={box}
          invite={invite}
          link={hud}
          onChange={screen.change}
          onFullscreen={screen.toggleFullscreen}
          quit={client?.quit}
          onAdmin={screen.openAdmin}
          onResume={screen.resume}
          onLeave={screen.leave}
        />
      )}
    </main>
  );
}
