// Plays many matches at once and says how far each kind of team gets: npm run td-balance -- [--matches 12] [--map td_corridor]
import { readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { parsePlan } from "@nostalgia/protocol/towerDefence";
import { type Match, simulate, SKILLS } from "./simulate.ts";

type Job = { map: string; players: number; skill: keyof typeof SKILLS; seeds: number[] };

const planOf = (map: string) =>
  parsePlan(map, readFileSync(join(import.meta.dirname, "..", "plans", `${map}.txt`), "utf8"));

if (!isMainThread) {
  const jobs = workerData as Job[];
  for (const job of jobs)
    parentPort?.postMessage(
      { job, matches: job.seeds.map((seed) => simulate(planOf(job.map), job.players, SKILLS[job.skill], seed)) },
      [],
    );
} else {
  const { values } = parseArgs({
    options: { matches: { type: "string", default: "8" }, map: { type: "string", default: "td_corridor" } },
  });
  const seeds = Array.from({ length: Number(values.matches) }, (_, i) => i + 1);
  const jobs = [1, 4, 8].flatMap((players) =>
    (Object.keys(SKILLS) as Job["skill"][]).map((skill): Job => ({ map: values.map, players, skill, seeds })),
  );
  // Half the machine: others are using it.
  const threads = Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2)));
  const found = new Map<string, Match[]>();
  await Promise.all(
    Array.from({ length: threads }, (_, i) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, j) => j % threads === i) });
      worker.on("message", ({ job, matches }: { job: Job; matches: Match[] }) =>
        found.set(`${job.players} ${job.skill}`, matches),
      );
      return new Promise((done, fail) => worker.on("exit", done).on("error", fail));
    }),
  );
  const middle = (numbers: number[]) => numbers.toSorted((a, b) => a - b)[Math.floor(numbers.length / 2)] ?? 0;
  for (const { players, skill } of jobs) {
    const matches = found.get(`${players} ${skill}`) ?? [];
    const waves = matches.map((match) => match.wave);
    console.log(
      `${players} ${skill.padEnd(9)}  waves ${String(Math.min(...waves)).padStart(3)} / ${String(middle(waves)).padStart(3)} / ${String(Math.max(...waves)).padStart(3)}` +
        `   won ${matches.filter((match) => match.won).length}/${matches.length}` +
        `   ${middle(matches.map((match) => match.minutes)).toFixed(0)} min` +
        `   turrets ${middle(matches.map((match) => match.turrets))}, level ${middle(matches.map((match) => match.level))}, broken ${middle(matches.map((match) => match.broken))}`,
    );
  }
}
