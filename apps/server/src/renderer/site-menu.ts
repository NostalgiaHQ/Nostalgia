// The menu under Nostalgia's name in the title bar, to the website and the repository (design/browser-sites.html). The
// desktop app and the Docker page both have it. The browser opens and closes it: it's a popover of the name's button.
import { WEBSITE_LINKS } from '../../../../packages/protocol/src/website.ts'
import { $, element, icon } from './dom.ts'

export function fillSiteMenu(menu: HTMLElement = $('#siteMenu')): void {
  menu.replaceChildren(
    ...WEBSITE_LINKS.map(link => {
      const item = element('a', undefined, 'item')
      item.href = link.href
      item.target = '_blank'
      item.rel = 'noreferrer'
      const label = element('span', link.label)
      if ('note' in link) label.append(element('small', link.note))
      item.append(label, icon('i-ext'))
      return item
    })
  )
}
