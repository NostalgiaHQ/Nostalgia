"use client";

// Our screens over the running game: the HUD, the scoreboard (Tab), the team and skin pickers, the buy screen (B)
// and plugin menus, with Zombie Plague's as a shop board, the admin command bar (F2, or ~ for admins) and the chat box
// (Y, U). One key handler, ahead of the game's, decides which keys are ours (lib/game/match/keys); while the admin bar
// or the chat box is open, it has the keyboard. The game's console never opens. On CSDM servers B opens the loadout
// screen in place of the buy screen, and each spawn shows the quick bar with the guns (lib/game/match/csdm). On War3FT
// servers its race menu is a film strip of portraits (RacePicker), its shops are the buy screen's categories 9 and 0
// (War3Shop), and middle click is the ultimate (design/war3-shop-races.html).
import type { RadarPicture } from "@nostalgia/protocol/radar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MatchLink } from "@/lib/game/match/attach";
import { type BuyTeam, DEFAULT_RULES } from "@/lib/game/match/buy";
import {
  gunsCommand,
  type Loadout,
  CHANGE_MS,
  type LoadoutKey,
  type LoadoutScreen as Screen,
  onSpawn,
  openLoadout,
  QUICK_MS,
} from "@/lib/game/match/csdm";
import { grenadeCommand } from "@/lib/game/match/grenades";
import { isConsoleKey } from "@/lib/shared/keys";
import { type KeyContext, pauseEsc, routeKey, routeMouse } from "@/lib/game/match/keys";
import { holdScoreButton } from "@/lib/game/match/scoreButton";
import { closeMenu, playing } from "@/lib/game/match/state";
import { useCamera } from "@/lib/game/match/useCamera";
import { useMatch } from "@/lib/game/match/useMatch";
import { buyUnderRaceMenu, firstFocus, moveFocus, war3RaceMenu } from "@/lib/game/match/war3Races";
import { SHOP_COMMANDS, SHOP_KEYS, shopFor, shopPageOf, war3ShopMenu } from "@/lib/game/match/war3Shop";
import { zombieShop } from "@/lib/game/match/zombieShop";
import type { EmoteMode } from "@nostalgia/theme/src/emotes/codes";
import { AdminBar } from "./AdminBar";
import type { FpsToggle } from "./FpsCounter";
import { Hud } from "./Hud";
import { LoadoutScreen, QuickBar } from "./Loadout";
import { BuyScreen, SkinPicker, TeamPicker, TextMenu } from "./Menus";
import { RacePicker } from "./RacePicker";
import { RadioCard } from "./RadioCard";
import type { TvSetup } from "./RadarTv";
import type { RadarStyle } from "@/lib/game/setup/radarStyle";
import type { MusicChoice } from "@/lib/game/td/music";
import { Scoreboard } from "./Scoreboard";
import { useAdminBar } from "./useAdminBar";
import { useChatBox } from "./useChatBox";
import { useHudSize } from "./useHudSize";
import { useRadarScale } from "./useRadarScale";
import { useMe } from "./useMe";
import { useShowing } from "./useShowing";
import { TdBuilder } from "../td/TdBuilder";
import { TdCrate } from "../td/TdCrate";
import { useTdBuild } from "../td/useTdBuild";
import { useTdMusic } from "../td/useTdMusic";
import { War3ShopAlone } from "./War3Shop";
import { ZombieShop } from "./ZombieShop";
import css from "./Overlay.module.scss";

type Props = {
  link: MatchLink;
  serverName: string;
  map: string;
  /** The map seen from above, for the radar; without it the radar is a plain square. */
  radar?: RadarPicture;
  paused: boolean;
  onPause: () => void;
  /** Counts the Esc menu's Admin menu presses: each one opens the admin bar. */
  adminAsk: number;
  /** Gives the game the keyboard and the mouse back, as the admin bar closes. */
  onResume: () => void;
  /** The FPS counter is on. */
  fps: boolean;
  /** The radar's luck roulette between rounds is on (the play setup's). */
  roulette: boolean;
  /** The radar's size and shape (the play setup's, or as the Esc menu changes them). */
  radarStyle: RadarStyle;
  /** Tower Defence's music, as the Esc menu sets it. */
  music: MusicChoice;
  /** Whose pictures the chat's emoticons show as; null for a player who has them off (the play setup's). */
  emotes: EmoteMode | null;
  /** Shift+F or F8 turned the counter on or off, for the screen to keep. */
  onFps: (on: boolean) => void;
  /** The guns we come back with on CSDM servers, as the player profile keeps them; null before any are chosen. */
  guns: Loadout | null;
  /** Guns chosen on a CSDM server, for the screen to keep. */
  onGuns: (guns: Loadout) => void;
  /** The page's pictures folder (the map pictures'), where War3FT's race portraits are; without it, race emblems. */
  portraits?: string;
};

