// The Password row in General: what players type to join. The settings form (settings.ts) keeps and saves its value; this
// is its two buttons, which show it and make a random one.
import { makeJoinPassword } from '../../../../../packages/protocol/src/joinPassword.ts'
import { $ } from '../dom.ts'

const field = () => $<HTMLInputElement>('#joinPassword')

/** Shows the password as it is, or as dots. */
export function show(visible: boolean): void {
  const button = $('#showJoinPassword')
  field().type = visible ? 'text' : 'password'
  button.title = visible ? 'Hide the password' : 'Show the password'
  button.setAttribute('aria-label', button.title)
  button.setAttribute('aria-pressed', String(visible))
}

export function init(): void {
  show(false)
  $('#showJoinPassword').addEventListener('click', () => show(field().type === 'password'))
  $('#makeJoinPassword').addEventListener('click', () => {
    field().value = makeJoinPassword(bytes => crypto.getRandomValues(bytes))
    show(true)
    // The form takes it for something the host typed.
    field().dispatchEvent(new Event('input', { bubbles: true }))
  })
}
