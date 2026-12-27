import path from 'node:path'
import { app, Menu, type MenuItemConstructorOptions, nativeImage, Tray } from 'electron'
import type { FleetServer } from '../shared/types.ts'
import { type TrayAction, type TrayItem, trayMenu } from './tray-menu.ts'

const mac = process.platform === 'darwin'
let tray: Tray | undefined
let menu: Menu | undefined
let previous: string | undefined

/** The open tray menu, for tests and for knowing whether the app can hide to the tray. */
export const current = (): Menu | undefined => menu

export function create(show: () => void): void {
  const icon = nativeImage.createFromPath(path.join(__dirname, mac ? 'trayTemplate.png' : 'tray.png'))
  if (icon.isEmpty()) throw Error('Could not load the tray icon.')
  if (mac) icon.setTemplateImage(true)
  tray = new Tray(icon)
  if (!mac) tray.on('click', show)
}

// Avoid rebuilding an open native menu on every poll or roster update.
export function refresh(servers: readonly FleetServer[], run: (action: TrayAction) => void): void {
  if (!tray) return
  const view = trayMenu(servers)
  const key = JSON.stringify(view)
  if (previous === key) return
  previous = key
  const template = (item: TrayItem): MenuItemConstructorOptions => {
    if (item === 'separator') return { type: 'separator' }
    if (item.items) return { label: item.label, submenu: item.items.map(template) }
    const { action } = item
    if (!action) return { label: item.label, enabled: false }
    return { label: item.label, id: item.id, click: () => (action.do === 'quit' ? app.quit() : run(action)) }
  }
  menu = Menu.buildFromTemplate(view.items.map(template))
  tray.setToolTip(view.tooltip)
  tray.setContextMenu(menu)
}

export function destroy(): void {
  tray?.destroy()
  tray = menu = previous = undefined
}
