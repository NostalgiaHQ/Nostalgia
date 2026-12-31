// The windows over the launcher that change a profile: its settings (the play page's setup window, with Done, and a part
// for each game with settings of its own), and the editor for its name, avatar and password. A new profile opens in its settings as soon as
// it's made (profileSettings.ts).
import { type ReactNode, useState } from "react";
import { PlaySetupWindow } from "@/components/game/setup/PlaySetupWindow";
import { ProfileEditor } from "@/components/game/setup/ProfileEditor";
import { SetupRows as EtRows } from "@/components/et/SetupRows";
import { Cast } from "@/components/openarena/Cast";
import { Settings as OpenArenaRows } from "@/components/openarena/Settings";
import { SetupRows as Quake3Rows } from "@/components/quake3/SetupRows";
import type { ProfileBook } from "@/lib/game/setup/profileBook";
import { draftPassword, editDraft, newDraft, type ProfileDraft } from "@/lib/game/setup/profileDraft";
import { nameTaken, type PlayerProfile } from "@/lib/game/setup/profiles";
import { nameProblem } from "@/lib/game/setup/setup";
import { GAMES } from "../../../../site/src/lib/servers";
import { ART, PICTURES } from "../pictures";
import css from "./Launcher.module.scss";
import { forgetOwn, keepSettings, makeProfile, openSettings, type Settings } from "./profileSettings";

/** The content the spray picker reads Half-Life's logos from (src/main/host.ts LOCAL_CONTENT). */
const LOCAL_CONTENT = "content/local/";
const STORAGE_FULL = "Couldn't keep it: the storage is full.";

type Options = {
  book: ProfileBook;
  local: Storage;
  profiles: readonly PlayerProfile[];
  /** Reads the profiles again after a change. */
  onChanged: () => void;
  /** Who's picked: a new profile may start from their settings. */
  picked: string | undefined;
  onPick: (id: string) => void;
};
type Editing = { id: string | undefined; draft: ProfileDraft };

export type ProfileWindows = {
  /** One is open: the keys of the screen behind wait. */
  open: boolean;
  showSettings: (id: string) => void;
  addProfile: () => void;
  windows: ReactNode;
};

export function useProfileWindows({ book, local, profiles, onChanged, picked, onPick }: Options): ProfileWindows {
  const [settings, setSettings] = useState<Settings | undefined>(undefined);
  const [editing, setEditing] = useState<Editing | undefined>(undefined);
  const find = (id: string | undefined) => profiles.find((p) => p.id === id);

  const saveSettings = () => {
    if (!settings) return;
    const kept = find(settings.id)?.setup.name ?? settings.setup.name;
    const name = nameProblem(settings.setup.name) === undefined ? settings.setup.name.trim() : kept;
    keepSettings(book, local, { ...settings, setup: { ...settings.setup, name } });
    setSettings(undefined);
    onChanged();
  };
  const openEditor = (id: string | undefined) => {
    const edited = find(id);
    setEditing({ id, draft: edited ? editDraft(edited) : newDraft(profiles) });
  };
  const copyFrom = find(picked);
  const saveEditor = (draft: ProfileDraft): string | undefined => {
    if (!editing) return undefined;
    const { id } = editing;
    if (id === undefined) {
      const made = makeProfile(book, local, draft, copyFrom);
      if (!made) return STORAGE_FULL;
      setEditing(undefined);
      onChanged();
      onPick(made.id);
      setSettings(made);
      return undefined;
    }
    const kept = find(id);
    if (!kept) return STORAGE_FULL;
    // The settings window open for this profile keeps what it changed, with the new name.
    const here = settings?.id === id ? settings : undefined;
    const setup = { ...(here?.setup ?? kept.setup), name: draft.name.trim() };
    const change = { avatar: draft.avatar, password: draftPassword(draft), setup };
    if (!book.save(id, change, here?.picture)) return STORAGE_FULL;
    if (here) setSettings({ ...here, setup });
    setEditing(undefined);
    onChanged();
    return undefined;
  };
  const deleteEdited = () => {
    const id = editing?.id;
    if (id === undefined) return;
    book.remove(id);
    forgetOwn(local, id);
    setEditing(undefined);
    if (settings?.id === id) setSettings(undefined);
    onChanged();
  };

  const inSettings = settings && find(settings.id);
  const edited = find(editing?.id);
  // The game plays full screen, whatever this window's size.
  const box = { width: screen.width, height: screen.height, ratio: devicePixelRatio };

  return {
    open: settings !== undefined || editing !== undefined,
    showSettings: (id) => setSettings(openSettings(book, local, id)),
    addProfile: () => openEditor(undefined),
    windows: (
      <>
        {settings && inSettings && (
          <PlaySetupWindow
            key={settings.id}
            profile={inSettings}
            setup={settings.setup}
            onSetup={(next) =>
              setSettings((s) => s && { ...s, setup: typeof next === "function" ? next(s.setup) : next })
            }
            picture={settings.picture}
            onPicture={(picture) => setSettings((s) => s && { ...s, picture })}
            nameTaken={nameTaken(profiles, settings.setup.name, settings.id)}
            contentBase={LOCAL_CONTENT}
            pictures={PICTURES}
            onEdit={() => openEditor(settings.id)}
            onPlay={saveSettings}
            onCancel={() => setSettings(undefined)}
            others={{
              own: "CS 1.6, Half-Life and Day of Defeat",
              games: [
                {
                  place: "game:quake3",
                  name: GAMES.quake3.name,
                  section: "Game settings",
                  panel: (
                    <div className={css.own}>
                      <Quake3Rows
                        setup={settings.quake3}
                        box={box}
                        onChange={(quake3) => setSettings((s) => s && { ...s, quake3 })}
                      />
                    </div>
                  ),
                },
                {
                  place: "game:et",
                  name: GAMES.et.name,
                  section: "Game settings",
                  panel: (
                    <div className={css.own}>
                      <EtRows setup={settings.et} box={box} onChange={(et) => setSettings((s) => s && { ...s, et })} />
                    </div>
                  ),
                },
                {
                  place: "game:openarena",
                  name: GAMES.openarena.name,
                  section: "Game settings",
                  panel: (
                    <div className={css.own}>
                      <Cast
                        art={ART}
                        value={settings.openarena.character}
                        onChange={(character) =>
                          setSettings((s) => s && { ...s, openarena: { ...s.openarena, character } })
                        }
                      />
                      <OpenArenaRows
                        setup={settings.openarena}
                        box={box}
                        onChange={(openarena) => setSettings((s) => s && { ...s, openarena })}
                      />
                    </div>
                  ),
                },
              ],
            }}
          />
        )}
        {editing && (editing.id === undefined || edited) && (
          <ProfileEditor
            editing={edited}
            initial={editing.draft}
            profiles={profiles}
            copyFrom={copyFrom}
            inClear={false}
            onCancel={() => setEditing(undefined)}
            onSave={saveEditor}
            onDelete={deleteEdited}
          />
        )}
      </>
    ),
  };
}
