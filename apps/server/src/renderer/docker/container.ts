// The container's settings window: the ports Docker has to publish. The games' files and the map pack are
// fleet/files.ts's, the admin lock admin.ts's.
import { $, copyText, on } from '../dom.ts'
import { notify } from '../notify.ts'
import type { ListData } from '../fleet/store.ts'
import { countLine, publishNote, publishText } from '../fleet/view.ts'

export function init(): void {
  on(
    '#copyPorts',
    'click',
    async () => {
      await copyText($('#publish').textContent ?? '')
      notify('Ports copied')
    },
    notify
  )
}

export function render({ fleet }: ListData): void {
  $('#containerLine').textContent = countLine(fleet)

  $('#publish').textContent = publishText(fleet)
  const note = publishNote(fleet)
  const line = $('#publishNote')
  line.textContent = note.text
  line.dataset.tone = note.tone
}
