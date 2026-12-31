import { readFile } from "node:fs/promises";
import { join } from "node:path";

// next dev runs in apps/web.
const ROOT = join(process.cwd(), "..", "..");
const KINDS = [
  { name: /^[a-z]+\.(jpg|webp)$/, folder: join(ROOT, "design", "openarena-hud"), type: "image/" },
  { name: /^barlow-condensed-latin-\d+-normal\.woff2$/, folder: join(ROOT, "packages/theme/fonts"), type: "font/" },
];

/** Development only: the pictures behind the HUD on /dev/openarena, its faces and its font. */
export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }): Promise<Response> {
  const { name } = await params;
  const kind = KINDS.find((one) => one.name.test(name));
  if (process.env.NODE_ENV === "production" || !kind) return new Response(null, { status: 404 });
  try {
    const body = new Uint8Array(await readFile(join(kind.folder, name)));
    const type = kind.type + name.split(".").at(-1)!.replace("jpg", "jpeg");
    return new Response(body, { headers: { "Content-Type": type } });
  } catch {
    return new Response(null, { status: 404 });
  }
}
