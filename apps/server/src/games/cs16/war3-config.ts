// War3FT's own configuration files, and what Nostalgia Server changes in them.

/** The files War3FT reads, under configs/war3ft. */
export const war3Configs = ['war3FT.cfg', 'disable/item_gloves.cfg', 'disable/skill_orc_nade.cfg']
// Settings War3FT's config sets but this revision never registers: the server warned about each at every start.
const war3Unknown = new Set(['wc3_xp_weap_multiplier', 'wc3_xp_radius'])
// Settings Nostalgia Server always gives War3FT, whatever its config ships.
const war3Fixed: Readonly<Record<string, string>> = {
  // Tell players the XP each kill, headshot and assist earns: the web client shows it as its XP pop-up.
  wc3_show_kill_obj: '1',
  // No name, race and health in the middle of the screen when the crosshair is on a player.
  wc3_show_player: '0'
}

/**
 * War3FT's config as Nostalgia Server installs it: with the settings in `war3Fixed`, and without the settings War3FT
 * doesn't have. `choices`, the host's settings, replace the values of the lines that set them: War3FT runs its config
 * itself, after amxx.cfg, so the choices have to be in it.
 */
export function war3Config(text: string, choices: Readonly<Record<string, string>> = {}): string {
  const cvars = { ...choices, ...war3Fixed }
  return text
    .split('\n')
    .filter(line => !war3Unknown.has(line.trim().split(/\s+/)[0] ?? ''))
    .map(line =>
      line.replace(/^(\s*)(\w+)(\s+)("[^"]*"|\S+)/, (whole, space: string, name: string, gap: string) => {
        const value = cvars[name]
        return value === undefined ? whole : space + name + gap + value
      })
    )
    .join('\n')
}
