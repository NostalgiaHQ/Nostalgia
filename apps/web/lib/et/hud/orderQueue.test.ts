import { describe, expect, it } from "vitest";
import { orderQueue, type PageClock } from "./orderQueue";

/** The server's rule (G_ClientIsFlooding, and its count in ClientTimerActions): whether it takes an order at this time. */
function server() {
  let count = 0;
  let less = 0;
  let from = 0;
  const FRAME = 50;
  return (time: number): boolean => {
    for (; from <= time; from += FRAME)
      if (count > 0 && from >= less) {
        count--;
        less = from + 1000;
      }
    less = time + 1000;
    if (count + 1 > 5) return false;
    count++;
    return true;
  };
}

/** A clock that goes only when it is told to. */
function clock() {
  let time = 0;
  let waiting: { at: number; run: () => void }[] = [];
  const page: PageClock = { now: () => time, later: (run, ms) => void waiting.push({ at: time + ms, run }) };
  const go = (ms: number) => {
    const end = time + ms;
    for (;;) {
      const [next] = waiting.toSorted((a, b) => a.at - b.at);
      if (!next || next.at > end) break;
      waiting = waiting.filter((one) => one !== next);
      time = next.at;
      next.run();
    }
    time = end;
  };
  return { page, go };
}

describe("orders for the server", () => {
  it("go out at once, in their order", () => {
    const sent: string[] = [];
    const queue = orderQueue((order) => sent.push(order) > 0, clock().page);
    queue.add(["team b 2 8 7", "setspawnpt 2"]);
    expect(sent).toEqual(["team b 2 8 7", "setspawnpt 2"]);
  });

  it("wait where the server would pass over them, and those after them too", () => {
    const { page, go } = clock();
    const sent: string[] = [];
    const queue = orderQueue((order) => sent.push(order) > 0, page);
    queue.add([...Array.from({ length: 6 }, (_, i) => `say ${i}`), "setspawnpt 1"]);
    expect(sent).toHaveLength(5);
    go(1000);
    expect(sent).toHaveLength(5);
    go(250);
    expect(sent.slice(5)).toEqual(["say 5", "setspawnpt 1"]);
  });

  it("are all taken by the server, however far apart one gives them", () => {
    for (const every of [50, 400, 900, 990, 1100, 1300]) {
      const { page, go } = clock();
      const takes = server();
      const refused: string[] = [];
      const sent: string[] = [];
      const queue = orderQueue((order) => {
        sent.push(order);
        if (!takes(page.now())) refused.push(order);
        return true;
      }, page);
      for (let i = 0; i < 14; i++) {
        queue.add([`say ${i}`]);
        go(every);
      }
      go(20_000);
      expect(sent, String(every)).toEqual(Array.from({ length: 14 }, (_, i) => `say ${i}`));
      expect(refused, String(every)).toEqual([]);
    }
  });

  it("don't count what the server doesn't", () => {
    const sent: string[] = [];
    const queue = orderQueue((order) => sent.push(order) > 0, clock().page);
    queue.add(Array.from({ length: 20 }, (_, i) => `sgstats ${i}`));
    expect(sent).toHaveLength(20);
  });

  it("try again while the engine can't send, but not for good", () => {
    const { page, go } = clock();
    let open = false;
    const tried: string[] = [];
    const queue = orderQueue((order) => tried.push(order) > 0 && open, page);
    queue.add(["vote yes"]);
    go(1000);
    expect(tried.length).toBe(5);
    open = true;
    go(250);
    go(5000);
    expect(tried.length).toBe(6);
    open = false;
    queue.add(["never", "after"]);
    go(6000);
    open = true;
    go(1000);
    expect(tried.at(-1)).toBe("after");
  });

  it("are forgotten with a new map", () => {
    const { page, go } = clock();
    const sent: string[] = [];
    const queue = orderQueue((order) => sent.push(order) > 0, page);
    queue.add(Array.from({ length: 9 }, (_, i) => `vsay ${i}`));
    queue.clear();
    go(10_000);
    expect(sent).toHaveLength(5);
  });
});
