// Apart from the other icons, which bring Counter-Strike's pictures with them.
const svg = { viewBox: "0 0 24 24", "aria-hidden": true, focusable: false } as const;

/** Nostalgia Server's admins: the command bar and the way into it. */
export const ShieldIcon = () => (
  <svg {...svg}>
    <path d="M12 2.5 20 5.6v6c0 4.9-3.4 8.9-8 9.9-4.6-1-8-5-8-9.9v-6z" fill="currentColor" />
    <path
      d="m8.4 12 2.5 2.5 4.8-5"
      fill="none"
      stroke="#14160f"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
