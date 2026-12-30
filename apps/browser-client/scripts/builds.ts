// Each game's build files (packages/content GAME_BUILDS): the engine's from xash3d-fwgs on npm, the clients' downloaded from jsDelivr and checked against their pins.
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { BUILD_LICENSES, type BuildFile, fetchClients, GAME_BUILDS } from "@nostalgia/content/node";
import {
  type ContentFile,
  type EngineModule,
  type EngineModuleName,
  type GameMod,
  gameMods,
} from "@nostalgia/protocol";

export const app = resolve(import.meta.dirname, "..");
export const repo = resolve(app, "../..");

/** Where each build's files are on this machine, the clients' fetched first when they aren't. */
async function sources(): Promise<Record<BuildFile["from"], string>> {
  const engine = dirname(createRequire(join(app, "package.json")).resolve("xash3d-fwgs/xash.wasm"));
  return { engine, ...(await fetchClients(join(repo, ".cache", "vendor"))) };
}

const described = (data: Uint8Array) => ({
  size: data.length,
  sha256: createHash("sha256").update(data).digest("hex"),
});

type Published = { engine: Record<EngineModuleName, EngineModule>; files: ContentFile[] };

/**
 * Copies each game's build files into its folder of `out` as the content protocol lays them out (engine/<name>.wasm,
 * files/<game path>), for a page to fetch from beside it, and describes them as the join plan takes them (apps/web
 * content/plan Builds).
 */
export async function publishBuildFiles(out: string): Promise<Record<GameMod, Published>> {
  const from = await sources();
  const publish = (mod: GameMod): Published => {
    const { modules, packs } = GAME_BUILDS[mod];
    const put = (file: BuildFile, target: string) => {
      const source = join(from[file.from], file.path);
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(source, target);
      return described(readFileSync(source));
    };
    const engine = Object.fromEntries(
      Object.entries(modules).map(([name, file]) => [name, put(file, join(out, mod, "engine", `${name}.wasm`))]),
    ) as Record<EngineModuleName, EngineModule>;
    const files = Object.entries(packs).map(([path, file]) => ({
      path,
      ...put(file, join(out, mod, "files", path)),
    }));
    for (const { from: build } of Object.values(modules)) {
      const license = BUILD_LICENSES[build];
      if (license) copyFileSync(join(repo, "packages", "content", "data", license), join(out, mod, "LICENSE.txt"));
    }
    return { engine, files };
  };
  return Object.fromEntries(gameMods.map((mod) => [mod, publish(mod)])) as Record<GameMod, Published>;
}
