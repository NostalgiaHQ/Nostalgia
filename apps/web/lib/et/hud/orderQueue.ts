// Sends the player's orders to the server one after another. The server passes over what comes too fast, and the engine
// can't always send: so an order waits for its turn, and those after it with it.
//
// The game counts the orders below (G_ClientIsFlooding): it takes five in a row, and its count goes down by one only when
// a whole second has gone by without one. Orders a little less than a second apart fill it up as well.

/** What the server counts: talk and calls, votes that are called, changes of side, "ready". */
const COUNTED = /^(?:say|say_team|say_buddy|vsay|vsay_team|vsay_buddy|callvote|team|ready|notready|readyteam)\b/;
const IN_A_ROW = 5;
/** The game's second, with a frame of the server and what one packet may be later than the one before it. */
const LESS_AFTER_MS = 1200;
/** The engine had no room, or is between two maps. */
const AGAIN_MS = 250;
const TRIES = 24;

export interface PageClock {
  now(): number;
  later(run: () => void, ms: number): void;
}
const PAGE: PageClock = { now: () => Date.now(), later: (run, ms) => void setTimeout(run, ms) };

export interface OrderQueue {
  add(orders: readonly string[]): void;
  /** A new map, or the end: what still waits means nothing any more. */
  clear(): void;
}

/** `send` says whether the order went out. */
export function orderQueue(send: (order: string) => boolean, { now, later }: PageClock = PAGE): OrderQueue {
  let waiting: string[] = [];
  /** The server's count, and when it goes down. */
  let counted = 0;
  let less = 0;
  let tries = 0;
  let woken = false;

  const wake = (ms: number) => {
    if (woken) return;
    woken = true;
    later(() => {
      woken = false;
      go();
    }, ms);
  };
  function countDown(time: number): void {
    while (counted > 0 && time >= less) {
      counted--;
      less += LESS_AFTER_MS;
    }
  }
  function go(): void {
    while (waiting.length) {
      const order = waiting[0]!;
      const counts = COUNTED.test(order);
      const time = now();
      countDown(time);
      if (counts && counted >= IN_A_ROW) return wake(less - time);
      if (!send(order)) {
        // One that never gets through must not hold up the rest for good.
        if (++tries >= TRIES) {
          waiting.shift();
          tries = 0;
        }
        return wake(AGAIN_MS);
      }
      waiting.shift();
      tries = 0;
      if (!counts) continue;
      counted++;
      less = time + LESS_AFTER_MS;
    }
  }
  return {
    add(orders) {
      waiting.push(...orders);
      if (!woken) go();
    },
    clear() {
      waiting = [];
      tries = 0;
    },
  };
}
