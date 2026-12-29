// The admin plugin's part of a GoldSrc server's controller: the host's list of admins and bans, what the host does to
// players, and the switch that makes players on this computer admins.
import type { Settings } from '../../shared/games.ts'
import type { Team } from '../../shared/types.ts'
import type { ControlHost, GameControl } from '../driver.ts'
import { inviteCode, applyOffline, validateAction, view } from '../admin-entries.ts'
import * as admins from './admins.ts'
import { hostsKeeper } from './local-host.ts'
import { adminCommand, setLocalAdmin } from './plugin-run.ts'
import type { Mod } from './query.ts'
import type { PluginSettings } from './settings.ts'

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** Waits until `read` gives something other than `before`, checking every 50 ms for up to `limit` ms. */
export async function changeOf(read: () => number, before: number, limit = 1500): Promise<boolean> {
  for (let waited = 0; waited < limit; waited += 50) {
    if (read() !== before) return true
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  return read() !== before
}

/** `mod` is the game's folder, and `teams` those its host can move players to. */
export function adminControl<S extends Extract<Settings, PluginSettings>>(
  host: ControlHost<S>,
  mod: Mod,
  teams: readonly Team[]
): Required<Pick<GameControl<S>, 'state' | 'handlers'>> {
  const { root, server } = host
  const hosts = hostsKeeper(root, mod)
  return {
    state(state) {
      // The network can change while the server runs, and this computer's old address go to someone else's.
      if (state.status !== 'Online' || !host.settings().localAdmin || !state.amxxLoaded) return
      try {
        hosts.refresh()
      } catch (error) {
        server.log("Could not update this computer's addresses for the admin plugin. " + message(error), 'error')
      }
    },
    handlers: {
      admins: () => view(admins.readEntries(root, mod)),
      adminAction: async input => {
        const action = validateAction(input, teams)
        const code = action.kind === 'invite' ? inviteCode() : undefined
        if (server.run) {
          // The plugin writes its file once it has taken the command; the list waits for that, a moment at most.
          const before = admins.changedAt(root, mod)
          adminCommand(server, admins.consoleCommand(action, code))
          if (!['kick', 'team'].includes(action.kind)) await changeOf(() => admins.changedAt(root, mod), before)
        } else {
          admins.writeEntries(root, mod, applyOffline(admins.readEntries(root, mod), action, code))
        }
        return { ...view(admins.readEntries(root, mod)), ...(code ? { code } : {}) }
      },
      localAdmin: input => {
        if (typeof input !== 'boolean') throw Error('Expected on or off.')
        if (host.fixed?.localAdmin !== undefined)
          throw Error("This server can't tell which players are on its own computer.")
        if (server.run && input) hosts.write()
        const saved = host.save({ ...host.settings(), localAdmin: input })
        if (server.run) {
          server.configure(saved)
          // The plugin sets its variable and gives the players on the server their roles again.
          setLocalAdmin(server, input)
        }
        server.log(
          input ? 'Players on this computer are admins.' : 'Players on this computer are no longer admins.',
          'success'
        )
        host.changed()
        return host.snapshot()
      }
    }
  }
}
