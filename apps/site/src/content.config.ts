// The docs, one Markdown file per page in src/content/docs, and the games' pages in src/content/games, listed in `order`.
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { ART_NAMES } from "./lib/games";
import { isPlaying, type Playing } from "./lib/rows";

const docs = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/docs" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    order: z.number(),
    /** The title in search results and the browser's tab, where the page's own needs more words to stand alone. */
    search: z.string().optional(),
  }),
});

const games = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/games" }),
  schema: z.object({
    /** What links call it. */
    name: z.string(),
    /** The page's own title, over its picture. */
    heading: z.string(),
    /** The title in search results and the browser's tab. */
    title: z.string().max(60),
    description: z.string().max(160),
    lead: z.string(),
    /** Whose servers its panel lists. */
    playing: z.custom<Playing>((value) => typeof value === "string" && isPlaying(value)),
    art: z.enum(ART_NAMES),
    /** Screenshots beside the text, by file name in src/assets/shots/game. */
    shots: z.array(z.string()),
    order: z.number(),
  }),
});

export const collections = { docs, games };
