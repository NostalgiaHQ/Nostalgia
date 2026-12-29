import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArenaPreview } from "@/components/quake3/hud/ArenaPreview";
import { isArenaMoment } from "@/lib/quake3/hud/preview";

export const metadata: Metadata = { title: "Quake III Arena HUD preview", robots: { index: false, follow: false } };

/** Development only: Quake III Arena's Free for All HUD in each moment of a match, without a game (?moment=frag). */
export default async function ArenaPreviewPage({ searchParams }: { searchParams: Promise<{ moment?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { moment } = await searchParams;
  return <ArenaPreview initial={isArenaMoment(moment) ? moment : "play"} />;
}
