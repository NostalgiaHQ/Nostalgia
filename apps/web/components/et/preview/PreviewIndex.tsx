import Link from "next/link";
import { addressOf, MENUS, MOMENTS, readAddress } from "@/lib/et/hud/preview/address";
import css from "./Preview.module.scss";

type Query = Parameters<typeof readAddress>[0];
const LISTS: readonly { name: string; links: readonly (readonly [label: string, query: Query])[] }[] = [
  { name: "hud", links: MOMENTS.map((view) => [view, { view }] as const) },
  ...Object.entries(MENUS).map(([view, states]) => ({
    name: view,
    links: states.map((is) => [is, { view, is }] as const),
  })),
];

/** Every view of the page, as links. */
export function PreviewIndex() {
  return (
    <main className={css.index}>
      <h1>Enemy Territory HUD preview</h1>
      <p>
        Add to an address: back=snow or dark, friends=5 or 0, men=16, long=1 for long names, moves=1 for a player who
        turns and walks.
      </p>
      {LISTS.map(({ name, links }) => (
        <section key={name}>
          <h2>{name}</h2>
          <ul>
            {links.map(([label, query]) => (
              <li key={label}>
                <Link className="btn sm" href={`/dev/et${addressOf(readAddress(query))}`} prefetch={false}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
