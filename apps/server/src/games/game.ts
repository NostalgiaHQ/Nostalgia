// What a game tells the pages about itself: its modes and how a server's settings name one, its usual port and slots,
// and which sections a server of it has. Each game's own folder (games/<id>/game.ts) holds its entry; shared/games.ts collects them. Nothing here or in
// those entries may load main-process code, as the pages import them.
import type { GameMode } from '../shared/modes.ts'
import type { CommonSettings, Team } from '../shared/types.ts'

/** The parts of a server its page can show, by the ids of their panels. */
export type Section = 'terminal' | 'roster' | 'chat' | 'rotation' | 'rules' | 'bots' | 'plugins' | 'admins' | 'general'

/** Full-screen pictures, by file name in src/assets/art. */
export type Picture =
  | 'classic'
  | 'war3'
  | 'zombie'
  | 'csdm'
  | 'gungame'
  | 'td'
  | 'q3ffa'
  | 'q3tdm'
  | 'q3duel'
  | 'q3ctf'
  | 'hlffa'
  | 'hltdm'
  | 'hlinstagib'
  | 'hllms'
  | 'hlctf'
  | 'dodobj'
  | 'dodtdm'
  | 'dodsnipers'
  | 'dodrealism'
  | 'etobj'
  | 'oaffa'
  | 'oaduel'
  | 'oatdm'
  | 'oactf'
  | 'oaelim'

/** When a change saved while the server runs takes effect, as the pages say it. */
export type Applies = 'now' | 'next round' | 'next match' | 'next map' | 'new players' | 'new bots'

/** Somewhere an admin can move a player: `name` stands after "Move to", and is a name of its own when `proper`. */
export type TeamInfo = { id: Team; name: string; proper?: true }

/** A team in the middle of a sentence, after "the": "terrorists", but "Axis". */
export const teamWord = ({ name, proper }: TeamInfo): string => (proper ? name : name.toLowerCase())

export type ModeInfo = {
  id: GameMode
  name: string
  /** What the mode is, in a few words, under its name. */
  text: string
  /** Its picture, or null for one that isn't painted yet: the page then shows the mode's colours alone. */
  picture: Picture | null
  /** The most players it takes, which a new server of it gets, where that is fewer than its game's servers have. */
  most?: number
  /** The sections of its game that mean nothing in it. */
  without?: readonly Section[]
}

/** A licence the host accepts before a download starts. The page sends its `id` back with the call. */
export type Licence = { id: string; title: string; text: string }

/** A download as the pages offer it: its button, what it fetches, the line while it starts, and its source. */
export type GameDownloadInfo = { label: string; text: string; starting: string; source?: string; licence?: Licence }

/** The full version of a game, in the words its container page uses for it. */
export type FullGameInfo = {
  /** What servers have without it, and with all of it. */
  without: string
  complete: string
  /** What servers that started before it arrived still run, and what they switch to. */
  before: string
  after: string
  /** The button that starts it, also the title of what it opens, and what the host needs for it. */
  label: string
  needs: string
  /** The main file the host uploads: its name, and where to find it. */
  file: { name: string; where: string }
  /** What it takes to bring it from Steam, for a container that can: how to sign in, and how much comes. */
  steam: string
  /** The free patch the game needs beside that file. */
  patch: GameDownloadInfo
}

/** A game's own files, in the words its pages use for them. */
export type GameFiles = {
  /** What a host who brings its own copy puts in the game folder: "a folder that holds valve and cstrike". */
  own: string
  /** The game whose folder and download have these files too, by its id. */
  sharedWith?: string
  /** What its engine's download brings, as the first-run window says it. */
  engine: string
  /**
   * The download a host that can fetch them is offered. `licence` is the one the host has to accept first, where there
   * is one, and `source` says where the files come from.
   */
  download: GameDownloadInfo
  /** The full version, for a game whose `download` is a free part of it: the host brings its main file. */
  full?: FullGameInfo
}

/** A labelled part of a map list. */
export type MapGroup = { label: string; maps: string[] }

export type Game<Id extends string = string, S extends CommonSettings = CommonSettings> = {
  /** Saved with each server, so an id is never renamed. */
  id: Id
  name: string
  /** The port its servers usually have, where the first sits and the search for a free one starts. */
  port: number
  /** A new server's players unless the host chooses. */
  slots: number
  sections: readonly Section[]
  /** The public list a listed server's engine puts it on beside the site, as the pages name it, or null for none. */
  publicList: string | null
  files: GameFiles
  modes: readonly ModeInfo[]
  /** Where an admin can move the players of a server running `mode`, for a game with admins. */
  teams?(mode: GameMode): readonly TeamInfo[]
  /** `maps` (those a server running `mode` offers) in the groups the map selectors show, each map in one. */
  mapGroups(maps: readonly string[], mode: GameMode): MapGroup[]
  /** The mode a server with these settings runs: one of `modes`. */
  modeOf(settings: S): GameMode
  /** The settings running `mode`, one of `modes`. The main process fits their maps to it as it checks them. */
  withMode(settings: S, mode: GameMode): S
}
