// Electron main process. Bundled to dist/main.cjs; __dirname is dist/, next to ui/, preload.cjs and the tray icons.
// It gives the app's servers (fleet.ts) a window, a tray, a folder picker and the clipboard.
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { app, BrowserWindow, clipboard, dialog, ipcMain, type IpcMainInvokeEvent, shell } from 'electron'
import { REPOSITORY, repositoryLink } from '../../../../packages/protocol/src/releases.ts'
import { websiteLink } from '../../../../packages/protocol/src/website.ts'
import { type DesktopUpload, type FleetCall, type ServerCall, serverTopics } from '../shared/desktop.ts'
import { GAMES } from '../shared/games.ts'
import { channels, fleetChannels } from '../shared/types.ts'
import * as amxx from '../games/goldsrc/amxx.ts'
import type { Controller } from './controller.ts'
import { createFleet, type FleetInstance } from './fleet.ts'
import { CHOSEN_GAMES, createGameFolders } from './game-folders.ts'
import { GITHUB_RELEASES } from '../../../../packages/protocol/src/githubReleases.ts'
import { PACK_FOLDER, packAt } from '../games/cs16/map-pack.ts'
import { createServices, servicesPort } from './services.ts'
import { registryUrl } from './registry.ts'
import * as tray from './tray.ts'
import type { TrayAction } from './tray-menu.ts'

const page = path.join(__dirname, 'ui', 'index.html')
/** Where the app keeps what it ships beside its code: its resources, or build/ in a checkout. */
const resources = app.isPackaged ? process.resourcesPath : path.join(app.getAppPath(), 'build')
const bundle = amxx.supported ? path.join(resources, amxx.bundleName) : null
const pack = packAt(path.join(resources, PACK_FOLDER))
let fleet: FleetInstance
let win: BrowserWindow
let quitting = false
let shutdown: Promise<void> | undefined
let dockRetry: NodeJS.Timeout | undefined
let background = false
const mac = process.platform === 'darwin'
// On Linux the tray shows where the desktop hosts status icons (KDE, XFCE, Ubuntu's GNOME). Where none does, starting
// Nostalgia Server again brings the hidden window back (second-instance).
const hasTray = ['darwin', 'win32', 'linux'].includes(process.platform)

function hideWindow() {
  if (!tray.current() || quitting || background) return
  background = true
  win.hide()
  if (mac) {
    app.dock?.hide()
    // macOS may ignore a second hide within a second of the first.
    dockRetry = setTimeout(() => {
      if (background && !quitting && app.dock?.isVisible()) app.dock?.hide()
    }, 1100)
  }
}

function showWindow() {
  if (!win || win.isDestroyed() || quitting) return
  const hidden = background
  background = false
  clearTimeout(dockRetry)
  if (mac && !app.dock?.isVisible()) app.dock?.show()
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
  // What it missed while it was hidden.
  if (hidden) fleet.refresh()
}

/** Tells the window something, unless it's hidden. */
function tell(channel: 'server' | 'fleet', news: unknown) {
  if (!background && win && !win.isDestroyed()) win.webContents.send(channel, news)
}

function runTray(action: TrayAction) {
  if (!('server' in action)) return action.do === 'show' ? showWindow() : app.quit()
  const controller = fleet.get(action.server)
  if (action.do === 'start') controller?.startIfIdle()
  else if (action.do === 'stop') void controller?.server.stop()
  else if (controller) clipboard.writeText(controller.address())
}

function refreshTray() {
  if (hasTray && !quitting) tray.refresh(fleet.view().servers, runTray)
}

function handle(channel: string, action: (arg: unknown) => unknown): void {
  ipcMain.handle(channel, async (event: IpcMainInvokeEvent, arg: unknown) => {
    if (
      event.sender !== win.webContents ||
      event.senderFrame !== win.webContents.mainFrame ||
      event.senderFrame.url !== pathToFileURL(page).href
    )
      throw Error('Invalid sender.')
    try {
      return { result: await action(arg) }
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) }
    }
  })
}

