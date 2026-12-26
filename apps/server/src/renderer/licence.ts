// The licence window: a licence the host reads and accepts before a download starts, in its owner's words. The answer is
// the call's to pass on, as the main process downloads nothing without it.
import type { GameDownloadInfo } from '../shared/games.ts'
import { $, element } from './dom.ts'
import { closable, openWindow } from './windows.ts'

/** What the host said: the licence it accepted, none where the download has none, or null when it said no. */
export type Accepted = { licence?: string } | null

const dialog = () => $<HTMLDialogElement>('#licenceDialog')
let answer: ((accepted: boolean) => void) | undefined

/** Set up once, the first time a licence is asked about. */
function init(): void {
  if (dialog().dataset.ready) return
  dialog().dataset.ready = 'true'
  closable(dialog(), true)
  $('#licenceAccept').addEventListener('click', () => dialog().close('accept'))
  dialog().addEventListener('close', () => {
    answer?.(dialog().returnValue === 'accept')
    answer = undefined
  })
}

/** Asks the host to accept the licence of a download, if it has one. */
export async function askLicence({ label, source, licence }: GameDownloadInfo): Promise<Accepted> {
  if (!licence) return {}
  init()
  // Another part of the page asked first: that question goes away unanswered.
  answer?.(false)
  $('#licenceTitle').textContent = label
  $('#licenceSource').textContent = `${source ? source + ' ' : ''}Please read its licence.`
  const text = $('#licenceText')
  text.replaceChildren(
    element('h3', licence.title),
    ...licence.text.split('\n\n').map(paragraph => element('p', paragraph))
  )
  dialog().returnValue = ''
  openWindow(dialog())
  text.scrollTop = 0
  const accepted = await new Promise<boolean>(resolve => (answer = resolve))
  return accepted ? { licence: licence.id } : null
}
