// Faces for the round health bars: one soldier for each class, drawn like an old photograph. The headgear tells the class. Drawn on
// 64 x 64, shown from the chest up and cut to a circle. face(cls, px) -> svg.
"use strict";

{
  const C = { skin: "#e2c598", shade: "#b98f5e", dark: "#2b2113", cloth: "#6a5d3c", fold: "#574b2f", metal: "#7d7048", shine: "#a39465", edge: "#4a3f27", light: "#f3e6c6" };
  const fill = (d, c) => `<path fill="${c}" d="${d}"/>`;
  const line = (d, c, w) => `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;

  const BODY =
    fill("M2 66C4 54 14 49 25 47h14c11 2 21 7 23 19z", C.cloth) + fill("M39 47c11 2 21 7 23 19H43z", C.fold) +
    fill("M25.5 38h13v10c-2 4-4.5 5.5-6.5 5.500s-4.5-1.5-6.5-5.500z", C.shade) + fill("M24.5 45.5 32 54l-5.5 6-7-12zM39.5 45.5 32 54l5.5 6 7-12z", C.metal);
  const HEAD =
    fill("M19 29.500c0-2 2.5-2 3 0v6c-2 .5-3-3-3-6zM45 29.500c0-2-2.5-2-3 0v6c2 .5 3-3 3-6z", C.shade) +
    fill("M21 22h22v13c0 7.5-6 14-11 14s-11-6.5-11-14z", C.skin) + fill("M36 22h7v13c0 7.5-6 14-11 14 4-4 5-9 4.5-14z", C.shade);
  const LOOK = (brow = 1.7) =>
    line("M25 29.300l4.5.3M34.5 29.600l4.5-.3", C.dark, brow) + `<circle cx="27.5" cy="32.5" r="1.4" fill="${C.dark}"/><circle cx="36.5" cy="32.5" r="1.4" fill="${C.dark}"/>` + line("M32 32.500l-1.2 5h2", "#8f6a40", 1.2) + line("M29 42.500h6", "#7a5230", 1.5);
  const HELMET =
    fill("M12.5 28C13 12.5 22 5.5 32 5.500S51 12.5 51.5 28C45 25.2 38.5 24.5 32 24.500S19 25.2 12.5 28z", C.metal) +
    fill("M38 6.200c8 2.3 13.1 9.3 13.5 21.8-3-1.3-6-2.1-9-2.7 1-8-.5-14.6-4.5-19.100z", C.edge) + fill("M18.5 18c1.5-5 5-8 9.5-9-2.5 2.5-5 6-6 10.500z", C.shine);
  const STRAP = line("M20.5 27 24 43.500l4 5M43.5 27 40 43.500l-4 5", C.edge, 1.7);

  const FACES = {
    soldier: HEAD + LOOK(2.1) + fill("M23 38c1 5.5 5 10.5 9 10.500s8-5 9-10.500c-2.5 2.5-5 2-9 2s-6.5.500-9-2z", "rgb(60 42 22 / 38%)") + line("M29 42.500h6", "#5d3d22", 1.5) + STRAP + HELMET +
      line("M17 21l17-14M22 25 43 9M31 24.5 48 15M20 11l12 13.500M28 6.500l15 18.500M38 7l12 14", "rgb(43 33 19 / 55%)", 1),
    medic: HEAD + LOOK() + STRAP + HELMET + fill("M29.2 9.500h5.600v3.700h3.700v5.600h-3.700v3.700h-5.600v-3.700h-3.700v-5.600h3.700z", C.light),
    engineer: HEAD + LOOK() + STRAP + HELMET + line("M13.5 21.500c11-3.5 26-3.5 37 0", C.dark, 3) +
      `<g fill="#cfe0dc" stroke="${C.dark}" stroke-width="2"><circle cx="25.5" cy="18.5" r="5.2"/><circle cx="38.5" cy="18.5" r="5.2"/></g>` + line("M23.5 17.500l2-2M36.5 17.500l2-2", "#fff", 1.3),
    fieldops: HEAD + LOOK() + fill("M26.5 40.500c1.5-2.2 4-2.2 5.5-1 1.5-1.2 4-1.2 5.5 1-2.5.8-4 .4-5.5.2-1.5.2-3 .6-5.5-.2z", C.dark) +
      fill("M12 15.500C15 8 24 5.5 32 5.500S49 8 52 15.500L45 23H19z", C.metal) + fill("M38 6c7 1 12 4 14 9.500L45 23h-6c1.5-6 1-12-1-17z", C.edge) + fill("M19 20.500c8-2 18-2 26 0V26H19z", C.fold) +
      fill("M18.5 25c8-2.5 19-2.5 27 0 .5 4.5-5 5.2-13.5 5.200S18 29.5 18.5 25z", C.dark) + `<circle cx="32" cy="17" r="3.4" fill="${C.light}"/>`,
    covertops: HEAD + LOOK() + fill("M23 35.500l6.5 1-.3 2.3-6-.8zM41 35.500l-6.5 1 .3 2.3 6-.8z", "rgb(43 33 19 / 62%)") +
      fill("M19 23C18 11 24 6.5 32 6.500S46 11 45 23z", "#4d4531") + fill("M37 7.200c6 2 8.6 7 8 15.800h-6c.5-6 .2-11-2-15.800z", "#393222") + fill("M17.5 20.500h29v7h-29z", "#625840") +
      line("M22 21.500v5M27 21.500v5M32 21.500v5M37 21.500v5M42 21.500v5", "#40381f", 1.3) + fill("M20 47c7 5 17 5 24 0l2 7c-8 5-20 5-28 0z", "#4d4531"),
  };

  window.face = (cls, px) =>
    `<svg class="face" viewBox="7 3 50 50" width="${px}" height="${px}" aria-hidden="true"><rect width="64" height="64" fill="#8d7a50"/><path fill="#6f5f3d" d="M36 0h28v64H28z"/>${BODY}${FACES[cls]}</svg>`;
}