/** Runs a page's call about one of the servers. */
function serverCall(input: unknown): unknown {
  const { id, name, arg } = (input ?? {}) as Partial<ServerCall>
  const controller = typeof id === 'number' ? fleet.get(id) : undefined
  if (!controller) throw Error('That server is gone.')
  if (!name || !channels.includes(name)) throw Error('Unknown call.')
  const result = controller.handlers[name](arg)
  return name === 'copy' ? clipboard.writeText(String(result)) : result
}

/** Runs a page's call about the list of servers. */
function fleetCall(input: unknown): unknown {
  const { name, arg } = (input ?? {}) as Partial<FleetCall>
  if (name === 'uploadPart') {
    const { game, ...part } = arg as DesktopUpload
    return fleet.upload(game, part)
  }
  if (!name || !fleetChannels.includes(name)) throw Error('Unknown call.')
  return fleet.handlers[name](arg)
}

function configure() {
  const data = app.getPath('userData')
  const folders = createGameFolders(data, app.isPackaged ? undefined : path.join(app.getAppPath(), 'server-data'))
  const directDir = path.join(
    app.isPackaged ? path.join(process.resourcesPath, 'app.asar.unpacked', 'dist') : __dirname,
    'direct'
  )
  const registry = registryUrl(process.env.NOSTALGIA_REGISTRY)
  fleet = createFleet({
    data,
    folder: folders.of,
    choose: {
      games: CHOSEN_GAMES,
      ask: async game => {
        const { filePaths } = await dialog.showOpenDialog(win, {
          title: `Choose ${GAMES[game].files.own}`,
          properties: ['openDirectory']
        })
        return filePaths[0]
      },
      keep: folders.keep
    },
    // The window is the page: no server's port can clash with it.
    webPort: 0,
    downloadsEngines: true,
    host: {
      bundle,
      pack,
      packFetch: fetch,
      hasTray,
      services: createServices(servicesPort(), registry, directDir),
      directDir,
      registry,
      version: app.getVersion(),
      install: 'desktop',
      releases: GITHUB_RELEASES
    },
    attach: (id: number, controller: Controller) => {
      for (const topic of serverTopics)
        controller.server.on(topic, (data: unknown) => tell('server', { id, topic, data }))
    }
  })
  for (const topic of ['servers', 'refresh', 'progress'] as const)
    fleet.events.on(topic, (data: unknown) => tell('fleet', { topic, data }))
  handle('server', serverCall)
  handle('fleet', fleetCall)
  handle('hide', hideWindow)
}

async function open() {
  configure()
  win = new BrowserWindow({
    title: 'Nostalgia Game Server',
    width: 1180,
    height: 800,
    minWidth: 840,
    minHeight: 640,
    backgroundColor: '#09090b',
    autoHideMenuBar: true,
    ...(mac && { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 18, y: 20 } }),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  // The window opens no windows of its own. What's new links to Nostalgia's releases, pull requests and installers on
  // GitHub, and the logo's menu to the website and the repository: those, and nothing else, open in the browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    const link = url === REPOSITORY ? url : (repositoryLink(url) ?? websiteLink(url))
    if (link) void shell.openExternal(link)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', event => event.preventDefault())
  win.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  if (hasTray) {
    tray.create(showWindow)
    refreshTray()
    for (const topic of ['servers', 'refresh']) fleet.events.on(topic, refreshTray)
    win.on('minimize', hideWindow)
    win.on('close', event => {
      if (quitting) return
      event.preventDefault()
      hideWindow()
    })
  }
  await win.loadFile(page)
}

// The desktop test drives the tray menu; it sets NOSTALGIA_TEST to reach it.
if (process.env.NOSTALGIA_TEST) Object.assign(globalThis, { nostalgiaTray: tray })

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', showWindow)
  app.on('activate', showWindow)
  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', tray.destroy)
  app.on('before-quit', event => {
    quitting = true
    if (!fleet) return
    const active = fleet.active()
    const closed = fleet.close()
    if (!active) return
    event.preventDefault()
    shutdown ??= closed.then(() => app.quit())
  })
  app.whenReady().then(open)
}
