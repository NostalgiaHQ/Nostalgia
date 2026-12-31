// The chat over the game, and the box to say something in. Where it goes, and its letters, are its HUD's to say.
import { useState } from "react";
import type { EmoteMode } from "@nostalgia/theme/src/emotes/codes";
import { CHAT_MS } from "@/lib/quake3/hud/match";
import { isWritten } from "@/lib/quake3/hud/servertext";
import { ownSide } from "@/lib/quake3/hud/team";
import { fitSay } from "@/lib/shared/chatBox";
import { EmoteRow } from "../../game/emotes/EmoteRow";
import { EmoteText } from "../../game/emotes/EmoteText";
import type { OpenChatBox } from "../../game/overlay/useChatBox";
import { useSayInput } from "../../game/overlay/useSayInput";
import { useWake } from "../../game/overlay/useWake";
import { type Part, useHud } from "./read";
import css from "./Talk.module.scss";
import type { ChatKeys } from "./useHudKeys";

type TalkProps = Part & {
  /** Whose emoticons show as pictures. */
  emotes: EmoteMode | null;
  chat: ChatKeys;
  /** The mode has teams, so a line may go to the player's own. */
  team: boolean;
};

export function Talk({ link, emotes, chat: { chat, type }, team }: TalkProps) {
  const lines = useHud({ link }, (s) => s.chat);
  const side = useHud({ link }, ownSide);
  const [now, setNow] = useState(() => Date.now());
  const shown = chat ? lines : lines.filter(({ at }) => now - at < CHAT_MS);
  useWake(!chat && shown[0] ? shown[0].at + CHAT_MS : null, setNow);
  return (
    <div className={css.words}>
      <div role="log" aria-label="Chat">
        {shown.map((line) => (
          <p key={line.id} data-server={line.name === null || undefined}>
            {line.name !== null && <b data-side={(line.team && side) || undefined}>{line.name}</b>}
            {line.place && <small>{line.place}</small>}
            <EmoteText text={line.text} emotes={isWritten(line) ? emotes : null} />
          </p>
        ))}
      </div>
      {chat && (
        <ChatBox chat={chat} emotes={emotes} onText={type} toTeam={team && chat.audience === "team"} teams={team} />
      )}
    </div>
  );
}

type ChatBoxProps = {
  chat: OpenChatBox;
  emotes: EmoteMode | null;
  onText: (text: string, caret: number) => void;
  toTeam: boolean;
  /** Tab then changes who hears it. */
  teams: boolean;
};
/** The game's own fonts, and so its server, have only ASCII. */
const asGame = (text: string) => fitSay(text.replace(/[^\x20-\x7e]/g, ""));

function ChatBox({ chat: { text, caret, row }, emotes, onText, toTeam, teams }: ChatBoxProps) {
  const { rowId, props } = useSayInput({ text, caret, row, onText, clean: asGame });
  const label = toTeam ? "Say to your team" : "Say to everyone";
  const box = (
    <label className={css.say}>
      <input {...props} aria-label={label} placeholder={label} />
      <span aria-hidden="true">
        <kbd>Enter</kbd> send <kbd>Esc</kbd> cancel
        {(teams || row) && (
          <>
            {" "}
            <kbd>Tab</kbd> {row ? "pick" : toTeam ? "everyone" : "team"}
          </>
        )}
      </span>
    </label>
  );
  return (
    <>
      {row && emotes && <EmoteRow id={rowId} row={row} mode={emotes} />}
      {box}
    </>
  );
}
