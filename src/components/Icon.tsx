// Line-icon set (24px grid). Prefer clear tool metaphors over emoji so the UI
// looks the same on every device.
const P: Record<string, string> = {
  home: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z',
  practice: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',
  papers: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  exam: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2M9 2h6',
  recall: 'M4 6h12v12H4zM8 3h12v12M8 10h4M8 14h6',
  insights: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
  mistakes: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 9l6 6M15 9l-6 6',
  errors: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5',
  summer: 'M8 3v3M16 3v3M4 8h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM8 13l2.2 2.2L16 10',
  library: 'M4 4h5v16H4zM9 4h5v16H9zM15 5l4-1 3 15-4 1z',
  tutor: 'M4 5h16v11H9l-5 4zM8 10h8',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z',
  keyboard: 'M3 7h18v11H3zM7 11h1M11 11h1M15 11h1M8 15h8',
  pen: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',
  highlighter: 'M5 19h14M7 16l3-9 4 1.5L11 19zM12 7l2-2 3 3-2 2',
  eraser: 'M6 15l7-7 5 5-7 7H6v-5zM9 18h8',
  select: 'M5 3l5 16 2-6 6-2z',
  hand: 'M8 11V7a1.5 1.5 0 0 1 3 0v2M11 9V6a1.5 1.5 0 0 1 3 0v4M14 9.5V7a1.5 1.5 0 0 1 3 0v6c0 3-2 5-5.5 5S6 16 6 13v-2a1.5 1.5 0 0 1 2 0',
  finger: 'M10 21V9a2 2 0 1 1 4 0v4M14 13V8a2 2 0 1 1 4 0v7a6 6 0 0 1-6 6h-1a5 5 0 0 1-5-5v-3a2 2 0 1 1 4 0',
  lines: 'M4 7l2 2 3-3M12 8h8M4 14l2 2 3-3M12 15h8',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  steps: 'M4 19h5v-5h5V9h6',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  chevron: 'M9 6l6 6-6 6',
  back: 'M15 6l-6 6 6 6',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7',
  x: 'M6 6l12 12M18 6L6 18',
  flame: 'M12 21c4 0 7-2.7 7-6.5 0-3-2-5.5-4-7.5 0 2-1 3.5-2.5 3.5C12 8 13 5 10 3c0 4-5 6-5 11.5C5 18.3 8 21 12 21z',
  play: 'M7 4l13 8-13 8z',
  shuffle: 'M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  upload: 'M12 20V8M7 13l5-5 5 5M4 4h16',
  sliders: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  drive: 'M8 4h8l6 10-4 6H6l-4-6zM8 4l6 10h8M16 4L6 20M2 14h12',
  undo: 'M8 8H4v4M4 8c2.5-3 6-4.5 10-4 5 0 9 3.5 10 8',
  redo: 'M16 8h4v4M20 8c-2.5-3-6-4.5-10-4-5 0-9 3.5-10 8',
  trash: 'M5 7h14M9 7V5h6v2M8 7l1 12h6l1-12',
  folder: 'M3 7h6l2 2h10v10H3z',
  device: 'M6 4h12v14H6zM9 20h6',
  spark: 'M12 2l1.2 6.2L19 10l-5.8 1.8L12 18l-1.2-6.2L5 10l5.8-1.8z',
  recommend: 'M12 3l2 6h6l-5 4 2 6-5-3.5L7 19l2-6-5-4h6z',
  paper: 'M6 3h9l5 5v13H6zM15 3v5h5M9 13h8M9 17h6',
  write: 'M4 20h16M7 16l8.5-8.5 3 3L10 19H7z',
}

export function Icon({ name, size = 18, className }: { name: keyof typeof P | string; size?: number; className?: string }) {
  return (
    <svg className={`icon ${className ?? ''}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name] ?? P.star} />
    </svg>
  )
}
