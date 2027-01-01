// Where a compiled map's faces are: npx tsx src/count.ts <map.bsp>... A browser draws all it can see of them each frame.
import { readFileSync } from "node:fs";
import { readFaces } from "../../map-pictures/src/level.ts";

for (const file of process.argv.slice(2)) {
  const { faces } = readFaces(readFileSync(file));
  const by = new Map<string, number>();
  for (const { texture } of faces) by.set(texture, (by.get(texture) ?? 0) + 1);
  const most = [...by].toSorted((a, b) => b[1] - a[1]).slice(0, 14);
  console.log(`${file}: ${faces.length} faces; ${most.map(([name, count]) => `${name} ${count}`).join(", ")}`);
}
