import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SuitPreview } from "@/components/game/halflife/SuitPreview";
import { isSuitMoment } from "@/lib/game/halflife/preview";

export const metadata: Metadata = { title: "Half-Life HUD preview", robots: { index: false, follow: false } };

/** Development only: Half-Life's in-game HUD in each moment of a match, without a game running (?moment=team). */
export default async function SuitPreviewPage({ searchParams }: { searchParams: Promise<{ moment?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { moment } = await searchParams;
  const content = process.env.NEXT_PUBLIC_DEV_CONTENT_URL ?? "http://127.0.0.1:4100";
  return <SuitPreview initial={isSuitMoment(moment) ? moment : "play"} content={content} />;
}
