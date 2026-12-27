// Makes the README's art from the site's screenshots and writes its screenshot tables into README.md.
//   npm run readme-art [-- <part>...]
// With parts (docker, server-app, client, cards, buttons) it makes only those; with none, all of them. Run it after the site's
// screenshots (apps/site/src/assets/shots) change, then commit the images and README.md.
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { balance } from "./layout";
import { cardPath, cardRow, replaceBlock, slideshowPath, slideshowTable, thumbPath } from "./readme";
import { button, card, slideshow, thumbnail } from "./render";
import { ART, BUTTONS, CARDS, type CardRow, SECTIONS, SHOTS } from "./sections";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const at = (path: string): string => join(root, path);
const kb = (path: string): string => `${Math.round(statSync(at(path)).size / 1024)} KB`;

const wanted = process.argv.slice(2);
const parts = [...SECTIONS.map((section) => section.id), "cards", "buttons"];
const unknown = wanted.filter((id) => !parts.includes(id));
if (unknown.length) {
  console.error(`No part ${unknown.join(", ")}. Parts: ${parts.join(", ")}.`);
  process.exit(2);
}
const sections = SECTIONS.filter((section) => !wanted.length || wanted.includes(section.id));

for (const folder of ["slides", "thumbs", "cards"]) mkdirSync(at(`${ART}/${folder}`), { recursive: true });

let readme = readFileSync(at("README.md"), "utf8");
// The sections' art is made side by side, then each table goes into the README in turn.
const tables = await Promise.all(
  sections.map(async (section) => {
    const size = balance(section.slides.length, section.columns, section.stage, section.thumb);
    for (const slide of section.slides) {
      const file = at(thumbPath(section, slide.id));
      rmSync(file, { force: true });
      writeFileSync(file, await thumbnail(at(`${SHOTS}/${slide.shot}`), size.thumb, section.thumb));
    }
    writeFileSync(at(slideshowPath(section)), await slideshow(section, size.slideshow, at(SHOTS)));
    console.log(
      `${section.id}: slideshow ${size.slideshow} px (${kb(slideshowPath(section))}), thumbnails ${size.thumb} px`,
    );
    return { id: section.id, table: slideshowTable(section, size) };
  }),
);
for (const { id, table } of tables) readme = replaceBlock(readme, id, table);
if (!wanted.length || wanted.includes("cards")) {
  for (const entry of CARDS) {
    writeFileSync(at(cardPath(entry.id)), await card(entry, at(SHOTS)));
    console.log(`card ${entry.id}: ${kb(cardPath(entry.id))}`);
  }
  for (const row of ["install", "docker"] satisfies CardRow[]) {
    readme = replaceBlock(readme, `cards-${row}`, cardRow(CARDS.filter((entry) => entry.row === row)));
  }
}
if (!wanted.length || wanted.includes("buttons")) {
  for (const entry of BUTTONS) writeFileSync(at(`${ART}/${entry.id}.png`), await button(entry));
  console.log(`${BUTTONS.length} download buttons`);
}
writeFileSync(at("README.md"), readme);
