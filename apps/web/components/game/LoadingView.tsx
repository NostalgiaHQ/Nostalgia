// The loading screen, one for every game mode (design/play-glass-loading.html, option 1): the mode's wallpaper and
// title, the map in a frame beside its name, and a strip along the bottom with a segmented progress bar per stage and
// who you join as. It shows for a map change mid-match too, over the engine's console, as the next map loads
// (lib/game/mapChange). Its wallpaper stands behind the setup window and the window a join ends in.
import { mapKindLabel } from "@nostalgia/protocol/mapKind";
import Link from "next/link";
import { type CSSProperties, type ReactNode, useState } from "react";
import { loadingArt } from "@/lib/game/loadingArt";
import { megabytes, progressPercent, type Stage, stages, stageWeights } from "@/lib/game/content/plan";
import type { JoinStatus } from "@/lib/game/session";
import { type Brand, BrandLine } from "./Brand";
import type { GameServerInfo } from "./GameScreen";
import css from "./LoadingView.module.scss";
import { backdropOf, markShown, wasShown } from "./mapArt";
import { ModeTitle } from "./ModeTitle";

const labels: Record<Stage, string> = { engine: "Engine", files: "Game files", map: "Map", connect: "Connect" };
const STAGES = stages.map((s) => `${stageWeights[s]}fr`).join(" ");

type Props = {
  server: GameServerInfo;
  /** Until Play, show only the backdrop behind the setup window. */
  status: JoinStatus | null;
  name: string;
  /** The map loading; null while a map change hasn't said which map is next. */
  map: string | null;
  /** Joining: Cancel goes back to `href`. A map change mid-match: Leave server, as in the Esc menu. */
  leave: { kind: "cancel"; href: string } | { kind: "leave"; onLeave: () => void };
  /** Where the page serves the maps' and the modes' pictures from; without it, words on the mode's colour. */
  pictures?: string;
  /** Whose page this is: in the corner, in place of the mode's title. */
  brand?: Brand;
};

/**
 * The map's picture in its frame. It fades in once it has loaded (at once if this page has shown it already); a map
 * without one, or one that fails, has no frame.
 */
function MapTile({ map, pictures }: { map: string; pictures?: string }) {
  const picture = backdropOf(map, pictures);
  const [state, setState] = useState<"loading" | "shown" | "failed">(() =>
    picture && wasShown(picture.src) ? "shown" : "loading",
  );
  if (!picture || state === "failed") return null;
  return (
    <div className={css.tile}>
      <img
        className={css.picture}
        data-shown={state === "shown" ? "" : undefined}
        src={picture.src}
        width={picture.width}
        height={picture.height}
        alt=""
        decoding="async"
        onLoad={() => {
          markShown(picture.src);
          setState("shown");
        }}
        onError={() => setState("failed")}
      />
    </div>
  );
}

type SceneProps = Pick<Props, "server" | "pictures" | "brand"> & {
  /** What a screen reader hears of it; without one it's only a picture. */
  label?: string;
  /** The mode's title in the corner; not behind the setup window, which would cover half of it. */
  title?: boolean;
  children?: ReactNode;
};

function Scene({ server, pictures, brand, label, title = true, children }: SceneProps) {
  const art = loadingArt(server.mode, pictures);
  return (
    <div
      className={`glass ${css.loading}`}
      data-mode={art.mode}
      style={{ "--scene": art.image ? `url("${art.image}")` : "none" } as CSSProperties}
      {...(label ? { role: "status", "aria-live": "polite", "aria-label": label } : { "aria-hidden": true })}
    >
      <div className={css.scene} />
      {(brand || title) && (
        <div className={css.title}>{brand ? <BrandLine brand={brand} /> : <ModeTitle art={art} />}</div>
      )}
      {children}
    </div>
  );
}

/** The mode's wallpaper and title alone, behind the window that says how a join ended. */
export function LoadingBackdrop({ server, pictures, brand }: Pick<Props, "server" | "pictures" | "brand">) {
  return <Scene server={server} pictures={pictures} brand={brand} />;
}

export function LoadingView({ server, status, name, map, leave, pictures, brand }: Props) {
  if (!status) return <Scene server={server} pictures={pictures} brand={brand} title={false} />;
  const changing = leave.kind === "leave";
  const about = [
    map && server.name,
    map && mapKindLabel(map),
    server.region,
    server.slots ? `${server.players} of ${server.slots} players` : null,
  ];
  return (
    <Scene
      server={server}
      pictures={pictures}
      brand={brand}
      label={changing ? `Changing map on ${server.name}` : `Joining ${server.name}`}
    >
      <div className={css.destination}>
        {map && <MapTile key={map} map={map} pictures={pictures} />}
        <div className={css.description}>
          {/* The mode's title gave the corner to the brand. */}
          <strong>
            {changing ? "Changing map" : brand ? loadingArt(server.mode, pictures).name : "Joining server"}
          </strong>
          <b>{map || server.name}</b>
          <span>{about.filter(Boolean).join(" · ")}</span>
        </div>
      </div>
      <LoadingStrip status={status} name={name} leave={leave} />
    </Scene>
  );
}

function LoadingStrip({ status, name, leave }: Pick<Props, "name" | "leave"> & { status: JoinStatus }) {
  const current = status.stage === "playing" ? "connect" : status.stage;
  const detail =
    status.toDownload > 0 && status.downloaded < status.toDownload
      ? `${status.detail} · ${megabytes(status.downloaded)} of ${megabytes(status.toDownload)} MB`
      : status.detail;
  return (
    <div className={css.strip} style={{ "--stages": STAGES } as CSSProperties}>
      <div className={css.progress}>
        <div className={css.transfer}>
          <span>{detail}</span>
          <b>{progressPercent(status.progress)}%</b>
        </div>
        <div className={css.segs}>
          {stages.map((s) => (
            <span key={s}>
              <i style={{ width: `${Math.round(status.progress[s] * 100)}%` }} />
            </span>
          ))}
        </div>
        <div className={css.seglab}>
          {stages.map((s) => (
            <span key={s} className={s === current ? css.on : undefined}>
              {labels[s]}
              {s === current && status.progress[s] > 0 && status.progress[s] < 1
                ? ` ${Math.floor(status.progress[s] * 100)}%`
                : ""}
            </span>
          ))}
        </div>
      </div>
      <div className={css.who}>
        <span>
          <small>{leave.kind === "leave" ? "Playing as" : "Joining as"}</small>
          <b>{name}</b>
        </span>
        {leave.kind === "leave" ? (
          <button type="button" className="btn" onClick={leave.onLeave}>
            Leave server
          </button>
        ) : (
          <Link className="btn" href={leave.href}>
            Cancel
          </Link>
        )}
      </div>
    </div>
  );
}
