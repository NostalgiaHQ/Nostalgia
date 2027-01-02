// What the page's build (scripts/page.ts) gives the page's script. Stylesheets it imports compile with Dart Sass: CSS
// Modules give their class names.
declare module "*.module.scss" {
  const classes: Readonly<Record<string, string>>;
  export default classes;
}
declare module "*.scss";

/** Each game's modules and the packs beside them, as the page's own build serves them from build/<game folder>/. */
declare const NOSTALGIA_BUILDS: Readonly<
  Record<
    import("@nostalgia/protocol").WebMod,
    Pick<import("../../../web/lib/game/content/plan").Builds, "engine" | "files" | "bundles">
  >
>;
