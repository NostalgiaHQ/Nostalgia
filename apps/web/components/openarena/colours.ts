// The colours of the select screen (_costume.scss), which are a character's.
import type { CSSProperties } from "react";
import { characterOf } from "@/lib/openarena/characters";

/** The chosen character's colours, for the styles. */
export function coloursOf(character: string): CSSProperties {
  const { colour, light, ink, height, name } = characterOf(character);
  return {
    "--c": colour,
    "--c-light": light,
    "--c-ink": ink,
    "--figure": height,
    "--letters": name.length,
  } as CSSProperties;
}
