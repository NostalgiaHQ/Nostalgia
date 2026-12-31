"use client";

import { type ReactNode, useSyncExternalStore } from "react";
import type { Back } from "@/lib/et/hud/preview/address";
import css from "./Preview.module.scss";

const never = () => () => {};

/** A stand-in for the game that fills the window, with what is drawn over it. */
export function Stage({ back, children }: { back: Back; children: ReactNode }) {
  // Names are measured to fit, which the server that sends this page can't: only the browser draws over the picture.
  const inBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  return (
    <main className={css.stage} data-back={back}>
      <h1 className={css.hidden}>Enemy Territory HUD preview</h1>
      {inBrowser && children}
    </main>
  );
}
