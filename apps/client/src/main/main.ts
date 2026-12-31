// Electron main process of Nostalgia's game client. Bundled as ES modules to dist/main.mjs, beside ui/, preload.cjs,
// engine/, client/, halflife/, dod/ and the base lists (scripts/build.ts). It gives the window app://nostalgia (scheme.ts), answers what the
// window asks (host.ts, game-files.ts) and carries the game's datagrams (links.ts). It opens nostalgia:// links.
import { homedir } from "node:os";
import path from "node:path";
import {
  app,
  BrowserWindow,
  dialog,
  type IpcMainEvent,
  type IpcMainInvokeEvent,
  ipcMain,
  net,
  powerSaveBlocker,
  protocol,
  shell,
} from "electron";
import { SKIES } from "@nostalgia/content/node";
import { GITHUB_RELEASES } from "@nostalgia/protocol/githubReleases";
import { isDirect } from "@nostalgia/protocol/joins";
import { type Answer, EVENTS, INVOKE, SEND } from "../shared/api";
import { screenAwake } from "./awake";
import { CHROMIUM_SWITCHES } from "./chromium";
import {
  createGameFiles,
  GAME_SETS,
  type GameFilesStatus,
  type GameSet,
  gameSets,
  steamGameFolders,
} from "./game-files";
import { createClientHost } from "./host";
import { formatAddress, linkInArgs, parseAddress, parseLink, SCHEME } from "./link";
import { createLinks } from "./links";
import { outsideLink } from "./outside";
import { clientPaths } from "./paths";
import { APP_ORIGIN, APP_SCHEME, createAppScheme, isGamePage } from "./scheme";
import { createServerList } from "./servers";
import { loadSettings, saveSettings } from "./settings";
import { createUpdates } from "./updates";

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true },
  },
]);
for (const name of CHROMIUM_SWITCHES) app.commandLine.appendSwitch(name);

const dist = import.meta.dirname;
const paths = clientPaths(app.getPath("userData"));
let settings = loadSettings(paths.settings);
let win: BrowserWindow | undefined;
/** The address of the last nostalgia:// link opened, until the window takes it. */
let pendingLink: string | null = linkFrom(process.argv);

const fetchOut = (url: string, init: RequestInit & { signal: AbortSignal }) => net.fetch(url, init);

function send(channel: string, ...args: unknown[]): void {
  if (win && !win.isDestroyed()) win.webContents.send(channel, ...args);
}

const gameFiles = createGameFiles({
  paths,
  steam: steamGameFolders(process.platform, homedir(), process.env),
  chosen: () => settings,
  changed: (status) => send(EVENTS.gameFiles, status),
  fetch: fetchOut,
});
const host = createClientHost({
  paths,
  build: {
    engine: path.join(dist, "engine"),
    client: path.join(dist, "client"),
    halflife: path.join(dist, "halflife"),
    dod: path.join(dist, "dod"),
    skies: path.join(dist, SKIES),
    lists: dist,
  },
  gameFiles,
  list: createServerList({ fetch: (url, init) => net.fetch(url, init) }),
  fetch: fetchOut,
});
const awake = screenAwake(powerSaveBlocker);
const links = createLinks({
  datagram: (id, datagram) => send(EVENTS.datagram, id, datagram),
  closed: (id, reason) => send(EVENTS.closed, id, reason),
});
// Whether a newer release changes the game: asked of GitHub here, shown in the launcher.
const updates = createUpdates({
  file: paths.updates,
  version: app.getVersion(),
  url: GITHUB_RELEASES,
  platform: process.platform,
  arch: process.arch,
  fetcher: (input, init) => net.fetch(input instanceof URL ? input.href : input, init),
  busy: () => win !== undefined && !win.isDestroyed() && isGamePage(win.webContents.getURL()),
  changed: (view) => send(EVENTS.updates, view),
});

function linkFrom(argv: readonly string[]): string | null {
  const address = linkInArgs(argv);
  return address ? formatAddress(address) : null;
}

