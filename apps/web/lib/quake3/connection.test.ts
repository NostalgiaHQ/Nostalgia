import { WRONG_PASSWORD } from "../game/serverPassword";
import { describe, expect, it } from "vitest";
import { endedBecause, joiningAt, reasonIn, refusalIn } from "./connection";

describe("how far a join has come", () => {
  it.each([
    [0, "none"],
    [1, "none"],
    [3, "map"],
    [4, "map"],
    [5, "map"],
    [6, "map"],
    [7, "join"],
    [8, "playing"],
    [9, "none"],
  ])("state %i is %s", (state, at) => expect(joiningAt(state)).toBe(at));
});

describe("why a game ended", () => {
  it("is read from the engine's answer", () => {
    expect(reasonIn('"com_errorMessage" is:"Server disconnected - was kicked^7"')).toBe(
      "Server disconnected - was kicked",
    );
    expect(reasonIn('"com_errorMessage" is:"^7", the default')).toBe("");
    expect(reasonIn('"com_errorMessage" is:"^1Bad^7 pack^7"')).toBe("Bad pack");
    // A message of several lines: the first one says enough.
    expect(reasonIn('"com_errorMessage" is:"Missing packs:')).toBe("Missing packs:");
    expect(reasonIn("Server disconnected")).toBeNull();
  });

  it("is said as a sentence", () => {
    expect(endedBecause("Server disconnected - was kicked")).toBe("You were kicked from the server.");
    expect(endedBecause("Server disconnected - was kicked by Mod")).toBe("You were kicked by Mod.");
    expect(endedBecause("Server disconnected - was banned by Mod for a day")).toBe("You were banned by Mod for a day.");
    expect(endedBecause("Server disconnected - is banned, 3 h left")).toBe(
      "You are banned from this server, 3 h left.",
    );
    expect(endedBecause("")).toBe("The game left the server.");
    expect(endedBecause("Server connection timed out.")).toBe("The server stopped answering.");
    expect(endedBecause("Server disconnected - userinfo string length exceeded")).toBe(
      "Userinfo string length exceeded.",
    );
    expect(endedBecause("Unpure client detected!")).toBe("Unpure client detected!");
  });

  it("is a full server only when the server says so", () => {
    expect(refusalIn("Server is full")).toBe("The server is full.");
    expect(refusalIn("^3Server is full.")).toBe("The server is full.");
    expect(refusalIn("Bunny: Server is full")).toBeNull();
  });

  it("is the server's password, as it joins or on the next map", () => {
    expect(refusalIn("Invalid password")).toBe(WRONG_PASSWORD);
    expect(refusalIn("Bunny: Invalid password")).toBeNull();
    expect(endedBecause("Server disconnected - Invalid password")).toBe(WRONG_PASSWORD);
  });
});
