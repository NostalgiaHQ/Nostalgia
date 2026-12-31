// What the README shows: its three screenshot sections (Docker's control page, Nostalgia Server's desktop app and Nostalgia's
// game client), each a slideshow with a thumbnail of every picture beside it, and the three cards under Installation.
// The pictures are the site's own (apps/site/src/assets/shots), so the README and the site show the same screens.

/** Where the site keeps its screenshots, from the repository's root. */
export const SHOTS = "apps/site/src/assets/shots";

/** Where the README's own images go, from the repository's root. */
export const ART = "docs/assets/readme";

export type System = "Windows" | "macOS" | "Linux";

/** What a picture is shown in: a browser, an app's window on its system, or nothing (the game, full screen). */
export type Frame =
  | { kind: "browser"; address: string }
  | { kind: "window"; os: System; title: string; inset?: boolean }
  | { kind: "screen" };

export type Slide = {
  /** The thumbnail's file name, without the section or extension. */
  id: string;
  /** The screenshot, under SHOTS. */
  shot: string;
  /** The caption's first words. */
  label: string;
  /** Beside the label: the system, or the map. */
  tag?: string;
  /** The caption's sentence. */
  text: string;
  frame: Frame;
  /** The label's colour, where it isn't white (a game's or a mode's). */
  color?: string;
};

export type SectionId = "docker" | "server-app" | "client";

export type Section = {
  id: SectionId;
  /** The README's heading over it. */
  heading: string;
  /** The slideshow's alt text. */
  alt: string;
  /** Width over height of the slideshow's stage, where each picture sits in its frame. */
  stage: number;
  /** Width over height of the thumbnails. */
  thumb: number;
  /** Thumbnails a row, beside the slideshow. */
  columns: number;
  slides: Slide[];
};

const CONTROL: Frame = { kind: "browser", address: "192.168.1.20:8080" };
const GAME: Frame = { kind: "screen" };

/** Games' and modes' colours, from the theme (packages/theme/scss/glass/_palette.scss). */
const MODE = {
  classic: "#f0b35a",
  zombie: "#a5d93f",
  war3: "#7cc4ff",
  quake3: "#ff6a4a",
  halflife: "#ffb347",
  dayofdefeat: "#cec098",
} as const;

const control = (id: string, label: string, text: string): Slide => ({
  id,
  shot: `control/${id}.webp`,
  label,
  text,
  frame: CONTROL,
});

