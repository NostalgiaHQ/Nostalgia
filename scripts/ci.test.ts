import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { checkGroups } from "../apps/server/tests/check-groups.ts";

type Step = {
  id?: string;
  if?: string;
  uses?: string;
  run?: string;
  with?: Record<string, string>;
  env?: Record<string, string | number>;
};
type Matrix = { include: { app: string; amxx?: string }[]; os?: string[]; group?: string[] };
type Job = { needs?: string[]; if?: string; steps: Step[]; strategy?: { matrix: Matrix } };
const ci = parse(readFileSync(join(import.meta.dirname, "..", ".github", "workflows", "ci.yml"), "utf8")) as {
  concurrency: { "cancel-in-progress": string };
  jobs: Record<string, Job>;
};
const publish = ci.jobs.publish!;
const step = (action: string) => publish.steps.find((s) => s.uses?.startsWith(action))!;

const MAIN = "github.ref == 'refs/heads/main'";
const DEVELOP = "github.ref == 'refs/heads/develop'";

describe("Nostalgia Server's Docker image on GHCR", () => {
  it("is published only with a version, which only main and develop get", () => {
    expect(publish.needs).toContain("release");
    expect(publish.if).toContain("needs.release.outputs.version != ''");
    expect(ci.jobs.release!.if).toBe(`${MAIN} || ${DEVELOP}`);
  });

  it("is latest and a version only from main, and dev only from develop", () => {
    const { tags, flavor } = step("docker/metadata-action").with!;
    expect(flavor).toBe("latest=false");
    for (const tag of tags!.trim().split("\n"))
      expect(tag).toContain(`,enable=\${{ ${tag.includes("value=dev,") ? DEVELOP : MAIN} `);
  });

  it("is tagged with the release's version and latest or dev, and nothing per commit", () => {
    const tags = step("docker/metadata-action").with!.tags!.trim().split("\n");
    const versions = tags.filter((tag) => tag.startsWith("type=semver"));
    expect(versions.every((tag) => tag.includes(",value=${{ needs.release.outputs.version }}"))).toBe(true);
    expect(tags.map((tag) => tag.split(",")[1])).toEqual([
      "pattern={{version}}",
      "pattern={{major}}.{{minor}}",
      "pattern={{major}}",
      "value=latest",
      "value=dev",
    ]);
  });

  it("gets a major tag only from 1.0, as 0.x minors may break things", () => {
    const major = step("docker/metadata-action")
      .with!.tags!.split("\n")
      .find((tag) => tag.includes("pattern={{major}},"));
    expect(major).toContain("&& !startsWith(needs.release.outputs.version, '0.') }}");
  });

  // 2.22.0's run, started again, once made it the latest release over 2.22.1.
  it("moves latest and the version lines only for the newest release, as the release page does", () => {
    const moving = step("docker/metadata-action")
      .with!.tags!.trim()
      .split("\n")
      .filter((tag) => /value=latest|\{\{major\}\}/.test(tag));
    expect(moving).toHaveLength(3);
    for (const tag of moving) expect(tag).toContain("needs.release.outputs.newest == 'true'");
    expect(ci.jobs.finish!.steps[0]!.run).toContain("--latest=${{ needs.release.outputs.newest }}");
  });

  it("is one image per release, without a separate attestation entry", () => {
    expect(step("docker/build-push-action").with!.provenance).toBe(false);
  });
});

describe("Nostalgia's game client", () => {
  const client = ci.jobs.client!;

  it("is built for Windows, macOS and Linux", () => {
    expect(client.strategy!.matrix.include.map((system) => system.app).sort()).toEqual([
      "release/*.AppImage",
      "release/*.dmg",
      "release/*.exe",
    ]);
  });

  it("goes on the release's draft with the release's version, before the release is published", () => {
    expect(client.needs).toContain("release");
    expect(client.steps.some((s) => s.run?.includes('npm pkg set "version=$VERSION"'))).toBe(true);
    expect(client.steps.some((s) => s.run?.startsWith('gh release upload "v$VERSION"'))).toBe(true);
    expect(ci.jobs.finish!.needs).toContain("client");
  });
});

describe("the image's layers", () => {
  it("are read from the cache by every branch, and kept there only by main and develop", () => {
    const { steps } = ci.jobs.docker!;
    const build = steps.find((s) => s.uses?.startsWith("docker/build-push-action@"))!.with!;
    expect(steps.find((s) => s.id === "layers")!.run).toContain(
      "type=registry,ref=ghcr.io/${GITHUB_REPOSITORY_OWNER,,}/nostalgia-game-server-cache:layers",
    );
    expect(build["cache-from"]).toBe("${{ steps.layers.outputs.cache }}");
    expect(build["cache-to"]).toBe(
      `\${{ (${MAIN} || ${DEVELOP}) && ` +
        "format('{0},mode=max,ignore-error=true', steps.layers.outputs.cache) || '' }}",
    );
  });

  it("are in the same place for the image that is published", () => {
    expect(step("docker/build-push-action@").with!["cache-from"]).toBe(
      "type=registry,ref=${{ steps.image.outputs.name }}-cache:layers",
    );
  });
});

