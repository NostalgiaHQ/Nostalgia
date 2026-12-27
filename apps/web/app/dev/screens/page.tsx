import { ReportedMode } from "@nostalgia/protocol";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScreensPreview } from "@/components/game/ScreensPreview";

export const metadata: Metadata = { title: "Play screens preview", robots: { index: false, follow: false } };

/**
 * Development only: the screens around a match, without a game running: ?screen=before, who, loading, change, menu, full
 * or ended, in a game mode (?mode=zombie) and on a map (?map=de_nuke).
 */
export default async function ScreensPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ screen?: string; mode?: string; map?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { screen, mode, map } = await searchParams;
  return (
    <ScreensPreview
      screen={screen}
      mode={ReportedMode.parse(mode)}
      map={map && /^[A-Za-z0-9_\-.]{1,32}$/.test(map) ? map : "de_dust2"}
    />
  );
}
