// One question to a game server over UDP and its answer, timed: what every game's probe is made of.
import dgram from "node:dgram";

/** How long a server has to answer, in milliseconds. */
export const PROBE_TIMEOUT = 1500;

/**
 * Sends `prefix` + `initial` to the server and resolves with the first answer `parse` reads, and the round trip of the
 * first answer of any kind. A challenge (`A` and four bytes) is answered once, with `prefix` + the challenge.
 */
export function exchange<T>(
  host: string,
  port: number,
  prefix: Buffer,
  initial: Buffer,
  parse: (packet: Buffer) => T | undefined,
  timeout = PROBE_TIMEOUT,
): Promise<{ value: T; ping: number } | undefined> {
  return new Promise((resolve) => {
    const socket = dgram.createSocket("udp4");
    let sent = 0;
    let ping: number | undefined;
    let challenged = false;
    const timer = setTimeout(() => finish(), timeout);
    function finish(answer?: { value: T; ping: number }) {
      clearTimeout(timer);
      socket.close();
      resolve(answer);
    }
    socket.on("error", () => finish());
    socket.on("message", (packet) => {
      ping ??= performance.now() - sent;
      if (!challenged && packet.length === 9 && packet.readInt32LE(0) === -1 && packet[4] === 0x41) {
        challenged = true;
        socket.send(Buffer.concat([prefix, packet.subarray(5)]));
        return;
      }
      const value = parse(packet);
      if (value !== undefined) finish({ value, ping: Math.round(ping) });
    });
    // A connected socket takes datagrams from that server alone.
    socket.connect(port, host, () => {
      sent = performance.now();
      socket.send(Buffer.concat([prefix, initial]));
    });
  });
}
