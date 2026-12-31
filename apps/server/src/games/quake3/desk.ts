// Quake III Arena's admins: the desk every id Tech 3 game has (idtech3/desk.ts), with this game's teams and words.
import { type AdminDesk, type DeskHost, openDesk as openGameDesk } from '../idtech3/desk.ts'
import { type Quake3Mode, teamsFor } from './modes.ts'

export const openDesk = (secret: string, host: DeskHost<Quake3Mode>): AdminDesk =>
  openGameDesk(secret, { name: 'Quake III Arena', teams: teamsFor, newMatch: 'map_restart 0' }, host)
