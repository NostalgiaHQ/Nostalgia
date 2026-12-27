// The Servers screen's news: frag16.com's list, and what each server on it and each pinned one says when asked over UDP.
import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientApi, Probe, ServerListView } from "../../shared/api";

/** How often the list is fetched again while the screen is open: frag16.com counts every fetch. */
const LIST_EVERY_MS = 120_000;
/** How often each server is asked again for its ping and players: UDP to the servers themselves, free. */
const PROBE_EVERY_MS = 20_000;

export function useServers(api: ClientApi, pins: readonly string[]) {
  const [view, setView] = useState<ServerListView | null>(null);
  const [probes, setProbes] = useState<ReadonlyMap<string, Probe | null>>(new Map());
  const [loading, setLoading] = useState(true);
  const known = useRef<string[]>([]);
  const pinned = useRef(pins);
  pinned.current = pins;

  const ask = useCallback(
    (addresses: readonly string[]) => {
      for (const address of new Set(addresses)) {
        void api.servers.probe(address).then(
          (probe) => setProbes((m) => new Map(m).set(address, probe)),
          () => setProbes((m) => new Map(m).set(address, null)),
        );
      }
    },
    [api],
  );

  const load = useCallback(
    async (refresh: boolean) => {
      setLoading(true);
      try {
        const next = await api.servers.list(refresh);
        setView(next);
        known.current = next.servers.map((s) => s.address);
        ask([...known.current, ...pinned.current]);
      } finally {
        setLoading(false);
      }
    },
    [api, ask],
  );

  useEffect(() => {
    void load(false);
    const list = setInterval(() => void load(false), LIST_EVERY_MS);
    return () => clearInterval(list);
  }, [load]);
  useEffect(() => {
    ask(pins);
    const again = setInterval(() => ask([...known.current, ...pins]), PROBE_EVERY_MS);
    return () => clearInterval(again);
  }, [ask, pins]);

  return { view, probes, loading, refresh: () => void load(true) };
}
