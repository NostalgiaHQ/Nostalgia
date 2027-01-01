// Plays Tower Defence on this computer without building the server app or the map pack: a game server on one of its maps with
// the plugin as just compiled, and the browser game screen to join it. Ctrl+C stops everything.
//   npm run td-play -- [map]
// Needs the development engine, AMX Mod X's build and the game data of the main checkout, and in its
// .cache/tower-defence the compiled map and plugin.
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { appendFileSync, cpSync, constants, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { plan } from "../../../apps/server/src/games/cs16/launch.ts";
import { TD_MUSIC } from "@nostalgia/protocol/towerDefence";
import { tabletModel } from "../../../apps/server/native/tablet/tablet.ts";
import { defaults } from "../../../apps/server/src/main/config.ts";

const MAP = process.argv[2] ?? "td_dust";
const PLUGIN = "nostalgia_td.amxx";
const SIGNS = "nostalgia_advert.amxx";
/** The builder's tablet, made on this computer from the game's own hands (apps/server/native/tablet). */
const TABLET = "models/nostalgia/v_tablet.mdl";
const MODULES = ["engine", "fakemeta", "hamsandwich", "cstrike", "fun"];
const PORTS = { game: 27395, content: 4200, bridge: 4201, page: 3100 };

const tree = resolve(import.meta.dirname, "../../..");
const git = ["rev-parse", "--path-format=absolute", "--git-common-dir"];
const main = dirname(execFileSync("git", git, { cwd: tree, encoding: "utf8" }).trim());
const built = join(main, ".cache/tower-defence");
const engine = join(main, ".cache/dev-server/engine");
const gameData = join(main, ".cache/game-data");
const amxxBuild = join(main, `apps/server/build/amxx-${process.platform}-${process.arch}`);
const music = join(built, "songs");
const lock = join(main, ".cache/heavy.lock");

for (const needed of [join(built, `${MAP}.bsp`), join(built, PLUGIN), music, engine, gameData, amxxBuild])
  if (!existsSync(needed)) throw new Error(`${needed} is missing`);

/** A copy that takes no room where the disk can share the files' blocks. */
function clone(from: string, to: string, leaveOut: readonly string[] = []) {
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, {
    recursive: true,
    verbatimSymlinks: true,
    mode: constants.COPYFILE_FICLONE,
    filter: (file) => !leaveOut.includes(relative(from, file)),
  });
}

/** What the plugin and the signs add to the game's files, so that the browser has it before it joins. */
function precached(server: string): string {
  const plugins = join(tree, "apps/server/native/plugins");
  const source = ["nostalgia_td.sma", "td_rules.inc"]
    .map((name) => readFileSync(join(plugins, name), "utf8"))
    .join("\n");
  const files = [...source.matchAll(/"((?:models|sprites)\/[^"]+\.(?:mdl|spr)|[a-z]+\/\w+\.wav)"/g)].map(
    ([, file = ""]) => (file.endsWith(".wav") ? `sound/${file}` : file),
  );
  const songs = Object.values(TD_MUSIC).map(({ file }) => file);
  const signs = readFileSync(join(server, "cstrike/addons/amxmodx/configs/nostalgia_advert.ini"), "utf8");
  return [
    ...new Set([...files, ...songs, ...[...signs.matchAll(/^sprite (\S+)/gm)].map(([, file = ""]) => file)]),
  ].join(",");
}

