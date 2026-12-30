// A server's join password: a host sets one so that only people who know it can join, for a clan match. The games check
// it themselves as a player joins; a client also asks the server first, before it downloads anything. The password goes
// to the server a player joins and nowhere else: the public list only says that a server is `locked`.
// No zod here: the server's own pages use this too.

/** Letters, digits and the signs every game's console takes as they are, inside quotes and in a player's info. */
const ALLOWED = /^[A-Za-z0-9_.!?@#*+=-]+$/;
export const JOIN_PASSWORD_MIN = 4;
export const JOIN_PASSWORD_MAX = 32;

/** Why `value` can't be a server's join password, or undefined when it can. The games read "none" as no password. */
export function joinPasswordProblem(value: string): string | undefined {
  if (value.length < JOIN_PASSWORD_MIN || value.length > JOIN_PASSWORD_MAX)
    return `Use ${JOIN_PASSWORD_MIN} to ${JOIN_PASSWORD_MAX} characters for the password.`;
  if (!ALLOWED.test(value)) return "Use letters, digits and . ! ? @ # * + = _ - in the password.";
  if (value.toLowerCase() === "none") return "The games read “none” as no password. Choose another one.";
  return undefined;
}

export const isJoinPassword = (value: unknown): value is string =>
  typeof value === "string" && joinPasswordProblem(value) === undefined;

/** Without the characters people mix up when they read a password out: 0 and O, 1, l and I. */
const LETTERS = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MADE_LENGTH = 10;

/** A new random password, from `random` bytes (crypto.getRandomValues). */
export function makeJoinPassword(random: (bytes: Uint8Array<ArrayBuffer>) => Uint8Array): string {
  let made = "";
  while (made.length < MADE_LENGTH) {
    for (const byte of random(new Uint8Array(32))) {
      // Bytes past the last whole round of the letters would make the first ones likelier.
      if (byte < 256 - (256 % LETTERS.length) && made.length < MADE_LENGTH) made += LETTERS[byte % LETTERS.length];
    }
  }
  return made;
}

/** What a server says of a password a player typed. `wait` says it looks at no more from them for a moment. */
export type JoinCheck = { ok: boolean; wait?: true };

export const readJoinCheck = (body: unknown): JoinCheck | undefined =>
  typeof body === "object" && body !== null && "ok" in body && typeof body.ok === "boolean"
    ? { ok: body.ok, ...("wait" in body && body.wait === true ? { wait: true } : {}) }
    : undefined;

/** The check on a server's direct connection (webFiles.ts), whose requests are a path alone. It is encrypted. */
const CHECK = "join-password";
export const joinCheckRequest = (password: string): string => `${CHECK}?try=${encodeURIComponent(password)}`;
/** The password in such a request, from its path and query, or undefined for any other request. */
export const joinCheckIn = (path: string, search: string): string | undefined =>
  path === CHECK ? (new URLSearchParams(search).get("try") ?? "") : undefined;
/** The check on the shared TCP port, for Nostalgia's game client: a POST with `{ password }`. */
export const JOIN_CHECK_PATH = "/nostalgia/join-password";
