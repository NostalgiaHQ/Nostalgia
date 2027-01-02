// A semantic-release plugin for Nostalgia Server's version (.releaserc.json): only commits that change what Nostalgia Server
// ships count, both towards the next version and in its release notes. Nostalgia's game client is released with it,
// under the same version, so its changes count too. A commit that changes only the site or its services makes no
// release; those get their own versions later.
import { execFileSync } from "node:child_process";
import { analyzeCommits as analyze } from "@semantic-release/commit-analyzer";
import { generateNotes as notes } from "@semantic-release/release-notes-generator";

/**
 * What goes into Nostalgia Server's desktop app and Docker image: Nostalgia Server itself, the play page the image serves
 * (apps/play, the parts of the web app it builds from and the stock maps' pictures, as the Dockerfile copies them), the
 * shared packages, the engine the image bundles, and the licence. Then Nostalgia's game client: apps/client, which builds
 * from all of those, the site's list helpers its server list shares (the modes' names and pictures), and how the site's
 * play page finds and joins a server (apps/client/scripts/bundles.test.ts compares them). A path ending in "/" is a folder.
 */
export const SHIPPED = [
  "apps/server/",
  "apps/client/",
  "apps/browser-client/src/contract.ts",
  "apps/browser-client/src/direct/join.ts",
  "apps/browser-client/src/direct/page.ts",
  "apps/browser-client/src/place.ts",
  "apps/site/src/lib/games.ts",
  "apps/site/src/lib/servers.ts",
  "apps/play/",
  "apps/web/lib/et/",
  "apps/web/lib/game/",
  "apps/web/lib/openarena/",
  "apps/web/lib/quake3/",
  "apps/web/lib/shared/",
  "apps/web/components/et/",
  "apps/web/components/game/",
  "apps/web/components/join/",
  "apps/web/components/openarena/",
  "apps/web/components/quake3/",
  "apps/web/components/shared/",
  "apps/web/components/Icons.tsx",
  "apps/web/app/globals.scss",
  "apps/site/public/maps/",
  "apps/site/src/assets/shots/game/classic-bomb-planted.webp",
  "packages/content/",
  "packages/protocol/",
  "packages/theme/",
  ".github/actions/engine/",
  "LICENSE",
] as const;

/** Whether a commit that changed these files changes what Nostalgia Server ships. */
export const ships = (files: readonly string[]): boolean =>
  files.some((file) => SHIPPED.some((path) => (path.endsWith("/") ? file.startsWith(path) : file === path)));

/** The files a commit changed; for a merge, against each parent. */
export function changedFiles(hash: string, cwd: string = process.cwd()): string[] {
  const out = execFileSync("git", ["diff-tree", "--no-commit-id", "--name-only", "-r", "-m", "--root", hash], {
    cwd,
    encoding: "utf8",
  });
  return out.split("\n").filter(Boolean);
}

type Commit = { hash: string };
type Context = { cwd?: string; commits: readonly Commit[] };
type Files = (hash: string, cwd?: string) => readonly string[];

/** The context with only the commits that change what Nostalgia Server ships. */
export function serverCommits<C extends Context>(context: C, files: Files = changedFiles): C {
  return { ...context, commits: context.commits.filter((commit) => ships(files(commit.hash, context.cwd))) };
}

/** The plugin's steps, reading each commit's files with `files`. */
export function serverPlugin(files: Files = changedFiles) {
  return {
    analyzeCommits: (config: object, context: Context): Promise<string | null> =>
      analyze(config, serverCommits(context, files)),
    generateNotes: (config: object, context: Context): Promise<string> => notes(config, serverCommits(context, files)),
  };
}

export const { analyzeCommits, generateNotes } = serverPlugin();
