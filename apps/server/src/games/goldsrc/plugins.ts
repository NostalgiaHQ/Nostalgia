// AMX Mod X plugin settings, as the main process applies them and the Plugins tab shows them. Pure, so both sides share
// them. The plugins themselves are each game's (its catalog).
import { pictureValue } from '../../shared/advert-picture.ts'
import type { Plugin, PluginChoice, PluginOption } from '../../shared/types.ts'
import type { AmxxSettings, PluginOptions } from './settings.ts'

/** The setting's choice for this value: the one it names, else the setting's default, else its first. */
export const chosen = (setting: PluginOption, value: unknown): PluginChoice | undefined =>
  setting.choices.find(choice => choice.id === value) ??
  setting.choices.find(choice => choice.id === setting.default) ??
  setting.choices[0]

/** Each of a plugin's settings with the choice it has. */
export function pluginSettings(
  plugin: Plugin,
  options: PluginOptions
): { setting: PluginOption; choice: PluginChoice }[] {
  return (plugin.options ?? []).flatMap(setting => {
    const choice = chosen(setting, options[plugin.id]?.[setting.id])
    return choice ? [{ setting, choice }] : []
  })
}

/** The settings with one plugin's setting changed, and every other kept. */
export const withOption = (options: PluginOptions, plugin: string, setting: string, value: string): PluginOptions => ({
  ...options,
  [plugin]: { ...options[plugin], [setting]: value }
})

/** Which of its choices' climbs a setting shows: the choices of the settings it climbs by, as `climbs` keys them. */
export function climbKey(plugin: Plugin, setting: PluginOption, options: PluginOptions): string {
  return (setting.climbsBy ?? [])
    .map(id => {
      const other = plugin.options?.find(option => option.id === id)
      return (other && chosen(other, options[plugin.id]?.[id])?.id) ?? ''
    })
    .join(' ')
}

/** Each choice's climb for a climbs key, in the setting's order; null unless every choice has one. */
export function choiceClimbs(setting: PluginOption, key: string): (readonly number[])[] | null {
  const climbs = setting.choices.map(choice => choice.climbs?.[key])
  return climbs.every((climb): climb is readonly number[] => !!climb?.length) ? climbs : null
}

/** The console variables a plugin's choices set. */
export const choiceCvars = (plugin: Plugin, options: PluginOptions): Record<string, string> =>
  Object.assign({}, ...pluginSettings(plugin, options).map(({ choice }) => choice.cvars ?? {}))

/** The console variables the host's choices set for the plugins that are on, as amxx.cfg lines. */
export function optionCvars(catalog: readonly Plugin[], { enabled, plugins, options }: AmxxSettings): string[] {
  if (!enabled) return []
  return catalog
    .filter(plugin => plugins.includes(plugin.id))
    .flatMap(plugin => Object.entries(choiceCvars(plugin, options)).map(([name, value]) => `${name} ${value}`))
}

const choose = (setting: PluginOption, value: unknown): string => chosen(setting, value)?.id ?? ''

/**
 * A value for every setting in the catalog: the one given where it's one of the setting's choices, else the default.
 * Settings the catalog doesn't have are dropped.
 */
export function normalizeOptions(catalog: readonly Plugin[], input: unknown): PluginOptions {
  if (input !== undefined && (typeof input !== 'object' || input === null || Array.isArray(input))) {
    throw Error('Invalid AMX Mod X settings.')
  }
  const given = (input ?? {}) as Record<string, unknown>
  const options: PluginOptions = {}
  for (const plugin of catalog.filter(p => p.options?.length)) {
    const values = given[plugin.id]
    const chosen = typeof values === 'object' && values !== null ? (values as Record<string, unknown>) : {}
    options[plugin.id] = Object.fromEntries(
      (plugin.options ?? []).map(setting => [
        setting.id,
        setting.kind === 'picture' ? pictureValue(chosen[setting.id]) : choose(setting, chosen[setting.id])
      ])
    )
  }
  return options
}

/**
 * Whether a page's save, `input`, leaves AMX Mod X and the locked plugins (`required`) on. `next` is the save as it was
 * checked, which puts them back: a mode change may remove one, or restore one the page's form didn't have.
 */
export function keepsLocked(
  required: readonly string[],
  current: AmxxSettings,
  next: AmxxSettings,
  input: unknown
): boolean {
  const given = (input as { amxx?: Partial<AmxxSettings> } | null)?.amxx
  return (
    !!given?.enabled &&
    !required.some(id => current.plugins.includes(id) && next.plugins.includes(id) && !given.plugins?.includes(id))
  )
}
