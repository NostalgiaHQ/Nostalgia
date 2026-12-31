import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HudPreview } from "@/components/et/hud/HudPreview";
import { MenusPreview } from "@/components/et/menus/MenusPreview";
import { PreviewIndex } from "@/components/et/preview/PreviewIndex";
import { isMenu, readAddress } from "@/lib/et/hud/preview/address";

export const metadata: Metadata = { title: "Enemy Territory HUD preview", robots: { index: false, follow: false } };

/**
 * Development only: Enemy Territory's HUD and menus in each moment of a match, without a game
 * (?view=play&back=sand&friends=3, ?view=join&is=class). The whole address is in lib/et/hud/preview/address.ts; without a
 * view the page lists them all.
 */
export default async function EtPreviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const query = await searchParams;
  if (query.view === undefined) return <PreviewIndex />;
  const address = readAddress(query);
  // Questions, the wounded with their lives counted and the sights are parts of the HUD.
  const alone = !isMenu(address.view) || address.view === "ask" || address.view === "sight";
  return alone ? <HudPreview address={address} /> : <MenusPreview address={address} />;
}
