// Work that comes in pieces, such as a download that is read and checked. While the next piece is always there, the page's
// scripts run on and on, and the browser gets no turn: it draws nothing, hears no key, and React, told of each piece, takes
// it for an endless loop and fails (error 185).

/** The longest the browser waits for its turn, and how often the page hears how far the work is. */
export const TURN_MS = 40;

/** Not a timer: in a tab nobody sees, each of those waits a second. */
const nextTurn = (): Promise<void> =>
  new Promise((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      done();
    };
    port2.postMessage(null);
  });

export type Turns = {
  /** The browser has waited long enough. */
  due(): boolean;
  /** Gives it its turn. */
  give(): Promise<void>;
};

export function browserTurns(now = () => performance.now()): Turns {
  let since = now();
  return {
    due: () => now() - since >= TURN_MS,
    async give() {
      await nextTurn();
      since = now();
    },
  };
}
