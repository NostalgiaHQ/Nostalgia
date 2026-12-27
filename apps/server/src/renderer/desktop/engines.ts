// The engine of each game in the app's Game files page: a row a game, with its install or update.
import { type GameId, GAMES } from '../../shared/games.ts'
import { $, element, errorMessage } from '../dom.ts'
import { fleetApi } from '../fleet/api.ts'
import { enginesView } from '../fleet/engines-view.ts'
import { current, type ListData, setFleet } from '../fleet/store.ts'
import { notify } from '../notify.ts'

type Row = { text: HTMLElement; button: HTMLButtonElement }
const rows = new Map<GameId, Row>()
/** The games whose engines the page asked for, until the answer. */
const asked = new Set<GameId>()

async function install(game: GameId): Promise<void> {
  asked.add(game)
  render(current())
  try {
    setFleet(await fleetApi().installEngines(game))
  } catch (error) {
    notify(errorMessage(error))
  } finally {
    asked.delete(game)
    render(current())
  }
}

export function init(): void {
  $('#engineRows').hidden = false
  $('#engineRows').replaceChildren(
    ...Object.values(GAMES).map(({ id, name }) => {
      const root = element('div', undefined, 'setting')
      const words = element('span', `${name} engine`, 'name')
      const text = element('small')
      text.setAttribute('role', 'status')
      words.append(text)
      const button = element('button', undefined, 'btn')
      button.type = 'button'
      button.addEventListener('click', () => void install(id))
      root.append(words, button)
      rows.set(id, { text, button })
      return root
    })
  )
}

export function render({ fleet }: ListData): void {
  for (const [id, { text, button }] of rows) {
    const engines = fleet.engines?.[id]
    if (!engines) continue
    const count = fleet.servers.filter(server => server.game === id).length
    const view = enginesView(GAMES[id], engines, { count, asked: asked.has(id) })
    text.textContent = view.text
    button.hidden = !view.button
    button.textContent = view.button?.label ?? ''
    button.disabled = view.button?.disabled ?? true
    button.classList.toggle('primary', !!view.button && !view.button.disabled)
  }
}
