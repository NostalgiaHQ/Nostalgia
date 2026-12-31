import { expect, it } from "vitest";
import { browserTurns, TURN_MS } from "./turns";

it("gives the browser its turn once it has waited long enough", async () => {
  let now = 0;
  const turns = browserTurns(() => now);
  expect(turns.due()).toBe(false);
  now += TURN_MS;
  expect(turns.due()).toBe(true);
  let had = false;
  setImmediate(() => (had = true));
  // More than one: the first message may come before what the browser has to do.
  for (let i = 0; i < 3; i++) await turns.give();
  expect(had).toBe(true);
  expect(turns.due()).toBe(false);
});
