// File lists kept for a while. Making one lists the whole game folder and reads the map, and every player who joins or
// changes map asks for it. Node only, as its maker is.

/** How long a list is kept: game files added by hand show up after this. */
const KEPT_MS = 60_000;
/** The map being played and the next one. Trimmed WADs, kept apart and by size, outlive the lists that name them. */
const KEPT_MAPS = 2;

/**
 * `make` with its newest lists kept, for as long as `run` stays the same: a server that starts again may send other
 * files. Without a `run` nothing is kept, and a map that isn't there is looked for each time.
 */
export function keepManifests<M>(make: (map: string) => M | undefined, now: () => number = Date.now) {
  const kept = new Map<string, { manifest: M; made: number }>();
  let keptRun: unknown;
  return (map: string, run: unknown): M | undefined => {
    if (run !== keptRun) kept.clear();
    keptRun = run;
    const known = kept.get(map);
    if (known && now() - known.made < KEPT_MS) return known.manifest;
    kept.delete(map);
    const manifest = make(map);
    if (!run || manifest === undefined) return manifest;
    kept.set(map, { manifest, made: now() });
    for (const oldest of kept.keys()) {
      if (kept.size <= KEPT_MAPS) break;
      kept.delete(oldest);
    }
    return manifest;
  };
}
