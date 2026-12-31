"use client";

// The page that plays Quake III Arena (design/quake3-play.html, option B): the server over its mode's picture with one
// glass card, which turns from the setup into the wait; then the game, with only two small solid pills over it, and the
// Esc menu. What it does around the game is every id Tech 3 page's (components/shared/useGameScreen.ts).
import { useState, useSyncExternalStore } from "react";
import { guardKeys } from "@/lib/quake3/input";
import type { OwnFile } from "@/lib/quake3/ownFile";
import { ownHud } from "@/lib/quake3/hud/match";
import type { Session } from "@/lib/quake3/session";
import type { PasswordDoor } from "@/lib/game/serverPassword";
import type { Quake3Setup } from "@/lib/quake3/setup";
import type { Box } from "@/lib/shared/pictureSize";
import type { Brand } from "../game/Brand";
import { LogoIcon } from "../Icons";
import { PasswordForm } from "../join/PasswordForm";
import { GamePills } from "../shared/GamePills";
import { JoinCard } from "../shared/JoinCard";
import { type Licence, LicenceWindow } from "../shared/LicenceWindow";
import { useGameScreen } from "../shared/useGameScreen";
import { AdminMenu } from "./AdminMenu";
import { GameMenu } from "./GameMenu";
import { ArenaHud } from "./hud/ArenaHud";
import { OwnFileCard } from "./OwnFileCard";
import css from "./Quake3.module.scss";
import { OwnFileRow, SetupCard } from "./SetupCard";

export type Quake3Server = {
  name: string;
  map: string;
  players: number;
  slots: number;
  /** Its mode, in words. The page's root has it as `data-mode`, for the colours. */
  modeName: string;
};

export type Quake3ScreenProps = {
  server: Quake3Server;
  /** The mode's picture, or null for one that isn't painted: the scene then has the mode's colours. */
  picture: string | null;
  setup: Quake3Setup;
  /** The file this server's players bring themselves, or null when it sends every file. */
  own: OwnFile | null;
  /** The licence that has to come with the files the server sends. */
  licence: Licence;
  /** Keeps the setup for the next game. */
  keep: (setup: Quake3Setup) => void;
  /** Starts the game on `canvas`. Called once. */
  open: (setup: Quake3Setup, box: Box, canvas: HTMLCanvasElement, password?: string) => Session;
  /** For a server with a password: asked for before anything of the game loads. */
  password?: PasswordDoor;
  /** The server's map and players now, or null when it can't say. */
  look: () => Promise<{ map: string; players: number } | null>;
  invite: string;
  exit: { href: string; label: string };
  /** Whose page this is, where it isn't Nostalgia's own. */
  brand?: Brand;
  /** What the game client does its own way: the player has chosen and pressed Join before this page opens. */
  client?: Quake3Client;
};

export type Quake3Client = {
  /** Closes the app, from the Esc menu. The window plays full screen by itself, so nothing here offers that. */
  quit: { run: () => void; keys?: string };
};

const nothing = () => () => {};
/** Whose files the licence is about. */
const FILES =
  "id Software gives away Quake III Arena’s demo and its 1.32 patch. Their files come to you under this licence.";

export function Quake3Screen(props: Quake3ScreenProps) {
  const { server, picture, own, licence, invite, exit, brand, client } = props;
  /** Where the player's own file is: in this browser, in the page while it is open, or not here yet. */
  const [ownAt, setOwnAt] = useState<"browser" | "page" | null>(own?.here ? "browser" : null);
  const screen = useGameScreen({
    ...props,
    now: server,
    guard: guardKeys,
    client: client !== undefined,
    // From the launcher, but for a file the player has to bring.
    starts: client !== undefined && (!own || ownAt !== null),
  });
  const { canvas, session, view, ask, setup, box, now, playing, menu, reading, setReading, corner } = screen;
  const allowed = ask.kind === "open";
  const hud = session?.hud;
  const ours = useSyncExternalStore(
    hud?.store.subscribe ?? nothing,
    () => hud !== undefined && ownHud(hud.store.get()),
  );

  return (
    <main className={css.screen}>
      {/* SDL finds the canvas by this id. */}
      <canvas ref={canvas} id="canvas" className={css.canvas} aria-label="Quake III Arena" />
      {!playing && (
        <div className={css.scene}>
          <div className={css.wall}>{picture && <img src={picture} alt="" />}</div>
          <header className={css.top}>
            <span className={css.brand}>
              {brand?.mark ?? <LogoIcon />}
              {brand?.name ?? "Nostalgia"}
            </span>
            <nav className={css.links}>
              <button type="button" className={css.link} onClick={() => setReading(true)}>
                Licence
              </button>
              {!session && (
                <a className={css.link} href={exit.href} aria-label={exit.label}>
                  {brand ? (
                    <>
                      Back<span className={css.wide}>&nbsp;to {brand.name}</span>
                    </>
                  ) : (
                    exit.label
                  )}
                </a>
              )}
            </nav>
          </header>
          {reading && <LicenceWindow licence={licence} about={FILES} onClose={() => setReading(false)} />}
          <div className={css.hero}>
            <p className={css.status} data-live={view.step !== "ended" || undefined}>
              {session && view.step !== "ended" ? `Joining as ${setup.name}` : `Quake III Arena, ${server.modeName}`}
            </p>
            <h1>{server.name}</h1>
            <dl>
              <div>
                <dt>Map</dt>
                <dd>{now.map}</dd>
              </div>
              <div>
                <dt>Players</dt>
                <dd>
                  {now.players} of {server.slots}
                </dd>
              </div>
            </dl>
          </div>
          {ask.kind === "asking" ? (
            <section className={css.card} aria-label={`Join ${server.name}`}>
              <PasswordForm
                ask={ask}
                onSubmit={screen.submit}
                back={
                  <a className={css.button} href={exit.href}>
                    Back
                  </a>
                }
                join={`${css.main} ${css.enter}`}
                button={css.button ?? ""}
              />
            </section>
          ) : !allowed ? null : !session && own && !ownAt ? (
            <OwnFileCard
              file={own}
              onAdded={(kept) => setOwnAt(kept ? "browser" : "page")}
              exit={exit}
              keeper={client ? "Nostalgia" : "browser"}
            />
          ) : !session ? (
            client ? null : (
              <SetupCard setup={setup} box={box} onChange={screen.change} onPlay={screen.play}>
                {own && (
                  <OwnFileRow
                    name={own.name}
                    kept={ownAt === "browser"}
                    onRemove={() => void own.remove().then(() => setOwnAt(null))}
                  />
                )}
              </SetupCard>
            )
          ) : view.step === "ended" ? (
            <section className={css.card} role="alert">
              <h2>The game has ended</h2>
              <p className={css.reason}>{view.reason}</p>
              {/* The engine starts once in a page's life. */}
              <button type="button" className={css.main} onClick={() => window.location.reload()}>
                Play again
              </button>
              <a className={css.button} href={exit.href}>
                {exit.label}
              </a>
            </section>
          ) : (
            <JoinCard view={view} server={server.name} map={now.map} onCancel={screen.leave} />
          )}
        </div>
      )}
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
        <ArenaHud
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
        <GameMenu
          server={server.name}
          map={now.map}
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
