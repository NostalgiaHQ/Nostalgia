import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const packages = execFileSync("git", ["ls-files", "package.json", "*/package.json"], {
  cwd: new URL("..", import.meta.url),
  encoding: "utf8",
})
  .trim()
  .split("\n");

describe("the licence", () => {
  it("is the AGPL, version 3, with the owner's copyright", () => {
    expect(read("LICENSE")).toMatch(/^\s*GNU AFFERO GENERAL PUBLIC LICENSE\s+Version 3, 19 November 2007/);
    expect(read("LICENSE")).toMatch(/\nCopyright \(C\) 2026 Tautvydas Derzinskas\n$/);
  });

  it.each(packages)("is what %s names", (file) => {
    expect(JSON.parse(read(file)).license).toBe("AGPL-3.0-only");
  });

  it("is named in the README", () => {
    expect(read("README.md")).toContain("AGPL-3.0-only");
  });

  it.each(["AGENTS.md", ".github/copilot-instructions.md"])("comes with the request to agents in %s", (file) => {
    expect(read(file)).toContain("AGPL-3.0-only");
    expect(read(file).replace(/\s+/g, " ")).toMatch(/not to (carry|copy)|don't copy/);
  });

  it("reaches the agents that read a file of their own", () => {
    for (const file of ["CLAUDE.md", "GEMINI.md"]) expect(read(file)).toContain("@AGENTS.md");
  });
});