function prepare(server: string, game: string) {
  clone(engine, server, ["cstrike/addons"]);
  clone(gameData, game);
  const config = defaults();
  const launch = plan(
    {
      ...config,
      rules: { ...config.rules, warmup: false },
      name: "Tower Defence",
      map: "de_dust2",
      slots: 12,
      port: PORTS.game,
      folder: gameData,
      amxx: { enabled: true, plugins: [], options: {} },
    },
    server,
    amxxBuild,
  );
  launch.args[launch.args.indexOf("+map") + 1] = MAP;
  const tablet = tabletModel(readFileSync(join(gameData, "cstrike/models/v_c4.mdl")));
  for (const root of [server, game]) {
    mkdirSync(join(root, "cstrike/maps"), { recursive: true });
    cpSync(join(built, `${MAP}.bsp`), join(root, `cstrike/maps/${MAP}.bsp`));
    mkdirSync(dirname(join(root, "cstrike", TABLET)), { recursive: true });
    writeFileSync(join(root, "cstrike", TABLET), tablet);
    cpSync(music, join(root, "cstrike/sound/nostalgia"), {
      recursive: true,
      filter: (file) => file === music || file.endsWith(".mp3"),
    });
  }
  const amxx = join(server, "cstrike/addons/amxmodx");
  mkdirSync(join(amxx, "modules"), { recursive: true });
  cpSync(join(built, PLUGIN), join(amxx, "plugins", PLUGIN));
  // This computer's build of the sign plugin can be older than the signs' places, which it then refuses.
  if (existsSync(join(built, SIGNS))) cpSync(join(built, SIGNS), join(amxx, "plugins", SIGNS));
  // Classic's warmup would put back the round rules that the mode sets. As a mode of its own it won't have that plugin.
  const plugins = join(amxx, "configs/plugins.ini");
  const kept = readFileSync(plugins, "utf8")
    .split("\n")
    .filter((line) => !line.startsWith("nostalgia_warmup"));
  writeFileSync(plugins, [...kept, `${PLUGIN} debug`, ""].join("\n"));
  // The map's boards aren't among the server's own yet: without their places they would stay black.
  const signs = join(built, `${MAP}.signs.ini`);
  if (existsSync(signs)) appendFileSync(join(amxx, "configs/nostalgia_advert.ini"), readFileSync(signs));
  const list = join(amxx, "configs/modules.ini");
  const listed = readFileSync(list, "utf8");
  const has = new Set(listed.split(/\s+/));
  writeFileSync(list, [listed, ...MODULES.filter((name) => !has.has(name)), ""].join("\n"));
  const library = process.platform === "darwin" ? "dylib" : "so";
  for (const name of MODULES)
    cpSync(join(amxxBuild, `${name}_amxx.${library}`), join(amxx, `modules/${name}_amxx.${library}`));
  return launch;
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** One game server at a time on this computer: the other development tests keep to the same lock. */
async function takeTurn() {
  for (let told = false; ; await wait(300)) {
    try {
      mkdirSync(lock);
      writeFileSync(join(lock, "who"), "td-play");
      return;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      if (!told) console.log("Waiting for another session's game server to finish...");
      told = true;
    }
  }
}

const children: ChildProcess[] = [];
let locked = false;
let ending = false;
function end(code: number) {
  if (ending) return;
  ending = true;
  for (const child of children) {
    if (child.exitCode !== null || child.signalCode || !child.pid) continue;
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      // It has just ended by itself.
    }
  }
  if (locked) rmSync(lock, { recursive: true, force: true });
  process.exit(code);
}
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, () => end(0));

function start(name: string, file: string, args: readonly string[], cwd: string, env: NodeJS.ProcessEnv) {
  const child = spawn(file, args, { cwd, env, stdio: ["pipe", "pipe", "pipe"], detached: true });
  children.push(child);
  let log = "";
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (text: Buffer) => {
      log = (log + String(text)).slice(-4000);
    });
  child.on("error", (error) => {
    log += String(error);
  });
  child.on("close", () => {
    if (ending) return;
    console.error(`${name} ended:\n${log}`);
    end(1);
  });
  return child;
}

await takeTurn();
locked = true;
try {
  const server = join(built, "server");
  const game = join(built, "game");
  const launch = prepare(server, game);
  const host = start("The game server", launch.file, launch.args, launch.options.cwd ?? server, {
    ...process.env,
    ...launch.options.env,
  });
  // Its console: what is typed here goes to the server, such as td_wave 30.
  process.stdin.on("data", (text) => host.stdin?.write(text));
  const tool = (name: string) => join(main, "node_modules/.bin", name);
  start("The content server", tool("tsx"), ["src/index.ts"], join(tree, "tools/dev-content"), {
    ...process.env,
    GAME_DATA_DIR: game,
    DEV_CONTENT_PORT: String(PORTS.content),
    DEV_SERVER_DIR: join(server, "cstrike"),
    DEV_PRECACHE: precached(server),
  });
  start("The bridge", tool("tsx"), ["src/index.ts"], join(tree, "tools/dev-bridge"), {
    ...process.env,
    TARGET: `127.0.0.1:${PORTS.game}`,
    BRIDGE_PORT: String(PORTS.bridge),
  });
  start("The page", tool("next"), ["dev", "--webpack", "--port", String(PORTS.page)], join(tree, "apps/web"), {
    ...process.env,
    NEXT_PUBLIC_DEV_CONTENT_URL: `http://127.0.0.1:${PORTS.content}`,
    NEXT_PUBLIC_DEV_BRIDGE_URL: `http://127.0.0.1:${PORTS.bridge}`,
    NEXT_TELEMETRY_DISABLED: "1",
  });
  const page = `http://localhost:${PORTS.page}/dev/play?map=${MAP}`;
  for (let ready = false; !ready; await wait(400))
    ready = await fetch(page).then(
      ({ ok }) => ok,
      () => false,
    );
  console.log(`\nTower Defence is ready: ${page}\n`);
  console.log("N builds. Type td_wave 30 here to see a later wave. Ctrl+C stops it all.");
} catch (error) {
  console.error(error);
  end(1);
}