/** A nostalgia:// link the system handed over: kept for the window, which is told and brought to the front. */
function openLink(address: string | null): void {
  if (!address) return;
  pendingLink = address;
  send(EVENTS.link);
  showWindow();
}

function showWindow(): void {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

/** The message came from the window's own page, not a frame in it or a page elsewhere. */
function fromWindow(event: IpcMainInvokeEvent | IpcMainEvent): boolean {
  const frame = event.senderFrame;
  return (
    !!win &&
    event.sender === win.webContents &&
    frame === win.webContents.mainFrame &&
    frame.url.startsWith(APP_ORIGIN + "/")
  );
}

function handle(channel: string, action: (...args: unknown[]) => unknown): void {
  ipcMain.handle(channel, async (event, ...args): Promise<Answer<unknown>> => {
    if (!fromWindow(event)) return { error: "Not Nostalgia's window." };
    try {
      return { result: await action(...args) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  });
}

/** The set of game files the window names. */
function gameSet(name: unknown): GameSet {
  const set = gameSets.find((one) => one === name);
  if (!set) throw Error("There are no such game files.");
  return set;
}

async function chooseGameFolder(set: GameSet): Promise<GameFilesStatus> {
  if (!win) return gameFiles.status();
  const { has, holds, setting } = GAME_SETS[set];
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: `Choose the folder that holds ${holds}`,
    properties: ["openDirectory"],
  });
  const folder = filePaths[0];
  if (canceled || !folder) return gameFiles.status();
  if (!has(folder))
    throw Error(`That folder doesn't hold ${holds}. Choose Half-Life's own folder, the one with both inside.`);
  settings = { ...settings, [setting]: folder };
  saveSettings(paths.settings, settings);
  return gameFiles.status();
}

function wire(): void {
  handle(INVOKE.gameFilesStatus, () => gameFiles.status());
  handle(INVOKE.updatesView, () => updates.view());
  handle(INVOKE.updatesCheck, () => updates.check());
  handle(INVOKE.gameFilesInstall, (set) => gameFiles.install(gameSet(set)));
  handle(INVOKE.gameFilesStop, () => gameFiles.stop());
  handle(INVOKE.gameFilesChoose, (set) => chooseGameFolder(gameSet(set)));
  handle(INVOKE.serversList, (refresh) => host.list(refresh === true));
  handle(INVOKE.serversProbe, (address) => host.probe(address));
  handle(INVOKE.serversPlayers, (address) => host.players(address));
  handle(INVOKE.linksTake, () => {
    const address = pendingLink;
    pendingLink = null;
    return address;
  });
  handle(INVOKE.gameCheckPassword, (address, password) => host.checkPassword(address, password));
  handle(INVOKE.gamePrepare, async (address) => {
    const { server, ...prepared } = await host.prepare(address, (progress) => send(EVENTS.prepare, progress));
    if (!isDirect(prepared.game)) links.allow(server);
    return prepared;
  });
  handle(INVOKE.gameOpen, (address) => {
    const server = typeof address === "string" ? parseAddress(address) : undefined;
    if (!server) throw Error("That isn't a server address.");
    return links.open(server);
  });
  ipcMain.on(SEND.gameSend, (event, id: unknown, datagram: unknown) => {
    if (typeof id === "number" && datagram instanceof Uint8Array && fromWindow(event)) links.send(id, datagram);
  });
  ipcMain.on(SEND.gameClose, (event, id: unknown) => {
    if (typeof id === "number" && fromWindow(event)) links.close(id);
  });
  ipcMain.on(SEND.appQuit, (event) => {
    if (fromWindow(event)) app.quit();
  });
}

/**
 * What a game asks of the browser: the mouse to itself, the clipboard for its invite link, and to keep the packs a Quake
 * III Arena server sent when the disk fills up. Nothing else: the window, not the page, makes the game full screen.
 */
const GAME_PERMISSIONS = new Set(["pointerLock", "clipboard-sanitized-write", "persistent-storage"]);

async function openWindow(): Promise<void> {
  win = new BrowserWindow({
    title: "Nostalgia",
    width: 1180,
    height: 760,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: "#09090b",
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(dist, "preload.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      spellcheck: false,
      additionalArguments: [`--nostalgia-version=${app.getVersion()}`],
    },
  });
  const contents = win.webContents;
  win.once("ready-to-show", () => win?.show());
  // The window moves between its own pages (the launcher, then the game page for each join); anything else opens in
  // the browser when it's the site's, or not at all.
  contents.on("will-navigate", (event, url) => {
    if (url.startsWith(APP_ORIGIN + "/")) return;
    event.preventDefault();
    const outside = outsideLink(url);
    if (outside) void shell.openExternal(outside);
  });
  contents.setWindowOpenHandler(({ url }) => {
    const outside = outsideLink(url);
    if (outside) void shell.openExternal(outside);
    return { action: "deny" };
  });
  // A page that goes leaves no link open behind it.
  contents.on("did-start-navigation", ({ isMainFrame, isSameDocument }) => {
    if (isMainFrame && !isSameDocument) links.closeAll();
  });
  contents.on("render-process-gone", () => {
    links.closeAll();
    awake.release();
  });
  // The game page plays full screen, and stays so: the player leaves it through the game's menu, back to the launcher,
  // which has its window back. The window is full screen rather than the page, so Esc is always the game's (it opens
  // the game's menu) and holding it leaves nothing.
  contents.on("did-navigate", (_event, url) => {
    awake.showing(url);
    win?.setFullScreen(isGamePage(url));
    // Back in the launcher: a version check that came due during the match runs now.
    if (!isGamePage(url)) updates.whenDue();
  });
  win.on("leave-full-screen", () => {
    if (win && isGamePage(contents.getURL())) win.setFullScreen(true);
  });
  contents.session.setPermissionRequestHandler((_contents, permission, callback, details) =>
    callback(GAME_PERMISSIONS.has(permission) && details.requestingUrl.startsWith(APP_ORIGIN + "/")),
  );
  contents.session.setPermissionCheckHandler(
    (_contents, permission, origin) => GAME_PERMISSIONS.has(permission) && origin.startsWith(APP_ORIGIN),
  );
  win.on("closed", () => {
    links.closeAll();
    awake.release();
    win = undefined;
  });
  await win.loadURL(`${APP_ORIGIN}/index.html`);
}

// nostalgia:// opens the client. In a checkout the link would open Electron itself, so only an installed client takes it,
// unless NOSTALGIA_LINKS asks for it while working on links.
if (app.isPackaged) app.setAsDefaultProtocolClient(SCHEME);
else if (process.env.NOSTALGIA_LINKS && process.argv[1])
  app.setAsDefaultProtocolClient(SCHEME, process.execPath, [path.resolve(process.argv[1])]);

// macOS hands a link over in an event, which may come before the app is ready.
app.on("open-url", (event, url) => {
  event.preventDefault();
  const address = parseLink(url);
  openLink(address ? formatAddress(address) : null);
});

if (!app.requestSingleInstanceLock()) app.quit();
else {
  // Windows and Linux start the client again with the link as an argument: the first one takes it.
  app.on("second-instance", (_event, argv) => {
    openLink(linkFrom(argv));
    showWindow();
  });
  app.on("activate", () => {
    if (win) showWindow();
    else if (app.isReady()) void openWindow();
  });
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
  app.on("before-quit", () => {
    links.closeAll();
    updates.stop();
    void gameFiles.stop();
  });
  void app.whenReady().then(() => {
    protocol.handle(
      APP_SCHEME,
      createAppScheme({
        ui: path.join(dist, "ui"),
        content: (name) => host.content(name),
        reachable: host.reachable,
        fetchCountry: (url, init) => net.fetch(url, init),
      }),
    );
    wire();
    updates.start();
    return openWindow();
  });
}
