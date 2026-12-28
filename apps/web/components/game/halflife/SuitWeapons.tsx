"use client";

// The weapons carried, a slot for each number key, along the bottom of the suit's HUD, in the game's own pictures; and
// what was just picked up, above the ammunition.
import { useEffect, useState } from "react";
import { pictureList, type StripWeapon, strip, weaponWords } from "@/lib/game/halflife/arsenal";
import { HIDE } from "@/lib/game/halflife/client";
import { freshPickups, PICKUP_MS, pickupText, type Suit } from "@/lib/game/halflife/state";
import type { Store } from "@/lib/game/match/store";
import { useStore } from "@/lib/game/match/useMatch";
import type { Pictures } from "@/lib/game/model/pictures";
import { useWake } from "../overlay/useWake";
import css from "./Suit.module.scss";

function WeaponTile({ weapon, pictures }: { weapon: StripWeapon; pictures: Pictures | undefined }) {
  const [url, setUrl] = useState<string | undefined>();
  useEffect(() => {
    let live = true;
    void pictures?.hud("weapon", pictureList(weapon.name)).then((found) => live && setUrl(found));
    return () => {
      live = false;
    };
  }, [pictures, weapon.name]);
  const name = weaponWords(weapon.name);
  return (
    <span className={css.weapon} data-chosen={weapon.chosen || undefined} data-empty={weapon.empty || undefined}>
      {url ? <img src={url} alt={name} /> : <em>{name}</em>}
    </span>
  );
}

export function WeaponStrip({ suit, pictures }: { suit: Store<Suit>; pictures: Pictures | undefined }) {
  const state = useStore(suit, (s) => s);
  if (state.numbers.hidden & HIDE.weapons) return null;
  const slots = strip(state);
  if (!slots.length) return null;
  return (
    <ol className={css.strip} aria-label="Weapons">
      {slots.map((slot) => (
        <li key={slot.key} data-chosen={slot.weapons.some((w) => w.chosen) || undefined}>
          {slot.weapons.map((weapon) => (
            <WeaponTile key={weapon.id} weapon={weapon} pictures={pictures} />
          ))}
          <small>{slot.key}</small>
        </li>
      ))}
    </ol>
  );
}

export function Pickups({ suit }: { suit: Store<Suit> }) {
  const pickups = useStore(suit, (s) => s.pickups);
  const [now, setNow] = useState(() => Date.now());
  const shown = freshPickups(pickups, now);
  useWake(shown[0] ? shown[0].at + PICKUP_MS : null, setNow);
  if (!shown.length) return null;
  return (
    <ul className={css.pickups} aria-label="Picked up">
      {shown.map((pickup) => (
        <li key={pickup.id}>{pickupText(pickup)}</li>
      ))}
    </ul>
  );
}
