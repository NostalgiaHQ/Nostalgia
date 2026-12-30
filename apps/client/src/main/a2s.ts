// Asking a Counter-Strike or Half-Life server about itself over UDP, as a game's server browser does (A2S_INFO and A2S_PLAYER, which
// Xash3D answers): its name, map and players. The packets are read by Nostalgia Server's own parsers
// (apps/server/src/games/goldsrc/query.ts).
import { type Mod, parseInfo, parsePlayers } from "../../../server/src/games/goldsrc/query.ts";
import { exchange } from "./exchange";
import type { Probe, ProbedPlayer } from "./probe";

const INFO = Buffer.from("\xff\xff\xff\xffTSource Engine Query\0", "latin1");
const PLAYERS = Buffer.from("ffffffff55", "hex");

/** The game each folder a server says it runs is. */
const GAMES = { cstrike: "cs16", valve: "hldm" } as const satisfies Record<Mod, Probe["game"]>;

/** Asks for a server of the games in `mods`, in one packet: the answer names the folder it runs. */
const probeAs =
  (...mods: Mod[]) =>
  /** Its name, map and players, and its ping; undefined when it doesn't answer as a server of those games in time. */
  async (host: string, port: number, timeout?: number): Promise<Probe | undefined> => {
    const read = (packet: Buffer) => {
      for (const mod of mods) {
        const info = parseInfo(packet, mod);
        if (info) return { ...info, game: GAMES[mod] };
      }
      return undefined;
    };
    const answer = await exchange(host, port, INFO, Buffer.alloc(0), read, timeout);
    if (!answer) return undefined;
    const { game, name, map, players, slots, bots = 0, locked } = answer.value;
    return { game, ping: answer.ping, name, map, players, slots, bots, ...(locked && { locked }) };
  };

/** Who's on the server, with their scores and time in it; undefined when it doesn't answer in time. */
async function probePlayers(host: string, port: number, timeout?: number): Promise<ProbedPlayer[] | undefined> {
  const answer = await exchange(host, port, PLAYERS, Buffer.alloc(4, 255), parsePlayers, timeout);
  return answer?.value.map(({ name, score, seconds }) => ({ name, score, seconds }));
}

export const cs16 = { probe: probeAs("cstrike"), probePlayers };
export const hldm = { probe: probeAs("valve"), probePlayers };
/** Either game, for a server nobody lists. */
export const goldSrc = { probe: probeAs("cstrike", "valve"), probePlayers };
