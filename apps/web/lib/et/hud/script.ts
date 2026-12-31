// Splits the game's script files into words: comments go, a quoted part is one word. Line ends are kept as words of
// their own where a script says something by them.

const TOKEN = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"([^"\n]*)"|\n|[^\s"]+/g;
export const NEW_LINE = "\n";

export function tokens(script: string): string[] {
  const found: string[] = [];
  for (const [whole, quoted] of script.matchAll(TOKEN)) {
    if (whole.startsWith("//") || whole.startsWith("/*")) continue;
    found.push(quoted ?? whole);
  }
  return found;
}
