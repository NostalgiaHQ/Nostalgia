// What an id Tech 3 game's shader scripts (scripts/*.shader) say about a surface, as far as a picture of the map needs it:
// the one image to draw it with, and whether it has holes or is only an effect in the air.

export type Shader = {
  /** The image it is painted with, or null for the one named as the shader itself. */
  image: string | null;
  /** Light, fog or glass: what is behind it shows through, so a picture leaves it out. */
  faint: boolean;
  /** Where its image is see-through, it has a hole: a fence, a grate. */
  holes: boolean;
};

const WET = /^surfaceparm\s+(water|slime|lava)\b/;

/** Words and braces, with the comments gone: one list for each line. */
const lines = (text: string): string[] =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split(/\r?\n/)
    .flatMap((line) => line.replace(/\/\/.*$/, "").split(/([{}])/))
    .map((line) => line.trim().toLowerCase().replace(/\s+/g, " "))
    .filter(Boolean);

type Stage = { image?: string; blend: boolean; holes: boolean };

/** The shaders of a script, by name in lower case. */
export function readShaders(text: string): Map<string, Shader> {
  const shaders = new Map<string, Shader>();
  let [name, depth] = ["", 0];
  let body: string[] = [];
  let stages: Stage[] = [];
  for (const line of lines(text)) {
    if (line === "{") {
      if (++depth === 2) stages.push({ blend: false, holes: false });
      else if (depth === 1) [body, stages] = [[], []];
    } else if (line === "}") {
      if (--depth === 0) shaders.set(name, summed(body, stages));
      depth = Math.max(0, depth);
    } else if (depth === 0) name = line;
    else if (depth === 1) body.push(line);
    else {
      const stage = stages.at(-1)!;
      const image = /^(?:clamp)?map (\S+)/.exec(line)?.[1] ?? /^animmap \S+ (\S+)/.exec(line)?.[1];
      if (image && !image.startsWith("$")) stage.image = image;
      if (line.startsWith("blendfunc") && line !== "blendfunc gl_one gl_zero") stage.blend = true;
      if (line.startsWith("alphafunc")) stage.holes = true;
    }
  }
  return shaders;
}

function summed(body: readonly string[], stages: readonly Stage[]): Shader {
  const wet = body.some((line) => WET.test(line));
  // A moving shine is often painted first, and the wall over it: the last image that isn't shine is the wall.
  const painted = stages.filter((stage) => stage.image !== undefined);
  const main = painted.find((stage) => !stage.blend) ?? painted[0];
  const editor = body.map((line) => /^qer_editorimage (\S+)/.exec(line)?.[1]).find(Boolean);
  return {
    image: main?.image ?? editor ?? null,
    faint: !wet && (body.includes("surfaceparm fog") || (stages.length > 0 && stages.every((stage) => stage.blend))),
    holes: main?.holes ?? false,
  };
}
