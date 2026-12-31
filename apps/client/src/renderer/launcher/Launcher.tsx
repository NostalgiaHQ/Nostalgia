// The launcher (index.html; design/desktop-games.html, Stage): Who's playing?, then the servers of every game. A join gets
// its server ready and opens its game's page, which comes back here on Servers when the match ends, with why in a toast.
// The first join of a game that needs files on this computer gets them first. A nostalgia:// link opens Who's playing? naming its server, and Next joins it.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ListedGame } from "@nostalgia/protocol";
import { openProfileBook } from "@/lib/game/setup/profileBook";
import { touchesProfiles } from "@/lib/game/setup/profileStore";
import type { PlayerProfile } from "@/lib/game/setup/profiles";
import type { ClientApi, GameFilesStatus } from "../../shared/api";
import { GAME_PAGES } from "../../shared/pages";
import { type JoinRequest, prepareJoin, takeNote, takePassedLink } from "../join";
import { serverPasswordDoor } from "../serverPassword";
import { type FilesProblem, FilesScreen } from "./FilesScreen";
import { JoinCard, type JoinPhase } from "./JoinCard";
import { filesOf, SET_FOR } from "./format";
import css from "./Launcher.module.scss";
import type { ServerRow } from "./list";
import { readPins, togglePin } from "./pins";
import { useProfileWindows } from "./ProfileWindows";
import { ServersScreen } from "./ServersScreen";
import { TopBar } from "./TopBar";
import { UpdatesDrawer, useUpdates } from "./Updates";
import { type LinkTarget, WhoScreen } from "./WhoScreen";

/** A server to join, with what the list says about it when it's listed. */
type JoinTarget = { address: string; name: string; game: ListedGame; locked?: boolean; listed?: JoinRequest["listed"] };

type Props = { api: ClientApi; local: Storage; session: Storage };

