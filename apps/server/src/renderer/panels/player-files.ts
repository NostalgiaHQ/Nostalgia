// The choice of where a Quake III Arena server's players get the full game's main file, in General. Only a server that
// runs the full game has it: the demo is free to pass on. Built once, then set from the settings form's draft on every
// render. A change goes back to that draft.
import type { PlayerFiles } from '../../games/quake3/settings.ts'
import { cards, setChoice } from '../controls.ts'
import { $ } from '../dom.ts'
import { whenLabel } from '../settings-view.ts'
import type { GameData } from '../store.ts'
import { isActive } from '../view.ts'

/** What each choice asks of the host, under the two. */
export const FILES_NOTE: Readonly<Record<PlayerFiles, string>> = {
  server: 'Choose this only if you have the right to share the game with your players.',
  own: 'The play page explains where to find the file. Everything else still comes from this server.'
}

let choices: HTMLElement | undefined

export function init(change: (files: PlayerFiles) => void): void {
  choices = cards<PlayerFiles>(
    'Players’ game files',
    [
      {
        value: 'server',
        name: 'This server sends them',
        text: 'Players join with one click. Each new player downloads 479 MB from you, once.'
      },
      {
        value: 'own',
        name: 'Players bring their own copy',
        text: 'The play page asks for their pak0.pk3 and keeps it in their browser. Nothing for you to send.'
      }
    ],
    change
  )
  $('#playerFilesChoice').append(choices)
}

export function render(data: GameData<'quake3'>, draft: PlayerFiles): void {
  $('#playerFiles').hidden = data.edition !== 'full'
  if (choices) setChoice(choices, draft, false)
  $('#playerFilesNote').textContent = FILES_NOTE[draft]
  // The next player who opens the play page gets the new choice.
  $('#playerFilesWhen').textContent = whenLabel('now', isActive(data.state.status))
}
