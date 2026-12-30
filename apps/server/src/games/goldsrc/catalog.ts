// The plugins every GoldSrc game offers, as its catalog lists them. IDs double as filenames.
import { ADVERT_PICTURE_SETTING, ADVERT_PLUGIN } from '../../shared/advert-picture.ts'
import type { Plugin } from '../../shared/types.ts'

export const welcome: Plugin = {
  id: 'welcome',
  name: 'Welcome message',
  description: 'Greet players in chat when they join.'
}

export const pingKicker: Plugin = {
  id: 'ping_kicker',
  name: 'High ping kicker',
  description:
    'Warn players in chat while their ping is above the limit, and kick them if it stays there for 30 seconds. Admins are never kicked.',
  options: [
    {
      id: 'limit',
      name: 'Ping limit',
      description: 'The ping above which players are warned, then kicked.',
      default: '200',
      choices: [
        { ping: 150, description: 'Strict: for players near the server.' },
        { ping: 200, description: 'For most servers.' },
        { ping: 300, description: 'Lenient: for players far away or on slow connections.' }
      ].map(({ ping, description }) => ({
        id: String(ping),
        name: `${ping} ms`,
        description,
        cvars: { nostalgia_maxping: String(ping) }
      }))
    }
  ]
}

/** Locked on in every server: a host changes only its picture. */
export const advertisement: Plugin = {
  id: ADVERT_PLUGIN,
  name: 'Advertisement',
  required: true,
  description: "Hangs a picture on walls at spots chosen for each map: Nostalgia's own, or one you upload.",
  modules: ['fakemeta'],
  options: [
    {
      id: ADVERT_PICTURE_SETTING,
      kind: 'picture',
      name: 'Picture',
      description: "The picture the ads show: Nostalgia's own, or one you upload.",
      default: '',
      choices: []
    }
  ]
}
