"use client";

// The page that plays Quake III Arena (design/quake3-play.html, option B): the server over its mode's picture with one
// glass card, which turns from the setup into the wait; then the game, with only two small solid pills over it, and the
// Esc menu. What it does around the game, and its look, are every id Tech 3 page's (components/shared/useGameScreen.ts,
// GameScene.tsx).
import { useState, useSyncExternalStore } from "react";
import { guardKeys } from "@/lib/quake3/input";
import type { OwnFile } from "@/lib/quake3/ownFile";
import { ownHud } from "@/lib/quake3/hud/match";
import type { Session } from "@/lib/quake3/session";
import type { PasswordDoor } from "@/lib/game/serverPassword";
import type { Quake3Setup } from "@/lib/quake3/setup";
import type { Box } from "@/lib/shared/pictureSize";
import type { Now } from "@/lib/shared/places";
import type { ScreenServer } from "@/lib/shared/screen";
import type { Brand } from "../game/Brand";
import { GamePills } from "../shared/GamePills";
import { type Exit, GameScene, ReadLink } from "../shared/GameScene";
import { type Licence, LicenceWindow } from "../shared/LicenceWindow";
import page from "../shared/Page.module.scss";
import { useGameScreen } from "../shared/useGameScreen";
import { AdminMenu } from "./AdminMenu";
import { GameMenu } from "./GameMenu";
import { ArenaHud } from "./hud/ArenaHud";
import { OwnFileCard } from "./OwnFileCard";
import css from "./Quake3.module.scss";
import { OwnFileRow, SetupCard } from "./SetupCard";

export type Quake3ScreenProps = {
  server: ScreenServer;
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
  look: () => Promise<Now | null>;
  invite: string;
  exit: Exit;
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
  const { canvas, session, view, setup, box, now, playing, menu, reading, read, corner } = screen;
  const hud = session?.hud;
  const ours = useSyncExternalStore(
    hud?.store.subscribe ?? nothing,
    () => hud !== undefined && ownHud(hud.store.get()),
  );

  return (
    <main className={page.screen}>
      {/* SDL finds the canvas by this id. */}
      <canvas ref={canvas} id="canvas" className={css.canvas} aria-label="Quake III Arena" />
      {!playing && (
        <GameScene
          game="Quake III Arena"
          server={server}
          map={now.map}
          picture={picture}
          exit={exit}
          brand={brand}
          screen={screen}
          links={<ReadLink onRead={() => read("licence")}>Licence</ReadLink>}
        >
          {own && !ownAt ? (
            <OwnFileCard
              file={own}
              onAdded={(kept) => setOwnAt(kept ? "browser" : "page")}
              exit={exit}
              keeper={client ? "Nostalgia" : "browser"}
            />
          ) : (
            !client && (
              <SetupCard
                setup={setup}
                box={box}
                full={screen.full ? server.slots : null}
                onChange={screen.change}
                onPlay={(chosen) => void screen.play(chosen)}
              >
                {own && (
                  <OwnFileRow
                    name={own.name}
                    kept={ownAt === "browser"}
                    onRemove={() => void own.remove().then(() => setOwnAt(null))}
                  />
                )}
              </SetupCard>
            )
          )}
        </GameScene>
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
          fps={setup.fps ? view.fps : null}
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
