// From what the player chose to what a join needs (session.ts JoinSetup): the resolution the engine draws at, the
// console commands, and the spray as a PNG in the game folder. The browser parts (canvas, fetch) are passed in or kept
// at the bottom, so the composition is unit tested.
import type { GameMod } from "@nostalgia/protocol";
import type { JoinSetup } from "../session";
import { detectCountry, flagCommand } from "../country";
import { GAME_CLIENTS } from "../gameClients";
import { pixelRatioFor } from "./graphics";
import { type PlaySetup, setupCommands } from "./setup";
import {
  fitSquare,
  type Logo,
  logoPath,
  readLogo,
  SPRAY_SIZE,
  sprayFits,
  sprayFile,
  type SprayLogo,
  sprayRgb,
  tintLogo,
} from "./spray";
import { nostalgiaSpray, paintSpray } from "./sprays";

export type JoinSetupDeps = {
  /** The game to join: Counter-Strike unless given. */
  mod?: GameMod;
  detectCountry?: () => Promise<string | null>;
  /** The canvas the engine draws on: its CSS height and the screen's pixel ratio set the resolution. */
  canvas: { clientHeight: number };
  devicePixelRatio: () => number;
  /** The spray as PNG bytes, or undefined when there's none to send (a logo that didn't load, say). */
  sprayPng: () => Promise<Uint8Array | undefined>;
};

export async function joinSetupFor(setup: PlaySetup, deps: JoinSetupDeps): Promise<JoinSetup> {
  const { resolution, antialias } = setup.graphics;
  const { flags } = GAME_CLIENTS[deps.mod ?? "cstrike"];
  // A spray that can't be made, or that the engine wouldn't send, only means joining without one.
  const [made, flag] = await Promise.all([
    deps.sprayPng().catch(() => undefined),
    // For a game whose scoreboard shows no flags, nothing about the player's country is looked up or sent.
    flags ? flagCommand(setup.flag, deps.detectCountry ?? detectCountry) : undefined,
  ]);
  const spray = made && sprayFits(made) ? made : undefined;
  return {
    name: setup.name,
    display: {
      pixelRatio: () => pixelRatioFor(resolution, deps.canvas.clientHeight, deps.devicePixelRatio()),
      antialias,
    },
    commands: [...(flag === undefined ? [] : [flag]), ...setupCommands(setup, spray !== undefined, deps.mod)],
    files: spray ? [{ path: sprayFile(deps.mod), data: spray }] : [],
  };
}

// ---- In the browser ----

export type LogoSource = string | { base: string; get: (url: string) => Promise<Response> };
const logos = new Map<string, Promise<Logo | undefined>>();

/** A stock logo from the content host (`base`, as the session's contentBase), fetched once per page. */
export function loadLogo(source: LogoSource, logo: SprayLogo): Promise<Logo | undefined> {
  const base = typeof source === "string" ? source : source.base;
  const root = base.endsWith("/") ? base : `${base}/`;
  const url = `${root}files/${logoPath(logo)}`;
  let hit = logos.get(url);
  if (!hit) {
    hit = (typeof source === "string" ? fetch : source.get)(url)
      .then((res) => (res.ok ? res.arrayBuffer() : undefined))
      .then((bytes) => (bytes ? readLogo(new Uint8Array(bytes)) : undefined))
      .catch(() => undefined);
    logos.set(url, hit);
  }
  return hit;
}

/** Draws a logo in a colour onto `canvas`, at the logo's own size. */
export function drawLogo(canvas: HTMLCanvasElement, logo: Logo, rgb: readonly [number, number, number]): void {
  canvas.width = logo.width;
  canvas.height = logo.height;
  canvas.getContext("2d")?.putImageData(new ImageData(tintLogo(logo, rgb), logo.width, logo.height), 0, 0);
}

/** A picture the player chose, drawn whole into the spray's square, as a PNG data URL to keep. */
export async function pictureSpray(file: Blob): Promise<string> {
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SPRAY_SIZE;
  const { x, y, w, h } = fitSquare(image.width, image.height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't draw the picture.");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, x, y, w, h);
  image.close();
  return canvas.toDataURL("image/png");
}

/** The bytes of a data URL. */
export function dataUrlBytes(url: string): Uint8Array {
  const base64 = url.slice(url.indexOf(",") + 1);
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

/** Paints one of Nostalgia's sprays onto `canvas`, at the spray size. */
export function drawArt(canvas: HTMLCanvasElement, id: string): void {
  const art = nostalgiaSpray(id);
  canvas.width = canvas.height = SPRAY_SIZE;
  const context = canvas.getContext("2d");
  if (art && context) paintSpray(context, art, SPRAY_SIZE);
}

/** The spray's PNG: one of Nostalgia's, the player's picture, or a stock logo in its colour. */
export async function sprayPng(
  base: LogoSource,
  setup: PlaySetup,
  picture: string | null,
): Promise<Uint8Array | undefined> {
  const spray = setup.spray;
  if (spray.kind === "picture") return picture ? dataUrlBytes(picture) : undefined;
  const canvas = document.createElement("canvas");
  if (spray.kind === "nostalgia") drawArt(canvas, spray.art);
  else {
    const logo = await loadLogo(base, spray.logo);
    if (!logo) return undefined;
    drawLogo(canvas, logo, sprayRgb(spray.colour));
  }
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  return blob ? new Uint8Array(await blob.arrayBuffer()) : undefined;
}
