// The top bar: the count of changes with its arrows, and the buttons for contents and theme.
import { applyChoices, choose } from './choices.js'
import {
  changePosition,
  currentRun,
  goToChange,
  markAsRead,
  markChangeAsRead,
  showCurrent,
} from './changes.js'
import { all, setAttribute } from './dom.js'
import { narrow, session } from './session.js'
import { placeChangePill } from './change-pill.js'
import {
  changesBar,
  contentsButton,
  menu,
  selectionPill,
  themeButton,
  toc,
} from './ui.js'

function showMenu(open) {
  menu.hidden = !open
  themeButton.setAttribute('aria-expanded', String(open))
}

// One part of the label, for example "3 changed". The word is a separate element, so a narrow preview can show the
// number alone
const labelPart = (name, count, word) =>
  count &&
  `<span class="mdp-${name}">${count}<span class="mdp-word"> ${word}</span></span>`

// Shows how many changes are unread (a run of neighboring blocks is one change) and how many blocks were removed,
// or hides the changes part of the bar. Once the arrows are on a change, it says which one: "2 of 5".
export function showChanges() {
  const { tracked } = session
  const { number, total: added } = changePosition(),
    removed = tracked?.removed ?? 0
  changesBar.hidden = !added && !removed
  const html = [
    number
      ? `<span class="mdp-added">${number} of ${added}</span>`
      : labelPart('added', added, 'changed'),
    labelPart('removed', removed, 'removed'),
  ]
    .filter(Boolean)
    .join('<span class="mdp-sep">, </span>')
  const label = changesBar.querySelector('.mdp-label')
  if (label.innerHTML !== html) label.innerHTML = html
  const status = changesBar.querySelector('.mdp-status')
  const full = [
    added && `${added} new or changed`,
    removed && `${removed} removed`,
  ]
    .filter(Boolean)
    .join(', ')
  setAttribute(status, 'title', full)
  setAttribute(status, 'aria-label', full)
  changesBar.classList.toggle('mdp-both', !!added && !!removed) // a longer label needs room sooner
  for (const button of changesBar.querySelectorAll('[data-step]'))
    button.style.display = added ? '' : 'none'
  // "Read, next" is for the change the arrows are on, so it waits for the first arrow click
  const next = changesBar.querySelector('[data-act="read-next"]')
  const nextDisplay = number ? '' : 'none'
  if (next.style.display !== nextDisplay) next.style.display = nextDisplay
  if (!added)
    all('.mdp-new').forEach((node) =>
      node.classList.remove('mdp-new', 'mdp-fresh'),
    )
  showCurrent()
  placeChangePill()
}

export function watchTopBar() {
  contentsButton.addEventListener('click', () => {
    if (narrow.matches) {
      session.narrowOpen = toc.hidden
      applyChoices()
    } else choose('contents', toc.hidden ? 'on' : 'off')
  })
  narrow.addEventListener('change', () => {
    session.narrowOpen = false
    applyChoices()
  })
  themeButton.addEventListener('click', () => showMenu(menu.hidden))
  menu.addEventListener('click', (event) => {
    const button = event.target.closest('button')
    if (button) {
      choose('theme', button.dataset.theme)
      showMenu(false)
    }
  })
  changesBar.addEventListener('click', (event) => {
    const button = event.target.closest('button')
    const act = button?.dataset.act
    if (button?.dataset.step) goToChange(+button.dataset.step)
    else if (act === 'read-next') markChangeAsRead(currentRun())
    else if (act === 'read-all') markAsRead()
  })
  document.addEventListener('click', (event) => {
    if (!event.target.closest?.('.mdp-menu, .mdp-tools')) showMenu(false)
  })
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      showMenu(false)
      selectionPill.hidden = true
    }
  })
}
