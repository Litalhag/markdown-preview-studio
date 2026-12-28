const icon = (paths) =>
  `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`

export const ICONS = {
  copy: icon(
    '<rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5 15a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2"/>',
  ),
  done: icon('<path d="M4 12.5l5 5L20 6.5"/>'),
  doneAll: icon('<path d="M1.5 12.5l4.5 4.5L15 7.5M10.5 16l1 1L22 6.5"/>'),
  contents: icon('<path d="M4 6h16M8 12h12M8 18h12M4 12h.01M4 18h.01"/>'),
  theme: icon(
    '<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor"/>',
  ),
  fold: icon('<path d="M6 9l6 6 6-6"/>'),
  agent: icon(
    '<path d="M21 12a8 8 0 0 1-8 8H4l2-3.2A8 8 0 1 1 21 12z"/><path d="M9 12h7M13 9l3 3-3 3"/>',
  ),
  up: icon('<path d="M6 15l6-6 6 6"/>'),
  down: icon('<path d="M6 9l6 6 6-6"/>'),
}
