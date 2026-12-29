// The "Mark as read" button of every change, always visible at the end of it. The change the arrows are on has the
// stronger tint. The buttons live in the ui, not in the document, so they never move the text or count as a change.
// Where each one goes is decided by placement.js.
// This file also fills the gap between the neighboring blocks of one change, so that it looks like one change.
import {
  changeRuns,
  currentRun,
  markChangeAsRead,
  runStartingAt,
} from './changes.js'
import { element, root, setAttribute } from './dom.js'
import { ICONS } from './icons.js'
import { placeMarkButton } from './placement.js'
import { session } from './session.js'
import { pillLayer } from './ui.js'

const union = (boxes) => ({
  top: Math.min(...boxes.map((box) => box.top)),
  bottom: Math.max(...boxes.map((box) => box.bottom)),
  left: Math.min(...boxes.map((box) => box.left)),
  right: Math.max(...boxes.map((box) => box.right)),
})

// The last line of text of a block
function lastLineOf(node) {
  const range = document.createRange()
  range.selectNodeContents(node)
  const boxes = [...range.getClientRects()].filter(
    (box) => box.width && box.height,
  )
  if (!boxes.length) return null
  const bottom = Math.max(...boxes.map((box) => box.bottom))
  const line = boxes.filter((box) => box.bottom > bottom - 2)
  return union(line)
}

// The top of the element that follows a block: the next sibling, or the next one of a parent that has no more
function nextTopAfter(node) {
  let at = node
  while (at && at !== root() && !at.nextElementSibling) at = at.parentElement
  const next = at && at !== root() ? at.nextElementSibling : null
  return next ? next.getBoundingClientRect().top : null
}

// How far the highlight of a block goes past its box on each side: code blocks and table rows have no such margin
const bleedOf = (node) => (/^(PRE|TR)$/.test(node.tagName) ? 0 : 5)

// Only touches the page when the value really changes
function setStyle(node, name, value) {
  if (node.style.getPropertyValue(name) !== value)
    value
      ? node.style.setProperty(name, value)
      : node.style.removeProperty(name)
}

const makePill = () =>
  element(
    'div',
    'mdp-pill mdp-change-pill',
    `<button type="button" title="Mark this change as read" aria-label="Mark this change as read">${ICONS.done}<span class="mdp-pill-text">Mark as read</span></button>`,
  )

// One button for each change, in the order of the changes
function syncPills(count) {
  while (pillLayer.children.length < count) pillLayer.append(makePill())
  while (pillLayer.children.length > count) pillLayer.lastChild.remove()
  return [...pillLayer.children]
}

// Where the button of one change goes
function spotFor(run, rects, pillSize) {
  const { units } = session
  const last = units[run[1]].node
  const rtl = getComputedStyle(last).direction === 'rtl'
  const inTable = last.tagName === 'TR'
  // In a table the button belongs to the last cell of the last row, or past the end of the table
  const holder = inTable && last.lastElementChild ? last.lastElementChild : last
  const box = holder.getBoundingClientRect()
  const table = inTable ? last.closest('table')?.getBoundingClientRect() : null
  const row = rects.get(last)
  return placeMarkButton({
    run: union(
      units.slice(run[0], run[1] + 1).map(({ node }) => rects.get(node)),
    ),
    lastLine: lastLineOf(holder),
    edge: rtl ? box.left - bleedOf(last) : box.right + bleedOf(last),
    outside:
      table && row
        ? {
            edge: rtl ? table.left : table.right,
            top: row.top,
            bottom: row.bottom,
          }
        : null,
    rtl,
    nextTop: nextTopAfter(last),
    pill: pillSize,
    view: { width: innerWidth, height: innerHeight },
  })
}

// The space between a block and the next one of the same change, as far as the box shadow has to reach to fill it.
// The shadow only paints, so nothing moves. Only for blocks with the same left and right edge
function gapsOf(runs, rects) {
  const { units } = session
  const gaps = new Map()
  for (const [first, last] of runs)
    for (let i = first; i < last; i++) {
      const { node } = units[i]
      if (node.matches('.mdp-loose, tr')) continue
      const here = rects.get(node),
        next = rects.get(units[i + 1].node)
      const gap = next.top - here.bottom
      // Blocks of different widths (a paragraph and an indented list) would make an L-shaped area: they stay apart
      const aligned =
        Math.abs(here.left - next.left) <= 2 &&
        Math.abs(here.right - next.right) <= 2
      if (aligned && gap > 0.5 && here.height > 0 && next.height > 0)
        gaps.set(node, `${Math.round(Math.min(gap, here.height))}px`)
    }
  return gaps
}

export function placeChangePill() {
  const { units } = session
  const runs = changeRuns()
  const pills = syncPills(runs.length)
  // First everything is measured, then everything is written
  const rects = new Map(
    runs.flatMap(([first, last]) =>
      units
        .slice(first, last + 1)
        .map(({ node }) => [node, node.getBoundingClientRect()]),
    ),
  )
  const pillSize = pills[0]?.getBoundingClientRect()
  const now = currentRun()
  const spots = runs.map((run) =>
    units[run[0]].node.closest('.mdp-hidden')
      ? null
      : spotFor(run, rects, pillSize),
  )
  const gaps = gapsOf(runs, rects)
  runs.forEach((run, index) => {
    const pill = pills[index],
      spot = spots[index]
    pill.hidden = !spot
    if (!spot) return
    // In the page's own coordinates, so it moves with the text when scrolling, not a frame behind it.
    // Only 'stuck' is fixed to the window, and it stays at the same place there
    const fixed = spot.where === 'stuck'
    setAttribute(pill, 'data-first', String(run[0]))
    setAttribute(pill, 'data-where', spot.where)
    setAttribute(
      pill,
      'data-on',
      units[run[1]].node.tagName === 'PRE' ? 'code' : 'text',
    )
    setAttribute(
      pill,
      'data-current',
      String(!!now && now[0] === run[0] && now[1] === run[1]),
    )
    setStyle(pill, 'top', `${spot.top + (fixed ? 0 : scrollY)}px`)
    setStyle(pill, 'left', `${spot.left + (fixed ? 0 : scrollX)}px`)
  })
  for (const { node } of units) {
    const gap = gaps.get(node) ?? ''
    if (node.classList.contains('mdp-join') !== !!gap)
      node.classList.toggle('mdp-join', !!gap)
    setStyle(node, '--mdp-gap', gap)
  }
}

export function watchChangePill() {
  pillLayer.addEventListener('mousedown', (event) => event.preventDefault()) // keep the selection
  pillLayer.addEventListener('click', (event) => {
    const first = event.target.closest('.mdp-change-pill')?.dataset.first
    const run = first === undefined ? null : runStartingAt(+first)
    if (run) markChangeAsRead(run)
  })
  addEventListener('scroll', placeChangePill, { passive: true })
  addEventListener('resize', placeChangePill)
  // Folding a section or switching the contents moves the text without a scroll
  document.addEventListener('click', () => setTimeout(placeChangePill))
}
