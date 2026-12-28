import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseConfigFileTextToJson } from "typescript";
import { describe, expect, it } from "vitest";

// .vscode names npm scripts, workspaces and its own entries as plain text: a rename elsewhere would break it unseen.
const ROOT = join(import.meta.dirname, "..");
const read = <T>(...file: string[]): T => {
  const path = join(ROOT, ...file);
  const { config, error } = parseConfigFileTextToJson(path, readFileSync(path, "utf8"));
  if (error) throw new Error(`${path} isn't valid: ${JSON.stringify(error.messageText)}`);
  return config as T;
};
type Launch = {
  configurations: { name: string; command: string; preLaunchTask?: string }[];
  compounds: { name: string; configurations: string[] }[];
};
type Tasks = { tasks: { label: string; command?: string; dependsOn?: string[] }[] };
type Package = { name: string; workspaces?: string[]; scripts?: Record<string, string> };

const { configurations, compounds } = read<Launch>(".vscode", "launch.json");
const { tasks } = read<Tasks>(".vscode", "tasks.json");
const names = configurations.map(({ name }) => name);
const labels = tasks.map(({ label }) => label);

/** The npm script a command runs, and the package it is in: `npm run dev -w @nostalgia/site`, `npm start --prefix …`. */
function scriptOf(command: string): { folder: string; script: string } | undefined {
  const [, script] = /^npm (?:run )?([\w:]+)/.exec(command) ?? [];
  if (!script) return undefined;
  const [, workspace] = / -w @nostalgia\/([\w-]+)/.exec(command) ?? [];
  const [, prefix] = / --prefix (\S+)/.exec(command) ?? [];
  return { script, folder: workspace ? `apps/${workspace}` : (prefix ?? ".") };
}

describe("the VS Code setup", () => {
  const commands = [...configurations, ...tasks].flatMap(({ command }) =>
    command?.startsWith("npm ") ? [command] : [],
  );

  it.each(commands)("runs a script that exists: %s", (command) => {
    const { folder, script } = scriptOf(command)!;
    expect(read<Package>(folder, "package.json").scripts).toHaveProperty([script]);
  });

  it("starts only what it defines", () => {
    for (const { configurations: started } of compounds) expect(names).toEqual(expect.arrayContaining(started));
    const first = configurations.flatMap(({ preLaunchTask }) => preLaunchTask ?? []);
    expect(labels).toEqual(expect.arrayContaining(first));
    for (const { dependsOn = [] } of tasks) expect(labels).toEqual(expect.arrayContaining(dependsOn));
  });

  it("starts every part with Everything", () => {
    expect(compounds.find(({ name }) => name === "Everything")?.configurations.toSorted()).toEqual(names.toSorted());
  });
});
