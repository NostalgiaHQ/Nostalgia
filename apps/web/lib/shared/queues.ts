// What an id Tech 3 engine asks the page for once a frame: the server's packets and console commands. Both wait here
// until it does. Pure, so they are unit tested.

/** Packets from the server until the engine's next frame takes them. */
export type PacketQueue = {
  push(packet: ArrayBuffer): void;
  take(heap: Uint8Array, at: number, max: number): number;
};

/**
 * A tab in the background draws no frames, so nothing takes the packets: past this many the oldest go, as they would
 * from a socket's full buffer.
 */
export const MAX_WAITING = 512;

export function packetQueue(limit = MAX_WAITING): PacketQueue {
  let waiting: ArrayBuffer[] = [];
  let first = 0;
  return {
    push(packet) {
      waiting.push(packet);
      if (waiting.length - first > limit) first++;
      // Moves the queue to the front now and then, not at every packet.
      if (first > limit) {
        waiting = waiting.slice(first);
        first = 0;
      }
    },
    take(heap, at, max) {
      while (first < waiting.length) {
        const packet = waiting[first++]!;
        if (first === waiting.length) {
          waiting = [];
          first = 0;
        }
        // The engine reads an empty answer as no more packets, so one it can't take is passed over.
        if (packet.byteLength === 0 || packet.byteLength > max) continue;
        heap.set(new Uint8Array(packet), at);
        return packet.byteLength;
      }
      return 0;
    },
  };
}

export type CommandQueue = {
  run(...commands: string[]): void;
  /** The engine's `nextCommand`. */
  next(): string | undefined;
};

/** Console commands until the engine asks. It asks until there is none, once a frame, so `frame` counts its frames. */
export function commandQueue(frame: () => void = () => {}): CommandQueue {
  const waiting: string[] = [];
  return {
    run: (...commands) => void waiting.push(...commands),
    next() {
      const command = waiting.shift();
      if (command === undefined) frame();
      return command;
    },
  };
}
