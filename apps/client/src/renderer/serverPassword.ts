// A server's password in this app: kept in the window's session storage, which the launcher and the game's page share and
// which goes when the app closes, and checked with the server's host by the main process.
import { answerOf, type PasswordDoor, passwordDoor } from "@/lib/game/serverPassword";
import type { ClientApi } from "../shared/api";

export const serverPasswordDoor = (
  api: { game: Pick<ClientApi["game"], "checkPassword"> },
  storage: Storage | null,
  address: string,
): PasswordDoor =>
  passwordDoor({
    storage,
    server: address,
    ask: async (password) => {
      try {
        return answerOf((await api.game.checkPassword(address, password)) ?? undefined);
      } catch {
        return "silent";
      }
    },
  });
