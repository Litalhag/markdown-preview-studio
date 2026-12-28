// Sections that can be folded, and scrolling to something inside a folded section.
import { HEADINGS, all, levelOf, setAttribute, textOf } from './dom.js'
import { onScroll } from './contents.js'
import { session } from './session.js'

const folded = new Set()
const foldKey = (heading) => levelOf(heading) + textOf(heading)
export const isFolded = (heading) => folded.has(foldKey(heading))

export function fold(heading, close) {
  folded[close ? 'add' : 'delete'](foldKey(heading))
  applyFolds()
  onScroll()
}

export function applyFolds() {
  const hidden = new Set()
  for (const heading of session.headings) {
    const closed = isFolded(heading)
    if (heading.classList.contains('mdp-folded') !== closed)
      heading.classList.toggle('mdp-folded', closed)
    const button = heading.querySelector(
      ':scope > .mdp-section [data-act="fold"]',
    )
    if (button) setAttribute(button, 'aria-expanded', String(!closed))
    if (!closed) continue
    for (
      let next = heading.nextElementSibling;
      next;
      next = next.nextElementSibling
    ) {
      if (next.matches(HEADINGS) && levelOf(next) <= levelOf(heading)) break
      hidden.add(next)
    }
  }
  for (const node of all('.mdp-hidden'))
    if (!hidden.has(node)) node.classList.remove('mdp-hidden')
  for (const node of hidden)
    if (!node.classList.contains('mdp-hidden')) node.classList.add('mdp-hidden')
}

// Scrolls to a block, opening the folded sections around it first
export function reveal(target, block = 'start') {
  if (target.closest('.mdp-hidden')) {
    let level = target.matches(HEADINGS) ? levelOf(target) : 7
    for (const heading of [...session.headings].reverse()) {
      if (
        heading.compareDocumentPosition(target) &
          Node.DOCUMENT_POSITION_FOLLOWING &&
        levelOf(heading) < level
      ) {
        level = levelOf(heading)
        folded.delete(foldKey(heading))
      }
    }
    applyFolds()
  }
  target.scrollIntoView({ block })
}
