// Cuts Tower Defence's two songs into loops the game can play on and on, sets them equally loud, and makes a page to
// listen to them with. Where each loop is stands in packages/protocol/src/towerDefence/music.ts. Needs `ffmpeg`.
//   npm run td-music -- --out <folder> --walk <song.wav> --boss <song.wav>
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { TD_MUSIC, type TdMoment } from "../../../packages/protocol/src/towerDefence/music.ts";
import { cut, type Stereo } from "./cut.ts";
import { listenPage } from "./listen.ts";

const RATE = 48_000;
/** As loud as the game's own sounds leave room for, in LUFS. */
const LOUD = -16;
const MOST = 1e9;

const { values } = parseArgs({
  options: { out: { type: "string", default: "." }, walk: { type: "string" }, boss: { type: "string" } },
});

function read(file: string): Stereo {
  const raw = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-ac", "2", "-ar", `${RATE}`, "-f", "f32le", "-"], {
    maxBuffer: MOST,
  });
  const both = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  const side = (which: 0 | 1) => Float32Array.from({ length: both.length / 2 }, (_, i) => both[i * 2 + which]!);
  return [side(0), side(1)];
}

function loudnessOf(file: string): number {
  const { stderr } = spawnSync(
    "ffmpeg",
    ["-hide_banner", "-nostats", "-i", file, "-af", "ebur128", "-f", "null", "-"],
    {
      encoding: "utf8",
    },
  );
  const found = [...stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)?.[1];
  if (!found) throw new Error(`How loud ${file} is can't be told.`);
  return Number(found);
}

/** The song's own notes about itself, such as that Suno made it, stay with it. */
function write([left, right]: Stereo, from: string, to: string) {
  const both = new Float32Array(left.length * 2);
  left.forEach((value, i) => both.set([value, right[i]!], i * 2));
  const gain = Math.min(0, LOUD - loudnessOf(from));
  const sound = ["-f", "f32le", "-ar", `${RATE}`, "-ac", "2", "-i", "-"];
  const made = ["-af", `volume=${gain.toFixed(2)}dB`, "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "128k"];
  execFileSync(
    "ffmpeg",
    ["-v", "error", "-y", ...sound, "-i", from, "-map", "0:a", "-map_metadata", "1", ...made, to],
    {
      input: Buffer.from(both.buffer),
      maxBuffer: MOST,
    },
  );
}

const moments = Object.keys(TD_MUSIC) as TdMoment[];
const fileOf = (moment: TdMoment) => join(values.out, basename(TD_MUSIC[moment].file));
mkdirSync(values.out, { recursive: true });
for (const moment of moments) {
  const song = values[moment];
  if (!song) continue;
  write(cut(read(song), TD_MUSIC[moment], RATE), song, fileOf(moment));
  console.log(`${fileOf(moment)}: ${loudnessOf(fileOf(moment)).toFixed(1)} LUFS`);
}
writeFileSync(
  join(values.out, "listen.html"),
  listenPage((moment) => readFileSync(fileOf(moment))),
);
