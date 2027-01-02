// Joins a mesh's triangles into the strips and fans the engine draws in one go, so that corners they share are sent, lit and
// stored once. Triangles are three numbers each, which stand for corners; the order they turn in is kept.
export type Three = readonly [number, number, number]
/** A strip, or a fan around its first corner. */
export type Run = { fan: boolean; corners: number[] }

const edge = (from: number, to: number) => `${from},${to}`

export function runsOf(triangles: readonly Three[]): Run[] {
  const at = new Map<string, number[]>()
  triangles.forEach(([a, b, c], i) => {
    for (const key of [edge(a, b), edge(b, c), edge(c, a)]) at.set(key, [...(at.get(key) ?? []), i])
  })
  const used = new Set<number>()
  /** The triangle with this edge that nothing has drawn, and its third corner. */
  const over = (from: number, to: number, taken: ReadonlySet<number>): [triangle: number, corner: number] | null => {
    for (const i of at.get(edge(from, to)) ?? []) {
      if (used.has(i) || taken.has(i)) continue
      return [i, triangles[i]!.find(corner => corner !== from && corner !== to) ?? from]
    }
    return null
  }
  const grow = (first: number, turned: Three, fan: boolean) => {
    const taken = new Set([first])
    const corners: number[] = [...turned]
    for (;;) {
      const [before, last] = [corners.at(-2)!, corners.at(-1)!]
      // In a strip every other triangle turns the other way, so its edge is walked the other way too.
      const next = fan
        ? over(corners[0]!, last, taken)
        : corners.length % 2
          ? over(last, before, taken)
          : over(before, last, taken)
      if (!next) return { fan, corners, taken }
      taken.add(next[0])
      corners.push(next[1])
    }
  }
  return triangles.flatMap(([a, b, c], i): Run[] => {
    if (used.has(i)) return []
    const turns: Three[] = [
      [a, b, c],
      [b, c, a],
      [c, a, b]
    ]
    const best = turns
      .flatMap(turned => [grow(i, turned, false), grow(i, turned, true)])
      .reduce((most, each) => (each.corners.length > most.corners.length ? each : most))
    for (const each of best.taken) used.add(each)
    return [{ fan: best.fan, corners: best.corners }]
  })
}
