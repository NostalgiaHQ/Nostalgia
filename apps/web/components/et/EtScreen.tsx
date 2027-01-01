"use client";

// The page that plays Enemy Territory, after Quake III Arena's (components/quake3/Quake3Screen.tsx): the server over its
// mode's picture with one glass card, which turns from the setup into the wait; then the game with our own HUD and menus
// (EtMatch.tsx) and the Esc menu. What it does around the game, and its look, are every id Tech 3 page's
// (components/shared/useGameScreen.ts, GameScene.tsx).
import { useEffect, useMemo, useState } from "react";
import type { Hud } from "@/lib/et/hud/link";
import { derived, type Source } from "@/lib/et/hud/source";
import { useSource } from "@/lib/et/hud/useSource";
import type { Session } from "@/lib/et/session";
import { type EtSetup, gameName, NAME_LENGTH } from "@/lib/et/setup";
import { watchTab } from "@/lib/et/tab";
import type { PasswordDoor } from "@/lib/game/serverPassword";
import type { Box } from "@/lib/shared/pictureSize";
import type { Now } from "@/lib/shared/places";
import type { ScreenServer } from "@/lib/shared/screen";
import type { Brand } from "../game/Brand";
import { GamePills } from "../shared/GamePills";
import { type Exit, GameScene, ReadLink } from "../shared/GameScene";
import { type Licence, LicenceWindow } from "../shared/LicenceWindow";
import page from "../shared/Page.module.scss";
import { SetupForm } from "../shared/SetupForm";
import { useGameScreen } from "../shared/useGameScreen";
import { AdminMenu } from "./AdminMenu";
import css from "./Et.module.scss";
import { EtMatch } from "./EtMatch";
import { GameMenu } from "./GameMenu";
import { KeysWindow } from "./KeysWindow";
import { SetupRows } from "./SetupRows";
import { useInput } from "./useInput";
import { useLayers } from "./useLayers";
import { ET_WINDOW } from "./window";

export { ET_WINDOW };

export type EtScreenProps = {
  server: ScreenServer;
  /** The mode's picture, or null for one that isn't painted: the scene then has the mode's colours. */
  picture: string | null;
  setup: EtSetup;
  /** The licence that has to come with the files the server sends. */
  licence: Licence;
  /** Keeps the setup for the next game. */
  keep: (setup: EtSetup) => void;
  /** Starts the game on `canvas`. Called once. */
  open: (setup: EtSetup, box: Box, canvas: HTMLCanvasElement, password?: string) => Session<Hud>;
  /** For a server with a password: asked for before anything of the game loads. */
  password?: PasswordDoor;
  /** The server's map and players now, or null when it can't say. */
  look: () => Promise<Now | null>;
  invite: string;
  exit: Exit;
  /** Whose page this is, where it isn't Nostalgia's own. */
  brand?: Brand;
  /** What the game client does its own way: the player has chosen and pressed Join before this page opens. */
  client?: EtClient;
};

export type EtClient = {
  /** Closes the app, from the Esc menu. The window plays full screen by itself, so nothing here offers that. */
  quit: { run: () => void; keys?: string };
};

/** Whose files the licence is about. */
const FILES =
  "id Software gives away Wolfenstein: Enemy Territory. Its files come to you from this server under this licence.";
const NO_TITLE: Source<string> = { get: () => "", subscribe: () => () => {} };

