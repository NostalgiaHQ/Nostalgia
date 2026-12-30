"use client";

// The screens around a match without a game running, for the dev pages (app/dev/screens): who's playing, the settings,
// loading, a map change, the Esc menu over a picture of a match, a full server and a failed join. They render only in
// the browser, where the player profiles are; this page's are its own, and gone with it.
import { type GoldSrcMode, modOf } from "@nostalgia/protocol";
import { useEffect, useState } from "react";
import { DEV_MAPS } from "@/lib/game/devMaps";
import { GAME_CLIENTS } from "@/lib/game/gameClients";
import { previewState } from "@/lib/game/match/preview";
import { MatchStore } from "@/lib/game/match/store";
import type { JoinStatus } from "@/lib/game/session";
import { DEFAULT_PICTURE } from "@/lib/game/setup/picture";
import { memoryStorage, openProfileBook, type ProfileBook } from "@/lib/game/setup/profileBook";
import { newProfile } from "@/lib/game/setup/profiles";
import { addProfile } from "@/lib/game/setup/profileStore";
import scene from "../../../site/src/assets/shots/game/classic-bomb-planted.webp";
import { EndWindow } from "./EndWindow";
import { FullServerWindow } from "./FullServerWindow";
import { GameMenu } from "./GameMenu";
import { DEFAULT_RADAR_STYLE } from "@/lib/game/setup/radarStyle";
import { DEFAULT_SUIT_CROSSHAIR } from "@/lib/game/setup/suitCrosshair";
import type { GameServerInfo } from "./GameScreen";
import css from "./GameScreen.module.scss";
import { LoadingBackdrop, LoadingView } from "./LoadingView";
import { PlayStart } from "./setup/PlayStart";

const SCREENS = ["before", "who", "loading", "change", "menu", "full", "ended"] as const;
type Screen = (typeof SCREENS)[number];
const isScreen = (value: string | undefined): value is Screen => SCREENS.some((s) => s === value);

const EXIT = { href: "/", label: "Back to servers" };
const STATUS: JoinStatus = {
  stage: "files",
  progress: { engine: 1, files: 0.62, map: 0, connect: 0 },
  downloaded: 31_600_000,
  toDownload: 51_000_000,
  detail: "Downloading game files",
};

function previewBook(names: readonly string[]): ProfileBook {
  const local = memoryStorage();
  names.forEach((name, i) => addProfile(local, newProfile(`preview-${i}`, name, [], i + 1)));
  return openProfileBook({ local, session: memoryStorage(), server: "preview" });
}

export function ScreensPreview({ screen: asked, mode, map }: { screen?: string; mode: GoldSrcMode; map: string }) {
  const screen = isScreen(asked) ? asked : "before";
  const [client, setClient] = useState<{ book: ProfileBook; store: MatchStore } | null>(null);
  const [picture, setPicture] = useState(DEFAULT_PICTURE);
  const [crosshair, setCrosshair] = useState(DEFAULT_SUIT_CROSSHAIR);
  const [radar, setRadar] = useState(DEFAULT_RADAR_STYLE);
  useEffect(() => {
    const store = new MatchStore();
    store.update(() => previewState("countdown", Date.now()));
    setClient({ book: previewBook(screen === "who" ? ["BunnyHop", "Pike", "Tundra"] : ["BunnyHop"]), store });
  }, [screen]);
  if (!client) return null;

  const server: GameServerInfo = {
    id: "preview",
    name: "Nostalgia Server",
    map,
    players: 9,
    slots: 22,
    region: null,
    amxx: true,
    mode,
  };
  const nothing = () => {};
  const plays = GAME_CLIENTS[modOf(mode)];
  return (
    <div className={css.game} data-mode={mode}>
      {screen === "menu" ? (
        <>
          <img src={scene.src} alt="" style={{ inlineSize: "100%", blockSize: "100%", objectFit: "cover" }} />
          <GameMenu
            server={server.name}
            map={map}
            fullscreen
            note={null}
            extras={{ invite: "https://example.test/join" }}
            leaveTo={EXIT.label}
            fullscreenKeys="Alt + Enter"
            onPick={nothing}
            store={client.store}
            picture={picture}
            onPicture={setPicture}
            crosshair={plays.crosshair === "suitCrosshair" ? crosshair : undefined}
            onCrosshair={setCrosshair}
            radar={plays.radar ? radar : undefined}
            onRadar={setRadar}
          />
        </>
      ) : screen === "loading" || screen === "change" ? (
        <LoadingView
          server={server}
          status={STATUS}
          name="BunnyHop"
          map={map}
          leave={screen === "change" ? { kind: "leave", onLeave: nothing } : { kind: "cancel", href: "/" }}
          pictures={DEV_MAPS}
        />
      ) : screen === "full" || screen === "ended" ? (
        <LoadingBackdrop server={server} pictures={DEV_MAPS} />
      ) : (
        <LoadingView
          server={server}
          status={null}
          name=""
          map={map}
          leave={{ kind: "cancel", href: "/" }}
          pictures={DEV_MAPS}
        />
      )}
      {(screen === "before" || screen === "who") && (
        <PlayStart
          server={server}
          pictures={DEV_MAPS}
          book={client.book}
          contentBase="/content/"
          exitHref="/"
          onPlay={nothing}
        />
      )}
      {(screen === "full" || screen === "ended") && (
        <div className={`glass ${css.end}`}>
          {screen === "full" ? (
            <FullServerWindow
              server={server}
              why="full"
              count={{ players: 22, slots: 22 }}
              wait={undefined}
              exit={EXIT}
              onKeepTrying={nothing}
              onStop={nothing}
            />
          ) : (
            <EndWindow
              kind="failed"
              server={server.name}
              message="The server didn't answer. It may be restarting."
              exit={EXIT}
              onAgain={nothing}
            />
          )}
        </div>
      )}
    </div>
  );
}
