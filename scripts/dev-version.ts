// The version of a build from develop, printed for CI: the newest release's next patch, as a pre-release numbered by the
// commits since that release, such as 2.30.1-dev.4. It sorts after that release and before whatever comes next, and
// the apps' version checks don't take it for a release. With `--newest <tag> <published tags>` it prints whether that
// release is the newest. Only Node's standard library, so CI needs no npm install.
import { execFileSync } from "node:child_process";

const RELEASE = /^v(\d+)\.(\d+)\.(\d+)$/;

/** The newest release's tag. Other tags (engine-…, dev) aren't releases. */
export function newestRelease(tags: readonly string[]): string | null {
  const parts = (tag: string) => RELEASE.exec(tag)!.slice(1).map(Number);
  const [newest] = tags
    .filter((tag) => RELEASE.test(tag))
    .sort((a, b) => {
      const [left, right] = [parts(a), parts(b)];
      return right[0]! - left[0]! || right[1]! - left[1]! || right[2]! - left[2]!;
    });
  return newest ?? null;
}

/** Whether no published release is newer than `tag`, the one being published. */
export const isNewest = (tag: string, published: readonly string[]): boolean =>
  newestRelease([...published, tag]) === tag;

/** The version of a build `commits` commits after `release`. */
export function devVersion(release: string | null, commits: number): string {
  const [, major, minor, patch] = RELEASE.exec(release ?? "v0.0.0")!;
  return `${major}.${minor}.${Number(patch) + 1}-dev.${commits}`;
}

const [asked, tag, ...published] = process.argv.slice(2);
if (import.meta.main && asked === "--newest") console.log(isNewest(tag!, published));
else if (import.meta.main) {
  const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim();
  // Every tag, not only those develop holds: a release's tag is on main's merge commit.
  const release = newestRelease(git("tag", "--list").split("\n"));
  const commits = Number(git("rev-list", "--count", release ? `${release}..HEAD` : "HEAD"));
  console.log(devVersion(release, commits));
}
