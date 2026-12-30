import { type EmoteMode, emoteParts } from "@nostalgia/theme/src/emotes/codes";
import { Emote } from "./Emote";

/** What a player said, its emoticons as pictures of `emotes`' set; as it was typed for one who has them off (null). */
export function EmoteText({ text, emotes }: { text: string; emotes: EmoteMode | null }) {
  if (!emotes) return text;
  return emoteParts(text, emotes).map((part, i) =>
    typeof part === "string" ? part : <Emote key={i} mode={emotes} name={part.name} />,
  );
}
