import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HudPreview } from "@/components/game/overlay/HudPreview";
import { isMoment, isPicture } from "@/lib/game/match/preview";
import { DEFAULT_RADAR_STYLE, RadarStyle } from "@/lib/game/setup/radarStyle";

export const metadata: Metadata = { title: "HUD preview", robots: { index: false, follow: false } };

/**
 * Development only: the in-game HUD in each moment of a match, without a game running (?moment=first and so on), on
 * a screen's size (?picture=fullHd, lib/game/match/preview PICTURES), with a radar of a size and shape
 * (?size=small&shape=round).
 */
export default async function HudPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ moment?: string; picture?: string; size?: string; shape?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { moment, picture, size, shape } = await searchParams;
  const content = process.env.NEXT_PUBLIC_DEV_CONTENT_URL ?? "http://127.0.0.1:4100";
  const radar = RadarStyle.catch(DEFAULT_RADAR_STYLE).parse({
    size: size ?? DEFAULT_RADAR_STYLE.size,
    shape: shape ?? DEFAULT_RADAR_STYLE.shape,
  });
  return (
    <HudPreview
      initial={isMoment(moment) ? moment : "countdown"}
      content={content}
      picture={isPicture(picture) ? picture : "fit"}
      radar={radar}
    />
  );
}
