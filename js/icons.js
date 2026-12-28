const paths = {
  bag: 'M5 7h14l1.5 13a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1L5 7Zm3.5 1V6a3.5 3.5 0 0 1 7 0v2',
  heart: 'M12 21 3.7 12.6C-1.4 6.8 6.4-.6 12 5.8 17.6-.6 25.4 6.8 20.3 12.6Z',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'M5 5l14 14M19 5 5 19',
  arrow: 'M3 12h17m-7-7 7 7-7 7',
  next: 'm9 5 7 7-7 7',
  prev: 'm15 5-7 7 7 7',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  check: 'M4 12.5 9 18 20 6',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  pin: 'M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  truck: 'M2 17V5h12v12H8m6-9h4l4 5v4h-1m-7 0h2m-14 0h1m5 0.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm13 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  card: 'M4 4.5h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2ZM2 10h20M6 15h3',
  chat: 'M12 2a10 10 0 0 0-8.8 14.7L2 22l5.3-1.2A10 10 0 1 0 12 2ZM8 7l1.7 3-1.1 1.1a10 10 0 0 0 4.4 4.3l1.1-1.1L17 16q-1 3.3-6.4-.6T8 7Z',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
  tag: 'M3 4v8l9 9 9-9-9-9H4a1 1 0 0 0-1 1ZM8 8h.01',
  shirt: 'M8 3C9 7 15 7 16 3l6 3-2 5-3-1v11H7V10l-3 1-2-5Z',
  box: 'M3 7l9-5 9 5v10l-9 5-9-5Zm0 0 9 5 9-5M12 12v10M8 4.3l9 5V13',
  mail: 'M2 5h20v14H2ZM2 5l10 8L22 5',
  spark: 'M12 2v20M2 12h20M5 5l14 14M19 5 5 19',
};

export function icon(name, size = 22) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
