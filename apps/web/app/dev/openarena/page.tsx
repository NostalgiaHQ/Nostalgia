import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DialsPreview } from "@/components/openarena/hud/DialsPreview";

export const metadata: Metadata = { title: "OpenArena HUD preview", robots: { index: false, follow: false } };

/** Development only: OpenArena's HUD in each moment of a match, without a game (?moment=round, ?eight=1). */
export default async function OpenArenaPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ moment?: string; eight?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { moment = "play", eight } = await searchParams;
  return <DialsPreview initial={moment} eight={eight !== undefined} />;
}
