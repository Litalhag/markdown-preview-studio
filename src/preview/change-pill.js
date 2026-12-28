// The "Mark as read" button on a change: shown at the end of the change the arrows are on, or the one under the mouse.
// It lives in the ui, not in the document, so it never moves the text or counts as a change of the page.
// Where it goes is decided by placement.js.
import { currentRun, markChangeAsRead, runOfNode } from './changes.js'
import { root } from './dom.js'
import { placeMarkButton } from './placement.js'
import { session } from './session.js'
import { changePill, selectionPill, topBar } from './ui.js'

const LEAVE_MS = 250 // time to move the mouse from the change to the button
let hovered = null // the block under the mouse
let shown = null // the change the button is on now
let leaving = 0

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

export function placeChangePill() {
  const run = (hovered && runOfNode(hovered)) || currentRun()
  const { units } = session
  const first = run && units[run[0]].node
  shown = null
  if (!run || !selectionPill.hidden || first.closest('.mdp-hidden')) {
    changePill.hidden = true
    return
  }
  const last = units[run[1]].node
  const box = last.getBoundingClientRect()
  const rtl = getComputedStyle(last).direction === 'rtl'
  // The pill has to be measured while it is on the page
  changePill.hidden = false
  const spot = placeMarkButton({
    run: union(
      units
        .slice(run[0], run[1] + 1)
        .map((unit) => unit.node.getBoundingClientRect()),
    ),
    lastLine: lastLineOf(last),
    edge: rtl ? box.left : box.right,
    rtl,
    nextTop: nextTopAfter(last),
    pill: changePill.getBoundingClientRect(),
    view: { width: innerWidth, height: innerHeight },
    barHeight: topBar.offsetHeight,
  })
  changePill.hidden = !spot
  if (!spot) return
  shown = run
  changePill.style.top = `${spot.top}px`
  changePill.style.left = `${spot.left}px`
}

export function watchChangePill() {
  document.addEventListener('mouseover', (event) => {
    const target = event.target
    if (changePill.contains(target)) return clearTimeout(leaving)
    const block = target.closest?.('.mdp-new')
    if (block) {
      clearTimeout(leaving)
      if (block !== hovered) {
        hovered = block
        placeChangePill()
      }
    } else if (hovered) {
      clearTimeout(leaving)
      leaving = setTimeout(() => {
        hovered = null
        placeChangePill()
      }, LEAVE_MS)
    }
  })
  changePill.addEventListener('mousedown', (event) => event.preventDefault()) // keep the selection
  changePill.querySelector('button').addEventListener('click', () => {
    if (!shown) return
    hovered = null
    markChangeAsRead(shown)
  })
  addEventListener('scroll', placeChangePill, { passive: true })
  addEventListener('resize', placeChangePill)
  // Folding a section or switching the contents moves the text without a scroll
  document.addEventListener('click', () => setTimeout(placeChangePill))
}
