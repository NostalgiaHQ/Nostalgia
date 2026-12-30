// The ten moods: two eyes and a mouth, the same on every mode's head.
import type { Mood } from "@/lib/shared/emotes";
import { flat, INK, inked, line, oval, type Drawing } from "./draw";

export const MOOD_ART: Readonly<Record<Mood, Drawing>> = {
  smile: [
    flat(oval(11.3, 16, 1.7, 2.3), INK),
    flat(oval(20.7, 16, 1.7, 2.3), INK),
    line("M10 21.5c2.5 4 9.5 4 12 0", INK, 2),
  ],
  grin: [
    flat(oval(11.3, 16, 1.7, 2.3), INK),
    flat(oval(20.7, 16, 1.7, 2.3), INK),
    inked("M9 20.5h14c0 4.5-3 7-7 7s-7-2.5-7-7z", "#7a1f1c", 1.5),
    flat("M10 21.2h12v2H10.3z", "#fff"),
    flat("M12.2 25.6c2-1.5 5.6-1.5 7.6 0-1 .9-2.3 1.3-3.8 1.3s-2.8-.4-3.8-1.3z", "#ff7b72"),
  ],
  wink: [
    flat(oval(11.3, 16, 1.7, 2.3), INK),
    line("M18.3 16.8c1.3-1.7 3.5-1.7 4.8 0", INK, 2),
    line("M10 21.5c2.5 4 9.5 4 12 0", INK, 2),
  ],
  tongue: [
    flat(oval(11.3, 16, 1.7, 2.3), INK),
    flat(oval(20.7, 16, 1.7, 2.3), INK),
    inked("M14.5 23v3.3c0 3.3 5.5 3.3 5.5 0V22.6z", "#ff7b72", 1.3),
    line("M10 21.5c2.5 2.5 9.5 2.5 12 0", INK, 2),
  ],
  laugh: [
    line("M9 13.8l3.8 2.2L9 18.2M23 13.8L19.2 16l3.8 2.2", INK, 2),
    inked("M9 20.5h14c0 4.5-3 7-7 7s-7-2.5-7-7z", "#7a1f1c", 1.5),
    flat("M10 21.2h12v2H10.3z", "#fff"),
    flat("M12.2 25.6c2-1.5 5.6-1.5 7.6 0-1 .9-2.3 1.3-3.8 1.3s-2.8-.4-3.8-1.3z", "#ff7b72"),
  ],
  sad: [
    flat(oval(11.3, 16, 1.7, 2.3), INK),
    flat(oval(20.7, 16, 1.7, 2.3), INK),
    line("M10.5 25c2.3-3.5 8.7-3.5 11 0", INK, 2),
  ],
  cry: [
    flat(oval(11.3, 16, 1.7, 2.3), INK),
    flat(oval(20.7, 16, 1.7, 2.3), INK),
    line("M10.5 25c2.3-3.5 8.7-3.5 11 0", INK, 2),
    { d: "M11 19c-2.6 3.5-2.4 6 0 6s2.6-2.5 0-6z", fill: "#5cc0ff", stroke: "#1d5f8f", width: 0.8 },
  ],
  wow: [
    flat(oval(11.3, 16, 1.7, 2.3), INK),
    flat(oval(20.7, 16, 1.7, 2.3), INK),
    inked(oval(16, 24, 2.7, 3.3), "#7a1f1c", 1.5),
  ],
  angry: [
    flat(oval(11.3, 16, 1.7, 2.3), INK),
    flat(oval(20.7, 16, 1.7, 2.3), INK),
    line("M8.3 12.3l5 2.3M23.7 12.3l-5 2.3", INK, 2),
    line("M10.5 25c2.3-3.5 8.7-3.5 11 0", INK, 2),
  ],
  cool: [
    flat("M6 13.5h20v2.2c0 5-8 5-8.7.3h-2.6c-.7 4.7-8.7 4.7-8.7-.3z", "#17181b"),
    line("M8.5 15h3M19.5 15h3", "#b9babd", 1.2),
    line("M10 21.5c2.5 4 9.5 4 12 0", INK, 2),
  ],
};
