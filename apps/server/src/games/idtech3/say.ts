// What a host writes in the chat of an id Tech 3 game's server, as a line for the server's console.

/**
 * The console line that says `text` to everyone. The game's letters are ASCII: accents come off, and what is left of the
 * others is a question mark.
 */
export function say(_run: unknown, text: string): string {
  const plain = text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[“”„"]/g, "'")
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7e]+/g, '?')
  return `say "${plain}"`
}
