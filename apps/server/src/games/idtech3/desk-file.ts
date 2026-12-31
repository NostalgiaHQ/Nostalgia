// The file that keeps the admins, invite codes and bans of an id Tech 3 game's server (desk.ts). It is in the engine
// folder, so they go with the server.
import fs from 'node:fs'
import path from 'node:path'
import { formatEntries, parseEntries } from '../admin-entries.ts'
import type { DeskHost } from './desk.ts'

export const ADMINS = 'admins.ini'
const NOTE =
  "Nostalgia Server's admins, invite codes and bans for this server. Change them on its page: it writes this file."

/** The desk's file in the engine folder `root`. A server without one has no admins and no bans. */
export function deskFile(root: string): Pick<DeskHost<unknown>, 'read' | 'write'> {
  const file = path.join(root, ADMINS)
  return {
    read() {
      try {
        return parseEntries(fs.readFileSync(file, 'utf8'))
      } catch {
        return []
      }
    },
    write(entries) {
      fs.mkdirSync(root, { recursive: true })
      // Whole or not at all: a half-written file would lift bans.
      fs.writeFileSync(file + '.tmp', formatEntries(entries, NOTE), { mode: 0o600 })
      fs.renameSync(file + '.tmp', file)
    }
  }
}
