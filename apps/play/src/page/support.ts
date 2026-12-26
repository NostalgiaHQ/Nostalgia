// Whether this browser can play here, whatever the game: the game's packets need WebTransport, which needs HTTPS.

export type Unsupported = { kind: "offline"; message: string };

/** Why web play can't work here, or undefined when it can. */
export function playSupport(secure: boolean, supported: boolean): Unsupported | undefined {
  if (!secure)
    return {
      kind: "offline",
      message: "Web play needs HTTPS. On the computer running Docker, you can also open this page through localhost.",
    };
  if (!supported)
    return {
      kind: "offline",
      message: "Web play needs a browser with WebTransport support. Update your browser or use the downloaded client.",
    };
}
