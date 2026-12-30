import type { APIRoute } from "astro";
import { fontFile, fontNames } from "../../lib/fonts";

export const getStaticPaths = () => fontNames().map((font) => ({ params: { font } }));

export const GET: APIRoute = ({ params }) => fontFile(params.font!);
