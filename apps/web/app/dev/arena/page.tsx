import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArenaPreview } from "@/components/quake3/hud/ArenaPreview";

export const metadata: Metadata = { title: "Quake III Arena HUD preview", robots: { index: false, follow: false } };

/** Development only: Quake III Arena's HUD in each moment of a match, without a game (?moment=frag, ?mode=duel, team or flags). */
export default async function ArenaPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; moment?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { mode, moment = "play" } = await searchParams;
  return (
    <ArenaPreview mode={mode === "duel" || mode === "team" || mode === "flags" ? mode : "arena"} initial={moment} />
  );
}
