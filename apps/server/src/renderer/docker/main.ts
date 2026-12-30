// The Docker page (design/server-glass.html, Stage), served at / and at each server's address (src/web/http.ts): the
// container's servers in the dock, one of them on the stage. Picking another points the page at it without reloading.
import './install.ts'
import { $, errorMessage } from '../dom.ts'
import { notify } from '../notify.ts'
import * as updates from '../panels/updates.ts'
import { replaceServer, startServer } from '../server-page.ts'
import { fillSiteMenu } from '../site-menu.ts'
import { type AppData, current, subscribe } from '../store.ts'
import { pageTitle } from '../view.ts'
import { connect, serverPage } from '../web-api.ts'
import { pagedWindow } from '../windows.ts'
import * as add from '../fleet/add-server.ts'
import { initLock } from './admin.ts'
import { fleetApi } from '../fleet/api.ts'
import { listen, callContainer } from './api.ts'
import * as container from './container.ts'
import * as files from '../fleet/files.ts'
import * as actions from '../fleet/server-actions.ts'
import * as dock from '../fleet/server-list.ts'
import * as manage from './manage.ts'
import * as store from '../fleet/store.ts'
import { chosen } from '../fleet/view.ts'

/** Shows a server's address in the browser's bar, so a reload or a bookmark opens the page on it. */
const showAddress = (id: number) => history.replaceState(null, '', serverPage(id))

/** Puts another server on the stage. */
async function pick(id: number): Promise<void> {
  if (id === store.current().selected) return
  manage.close()
  store.setSelected(id)
  showAddress(id)
  const snapshot = await connect(id)
  replaceServer(snapshot)
}

/** `pick`, with a failure in the toast. One the host moved on from says nothing. */
const show = (id: number) => void pick(id).catch(error => notify(errorMessage(error)))

/** Takes the list's news. A server deleted from under the page gives way to the first. */
function follow({ fleet, selected }: store.ListData): void {
  const first = fleet.servers[0]
  if (first && !fleet.servers.some(server => server.id === selected)) show(first.id)
}

async function start(): Promise<void> {
  fillSiteMenu()
  callContainer()
  const fleet = await fleetApi().servers()
  const id = chosen(fleet.servers, location.pathname)
  if (id === undefined) throw Error('This container has no servers. Restart it.')
  store.start(fleet, id)
  showAddress(id)
  startServer(await connect(id), [[$('#liveTabs'), manage.LIVE], [$('#manageNav')]])
  manage.init()
  const showServer = (data: AppData) => {
    manage.render(data)
    document.title = pageTitle(data.settings.name)
  }
  subscribe(showServer)
  showServer(current())
  dock.init({ pick: show, add: () => add.openAdd(), keys: 'row' })
  add.init(show)
  // Docker's port mapping decides who reaches a server.
  $('#accessRow').hidden = true
  actions.init()
  initLock()
  container.init()
  files.init()
  const settings = pagedWindow('#appWindow')
  $('#openApp').addEventListener('click', () => settings.open('appearance'))
  updates.init(
    {
      updates: () => store.current().fleet.updates,
      check: () => fleetApi().checkUpdates(),
      seen: () => fleetApi().seenUpdates(),
      set: store.setUpdates
    },
    settings
  )
  for (const part of [dock.render, container.render, files.render, add.render, actions.render, follow])
    store.subscribe(part)
  store.subscribe(({ fleet }) => updates.render(fleet))
  store.setFleet(fleet)
  listen({ servers: store.setServers, refresh: store.setFleet, progress: store.setProgress })
}

start().catch(error => notify(errorMessage(error)))
