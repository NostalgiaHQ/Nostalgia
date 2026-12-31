import { describe, expect, it } from "vitest";
import { WRONG_PASSWORD } from "../game/serverPassword";
import { endedBecause, OTHER_VERSION, refusalIn } from "./connection";

describe("a server that won't take the player", () => {
  it("is read from the console, where the engine writes it with the time and with colours", () => {
    expect(refusalIn("Server is full.")).toBe("The server is full.");
    expect(refusalIn("   41250 ^1Server is full.\n")).toBe("The server is full.");
    expect(refusalIn("You have been kicked and are temporarily banned from this server.")).toMatch(/keeps you out/);
  });

  it("is nothing else a server says", () => {
    for (const line of ["", "Server: Beach", "Mole: Server is full of fun", "4 Awaiting challenge..."])
      expect(refusalIn(line)).toBeNull();
  });
});

describe("why the game ended", () => {
  it.each([
    ["Invalid password", WRONG_PASSWORD],
    ["You are banned from this server.", "You are banned from this server."],
    [
      "You have been kicked and are temporarily banned from this server.",
      expect.stringMatching(/keeps you out for some minutes/),
    ],
    ["Server Disconnected - player kicked", expect.stringMatching(/^You were kicked from the server\..*banned/)],
    ["Server disconnected - ^7was kicked", expect.stringMatching(/^You were kicked from the server\./)],
    ["Server Disconnected - Dropped due to inactivity", expect.stringMatching(/did nothing for a while/)],
    ["Client/Server game mismatch: 'v2.83' / 'v2.82'", OTHER_VERSION],
    ["Unpure client detected.\nInvalid .PK3 files referenced!", OTHER_VERSION],
    ["Server connection timed out", "The server stopped answering."],
    ["Server quit", "The server ended the game."],
    ["Server Disconnected - Server was killed", "The server ended the game."],
    ["", "The game left the server."],
  ])("says for %j", (message, words) => expect(endedBecause(message)).toEqual(words));

  it("keeps words it doesn't know, as a sentence", () => {
    expect(endedBecause("Server Disconnected - ^1no room\nfor you")).toBe("No room for you.");
    expect(endedBecause("Goodbye!")).toBe("Goodbye!");
  });
});