export function Launcher({ api, local, session }: Props) {
  const book = useMemo(
    () =>
      openProfileBook({
        local,
        session,
        // The launcher keeps no admin secret: each server's is the game page's (game/main.tsx).
        server: "client",
        watch: (onChange) => {
          const onStorage = (e: StorageEvent) => {
            if (e.storageArea === local && touchesProfiles(e.key)) onChange();
          };
          window.addEventListener("storage", onStorage);
          return () => window.removeEventListener("storage", onStorage);
        },
      }),
    [local, session],
  );
  const [profiles, setProfiles] = useState(() => book.list());
  const reread = useCallback(() => setProfiles(book.list()), [book]);
  useEffect(() => book.watch(reread), [book, reread]);
  const [picked, setPicked] = useState<string | undefined>(() => book.tab().profile?.id);
  const profile = profiles.find((p) => p.id === picked) ?? book.tab().profile;
  const pick = useCallback(
    (id: string) => {
      book.choose(id);
      setPicked(id);
    },
    [book],
  );

  const windows = useProfileWindows({ book, local, profiles, onChanged: reread, picked: profile?.id, onPick: pick });

  // Back from a match, this window has chosen who's playing: it opens on Servers.
  const [screen, setScreen] = useState<"who" | "servers" | "files">(() => (book.tab().chosen ? "servers" : "who"));

  const [files, setFiles] = useState<GameFilesStatus | null>(null);
  const [problem, setProblem] = useState<FilesProblem | null>(null);
  useEffect(() => {
    void api.gameFiles.status().then(setFiles);
    return api.gameFiles.onChange(setFiles);
  }, [api]);
  /** A server picked before its game's files were here: it's joined once they are. */
  const [waiting, setWaiting] = useState<{ target: JoinTarget; who: PlayerProfile } | null>(null);
  const missing = (game: ListedGame) => {
    const set = SET_FOR[game];
    return set !== undefined && !(files && filesOf(files, set).ready);
  };
  const waits = waiting ? SET_FOR[waiting.target.game] : undefined;
  const arrived = waiting !== null && !missing(waiting.target.game);
  // With the game here, only the map pack is missing, and a join that waits for it needs no more asking.
  useEffect(() => {
    if (waits && !arrived && files?.games[waits] && !files.installing && !files.note) void api.gameFiles.install(waits);
  }, [api, files, waits, arrived]);

  const [pins, setPins] = useState(() => readPins(local));
  const togglePinned = useCallback((address: string) => setPins(togglePin(local, address)), [local]);

  const [link, setLink] = useState<LinkTarget | null>(null);
  useEffect(() => {
    // A link that came mid-match, the game page handed back; otherwise the one the main process holds, if any.
    const passed = takePassedLink(session);
    const take = (first?: string) =>
      void (first ? Promise.resolve(first) : api.links.take()).then((address) => {
        if (!address) return;
        setLink({ address });
        setScreen("who");
        api.servers.probe(address).then(
          (probe) =>
            probe &&
            setLink((l) =>
              l?.address === address
                ? { address, name: probe.name, map: probe.map, game: probe.game, locked: probe.locked }
                : l,
            ),
          () => {},
        );
      });
    take(passed);
    return api.links.onLink(() => take());
  }, [api, session]);

  const updates = useUpdates(api);
  const [showUpdates, setShowUpdates] = useState(false);

  const [toast, setToast] = useState<string | null>(() => {
    const note = takeNote(session);
    return note ? `${note.server}: ${note.reason}` : null;
  });
  useEffect(() => {
    if (!toast) return;
    const gone = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(gone);
  }, [toast]);

  const [joining, setJoining] = useState<{ target: JoinTarget; who: PlayerProfile; phase: JoinPhase } | null>(null);
  const prepare = (target: JoinTarget, who: PlayerProfile, password: string | undefined) => {
    setJoining({ target, who, phase: { kind: "preparing", progress: null } });
    book.save(who.id, { used: Date.now() });
    pick(who.id);
    const request = {
      address: target.address,
      profile: who.id,
      password,
      listed: target.listed,
      locked: target.locked,
    };
    prepareJoin(api, session, request, (progress) =>
      setJoining((j) => j && { ...j, phase: { kind: "preparing", progress } }),
    ).then(
      ({ game }) => location.assign(GAME_PAGES[game]),
      (error: unknown) =>
        setJoining((j) => j && { ...j, phase: { kind: "failed", message: (error as Error).message } }),
    );
  };
  const join = (target: JoinTarget, who: PlayerProfile | undefined = profile, allowed = false) => {
    if (!who) return setScreen("who");
    // First of all: nothing is fetched for a server that won't let the player in.
    if (target.locked && !allowed) return setJoining({ target, who, phase: { kind: "serverPassword" } });
    setJoining(null);
    if (missing(target.game)) {
      setProblem(null);
      setWaiting({ target, who });
      return setScreen("files");
    }
    // Only Counter-Strike's servers have admins by password.
    if (target.game === "cs16" && who.password.kind === "ask") setJoining({ target, who, phase: { kind: "password" } });
    else prepare(target, who, undefined);
  };
  const joinNow = useRef(join);
  joinNow.current = join;
  useEffect(() => {
    if (!waiting || !arrived) return;
    setWaiting(null);
    setScreen("servers");
    // Its password was asked for before the wait.
    joinNow.current(waiting.target, waiting.who, true);
  }, [waiting, arrived]);
  const joinRow = (row: ServerRow) =>
    join({
      address: row.address,
      name: row.name,
      game: row.game,
      locked: row.locked,
      listed: row.listed ? { name: row.name, country: row.country, mode: row.mode } : undefined,
    });
  /** Next, as `id` (the profile picked, unless a key or a double-click on another said). */
  const next = (id: string | undefined = profile?.id) => {
    const who = profiles.find((p) => p.id === id);
    if (!who) return;
    pick(who.id);
    // A link names no game. One that didn't answer is taken for Counter-Strike's, as an address alone always was.
    if (link)
      join(
        { address: link.address, name: link.name || link.address, game: link.game ?? "cs16", locked: link.locked },
        who,
      );
    else setScreen("servers");
  };

  const asked = joining?.target.locked ? joining.target.address : undefined;
  const door = useMemo(
    () => (asked === undefined ? undefined : serverPasswordDoor(api, session, asked)),
    [api, session, asked],
  );

  const busy = windows.open || joining !== null;
  const onServers = screen === "servers" && profile !== undefined && !link;

  return (
    <main className={css.launcher}>
      <TopBar
        version={api.version}
        updates={updates}
        onUpdates={() => setShowUpdates(true)}
        onFiles={files && screen !== "files" ? () => setScreen("files") : undefined}
        me={
          onServers
            ? { profile, onSwitch: () => setScreen("who"), onSettings: () => windows.showSettings(profile.id) }
            : undefined
        }
      />
      {screen === "files" && files ? (
        <FilesScreen
          api={api}
          status={files}
          waiting={waiting?.target.name}
          problem={problem}
          onProblem={setProblem}
          onBack={() => {
            setWaiting(null);
            setScreen(book.tab().chosen ? "servers" : "who");
          }}
        />
      ) : onServers ? (
        <ServersScreen
          api={api}
          pins={pins}
          onTogglePin={togglePinned}
          onSwitch={() => setScreen("who")}
          onJoin={joinRow}
          busy={busy}
        />
      ) : (
        <WhoScreen
          profiles={profiles}
          picked={profile?.id}
          onPick={pick}
          onNext={next}
          onSettings={windows.showSettings}
          onAdd={windows.addProfile}
          link={link}
          onDropLink={() => setLink(null)}
          busy={busy}
        />
      )}
      {windows.windows}
      {joining && (
        <JoinCard
          server={joining.target.name}
          profile={joining.who.setup.name}
          phase={joining.phase}
          door={door}
          onAllowed={() => join(joining.target, joining.who, true)}
          onPassword={(password) => prepare(joining.target, joining.who, password)}
          onBack={() => setJoining(null)}
        />
      )}
      {showUpdates && updates && (
        <UpdatesDrawer
          view={updates}
          // The answer comes back through onChange, as every check's does.
          onCheck={() => void api.updates.check().catch(() => {})}
          onClose={() => setShowUpdates(false)}
        />
      )}
      {toast && (
        <div className={css.toast} role="status">
          {toast}
          <button type="button" aria-label="Dismiss" onClick={() => setToast(null)}>
            ×
          </button>
        </div>
      )}
    </main>
  );
}