describe("the in-server checks", () => {
  const { strategy, steps } = ci.jobs.live!;
  const { os, group } = strategy!.matrix;

  it("run every group on Linux and Windows", () => {
    expect(os).toEqual(["ubuntu-latest", "windows-latest"]);
    expect(group).toEqual([...checkGroups]);
    const checks = steps.find((s) => s.run?.endsWith("tests/amxx-runtime.ts"))!;
    expect(checks.env!.CHECK_GROUP).toBe("${{ matrix.group }}");
  });

  it("run the live server test in one of the groups' jobs", () => {
    const live = steps.find((s) => s.run?.endsWith("tests/live-server.ts"))!;
    expect(group!.filter((name) => live.if === `matrix.group == '${name}'`)).toHaveLength(1);
  });
});

describe("AMX Mod X's build", () => {
  const action = parse(
    readFileSync(join(import.meta.dirname, "..", ".github", "actions", "amxx", "action.yml"), "utf8"),
  ) as { runs: { steps: Step[] } };
  const restore = action.runs.steps.find((s) => s.uses?.startsWith("actions/cache/restore@"))!;

  it("comes from the cache only while nothing it is built from changed", () => {
    expect(restore.with!.key).toContain("hashFiles('apps/server/native/**', '.github/actions/amxx/action.yml')");
    // Another key's build would be of other sources.
    expect(restore.with!["restore-keys"]).toBeUndefined();
  });

  it("is made only when the cache has none, and then kept", () => {
    const after = action.runs.steps.slice(action.runs.steps.indexOf(restore) + 1);
    for (const s of after) expect(s.if).toContain("steps.cache.outputs.cache-hit != 'true'");
    expect(after.at(-1)!.uses).toMatch(/^actions\/cache\/save@/);
  });

  it("is in place before each desktop app is packed, which doesn't build it again", () => {
    const { needs, steps, strategy } = ci.jobs.desktop!;
    expect(needs).toContain("amxx");
    const dist = steps.findIndex((s) => s.run?.startsWith("npm run dist"));
    expect(steps[dist]!.env!.NOSTALGIA_AMXX_BUILT).toBe(1);
    const before = steps.slice(0, dist);
    expect(before.find((s) => s.with?.name === "amxx-${{ matrix.amxx }}")!.if).toBe("matrix.amxx");
    expect(before.find((s) => s.uses === "./.github/actions/amxx")!.if).toBe("runner.os == 'macOS'");
    // Every system but macOS names the amxx job's build for it.
    expect(strategy!.matrix.include.map((system) => system.amxx)).toEqual([undefined, "win32-x64", "linux-x64"]);
  });
});

describe("main and develop", () => {
  const steps = (job: string) => ci.jobs[job]!.steps;

  it("release only from main: develop makes no version tag and no release", () => {
    expect(steps("release").find((s) => s.run === "npx semantic-release")!.if).toBe(MAIN);
    expect(ci.jobs.finish!.if).toContain(MAIN);
    for (const job of ["desktop", "client"])
      expect(steps(job).find((s) => s.run?.startsWith("gh release upload"))!.if).toContain(MAIN);
  });

  it("build the apps only for main's releases, or when a manual run asks: develop publishes just its image", () => {
    for (const job of ["desktop", "client"])
      expect(ci.jobs[job]!.if).toBe(
        `\${{ !cancelled() && (inputs.desktop || (${MAIN} && needs.release.outputs.version != '')) }}`,
      );
    const onDevelop = Object.keys(ci.jobs).filter((job) => ci.jobs[job]!.if?.includes(DEVELOP));
    expect(onDevelop).toEqual(["release"]);
  });

  it("deploy the sites only from main, after its release", () => {
    const { site } = ci.jobs;
    expect(site!.if).toContain(MAIN);
    expect(site!.needs).toEqual(["release", "finish"]);
    expect(site!.if).toContain("needs.finish.result == 'success'");
  });

  it("are never cancelled by a newer push", () => {
    const cancel = ci.concurrency["cancel-in-progress"];
    expect(cancel).toContain("github.ref != 'refs/heads/main'");
    expect(cancel).toContain("github.ref != 'refs/heads/develop'");
  });
});
