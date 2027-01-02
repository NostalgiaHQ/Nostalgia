// The groups of AMX Mod X's in-server checks (amxx-runtime.ts). Each check waits on a real server's clock, so CI runs
// every group in a job of its own (the live job in .github/workflows/ci.yml); they take about the same time.

export const checkGroups = [
  // Every module and plugin, and the game modes: Zombie Plague, CSDM, GunGame and War3FT.
  'counterstrike',
  // What waits for rounds and the map's end: the warmup and the map change.
  'rounds',
  'halflife',
  'dayofdefeat'
] as const
export type CheckGroup = (typeof checkGroups)[number]

/** The one group to run, from CHECK_GROUP, or undefined for all of them. A group that doesn't exist would run nothing. */
export function readGroup(value: string | undefined): CheckGroup | undefined {
  if (!value) return undefined
  const group = checkGroups.find(name => name === value)
  if (!group) throw Error(`CHECK_GROUP is ${value}, not one of ${checkGroups.join(', ')}.`)
  return group
}
