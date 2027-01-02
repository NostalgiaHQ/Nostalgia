import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { build } from "esbuild";
import { describe, expect, it } from "vitest";
import browser from "../../browser-client/package.json";
import web from "../../web/package.json";
import { ships } from "../../../scripts/server-release";
import play from "../package.json";
import { spareLanguages } from "./languages";
import { pageBundle } from "./page";

describe("the play page's script", () => {
  // Docker installs just the selected workspace. A root install can mask a missing dependency of the shared HUD.
  it("installs the scoreboard flags with each standalone play page", () => {
    for (const page of [play, browser]) {
      expect(page.dependencies, page.name).toMatchObject({ "flag-icons": web.dependencies["flag-icons"] });
    }
  });

  // The page has no global React: JSX compiled the classic way (React.createElement) throws when it renders, as the
  // link that stands in for next/link did.
  it("compiles every component's JSX for React's automatic runtime", async () => {
    const { outputFiles } = await build({ ...pageBundle(join(tmpdir(), "play.js")), write: false });
    const script = outputFiles.find((file) => file.path.endsWith("play.js"))?.text ?? "";
    expect(script).toContain("createRoot");
    expect(script).toContain("*bot");
    expect(script).toContain("No country flag");
    const css = outputFiles.find((file) => file.path.endsWith("play.css"))?.text ?? "";
    expect(css).toContain("data-country=LT");
    // The setup previews share a single scene, served beside the page in the standalone build.
    const scenes = outputFiles.filter(
      (file) => file.path.endsWith(".webp") && file.path.includes("classic-bomb-planted"),
    );
    expect(scenes).toHaveLength(1);
    expect(css).toContain("classic-bomb-planted");
    expect(outputFiles.some((file) => /lt-[\w-]+\.svg$/.test(file.path))).toBe(true);
    expect(script.match(/\bReact\.createElement\(.{0,40}/g)).toBeNull();
  }, 60_000);
});

describe("what the pages take from the web app", () => {
  // Docker copies only the folders its file names, and a release counts only commits to those it knows.
  it("is in the Docker image's build and in what a release counts, with zod's errors in English only", async () => {
    const server = join(import.meta.dirname, "../../server");
    const lines = (file: string) => readFileSync(join(server, file), "utf8").split("\n");
    const copied = lines("Dockerfile").flatMap((line) => /^COPY (apps\/web\/\S+) \S+$/.exec(line)?.[1] ?? []);
    const allowed = lines("Dockerfile.dockerignore").flatMap((line) => /^!(apps\/web\/\S+)$/.exec(line)?.[1] ?? []);
    const within = (folders: readonly string[], file: string) =>
      folders.some((folder) => file === folder || file.startsWith(`${folder}/`));
    for (const page of ["game", "quake3", "et", "openarena"] as const) {
      const out = join(tmpdir(), "play.js");
      const bundle = page === "game" ? pageBundle(out) : pageBundle(out, page);
      const { metafile } = await build({ ...bundle, write: false, metafile: true });
      const files = Object.keys(metafile.inputs).filter((file) => file.startsWith("apps/web/"));
      expect(files.length).toBeGreaterThan(10);
      expect(files.filter((file) => !within(copied, file))).toEqual([]);
      expect(files.filter((file) => !within(allowed, file))).toEqual([]);
      expect(files.filter((file) => !ships([file]))).toEqual([]);
      expect(spareLanguages(metafile)).toEqual([]);
    }
  }, 60_000);
});

describe("the play page's server side", () => {
  // It reads Counter-Strike's plugin catalog, which once brought the code that installs and starts servers along.
  it("has nothing of what starts a server", async () => {
    for (const entry of ["host.ts", "directWorker.ts"]) {
      const { metafile } = await build({
        entryPoints: [join(import.meta.dirname, "../src/server", entry)],
        bundle: true,
        format: "cjs",
        platform: "node",
        write: false,
        metafile: true,
      });
      const files = Object.keys(metafile.inputs);
      expect(files.some((file) => file.endsWith("games/cs16/catalog.ts"))).toBe(true);
      expect(
        files.filter((file) => /server\/src\/(main\/(runtime|advert|server)|games\/.*\/(amxx|launch))\.ts$/.test(file)),
      ).toEqual([]);
    }
  }, 60_000);
});

describe("Quake III Arena's page", () => {
  it("has the glass look and nothing of Counter-Strike's page", async () => {
    const { outputFiles, metafile } = await build({
      ...pageBundle(join(tmpdir(), "play.js"), "quake3"),
      write: false,
      metafile: true,
    });
    const text = (name: string) => outputFiles.find((file) => file.path.endsWith(name))?.text ?? "";
    expect(text("play.css")).toContain("data-mode=q3ffa");
    // The Retro Panel's globals name their colours as the glass look does, so they would repaint it.
    expect(text("play.css")).not.toContain("#3e4637");
    const own = Object.keys(metafile.inputs).filter((file) =>
      /\/GameScreen\.tsx|globals\.scss|game\/(session|match)/.test(file),
    );
    expect(own).toEqual([]);
    expect(outputFiles.map(({ path }) => path).filter((path) => /\.(webp|svg)$/.test(path))).toEqual([]);
  }, 60_000);

  it("never hides the canvas, only covers it", () => {
    const styles = readFileSync(join(import.meta.dirname, "../../web/components/quake3/Quake3.module.scss"), "utf8");
    const canvas = /\n\.canvas \{([^}]*)\}/.exec(styles)?.[1] ?? "";
    expect(canvas).toContain("display: block");
    expect(canvas).not.toMatch(/visibility|opacity|display: none/);
  });
});

