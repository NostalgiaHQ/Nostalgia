// The container's settings window: the map pack every server shares and the ports Docker has to publish. The games' own
// files are files.ts's, the admin lock admin.ts's.
import { $, copyText, on } from '../dom.ts'
import { renderPack } from '../map-pack-view.ts'
import { notify } from '../notify.ts'
import { fleetApi } from '../fleet/api.ts'
import { type ListData, setFleet } from '../fleet/store.ts'
import { countLine, publishNote, publishText } from '../fleet/view.ts'

export function init(): void {
  on(
    '#refreshMaps',
    'click',
    async () => {
      setFleet(await fleetApi().refreshMaps())
      notify('Map pack refreshed for all servers.')
    },
    notify
  )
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

  renderPack(fleet.mapPack)
  $('#publish').textContent = publishText(fleet)
  const note = publishNote(fleet)
  const line = $('#publishNote')
  line.textContent = note.text
  line.dataset.tone = note.tone
}
