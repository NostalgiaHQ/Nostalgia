// The numbers a host sets in a server's rules, as its Rules section steps through them and says them. Each game has its
// own values (games/<id>/options.ts). Pure, so pages may import it.

/** "No limit", "20 min". */
export const formatMinutes = (minutes: number): string => (minutes ? `${minutes} min` : 'No limit')

/**
 * The next of `steps` up or down from `current`, which may be between two of them, or `current` at either end. A number
 * below 0 is no limit.
 */
export function stepThrough(steps: readonly number[], current: number, direction: 1 | -1): number {
  // No limit is the most there is, wherever a list has it.
  const size = (value: number) => (value < 0 ? Infinity : value)
  const next =
    direction > 0
      ? steps.find(value => size(value) > size(current))
      : steps.findLast(value => size(value) < size(current))
  return next ?? current
}
