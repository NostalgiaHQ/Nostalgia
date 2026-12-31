// The signs of the eleven ranks, on 24 x 24: a dash for a private, then one to three chevrons, one and two bars, one and
// two diamonds, one to three stars.
import { type Drawing, solid } from "./parts";

const short = (n: number) => Math.round(n * 100) / 100;
function star(x: number, y: number, outer: number, inner: number): string {
  const at = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const angle = (Math.PI * i) / 5 - Math.PI / 2;
    return `${short(x + r * Math.cos(angle))} ${short(y + r * Math.sin(angle))}`;
  });
  return `M${at.join("L")}z`;
}
const chevron = (y: number) => `M12 ${y}l9 5.5v3.4l-9-5.5-9 5.5v-3.4z`;
const bar = (x: number) => `M${x} 4h4v16h-4z`;
const diamond = (x: number, r: number) =>
  `M${x} ${short(12 - r * 1.3)}l${r} ${short(r * 1.3)}-${r} ${short(r * 1.3)}-${r}-${short(r * 1.3)}z`;

export const RANK_DRAWINGS: readonly Drawing[] = [
  "M6 10.5h12v3H6z",
  chevron(7.5),
  chevron(4.5) + chevron(10),
  chevron(1.7) + chevron(7.2) + chevron(12.7),
  bar(10),
  bar(5.5) + bar(14.5),
  diamond(12, 7),
  diamond(6, 5) + diamond(18, 5),
  star(12, 12.8, 9.5, 4),
  star(6.2, 12.5, 6, 2.5) + star(17.8, 12.5, 6, 2.5),
  star(12, 6.7, 5.9, 2.45) + star(6, 17.5, 5.9, 2.45) + star(18, 17.5, 5.9, 2.45),
].map((d) => [solid(d)]);
