import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FrontPreview } from "@/components/game/dod/FrontPreview";
import { isFrontMoment } from "@/lib/game/dod/preview";

export const metadata: Metadata = { title: "Day of Defeat HUD preview", robots: { index: false, follow: false } };

type Asked = { moment?: string; scene?: string };

/** Development only: Day of Defeat's in-game screens in each moment of a match, without a game (?moment=dead&scene=snow). */
export default async function FrontPreviewPage({ searchParams }: { searchParams: Promise<Asked> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { moment, scene } = await searchParams;
  const content = process.env.NEXT_PUBLIC_DEV_CONTENT_URL ?? "http://127.0.0.1:4100";
  return (
    <FrontPreview
      initial={isFrontMoment(moment) ? moment : "play"}
      scene={scene === "snow" ? "snow" : "dusk"}
      content={content}
    />
  );
}
