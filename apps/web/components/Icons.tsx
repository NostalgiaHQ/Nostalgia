import { BALL, MARK_COLORS, SHAFT, SHINE, STRIPE_WIDTH, STRIPES } from "@nostalgia/theme/src/mark";
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "aria-hidden": true } as const;

/** Nostalgia's mark, a rainbow arch with a joystick in it (design/nostalgia-logo.html, option J), in its own colours. */
export const LogoIcon = (p: P) => (
  <svg viewBox="0 0 128 128" aria-hidden="true" {...p}>
    <g fill="none" strokeWidth={STRIPE_WIDTH}>
      {STRIPES.map(({ d, color }) => (
        <path key={d} d={d} stroke={color} />
      ))}
    </g>
    <path d={SHAFT.d} stroke={MARK_COLORS.teal} strokeWidth={SHAFT.width} />
    <circle {...BALL} fill={MARK_COLORS.teal} />
    <circle {...SHINE} fill={MARK_COLORS.cream} />
  </svg>
);
export const PinIcon = (p: P) => (
  <svg {...base} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" {...p}>
    <path d="M9 3.5h6l-1 5.5 3 3V14H7v-2l3-3z" />
    <path d="M12 14v6.5" />
  </svg>
);
export const FullscreenIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
  </svg>
);
// The corner's Menu chip (design/pause-menu.html, corner option 1).
export const MenuIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" {...p}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);
// The Esc menu's icons (design/pause-menu.html, C).
export const ExitFullscreenIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M9 4v5H4M15 4v5h5M15 20v-5h5M9 20v-5H4" />
  </svg>
);
export const PlayIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" />
  </svg>
);
export const ShieldIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M12 3l7 3v5.5c0 4.2-2.9 7.6-7 9.5-4.1-1.9-7-5.3-7-9.5V6z" />
    <path d="M9 12l2 2 4-4" />
  </svg>
);
export const LinkIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M10 14a4.2 4.2 0 0 0 6 0l3-3a4.2 4.2 0 0 0-6-6l-1.2 1.2" />
    <path d="M14 10a4.2 4.2 0 0 0-6 0l-3 3a4.2 4.2 0 0 0 6 6l1.2-1.2" />
  </svg>
);
export const CheckIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
export const LeaveIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M13 4H5v16h8" />
    <path d="M10 12h10M16.5 8.5 20 12l-3.5 3.5" />
  </svg>
);
export const PowerIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M12 3.5v8" />
    <path d="M6.6 7a7.5 7.5 0 1 0 10.8 0" />
  </svg>
);
export const PictureIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
  </svg>
);
export const CrosshairIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" {...p}>
    <circle cx="12" cy="12" r="7" />
    <path d="M12 2v6M12 16v6M2 12h6M16 12h6" />
  </svg>
);
export const RadarIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 12l5.5-5.5M12 7.5a4.5 4.5 0 1 0 4.5 4.5M8 16h.1" />
  </svg>
);
export const MusicIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M9 18V6l11-2v12" />
    <circle cx="6.5" cy="18" r="2.5" />
    <circle cx="17.5" cy="16" r="2.5" />
  </svg>
);
/** A way out of a box. */
export const UnstuckIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M8 11H5v9h14v-9h-3M12 16V4M8 8l4-4 4 4" />
  </svg>
);
export const SearchIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" {...p}>
    <circle cx="11" cy="11" r="6" />
    <path d="M20 20l-4.5-4.5" />
  </svg>
);
export const ChevIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M6 9l6 6 6-6" />
  </svg>
);
export const LockIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinejoin="round" {...p}>
    <rect x="5" y="11" width="14" height="9" rx="1" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);
export const ListIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" {...p}>
    <path d="M5 6.5h.1M5 12h.1M5 17.5h.1M9.5 6.5H20M9.5 12H20M9.5 17.5H20" />
  </svg>
);
export const KeyboardIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
    <path d="M6.5 10h.01M10.2 10h.01M13.8 10h.01M17.5 10h.01M8 14h8" />
  </svg>
);
export const PageIcon = (p: P) => (
  <svg {...base} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M6.5 3.5h7.5l4 4v13H6.5z" />
    <path d="M9.5 11h5M9.5 15h5" />
  </svg>
);
export const EyeIcon = (p: P) => (
  <svg {...base} strokeWidth={1.8} strokeLinejoin="round" {...p}>
    <path d="M2 12Q12-4 22 12Q12 28 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);
export const UserIcon = (p: P) => (
  <svg {...base} strokeWidth={1.8} strokeLinecap="round" {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6" />
  </svg>
);
