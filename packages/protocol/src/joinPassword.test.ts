import { describe, expect, it } from "vitest";
import {
  isJoinPassword,
  joinCheckIn,
  joinCheckRequest,
  joinPasswordProblem,
  makeJoinPassword,
  readJoinCheck,
} from "./joinPassword";

describe("a server's join password", () => {
  it("takes letters, digits and the signs the games' consoles leave alone", () => {
    for (const good of ["Clan-Night7", "abcd", "a.!?@#*+=-_9", "x".repeat(32), "nonesuch"])
      expect(joinPasswordProblem(good)).toBeUndefined();
  });

  it("refuses what would end a console line or a player's info, and lengths past the limits", () => {
    for (const bad of [
      'ab"cd',
      "ab\\cd",
      "ab;cd",
      "ab cd",
      "ab%cd",
      "ab$cd",
      "ab/cd",
      "ab\ncd",
      "naktį",
      "abc",
      "x".repeat(33),
      "",
    ])
      expect(joinPasswordProblem(bad), bad).toBeTruthy();
  });

  it("refuses the word the games read as no password, in any case", () => {
    for (const none of ["none", "None", "NONE"]) expect(joinPasswordProblem(none)).toMatch(/no password/);
  });

  it("is a string", () => {
    expect(isJoinPassword("Clan-Night7")).toBe(true);
    for (const other of [undefined, null, 1234, {}, ["abcd"]]) expect(isJoinPassword(other)).toBe(false);
  });

  it("makes one that passes, without the characters people mix up, and skips bytes that would favour some", () => {
    let next = 0;
    const made = makeJoinPassword((bytes) => bytes.map(() => next++ % 256));
    expect(joinPasswordProblem(made)).toBeUndefined();
    expect(made).toHaveLength(10);
    expect(made).not.toMatch(/[0O1lI]/);
    const rounds = [255, 0];
    expect(makeJoinPassword((bytes) => bytes.fill(rounds.shift() ?? 1))).toBe("aaaaaaaaaa");
  });
});

describe("the check before joining", () => {
  it("goes in a request's query and comes back out, whatever was typed", () => {
    for (const typed of ["Clan-Night7", "a+b=c#?", "ką/ &%"]) {
      const { pathname, search } = new URL("/" + joinCheckRequest(typed), "http://local");
      expect(joinCheckIn(pathname.slice(1), search)).toBe(typed);
    }
    expect(joinCheckIn("server.json", "?try=abcd")).toBeUndefined();
  });

  it("reads a server's answer and nothing else", () => {
    expect(readJoinCheck({ ok: true })).toEqual({ ok: true });
    expect(readJoinCheck({ ok: false, wait: true, more: 1 })).toEqual({ ok: false, wait: true });
    for (const other of [undefined, null, {}, { ok: "yes" }, "ok"]) expect(readJoinCheck(other)).toBeUndefined();
  });
});
