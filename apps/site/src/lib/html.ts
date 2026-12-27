// HTML as text, for the parts of a page that both the browser and frag16.com's Worker write. Server names and maps come
// from whoever hosts them, so everything put into `markup` is escaped, unless it is HTML that `markup` made.
const made = Symbol("html");

export type Html = { readonly [made]: true; toString(): string };
type Value = Html | string | number | false | null | undefined | readonly Value[];

const safe = (text: string): Html => ({ [made]: true, toString: () => text });
const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escape = (text: string): string => text.replace(/[&<>"']/g, (char) => ENTITIES[char]!);

function write(value: Value): string {
  if (value === undefined || value === null || value === false) return "";
  if (typeof value === "string" || typeof value === "number") return escape(String(value));
  if (Array.isArray(value)) return value.map(write).join("");
  return String(value);
}

/**
 * Tagged template: `markup\`<b>${name}</b>\``. Lists are joined; false, null and undefined write nothing.
 * Not called `html`: the formatter lays out templates of that name, and spaces between words and cells would change.
 */
export const markup = (parts: TemplateStringsArray, ...values: Value[]): Html =>
  safe(parts.reduce((text, part, index) => text + write(values[index - 1]) + part));
