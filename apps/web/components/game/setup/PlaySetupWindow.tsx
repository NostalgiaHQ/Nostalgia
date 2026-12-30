"use client";

// Option B in design/play-glass.html. PlayStart owns the join draft so changing sections never
// resets a choice. The desktop launcher reuses these panels with Done/Cancel and its own profile editor.
import { modOf } from "@nostalgia/protocol";
import Link from "next/link";
import { type Dispatch, type SetStateAction, useId, useRef, useState } from "react";
import type { LogoSource } from "@/lib/game/setup/join";
import type { PlayerProfile } from "@/lib/game/setup/profiles";
import { nameProblem, type PlaySetup } from "@/lib/game/setup/setup";
import { radarStyleSummary } from "@/lib/game/setup/radarStyle";
import { suitCrosshairSummary } from "@/lib/game/setup/suitCrosshair";
import type { GameServerInfo } from "../GameScreen";
import { backdropOf } from "../mapArt";
import { ControlSettings } from "./ControlSettings";
import { CrosshairPicker, crosshairSummary } from "./CrosshairPicker";
import { EffectsSettings, GraphicsSettings, PresetLink } from "./GraphicsSettings";
import { reopen, useModal } from "./modal";
import shared from "./PlaySetup.module.scss";
import { type OtherGame, type Place, SetupMenu } from "./SetupMenu";
import { type AdminField, SetupProfile } from "./SetupProfile";
import css from "./SetupWindow.module.scss";
import { RadarPicker } from "./RadarPicker";
import { SuitCrosshairPicker } from "./SuitCrosshairPicker";
import { SprayPicker, spraySummary } from "./SprayPicker";

type Props = {
  server?: GameServerInfo;
  pictures?: string;
  profile: PlayerProfile;
  setup: PlaySetup;
  onSetup: Dispatch<SetStateAction<PlaySetup>>;
  picture: string | null;
  onPicture: (picture: string | null) => void;
  nameTaken: boolean;
  contentBase: LogoSource;
  exitHref?: string;
  admin?: AdminField;
  failure?: string;
  onEdit: () => void;
  onSwitch?: () => void;
  onPlay: () => void;
  onCancel?: () => void;
  /** Another game the profile has settings for, in a section of its own. */
  other?: OtherGame;
};