export const SECTIONS: Section[] = [
  {
    id: "docker",
    heading: "Docker: the control page",
    alt: "The control page, a screen at a time: Server, Add a server, Console, Players, Maps, Plugins, Rules and Play",
    stage: 16 / 10,
    thumb: 16 / 10,
    columns: 2,
    slides: [
      control("server", "Server", "Who's playing, the map, what's next and every other server in the dock"),
      control("add-server", "Add a server", "Pick a game and a mode, and start from its defaults or a server you have"),
      control("console", "Console", "The live console, and any server command"),
      control("players", "Players", "Who's on, their role and score; kick, ban or make someone an admin"),
      control("maps", "Maps", "The map rotation, in order, with minutes for each map"),
      control("plugins", "Plugins", "Ultimate Sounds, StatsX, vote kick and the game modes, one switch each"),
      control("rules", "Rules", "Friendly fire, warmup, team balance, round and buy time, and when each applies"),
      control("play", "Play", "Play it in a browser tab, after choosing a name, spray, crosshair and graphics"),
    ],
  },
  {
    id: "server-app",
    heading: "Server app",
    alt: "Nostalgia Server's desktop app on Windows, macOS and Linux: a Counter-Strike server's players, a Quake III Arena server's maps and a Half-Life server's rules",
    stage: 3 / 2,
    thumb: 3 / 2,
    columns: 1,
    slides: [
      {
        id: "server",
        shot: "apps/server-windows.webp",
        label: "Counter-Strike 1.6",
        tag: "Windows",
        text: "de_dust2 with 12 bots, who's playing, and a server of each game on the left",
        frame: { kind: "window", os: "Windows", title: "Nostalgia Server" },
      },
      {
        id: "quake3",
        shot: "apps/server-macos.webp",
        label: "Quake III Arena",
        tag: "macOS",
        text: "The map rotation, in order, with minutes for each map",
        frame: { kind: "window", os: "macOS", title: "Nostalgia Server", inset: true },
      },
      {
        id: "half-life",
        shot: "apps/server-linux.webp",
        label: "Half-Life Deathmatch",
        tag: "Linux",
        text: "Frag and time limits, friendly fire, fall damage and the other rules",
        frame: { kind: "window", os: "Linux", title: "Nostalgia Server" },
      },
    ],
  },
  {
    id: "client",
    heading: "Game client",
    alt: "Nostalgia's game client: profiles, a profile's settings and Nostalgia's servers, then Counter-Strike's modes, Quake III Arena, Half-Life Deathmatch and Day of Defeat",
    stage: 16 / 10,
    thumb: 16 / 10,
    columns: 2,
    slides: [
      {
        id: "profiles",
        shot: "apps/client-macos.webp",
        label: "Who's playing?",
        tag: "macOS",
        text: "Each player on the computer has a profile: pick yours, then Next",
        frame: { kind: "window", os: "macOS", title: "Nostalgia" },
      },
      {
        id: "profile-settings",
        shot: "apps/client-linux.webp",
        label: "Profile settings",
        tag: "Linux",
        text: "A profile's name, flag, spray and crosshair, with each game's controls and graphics a click away",
        frame: { kind: "window", os: "Linux", title: "Nostalgia" },
      },
      {
        id: "servers",
        shot: "apps/client-windows.webp",
        label: "Servers",
        tag: "Windows",
        text: "Counter-Strike, Quake III Arena and Half-Life servers in one list, with their ping",
        frame: { kind: "window", os: "Windows", title: "Nostalgia" },
      },
      {
        id: "classic-mega-kill",
        shot: "game/classic-mega-kill.webp",
        label: "Classic",
        tag: "de_dust2",
        text: "Ultimate Sounds calls a mega kill as a teammate fires an M4A1",
        frame: GAME,
        color: MODE.classic,
      },
      {
        id: "classic-bomb-planted",
        shot: "game/classic-bomb-planted.webp",
        label: "Classic",
        tag: "de_dust2",
        text: "The bomb is planted at A, dual Elites drawn",
        frame: GAME,
        color: MODE.classic,
      },
      {
        id: "zombie-infected",
        shot: "game/zombie-infected.webp",
        label: "Zombie Plague",
        text: "You're infected: choose a zombie class",
        frame: GAME,
        color: MODE.zombie,
      },
      {
        id: "zombie-night-vision",
        shot: "game/zombie-night-vision.webp",
        label: "Zombie Plague",
        text: "Zombies charge the last human, seen through night vision",
        frame: GAME,
        color: MODE.zombie,
      },
      {
        id: "war3-killing-spree",
        shot: "game/war3-killing-spree.webp",
        label: "Warcraft 3",
        text: "A killing spree wins the round, and the Orcish Horde earns 20 XP",
        frame: GAME,
        color: MODE.war3,
      },
      {
        id: "quake3-ready",
        shot: "game/quake3-ready.webp",
        label: "Quake III Arena",
        tag: "q3dm17",
        text: "A name, the picture size and the mouse, then straight into the arena",
        frame: GAME,
        color: MODE.quake3,
      },
      {
        id: "halflife-crossfire",
        shot: "game/halflife-crossfire.webp",
        label: "Half-Life Deathmatch",
        tag: "crossfire",
        text: "Over the yard with a pistol, with Half-Life's own HUD",
        frame: GAME,
        color: MODE.halflife,
      },
      {
        id: "dayofdefeat-anzio",
        shot: "game/dayofdefeat-anzio.webp",
        label: "Day of Defeat",
        tag: "dod_anzio",
        text: "The plaza is held, and the radar's rim points to the other flags",
        frame: GAME,
        color: MODE.dayofdefeat,
      },
    ],
  },
];

