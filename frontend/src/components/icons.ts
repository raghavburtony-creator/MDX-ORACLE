// Small inline SVG icons (no emoji: they render differently on every phone).
// All are decorative: callers keep the text label and add aria-hidden.
const svg = (body: string, size = 32) =>
  `<svg viewBox="0 0 32 32" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

export const ICONS = {
  tomato: svg('<circle cx="16" cy="18" r="10" fill="currentColor" fill-opacity="0.15"/><path d="M16 8v-3M11 9l5 2 5-2M16 11l-3 3M16 11l3 3"/>'),
  chilli: svg('<path d="M9 9c0 10 6 17 16 17-6-3-9-9-9-17" fill="currentColor" fill-opacity="0.15"/><path d="M9 9h7M12 9V5"/>'),
  cabbage: svg('<circle cx="16" cy="17" r="10" fill="currentColor" fill-opacity="0.15"/><path d="M16 27c-4-4-4-16 0-20M16 27c4-4 4-16 0-20M7 14c4 1 7 4 9 13M25 14c-4 1-7 4-9 13"/>'),
  plant: svg('<path d="M16 28V14M16 14c0-5 4-8 9-8 0 5-4 8-9 8ZM16 18c0-4-3-7-8-7 0 4 3 7 8 7Z"/>'),
  camera: svg('<path d="M4 11h5l2-3h10l2 3h5v14H4Z"/><circle cx="16" cy="18" r="5"/>', 40),
  gallery: svg('<rect x="4" y="6" width="24" height="20" rx="2"/><circle cx="11" cy="12" r="2"/><path d="m4 22 7-6 5 4 4-3 8 6"/>', 22),
  leaf: svg('<path d="M7 25C7 13 14 6 26 6c0 12-7 19-19 19ZM7 25l10-10"/>', 36),
  leaves: svg('<path d="M4 22c0-5 3-8 8-8 0 5-3 8-8 8ZM13 22c0-5 3-8 8-8 0 5-3 8-8 8ZM22 22c0-5 3-8 8-8 0 5-3 8-8 8Z"/>', 36),
} as const;

export type IconName = keyof typeof ICONS;
