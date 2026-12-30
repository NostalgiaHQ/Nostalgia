// The "Hosted with Nostalgia" badge, the one the main site serves for anyone's page.
import type { APIRoute } from "astro";
import badge from "../../../../site/public/badge/dark.svg?raw";

export const GET: APIRoute = () => new Response(badge, { headers: { "Content-Type": "image/svg+xml" } });
