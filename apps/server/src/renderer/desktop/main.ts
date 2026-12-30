// The desktop app's window (design/desktop-games.html, Rail): the app's servers in a strip on the left, the picked one on
// the stage with its sections in the dock, and the app's own settings in a window.
import './install.ts'
import { $, errorMessage, on } from '../dom.ts'
import * as add from '../fleet/add-server.ts'
import { fleetApi } from '../fleet/api.ts'
import * as files from '../fleet/files.ts'
import * as actions from '../fleet/server-actions.ts'
import * as rail from '../fleet/server-list.ts'
import * as store from '../fleet/store.ts'
import { notify } from '../notify.ts'
import * as setup from '../panels/setup.ts'
import * as updates from '../panels/updates.ts'
import { replaceServer, startServer } from '../server-page.ts'
import { fillSiteMenu } from '../site-menu.ts'
import { needsSetup, current as shown } from '../store.ts'
import { pagedWindow } from '../windows.ts'
import { callApp, connect, listen } from './api.ts'
import * as engines from './engines.ts'
import { lastServer, rememberServer } from './last-server.ts'

/** Puts another server on the stage. */
async function pick(id: number): Promise<void> {
  if (id === store.current().selected) return
  store.setSelected(id)
  rememberServer(id)
  replaceServer(await connect(id))
}

/** `pick`, with a failure in the toast. One the host moved on from says nothing. */
const show = (id: number) => void pick(id).catch(error => notify(errorMessage(error)))

/** Shows a server that was just added, and what it still needs before it can start. */
async function showNew(id: number): Promise<void> {
  await pick(id)
  if (needsSetup(shown())) setup.open()
}

/** Takes the list's news. A server deleted from under the page gives way to the first. */
function follow({ fleet, selected }: store.ListData): void {
  const first = fleet.servers[0]
  if (first && !fleet.servers.some(server => server.id === selected)) show(first.id)
}

function initHide(hasTray: boolean): void {
  const hide = $<HTMLButtonElement>('#hide')
  hide.hidden = !hasTray
  hide.title = window.nostalgia.mac ? 'Hide to the menu bar' : 'Hide to the system tray'
  hide.setAttribute('aria-label', hide.title)
  on('#hide', 'click', () => window.nostalgia.hide(), notify)
}

async function start(): Promise<void> {
  fillSiteMenu()
  callApp()
  const fleet = await fleetApi().servers()
  const id = lastServer(fleet.servers)
  if (id === undefined) throw Error('Nostalgia Server has no servers. Start it again.')
  store.start(fleet, id)
  const snapshot = await connect(id)
  startServer(snapshot, [[$('#dock')]])
  initHide(snapshot.hasTray)
  $('#heroMode').hidden = false
  rail.init({ pick: show, add: () => add.openAdd(), keys: 'column' })
  add.init(added => void showNew(added).catch(error => notify(errorMessage(error))))
  actions.init()
  files.init()
  engines.init()
  const app = pagedWindow('#appWindow')
  $('#openApp').addEventListener('click', () => app.open('appearance'))
  updates.init(
    {
      updates: () => store.current().fleet.updates,
      check: () => fleetApi().checkUpdates(),
      seen: () => fleetApi().seenUpdates(),
      set: store.setUpdates
    },
    app
  )
  for (const part of [rail.render, files.render, engines.render, add.render, actions.render, follow])
    store.subscribe(part)
  store.subscribe(({ fleet }) => updates.render(fleet))
  store.setFleet(fleet)
  listen({ servers: store.setServers, refresh: store.setFleet, progress: store.setProgress })
}

start().catch(error => notify(errorMessage(error)))