export function PlaySetupWindow({
  server,
  pictures,
  profile,
  setup,
  onSetup: setSetup,
  picture,
  onPicture,
  nameTaken,
  contentBase,
  exitHref = "/",
  admin,
  failure,
  onEdit,
  onSwitch,
  onPlay,
  onCancel,
  other,
}: Props) {
  const mod = modOf(server?.mode);
  const dialog = useRef<HTMLDialogElement>(null);
  const play = useRef<HTMLButtonElement>(null);
  const pane = useRef<HTMLElement>(null);
  const [section, setSection] = useState<Place>("Profile");
  const id = useId();
  useModal(dialog, play);

  const problem = nameProblem(setup.name) ? "Check name" : admin?.problem ? "Check admin password" : undefined;
  // A profile's settings outside a game are for both of the games these sections are about.
  const both = !server;
  const map = server && backdropOf(server.map, pictures);
  // A shortcut leaves the panel that contained the focused button. Move focus into the new one.
  const open = (next: Place) => {
    setSection(next);
    requestAnimationFrame(() => {
      const current = pane.current;
      if (!current) return;
      const invalid = current.querySelector<HTMLElement>('input[aria-invalid="true"]');
      (invalid ?? current).focus();
    });
  };

  return (
    <dialog
      ref={dialog}
      className={`glass ${shared.setup} ${css.dialog}`}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onCancel?.();
      }}
      onClose={() => reopen(dialog.current, false)}
    >
      <form
        className={`win ${css.window}`}
        onSubmit={(event) => {
          event.preventDefault();
          if (!problem) onPlay();
        }}
      >
        <h1 className="sr-only" id={id}>
          {onCancel ? "Profile settings" : "Before you play"}
        </h1>
        <div className={css.middle}>
          <SetupMenu
            profile={profile}
            name={setup.name}
            section={section}
            onSection={setSection}
            onEdit={onEdit}
            onSwitch={onSwitch}
            other={other}
            radar={both || mod === "cstrike"}
          />
          <section className={css.pane} key={section} ref={pane} tabIndex={-1} aria-labelledby={id + "-section"}>
            <header>
              <h2 id={id + "-section"}>
                {section === "Profile" ? "Player profile" : section === "other" ? other?.name : section}
              </h2>
              {section === "Profile" && (
                <button type="button" className="btn" onClick={onEdit}>
                  <span aria-hidden="true">✎</span>
                  {onCancel ? "Edit profile" : "Edit avatar"}
                </button>
              )}
              {section === "Spray" && <small>{spraySummary(setup.spray)}</small>}
              {section === "Crosshair" && !both && (
                <small>
                  {mod === "valve" ? suitCrosshairSummary(setup.suitCrosshair) : crosshairSummary(setup.crosshair)}
                </small>
              )}
              {section === "Radar" && <small>{radarStyleSummary(setup.radar)}</small>}
              {section === "Display" && <small>Graphics preset</small>}
              {section === "Effects" && <PresetLink profile={setup.profile} onDisplay={() => open("Display")} />}
            </header>
            {section === "Profile" && (
              <SetupProfile
                mod={mod}
                setup={setup}
                setSetup={setSetup}
                admin={admin}
                nameTaken={nameTaken}
                contentBase={contentBase}
                picture={picture}
                onSection={open}
              />
            )}
            {section === "Spray" && (
              <SprayPicker
                base={contentBase}
                spray={setup.spray}
                picture={picture}
                onChange={(spray, next) => {
                  setSetup((s) => ({ ...s, spray }));
                  onPicture(next);
                }}
              />
            )}
            {section === "Crosshair" && both && <h3 className={css.group}>Counter-Strike 1.6</h3>}
            {section === "Crosshair" && (both || mod === "cstrike") && (
              <CrosshairPicker
                crosshair={setup.crosshair}
                onChange={(crosshair) => setSetup((s) => ({ ...s, crosshair }))}
              />
            )}
            {section === "Crosshair" && both && <h3 className={css.group}>Half-Life</h3>}
            {section === "Crosshair" && (both || mod === "valve") && (
              <SuitCrosshairPicker
                crosshair={setup.suitCrosshair}
                onChange={(suitCrosshair) => setSetup((s) => ({ ...s, suitCrosshair }))}
              />
            )}
            {section === "Radar" && both && <h3 className={css.group}>Counter-Strike 1.6</h3>}
            {section === "Radar" && (
              <RadarPicker
                radar={setup.radar}
                pictures={pictures}
                fps={setup.fps}
                onChange={(radar) => setSetup((s) => ({ ...s, radar }))}
              />
            )}
            {section === "Controls" && <ControlSettings mod={mod} setup={setup} setSetup={setSetup} />}
            {section === "Display" && <GraphicsSettings setup={setup} onChange={setSetup} />}
            {section === "Effects" && <EffectsSettings mod={mod} setup={setup} onChange={setSetup} />}
            {section === "other" && other?.panel}
          </section>
        </div>
        <div className={css.footer}>
          {problem ? (
            <button type="button" className={css.issue} onClick={() => open("Profile")}>
              {problem}
            </button>
          ) : failure ? (
            <span className={css.problem} role="alert">
              {failure}
            </span>
          ) : (
            server && (
              <div className={css.server}>
                {map && (
                  <img
                    alt=""
                    src={map.src}
                    onError={(e) => {
                      e.currentTarget.hidden = true;
                    }}
                  />
                )}
                <span>
                  <b>{server.map}</b>
                  {server.name}
                </span>
              </div>
            )
          )}
          <span className={shared.spacer} />
          {onCancel ? (
            <button type="button" className="btn" onClick={onCancel}>
              Cancel
            </button>
          ) : (
            <Link className="btn" href={exitHref}>
              Back
            </Link>
          )}
          <button ref={play} type="submit" className={`btn primary ${css.play}`} disabled={!!problem}>
            {onCancel ? (
              "Done"
            ) : (
              <>
                <span aria-hidden="true">▶</span> Play
              </>
            )}{" "}
            <kbd>Enter</kbd>
          </button>
        </div>
      </form>
    </dialog>
  );
}
