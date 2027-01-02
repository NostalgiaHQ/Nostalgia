// Plays many matches at once and says how far each kind of team gets: npm run td-balance -- [--matches 12] [--map td_dust,td_xen]
import { availableParallelism } from "node:os";
import { parseArgs } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { TURRET_KINDS } from "@nostalgia/protocol/towerDefence";
import { readDrawing } from "./drawing.ts";
import { type Match, simulate, SKILLS } from "./simulate.ts";

type Job = { map: string; players: number; skill: keyof typeof SKILLS; seeds: number[] };

const planOf = (map: string) => readDrawing(map).plan;

if (!isMainThread) {
  const jobs = workerData as Job[];
  for (const job of jobs)
    parentPort?.postMessage(
      { job, matches: job.seeds.map((seed) => simulate(planOf(job.map), job.players, SKILLS[job.skill], seed)) },
      [],
    );
} else {
  const { values } = parseArgs({
    options: { matches: { type: "string", default: "8" }, map: { type: "string", default: "td_dust" } },
  });
  const seeds = Array.from({ length: Number(values.matches) }, (_, i) => i + 1);
  const jobs = values.map
    .split(",")
    .flatMap((map) =>
      [1, 4, 8].flatMap((players) =>
        (Object.keys(SKILLS) as Job["skill"][]).map((skill): Job => ({ map, players, skill, seeds })),
      ),
    );
  // Half the machine: others are using it.
  const threads = Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2)));
  const found = new Map<string, Match[]>();
  await Promise.all(
    Array.from({ length: threads }, (_, i) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, j) => j % threads === i) });
      worker.on("message", ({ job, matches }: { job: Job; matches: Match[] }) =>
        found.set(`${job.map} ${job.players} ${job.skill}`, matches),
      );
      return new Promise((done, fail) => worker.on("exit", done).on("error", fail));
    }),
  );
  const middle = (numbers: number[]) => numbers.toSorted((a, b) => a - b)[Math.floor(numbers.length / 2)] ?? 0;
  /** Each kind's part of the turrets' damage, in percent: one that does most of it is too good. */
  const sharesOf = (matches: Match[]) => {
    const sums = TURRET_KINDS.map((kind) => matches.reduce((sum, { dealt }) => sum + dealt[kind], 0));
    const all = sums.reduce((a, b) => a + b, 0) || 1;
    return TURRET_KINDS.map((kind, i) => `${kind} ${Math.round((sums[i]! / all) * 100)}`).join(" ");
  };
  for (const { map, players, skill } of jobs) {
    const matches = found.get(`${map} ${players} ${skill}`) ?? [];
    const waves = matches.map((match) => match.wave);
    console.log(
      `${map.padEnd(12)} ${players} ${skill.padEnd(9)}  waves ${String(Math.min(...waves)).padStart(3)} / ${String(middle(waves)).padStart(3)} / ${String(Math.max(...waves)).padStart(3)}` +
        `   won ${matches.filter((match) => match.won).length}/${matches.length}` +
        `   ${middle(matches.map((match) => match.minutes)).toFixed(0)} min` +
        `   turrets ${middle(matches.map((match) => match.turrets))}, level ${middle(matches.map((match) => match.level))}, broken ${middle(matches.map((match) => match.broken))}   ${sharesOf(matches)}`,
    );
  }
}