/** Part of a picture, as shares of its width and height: from `x`, `y`, `width` wide and as tall as its place needs. */
export type Focus = { x: number; y: number; width: number };

/** A card's drawn sign, over a dimmed picture: a padlock or a bell. */
export type Icon = "lock" | "bell";

/** Where in the README a card's row is: under Installation, or under Host with Docker. */
export type CardRow = "install" | "docker";

export type Card = {
  id: string;
  row: CardRow;
  /** Where the card leads, from the README. */
  href: string;
  kicker: string;
  title: string;
  alt: string;
  /** README pixels wide; three cards stand in a row at 263, two at 400. */
  width: number;
  /** Width over height of its picture. */
  stage: number;
  shot: string;
  /** The part of the picture it shows, large enough to read. */
  focus: Focus;
  /** A sign over the picture, which is then dimmed behind it. */
  icon?: Icon;
};

const INSTALL = { width: 263, stage: 16 / 10 };
const GUIDE = { width: 400, stage: 8 / 3 };

/**
 * The cards: under Installation, Docker's steps below them and each desktop app's page in docs/; under Host with
 * Docker, its guides to keeping the control page private and to updating.
 */
export const CARDS: Card[] = [
  {
    id: "docker",
    row: "install",
    href: "#host-with-docker",
    kicker: "Recommended · Self-hosted",
    title: "Host with Docker",
    alt: "Host with Docker: recommended. One container: up to 8 servers, the control page and browser play. The steps are below",
    ...INSTALL,
    shot: "control/server.webp",
    focus: { x: 0, y: 0, width: 0.56 },
  },
  {
    id: "server-app",
    row: "install",
    href: "docs/server-app.md",
    kicker: "Windows · macOS · Linux",
    title: "Nostalgia Server app",
    alt: "Nostalgia Server app for Windows, macOS and Linux: host from your own computer. Downloads and guide",
    ...INSTALL,
    shot: "apps/server-macos.webp",
    focus: { x: 0, y: 0, width: 0.66 },
  },
  {
    id: "client",
    row: "install",
    href: "docs/client-app.md",
    kicker: "Windows · macOS · Linux",
    title: "Nostalgia game client",
    alt: "Nostalgia's game client for Windows, macOS and Linux: play any server on Nostalgia's server list. Downloads and guide",
    ...INSTALL,
    shot: "game/classic-mega-kill.webp",
    focus: { x: 0.05, y: 0, width: 0.9 },
  },
  {
    id: "private",
    row: "docker",
    href: "docs/control-page-private.md",
    kicker: "Before you share port 8080",
    title: "Keep the control page private",
    alt: "Keep the control page private with the admin lock, an SSH tunnel or an HTTPS reverse proxy",
    ...GUIDE,
    shot: "control/add-server.webp",
    focus: { x: 0, y: 0, width: 0.7 },
    icon: "lock",
  },
  {
    id: "updates",
    row: "docker",
    href: "docs/updating-and-settings.md",
    kicker: "New releases · Variables",
    title: "Updating and settings",
    alt: "Updating and settings: how Nostalgia Server tells you about a new release, how to update, and the container's variables",
    ...GUIDE,
    shot: "control/server.webp",
    focus: { x: 0.3, y: 0, width: 0.7 },
    icon: "bell",
  },
];

export type Button = { id: string; icon: "windows" | "macos" | "linux"; title: string; text: string };

/** The download buttons over docs/server-app.md and docs/client-app.md, by file name. */
export const BUTTONS: Button[] = ["", "client-"].flatMap((app): Button[] => [
  { id: `download-${app}windows`, icon: "windows", title: "Windows", text: "x64 installer" },
  { id: `download-${app}macos`, icon: "macos", title: "macOS", text: "Apple Silicon .dmg" },
  { id: `download-${app}linux`, icon: "linux", title: "Linux", text: "x64 AppImage" },
]);
