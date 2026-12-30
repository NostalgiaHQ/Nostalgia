// Whose page the game is on, in the corner of the screens around a match: a mark and a name. The play page has one for
// players who came from one of the games' own sites.
import { createContext, type ReactNode, useContext } from "react";
import { LogoIcon } from "../Icons";
import css from "./Brand.module.scss";

export type Brand = { name: string; mark: ReactNode };

/** The page's brand, for the windows in it; undefined on Nostalgia's own pages. */
export const BrandContext = createContext<Brand | undefined>(undefined);

/** The mark in a window's title. */
export function WindowMark() {
  return useContext(BrandContext)?.mark ?? <LogoIcon />;
}

export function BrandLine({ brand }: { brand: Brand }) {
  return (
    <span className={css.brand}>
      {brand.mark}
      {brand.name}
    </span>
  );
}