export function GameOverlay({
  link,
  serverName,
  map,
  radar,
  paused,
  onPause,
  adminAsk,
  onResume,
  fps,
  roulette,
  radarStyle,
  music,
  emotes,
  onFps,
  guns,
  onGuns,
  portraits,
}: Props) {
  const { store } = link;
  const me = useMe(link);
  const tv: TvSetup = { server: serverName, map, roulette };
  useCamera(link, me);
  // A dropped weapon can leave the inventory without a HUD message.
  useEffect(() => {
    const read = link.weapons;
    if (!read) return;
    const sync = () => {
      const weaponBits = read();
      if (weaponBits !== store.get().weaponBits) store.update((s) => ({ ...s, weaponBits }));
    };
    sync();
    const timer = setInterval(sync, 50);
    return () => clearInterval(timer);
  }, [link, store]);
  // Everything here grows with the game picture, as the game's own HUD does.
  const overlay = useRef<HTMLDivElement>(null);
  useHudSize(overlay);
  useRadarScale(overlay, radarStyle.size);
  const menu = useMatch(store, (s) => s.menu);
  const team = useMatch(store, (s): BuyTeam | null => {
    const t = me === null ? undefined : s.players[me]?.team;
    return t === "T" || t === "CT" ? t : null;
  });
  const buyZone = useMatch(store, (s) => s.hud.buyZone);
  const grenade = useMatch(store, (s) =>
    grenadeCommand(s, me !== null && s.players[me]?.dead !== true && s.hud.health > 0),
  );
  // The spectator bar's vote kick button, while the server says it's ready (voteKick.ts).
  const voteKick = useMatch(store, (s) => s.voteKick?.state === "ready" && !playing(s, me));
  // Ammo packs on a Zombie Plague server, whose menus become a shop; null elsewhere.
  const packs = useMatch(store, (s) => s.zombie?.ammoPacks ?? null);
  const shop = menu?.kind === "text" && packs !== null ? zombieShop(menu.text, menu.menu) : undefined;
  // War3FT: the player's race and level, and its race menu or one of its shops, when that's the menu open.
  const war3 = useMatch(store, (s) => s.war3);
  const raceMenu = useMemo(() => (menu?.kind === "text" ? war3RaceMenu(menu.text) : undefined), [menu]);
  const war3Menu = useMemo(() => (menu?.kind === "text" ? war3ShopMenu(menu.text) : undefined), [menu]);
  // The race the race menu's film strip has open, by its place in the menu.
  const [raceFocus, setRaceFocus] = useState(0);
  const raceRef = useRef(raceMenu);
  raceRef.current = raceMenu;
  // Nostalgia Server's admins: F2 opens the command bar on servers that run them, and ~ does for admins (adminBar.ts).
  const hasAdmins = useMatch(store, (s) => s.admin !== null);
  const role = useMatch(store, (s) => s.admin?.role ?? "none");
  const [scores, setScores] = useState(false);
  const [buy, setBuy] = useState<KeyContext["buy"]>({ open: false, first: null });
  // The look the skin step shows large (0–3).
  const [preview, setPreview] = useState(0);

  // CSDM: the loadout screen while open, and the spawn whose quick bar was put away. The plugin keeps our guns for the
  // visit once told (`told`), so it's told only on the first spawn and when they change.
  const csdm = useMatch(store, (s) => s.csdm);
  const alive = useMatch(store, (s) => playing(s, me));
  const [loadout, setLoadout] = useState<Screen | null>(null);
  const [putAway, setPutAway] = useState<number | null>(null);
  const told = useRef(false);
  const immediate = useShowing(csdm?.spawnAt ?? null, CHANGE_MS) && alive;
  const quick = useShowing(csdm?.spawnAt ?? null, QUICK_MS) && alive && loadout === null && putAway !== csdm?.spawns;
  const csdmKeys = csdm ? { screen: loadout, quick, kept: guns } : null;

  const admin = hasAdmins ? role : null;
  const war3Keys = war3 ? { race: war3.race, level: war3.level } : null;
  const raceKey = raceMenu?.races[raceFocus]?.key ?? null;
  const context = useRef<KeyContext>({
    menu,
    buy,
    team,
    rules: DEFAULT_RULES,
    buyZone,
    preview,
    grenade,
    voteKick,
    admin,
    csdm: csdmKeys,
    war3: war3Keys,
    raceKey,
  });
  context.current = {
    menu,
    buy,
    team,
    rules: DEFAULT_RULES,
    buyZone,
    preview,
    grenade,
    voteKick,
    admin,
    csdm: csdmKeys,
    war3: war3Keys,
    raceKey,
  };
  const csdmRef = useRef({ spawns: csdm?.spawns ?? 0, onGuns });
  csdmRef.current = { spawns: csdm?.spawns ?? 0, onGuns };
  const pauseRef = useRef({ paused, onPause });
  pauseRef.current = { paused, onPause };
  // The FPS counter's last toggle, for its note; the key handler reads the counter's state through a ref.
  const [fpsToggle, setFpsToggle] = useState<FpsToggle | null>(null);
  const fpsRef = useRef({ fps, onFps });
  fpsRef.current = { fps, onFps };

  const run = useCallback((commands: readonly string[]) => commands.forEach((c) => link.command(c)), [link]);

  const {
    bar,
    step,
    open: openAdmin,
    onKey: onAdminKey,
  } = useAdminBar({
    link,
    adminAsk,
    onOpen: () => {
      setScores(false);
      setBuy((b) => (b.open ? { open: false, first: null } : b));
    },
    onResume,
  });
  const { chat, open: openChat, type: typeChat, onKey: onChatKey } = useChatBox(link.command, paused, onResume, emotes);

  // Tower Defence: building with the tablet, whose mouse is ours unless something else of ours is open, and the music.
  const td = useTdBuild(link, me, paused || bar.open || chat !== null || buy.open || menu !== null);
  const tdRef = useRef(td);
  tdRef.current = td;
  useTdMusic(link, music);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // The game's console never opens: its key reaches the game in no state, and only its press does anything here.
      const code = isConsoleKey(e.code, e.key) ? "Backquote" : e.code;
      if (code === "Backquote" && (e.type !== "keydown" || pauseRef.current.paused)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (pauseRef.current.paused) {
        const esc = pauseEsc(e.code, e.type, e.repeat);
        if (esc) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (esc === "toggle") pauseRef.current.onPause();
        }
        return;
      }
      if (onAdminKey(e, code) || onChatKey(e)) return;
      if (e.type === "keypress") return;
      const building = tdRef.current;
      const result = routeKey(code, e.type === "keydown", { ...context.current, td: building.keys() }, e.shiftKey);
      if (!result.take) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat && e.code !== "Tab") return;
      if (result.scoreboard !== undefined) setScores(result.scoreboard);
      if (result.buy) setBuy(result.buy);
      if (result.preview) setPreview((p) => (p + result.preview! + 4) % 4);
      const races = raceRef.current;
      if (result.raceFocus && races) setRaceFocus((f) => moveFocus(races, f, result.raceFocus!));
      if (result.closeMenu) store.update(closeMenu);
      if (result.td) building.step(result.td);
      if (result.commands) run(result.commands);
      if (result.pause) pauseRef.current.onPause();
      if (result.admin) openAdmin();
      if (result.chat) {
        openChat(result.chat);
        setScores(false);
      }
      if (result.fps) {
        const on = !fpsRef.current.fps;
        fpsRef.current.onFps(on);
        setFpsToggle({ on, at: Date.now() });
      }
      if (result.loadout !== undefined) setLoadout(result.loadout);
      if (result.quick === false) setPutAway(csdmRef.current.spawns);
      if (result.guns) {
        told.current = true;
        csdmRef.current.onGuns(result.guns);
      }
    };
    const onBlur = () => setScores(false);
    window.addEventListener("keydown", onKey, { capture: true });
    window.addEventListener("keypress", onKey, { capture: true });
    window.addEventListener("keyup", onKey, { capture: true });
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKey, { capture: true });
      window.removeEventListener("keypress", onKey, { capture: true });
      window.removeEventListener("keyup", onKey, { capture: true });
      window.removeEventListener("blur", onBlur);
    };
  }, [openAdmin, onAdminKey, onChatKey, openChat, run, store]);

  // Middle click is War3FT's ultimate, while the game has the mouse. The game never sees that button there, so a
  // player's own bind for it doesn't fire as well; held with the fire button, it still comes as its own mousedown.
  useEffect(() => {
    const onMouse = (e: MouseEvent) => {
      if (!document.pointerLockElement) return;
      const commands = routeMouse(e.button, context.current);
      if (!commands) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.type === "mousedown") run(commands);
    };
    const types = ["mousedown", "mouseup", "pointerdown", "pointerup", "auxclick"] as const;
    for (const type of types) window.addEventListener(type, onMouse, { capture: true });
    return () => {
      for (const type of types) window.removeEventListener(type, onMouse, { capture: true });
    };
  }, [run]);

  // Each race menu opens its film strip on the race the player changes to, else their own.
  useEffect(() => {
    if (raceMenu) setRaceFocus(firstFocus(raceMenu));
  }, [raceMenu]);

  // War3FT's shop menu, come while the buy screen is open (its 9 or 0, - or =, /shopmenu), shows as its category.
  useEffect(() => {
    if (war3Menu) setBuy((b) => (b.open ? { open: true, first: SHOP_KEYS[war3Menu.page] } : b));
  }, [war3Menu]);

  // The race menu, come while the buy screen is open, closes it: the picker has the keyboard.
  useEffect(() => {
    if (raceMenu) setBuy((b) => buyUnderRaceMenu(b, raceMenu));
  }, [raceMenu]);

  // While the scoreboard shows, the game holds its score button, so the server sends everyone's pings (scoreButton.ts).
  // Whatever closes the scoreboard (Tab let go, the window left, the chat or the bar opened) lets the button go.
  useEffect(() => (scores ? holdScoreButton((text) => link.command(text)) : undefined), [scores, link]);

  // The server's own buy menu (its "buy" command, or a plugin) opens ours instead.
  useEffect(() => {
    if (menu?.kind !== "game" || menu.screen !== "buy") return;
    setBuy({ open: true, first: null });
    store.update(closeMenu);
  }, [menu, store]);

  // Each skin step starts on the first look.
  useEffect(() => {
    if (menu?.kind === "game" && menu.screen === "skin") setPreview(0);
  }, [menu]);

  // A plugin menu with a time limit closes itself.
  useEffect(() => {
    if (menu?.kind !== "text" || menu.closesAt === null) return;
    const close = setTimeout(() => store.update(closeMenu), Math.max(0, menu.closesAt - Date.now()));
    return () => clearTimeout(close);
  }, [menu, store]);

  // Each spawn on CSDM: the kept guns go to the plugin the first time, or the loadout screen opens to choose some.
  const spawned = useRef(0);
  useEffect(() => {
    if (!csdm || csdm.spawns === spawned.current) return;
    spawned.current = csdm.spawns;
    const next = onSpawn(told.current, guns);
    if (next.command) {
      told.current = true;
      link.command(next.command);
    }
    if (next.open) setLoadout(openLoadout(guns));
  }, [csdm, guns, link]);

  // Dying closes the loadout screen; the guns chosen come with the next spawn.
  useEffect(() => {
    if (!alive) setLoadout(null);
  }, [alive]);

  // Leaving the buy zone closes the buy screen, as in the game.
  useEffect(() => {
    if (!buyZone) setBuy((b) => (b.open ? { open: false, first: null } : b));
  }, [buyZone]);

  const pick = (key: number) => {
    const result = routeKey(key === 10 ? "Digit0" : `Digit${key}`, true, context.current);
    if (result.closeMenu) store.update(closeMenu);
    if (result.commands) run(result.commands);
  };
  const buyItem = (command: string) => {
    run([command]);
    setBuy({ open: false, first: null });
  };
  // A click on a buy screen category: War3FT's shops ask War3FT for their menu, and leaving one closes its menu.
  const chooseCategory = (first: number | null) => {
    const page = shopPageOf(first);
    if (page) run([SHOP_COMMANDS[page]]);
    else if (shopPageOf(buy.first)) store.update(closeMenu);
    setBuy({ open: true, first });
  };
  // A War3FT item clicked in the buy screen: its number in War3FT's menu.
  const buyShopItem = (key: number) => {
    run([`menuselect ${key}`]);
    setBuy({ open: false, first: null });
    store.update(closeMenu);
  };
  const shopPage = shopPageOf(buy.first);
  // A click in the loadout screen, as its keys do.
  const loadoutStep = ({ screen, take }: LoadoutKey) => {
    setLoadout(screen);
    if (!take) return;
    told.current = true;
    run([gunsCommand(take)]);
    onGuns(take);
  };

  return (
    <div ref={overlay} className={css.overlay}>
      <Hud
        store={store}
        me={me}
        players={link.players}
        customAmmo={link.customAmmo}
        pictures={link}
        portraits={portraits}
        command={(text) => run([text])}
        onAdmin={openAdmin}
        adminOpen={bar.open}
        view={link.view}
        radar={radar}
        radarStyle={radarStyle}
        tv={tv}
        frames={link.frames}
        fps={fps}
        fpsToggle={fpsToggle}
        chatBox={chat ? { ...chat, team, onText: typeChat } : null}
        emotes={emotes}
      />
      <TdCrate link={link} />
      <TdBuilder link={link} build={td} picture={radar} />
      {menu?.kind === "game" && menu.screen === "team" && <TeamPicker store={store} keys={menu.keys} pick={pick} />}
      {menu?.kind === "game" && menu.screen === "skin" && team && (
        <SkinPicker link={link} team={team} preview={preview} onPreview={setPreview} pick={pick} />
      )}
      {menu?.kind === "text" &&
        (menu.radio ? (
          <RadioCard
            radio={menu.radio}
            menu={menu.menu}
            keys={menu.keys}
            pick={pick}
            run={(command) => run([command])}
          />
        ) : shop ? (
          <ZombieShop
            shop={shop}
            keys={menu.keys}
            packs={packs ?? 0}
            pictures={link}
            myModel={link.players?.read().find((p) => p.me)?.model}
            pick={pick}
          />
        ) : raceMenu ? (
          <RacePicker
            menu={raceMenu}
            keys={menu.keys}
            focus={raceFocus}
            portraits={portraits}
            onFocus={setRaceFocus}
            pick={pick}
          />
        ) : war3Menu ? (
          // With the buy screen open, War3FT's shop is its category; alone, it stands in the same place.
          !buy.open && <War3ShopAlone store={store} shop={war3Menu} buy={pick} />
        ) : (
          <TextMenu menu={menu.menu} keys={menu.keys} pick={pick} />
        ))}
      {buy.open && team && (
        <BuyScreen
          store={store}
          pictures={link}
          team={team}
          rules={DEFAULT_RULES}
          first={buy.first}
          choose={chooseCategory}
          buy={buyItem}
          war3={
            war3Keys && {
              status: war3,
              shop: shopPage ? (war3Menu?.page === shopPage ? war3Menu : shopFor(shopPage, war3)) : null,
              buy: buyShopItem,
            }
          }
        />
      )}
      {loadout && (
        <LoadoutScreen
          pictures={link}
          screen={loadout}
          portraits={portraits}
          immediate={immediate}
          step={loadoutStep}
        />
      )}
      {quick && csdm && (
        <QuickBar
          guns={guns}
          change={() => {
            setPutAway(csdm.spawns);
            setLoadout(openLoadout(guns));
          }}
        />
      )}
      {scores && (
        <Scoreboard store={store} portraits={portraits} players={link.players} serverName={serverName} map={map} />
      )}
      {bar.open && <AdminBar store={store} players={link.players} bar={bar} onStep={step} />}
    </div>
  );
}
