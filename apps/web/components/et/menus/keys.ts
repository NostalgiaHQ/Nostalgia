import type { ListView } from "@/lib/et/hud/view";
import { PAGE_KEYS } from "@/lib/et/keys";

/** The keys that open the lists beside the crosshair (KeyboardEvent.code). */
export const LIST_KEYS = { voice: PAGE_KEYS.voice, fireteam: PAGE_KEYS.fireteam, vote: null } as const satisfies Record<
  ListView["opens"],
  string | null
>;
