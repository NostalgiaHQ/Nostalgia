// zod has its errors in some fifty languages, about 360 KB. A page that imports it as `{ z }` brings them all;
// `import * as z from "zod"` leaves esbuild only the English ones to keep.
import type { Metafile } from "esbuild";

/** The languages of zod's that a bundle has beside English. */
export const spareLanguages = ({ outputs }: Metafile): string[] =>
  Object.values(outputs)
    .flatMap(({ inputs }) => Object.entries(inputs))
    .filter(([file, { bytesInOutput }]) => bytesInOutput > 0 && /\/zod\/.*\/locales\/(?!en\.|index\.)/.test(file))
    .map(([file]) => file);