export function EtScreen(props: EtScreenProps) {
  const { server, picture, licence, invite, exit, brand, client } = props;
  const [game, setGame] = useState<Session<Hud> | null>(null);
  const layers = useLayers(game);
  const { to, guard, release } = useInput();
  const screen = useGameScreen({
    ...props,
    now: server,
    open: (...asked: Parameters<EtScreenProps["open"]>) => {
      const opened = props.open(...asked);
      to(opened.controls);
      setGame(opened);
      return opened;
    },
    guard,
    client: client !== undefined,
    // From the launcher.
    starts: client !== undefined,
    busy: layers.busy,
  });
  const { canvas, session, view, setup, box, now, playing, inGame, menu, reading, read, corner } = screen;
  // The server knows a map by its file, and the running game by its name.
  const title = useSource(
    useMemo(() => (game ? derived(game.hud.match, ({ map }) => map?.title ?? "") : NO_TITLE), [game]),
  );
  const map = (playing && title) || now.map;

  useEffect(() => (session ? watchTab(window, session) : undefined), [session]);
  useEffect(() => {
    if (!inGame) release();
  }, [inGame, release]);
  const { interrupt } = layers;
  useEffect(() => {
    if (menu) interrupt();
  }, [menu, interrupt]);
  const open = (what: "join" | "scores" | "vote") => {
    if (what === "join") screen.closeMenu();
    else screen.resume();
    layers.ask(what);
  };

  return (
    <main className={css.game}>
      {/* The engine finds the canvas by this id. */}
      <canvas ref={canvas} id="canvas" className={css.canvas} aria-label="Enemy Territory" />
      {/* Before the HUD, whose keys must come after the bar's. */}
      {playing && session && (
        <AdminMenu
          hud={session.hud}
          paused={menu}
          ask={screen.adminAsk}
          typing={screen.typing}
          onOpen={screen.onBar}
          onResume={() => {
            // A menu of the game's under it keeps the mouse.
            if (!layers.busy) screen.takeMouse();
          }}
        />
      )}
      {playing && session && (
        <EtMatch
          session={session}
          layers={layers}
          setup={setup}
          onSetup={screen.change}
          paused={menu}
          corner={corner}
          fps={setup.fps ? view.fps : null}
          givingUp={session.snapshot().givingUp}
          onTyping={screen.onTyping}
          onResume={screen.takeMouse}
        />
      )}
      {playing && (
        <div className={`${page.screen} ${page.clear} ${css.pills}`}>
          <GamePills
            fps={null}
            ping={view.ping}
            hidden={menu}
            ours
            counts={false}
            corner={corner}
            // With a menu of the game's open there is nothing to click but that.
            taken={screen.taken || layers.busy}
            hint={screen.hint && !layers.busy}
            onMenu={screen.openMenu}
          />
        </div>
      )}
      {(!playing || menu) && (
        // Its setup is long: in a low window the card is lower.
        <div className={`${ET_WINDOW} ${page.screen} ${page.clear}`} data-long>
          {!playing && (
            <GameScene
              game="Enemy Territory"
              server={server}
              map={map}
              picture={picture}
              exit={exit}
              brand={brand}
              screen={screen}
              links={
                <>
                  <ReadLink onRead={() => read("keys")}>Keys</ReadLink>
                  <ReadLink onRead={() => read("licence")}>Licence</ReadLink>
                </>
              }
            >
              {!client && (
                <SetupForm
                  name={setup.name}
                  longest={NAME_LENGTH}
                  inGame={gameName}
                  full={screen.full ? server.slots : null}
                  onPlay={(name) => void screen.play({ ...setup, name })}
                >
                  <SetupRows setup={setup} box={box} onChange={screen.change} />
                </SetupForm>
              )}
            </GameScene>
          )}
          {playing && menu && session && (
            <GameMenu
              server={server.name}
              map={map}
              fps={view.fps}
              ping={view.ping}
              setup={setup}
              box={box}
              invite={invite}
              hud={session.hud}
              over={layers.facts.over}
              onChange={screen.change}
              onAsk={open}
              onAdmin={screen.openAdmin}
              onFullscreen={screen.toggleFullscreen}
              quit={client?.quit}
              onRead={read}
              onResume={screen.resume}
              onLeave={screen.leave}
            />
          )}
          {reading === "licence" && <LicenceWindow licence={licence} about={FILES} onClose={() => read(null)} />}
          {reading === "keys" && <KeysWindow onClose={() => read(null)} />}
        </div>
      )}
    </main>
  );
}
