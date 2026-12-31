import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { BACKS } from "@/lib/et/hud/preview/address";

// next dev runs in apps/web. The pictures are of the game itself, so they are not in the repository: each developer has
// their own there, or none.
const FOLDER = join(process.cwd(), "..", "..", "design", "enemy-territory", "local");

/** Development only: what is behind the HUD on /dev/et. */
export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }): Promise<Response> {
  const { name } = await params;
  const back = BACKS.find((one) => one === name);
  if (process.env.NODE_ENV === "production" || !back) return new Response(null, { status: 404 });
  try {
    const body = new Uint8Array(await readFile(join(FOLDER, `${back}.jpg`)));
    return new Response(body, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-cache" } });
  } catch {
    return new Response(null, { status: 404 });
  }
}
