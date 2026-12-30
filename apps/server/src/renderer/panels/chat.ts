// The Chat section (design/server-chat.html, A): what players write in the game on this map, and a field to answer them
// all as the server. While another section is open, its tab counts the messages that came.
import { CHAT_LENGTH, type ChatMessage } from '../../shared/types.ts'
import { emptyText, stillSeen, TEAM_NAMES, unread } from '../chat-view.ts'
import { $, element, on } from '../dom.ts'
import { offerEmotes } from '../emote-row.ts'
import { emoteText } from '../emotes.ts'
import { sendLine } from '../forms.ts'
import { timeOfDay } from '../format.ts'
import { currentSection, onSelect, setCount } from '../nav.ts'
import { notify } from '../notify.ts'
import { type AppData, current } from '../store.ts'
import { modeOf } from '../../shared/games.ts'

const LIMIT = 300
let messages: ChatMessage[] = []
/** The number of the last message the host has seen. */
let seen = 0

const box = () => $('#chatLines')
/** Whose emoticons the chat shows: the players', which are the mode's. */
const mode = () => modeOf(current().settings)

function row({ time, from, name, text, team, mark }: ChatMessage): HTMLDivElement {
  const line = element('div', undefined, from)
  const words = element('p')
  if (team) {
    const tag = element('span', TEAM_NAMES[team], 'team')
    tag.dataset.team = team
    words.append(tag)
  }
  // Each on its own, so letters that read from the right don't reorder the line.
  words.append(element('bdi', from === 'server' ? 'Server' : name, 'name'))
  if (mark) words.append(element('span', mark, 'mark'))
  const said = element('bdi')
  said.append(...emoteText(text, mode()))
  words.append(said)
  line.append(element('time', timeOfDay(time).slice(0, 5)), words)
  return line
}

/** Counts what is new on the tab, or nothing while the chat is open. */
function count(): void {
  if (currentSection() === 'chat') seen = messages.at(-1)?.id ?? seen
  setCount('chat', unread(messages, seen))
}

function showEmpty(): void {
  const empty = $('#chatEmpty')
  empty.hidden = messages.length > 0
  empty.textContent = emptyText(current().state.status)
}

const toEnd = () => {
  box().scrollTop = box().scrollHeight
}

/** Takes a new message, or null as a new map starts. */
export function append(message: ChatMessage | null): void {
  if (!message) return reset([])
  const lines = box()
  const stick = lines.scrollHeight - lines.scrollTop - lines.clientHeight < 30
  messages.push(message)
  lines.append(row(message))
  while (messages.length > LIMIT) {
    messages.shift()
    lines.firstElementChild?.remove()
  }
  if (stick || message.from === 'server') toEnd()
  showEmpty()
  count()
}

/** Shows these messages in place of the ones there, of the same server. */
export function reset(next: readonly ChatMessage[]): void {
  messages = [...next]
  seen = stillSeen(messages, seen)
  box().replaceChildren(...messages.map(row))
  toEnd()
  showEmpty()
  count()
}

/** Shows another server's chat. What was said before the page came to it is not news. */
export function open(next: readonly ChatMessage[]): void {
  seen = next.at(-1)?.id ?? 0
  reset(next)
}

export function init(first: readonly ChatMessage[]): void {
  const field = $<HTMLInputElement>('#say input')
  field.maxLength = CHAT_LENGTH
  offerEmotes(field, $('#sayEmotes'), mode, CHAT_LENGTH)
  open(first)
  on(
    '#say',
    'submit',
    async () => {
      const input = $<HTMLInputElement>('#say input')
      if (input.value.trim()) await sendLine(input, text => window.nostalgia.say(text))
    },
    notify
  )
  onSelect(section => {
    if (section !== 'chat') return
    toEnd()
    count()
  })
}

/** Writing takes a server that is online. The field stays usable, to type ahead. */
export function render({ state }: AppData): void {
  const send = $<HTMLButtonElement>('#say button')
  send.disabled = state.status !== 'Online'
  send.title = send.disabled ? 'Start the server to write to its players' : 'Send to everyone in the game'
  showEmpty()
}