describe("Enemy Territory's page", () => {
  it("has the glass look, its letters, and nothing of the other games' pages", async () => {
    const { outputFiles, metafile } = await build({
      ...pageBundle(join(tmpdir(), "play.js"), "et"),
      write: false,
      metafile: true,
    });
    const text = (name: string) => outputFiles.find((file) => file.path.endsWith(name))?.text ?? "";
    expect(text("play.css")).toContain("data-mode=etobj");
    expect(text("play.css")).not.toContain("#3e4637");
    const others = Object.keys(metafile.inputs).filter((file) =>
      /\/GameScreen\.tsx|globals\.scss|game\/(session|match)|(components|lib)\/quake3\//.test(file),
    );
    expect(others).toEqual([]);
    // Files beside the script, which the letters' styles name: a browser with the design's own fonts asks for none.
    const letters = outputFiles.map(({ path }) => path).filter((path) => path.endsWith(".woff2"));
    expect(letters).toHaveLength(6);
    for (const path of letters) expect(text("play.css")).toContain(basename(path));
    expect(outputFiles.map(({ path }) => path).filter((path) => /\.(webp|svg)$/.test(path))).toEqual([]);
  }, 60_000);

  it("never hides the canvas, only covers it", () => {
    const styles = readFileSync(join(import.meta.dirname, "../../web/components/et/Et.module.scss"), "utf8");
    const canvas = /\n\.canvas \{([^}]*)\}/.exec(styles)?.[1] ?? "";
    expect(canvas).toContain("display: block");
    expect(canvas).not.toMatch(/visibility|opacity|display: none/);
  });
});

describe("OpenArena's page", () => {
  it("brings its HUD's lettering, and neither the costume's nor another game's page", async () => {
    const { outputFiles, metafile } = await build({
      ...pageBundle(join(tmpdir(), "play.js"), "openarena"),
      write: false,
      metafile: true,
    });
    const css = outputFiles.find((file) => file.path.endsWith("play.css"))?.text ?? "";
    const fonts = outputFiles.map(({ path }) => path).filter((path) => path.endsWith(".woff2"));
    // A server's own page has no /fonts/, so each file has to be beside the page, under the name its styles ask for.
    expect(fonts.length).toBeGreaterThan(0);
    for (const font of fonts) {
      expect(font).toContain("barlow-condensed");
      expect(css).toContain(basename(font));
    }
    expect(css).not.toContain("/fonts/");
    expect(css).toContain("data-mode=oaelim");
    expect(css).not.toContain("#3e4637");
    const others = Object.keys(metafile.inputs).filter((file) =>
      /\/GameScreen\.tsx|globals\.scss|Quake3Screen|game\/(session|match)|quake3\/licence/.test(file),
    );
    expect(others).toEqual([]);
  }, 60_000);
});
