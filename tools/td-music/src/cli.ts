// Renders Tower Defence's music: an MP3 for each loop, and a page to listen to them.
//   npm run td-music -- --out <folder> [theme] [--wav] [--parts]
// --wav keeps the WAV files too, and --parts says how loud each part is. Needs `lame`, or `ffmpeg`, to write the MP3s.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { TD_MUSIC, type TdTheme } from "../../../packages/protocol/src/towerDefence/music.ts";
import { loudness } from "./loudness.ts";
import { mix, wav, withOneMoreBar } from "./mixer.ts";
import { RATE } from "./synth.ts";
import { MOMENTS, THEMES } from "./themes/index.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string", default: "." },
    wav: { type: "boolean", default: false },
    parts: { type: "boolean", default: false },
  },
});
const all = Object.keys(THEMES) as TdTheme[];
const chosen = all.filter((theme) => !positionals.length || positionals.includes(theme));
if (!chosen.length) throw new Error(`The themes are ${all.join(", ")}.`);

// lame turns everything down by a twentieth by itself: the scale gives it back.
function encode(from: string, to: string) {
  try {
    execFileSync("lame", ["--quiet", "--scale", "1.0526", "-q", "2", "-m", "j", "-b", "128", from, to]);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", from, "-b:a", "128k", "-joint_stereo", "1", to]);
  }
}

mkdirSync(values.out, { recursive: true });
for (const theme of chosen)
  for (const moment of MOMENTS) {
    const score = THEMES[theme][moment];
    const { loop, parts } = mix(score, THEMES[theme].hall);
    const mp3 = join(values.out, basename(TD_MUSIC[theme][moment].file));
    const plain = mp3.replace(/\.mp3$/, ".wav");
    writeFileSync(plain, wav(withOneMoreBar(loop, score.chords.length)));
    encode(plain, mp3);
    if (!values.wav) rmSync(plain);
    console.log(`${basename(mp3)}: ${(loop[0].length / RATE).toFixed(3)} s, ${loudness(loop).toFixed(1)} LUFS`);
    if (values.parts) for (const [name, sides] of parts) console.log(`  ${name}: ${loudness(sides).toFixed(1)}`);
  }

const player = (theme: TdTheme) => {
  const files = MOMENTS.map((moment) => {
    const words = { walk: "Creatures walk", boss: "A boss comes" }[moment];
    return `<label>${words}<audio controls loop preload="none" src="${basename(TD_MUSIC[theme][moment].file)}"></audio></label>`;
  });
  return `<section><h2>${TD_MUSIC[theme].name}</h2>${files.join("")}</section>`;
};
writeFileSync(
  join(values.out, "listen.html"),
  `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tower Defence's music</title>
<style>:root{color-scheme:light dark}body{font:16px/1.5 system-ui,sans-serif;max-width:640px;margin:40px auto;padding:0 20px}
label{display:grid;gap:4px;margin:12px 0}audio{width:100%}</style>
<h1>Tower Defence's music</h1>
<p>In the game each loop runs on without a break. Here a short pause at its end is the browser's.</p>
${all.map(player).join("\n")}
<script>for (const one of document.querySelectorAll("audio")) one.addEventListener("play", () => {
  for (const other of document.querySelectorAll("audio")) if (other !== one) other.pause()
})</script>
</html>
`,
);
