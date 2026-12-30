// The three menus of calls to one's own side (the game's voice_menu1 to 3), with what each sends. In the game's order,
// which its players know by heart; it lets one call out once a second, and the dead not at all.

export type Call = { command: string; text: string };
const call = (command: string, text: string): Call => ({ command: `voice_${command}`, text });

export type VoiceMenu = 1 | 2 | 3;
export const VOICE_MENUS: Readonly<Record<VoiceMenu, { title: string; calls: readonly Call[] }>> = {
  1: {
    title: "Orders",
    calls: [
      call("attack", "Attack!"),
      call("hold", "Hold this position"),
      call("fallback", "Fall back"),
      call("left", "Flank left"),
      call("right", "Flank right"),
      call("sticktogether", "Stick together"),
      call("cover", "Covering fire"),
      call("usegrens", "Use your grenades"),
      call("ceasefire", "Cease fire"),
    ],
  },
  2: {
    title: "Answers and warnings",
    calls: [
      call("yessir", "Yes, sir"),
      call("negative", "Negative"),
      call("backup", "I need backup"),
      call("fireinhole", "Fire in the hole"),
      call("grenade", "Grenade, take cover"),
      call("sniper", "Sniper!"),
      call("fireleft", "Taking fire, left flank"),
      call("fireright", "Taking fire, right flank"),
      call("areaclear", "Area clear"),
    ],
  },
  3: {
    title: "The front",
    calls: [
      call("gogogo", "Go, go, go!"),
      call("displace", "Displace"),
      call("enemyahead", "Enemy ahead"),
      call("enemybehind", "Enemy behind us"),
      call("mgahead", "Machine gun ahead"),
      call("moveupmg", "Move up the machine gun"),
      call("needammo", "I need ammunition"),
      call("usebazooka", "Use the bazooka"),
      call("bazookaspotted", "Enemy bazooka spotted"),
    ],
  },
};
