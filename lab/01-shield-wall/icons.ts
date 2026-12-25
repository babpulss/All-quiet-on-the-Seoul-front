// Small, monochrome controls drawn on a common 24-unit grid.
const drawings = {
  back: 'M20 12H4m7-7-7 7 7 7',
  next: 'M4 12h16m-7-7 7 7-7 7',
  enter: 'M21 6v8H4m5-5-5 5 5 5',
  sound: 'M3 9h4l5-5v16l-5-5H3ZM16 9q3 3 0 6m3-10q6 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m0-6-6 6',
  help: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M9 9a3 3 0 0 1 6 0q0 1.5-2 3-1 1-1 2m0 3v.3',
  badge: 'M3 5 12 2l9 3v8q-2 6-9 9-7-3-9-9ZM7 10l5-2 5 2m-10 4 5-2 5 2',
  pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  shield: 'M4 5 12 2l8 3v8q-1 5-8 9-7-4-8-9ZM8 12l3 3 5-6',
  water: 'M12 2c3 5 7 9 7 13a7 7 0 1 1-14 0c0-4 4-8 7-13Zm-3 13q0 2 2 3',
  calm: 'M2 12h5l3-7 4 14 3-7h5',
  warn: 'M3 5h18v12h-9l-5 4v-4H3zM8 10.5h.1m3.9 0h.1m3.9 0h.1',
  pin: 'M12 22q8-8 8-12a8 8 0 1 0-16 0q0 4 8 12Zm-3-12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  time: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 6v6l4 2',
  swap: 'M3 8h17m-4-4 4 4-4 4M21 16H4m4-4-4 4 4 4',
  wave: 'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',
  close: 'M5 5l14 14M5 19 19 5',
  retry: 'M4 10a8 8 0 1 1 1 7M4 5v6h6',
  cross: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
} as const;

export function icon(name: keyof typeof drawings, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${drawings[name]}"/></svg>`;
}
