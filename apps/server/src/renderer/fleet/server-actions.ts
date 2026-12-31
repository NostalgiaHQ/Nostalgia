// Duplicate and Delete, in the General section of the server the page shows.
import { gameOfMode } from '../../shared/games.ts'
import { goesToo } from '../admins-view.ts'
import { $ } from '../dom.ts'
import * as add from './add-server.ts'
import { current, type ListData, server } from './store.ts'
import { deleteBlock } from './view.ts'

export function init(): void {
  $('#duplicate').addEventListener('click', () => {
    const shown = server(current().selected)
    if (shown) add.openAdd(shown)
  })
  $('#deleteServer').addEventListener('click', () => {
    const shown = server(current().selected)
    if (shown) add.confirmDelete(shown)
  })
}

export function render({ fleet, selected }: ListData): void {
  const shown = fleet.servers.find(item => item.id === selected)
  const blocked = shown && deleteBlock(shown, fleet.servers)
  $<HTMLButtonElement>('#deleteServer').disabled = !!blocked
  $('#deleteNote').textContent = blocked ?? (shown ? goesToo(gameOfMode(shown.mode)) : '')
}
