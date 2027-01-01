// The pictures of the turrets that are no models of the game's: our own drawings of the pieces maps bring for them.
const picture = (drawing: string): string =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" stroke-linejoin="round" stroke-linecap="round">${drawing}</svg>`,
  )}`;

const FOOT = '<path d="M17 60l5-9h20l5 9z" fill="#3d4750" stroke="#15181c" stroke-width="2"/>';

export const OWN_FACES = {
  coil: picture(
    `${FOOT}<path d="M30 51V22h4v29z" fill="#8a929b"/><path d="M22 47h20M23.500 41h17M25 35h14M26.500 29h11" stroke="#15181c" stroke-width="6"/><path d="M22 47h20M23.500 41h17M25 35h14M26.500 29h11" stroke="#c8694a" stroke-width="3.500"/><circle cx="32" cy="16" r="9" fill="#b98cff" stroke="#15181c" stroke-width="2"/><path d="M41 15l6-4 2 7 8-5" fill="none" stroke="#efe4ff" stroke-width="2.500"/>`,
  ),
  rail: picture(
    `${FOOT}<path d="M28 51V38h8v13z" fill="#8a929b" stroke="#15181c" stroke-width="2"/><path d="M6 20h36v5H6zM6 33h36v5H6z" fill="#5b6873" stroke="#15181c" stroke-width="2"/><path d="M7 29h34" stroke="#7dffc4" stroke-width="4"/><path d="M13 17h5v24h-5zM27 17h5v24h-5z" fill="#a8b0b8" stroke="#15181c" stroke-width="2"/><path d="M42 16h16v26H42z" fill="#c3c9cf" stroke="#15181c" stroke-width="2"/>`,
  ),
  flamer: picture(
    `${FOOT}<path d="M34 50V25c0-7 10-7 10 0v25zM46 50V25c0-7 10-7 10 0v25z" fill="#c8553f" stroke="#15181c" stroke-width="2"/><path d="M22 32h14v8H22z" fill="#8a929b" stroke="#15181c" stroke-width="2"/><path d="M17 30h6v12h-6z" fill="#3d4750" stroke="#15181c" stroke-width="2"/><path d="M16 36C10 28 8 34 3 32c3 3 0 6 1 9 4-2 8 2 12-5z" fill="#ffb04a" stroke="#ff6a3c" stroke-width="2"/>`,
  ),
} as const;
