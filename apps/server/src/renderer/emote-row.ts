// The emoticons a message field offers over it once a ":" is typed, as the games' chat boxes do (design/chat-emotes.html).
// The field keeps the keyboard: the arrows move the marker, Tab or a press puts one in, and Escape closes the row. The page
// has the room and a pointer, so it shows all that fit what was typed, not six at a time.
import { codeOf, type EmoteMode } from '../../../../packages/theme/src/emotes/codes.ts'
import { type EmoteHints, emoteHints, moveMark, withEmote } from '../../../../packages/theme/src/emotes/row.ts'
import { element } from './dom.ts'
import { emote } from './emotes.ts'

const STEPS: Readonly<Record<string, 1 | -1>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

/** Gives `input` the row in `row`, with the pictures of the mode `mode` says. It takes texts up to `most` characters. */
export function offerEmotes(input: HTMLInputElement, row: HTMLElement, mode: () => EmoteMode, most: number): void {
  let hints: EmoteHints | null = null
  let mark = 0
  /** The text whose row the host closed. */
  let closed: string | undefined

  const caret = () => input.selectionEnd ?? input.value.length

  function show(): void {
    row.hidden = !hints
    input.setAttribute('aria-expanded', String(!!hints))
    const options = (hints?.found ?? []).map((name, at) => {
      const option = element('span', undefined, 'option')
      option.id = `${row.id}-${at}`
      option.role = 'option'
      option.ariaSelected = String(at === mark)
      option.dataset.at = String(at)
      option.append(emote(mode(), name))
      if (at === mark) option.append(codeOf(name))
      return option
    })
    row.replaceChildren(...options)
    if (hints) input.setAttribute('aria-activedescendant', `${row.id}-${mark}`)
    else input.removeAttribute('aria-activedescendant')
  }

  function look(): void {
    if (input.value !== closed) closed = undefined
    const next =
      document.activeElement === input && closed === undefined ? emoteHints(input.value, caret(), mode()) : null
    const same = next?.from === hints?.from && String(next?.found) === String(hints?.found)
    if (same) return
    hints = next
    mark = 0
    show()
  }

  function pick(at: number): void {
    const name = hints?.found[at]
    if (!hints || !name) return
    const next = withEmote(input.value, caret(), hints, name, text => text.length <= most)
    input.value = next.text
    input.setSelectionRange(next.caret, next.caret)
    look()
  }

  for (const type of ['input', 'focus', 'blur', 'select', 'keyup', 'click']) input.addEventListener(type, look)
  // A sent message empties the field without any of those, after every listener of it.
  input.form?.addEventListener('submit', () => setTimeout(look))
  input.addEventListener('keydown', event => {
    if (!hints || event.isComposing || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return
    const step = STEPS[event.key]
    if (step) {
      mark = moveMark(mark, step, hints.found.length)
      show()
    } else if (event.key === 'Tab') pick(mark)
    else if (event.key === 'Escape') {
      closed = input.value
      look()
    } else return
    event.preventDefault()
    event.stopPropagation()
  })
  // The field keeps the focus, and on a phone its keyboard.
  row.addEventListener('pointerdown', event => event.preventDefault())
  row.addEventListener('click', event => {
    const option = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-at]') : null
    if (option) pick(Number(option.dataset.at))
  })
}
