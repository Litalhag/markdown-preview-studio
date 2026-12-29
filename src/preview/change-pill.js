// What is drawn for every change: one shape behind it (tint and a side bar from its first block to its last) and a
// "Mark as read" button at its end. Both live in the ui, not in the document, so they never move the text or count as
// a change, and both are in the page's own coordinates, so they scroll with the text.
// The geometry of the shape is in shape.js, the place of the button in placement.js.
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
import { buttonEdge, freeReach, shapeBox } from './shape.js'
import { pillLayer, shapeLayer } from './ui.js'

// The box around some boxes. Boxes of hidden (folded) blocks have no size and are left out
function union(boxes) {
  const shown = boxes.filter((box) => box.height > 0 || box.width > 0)
  const some = shown.length ? shown : boxes
  return {
    top: Math.min(...some.map((box) => box.top)),
    bottom: Math.max(...some.map((box) => box.bottom)),
    left: Math.min(...some.map((box) => box.left)),
    right: Math.max(...some.map((box) => box.right)),
  }
}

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

// The bottom of the element that comes before a block, like nextTopAfter
function prevBottomBefore(node) {
  let at = node
  while (at && at !== root() && !at.previousElementSibling)
    at = at.parentElement
  const before = at && at !== root() ? at.previousElementSibling : null
  return before ? before.getBoundingClientRect().bottom : null
}

const isRtl = (node) =>
  node.closest('[dir]')?.dir === 'rtl' ||
  getComputedStyle(node).direction === 'rtl'

// The edges of the document column: what every shape lines up with
function columnEdges() {
  const column = root()
  const box = column.getBoundingClientRect()
  const style = getComputedStyle(column)
  const px = (value) => parseFloat(value) || 0
  return {
    left: box.left + px(style.borderLeftWidth) + px(style.paddingLeft),
    right: box.right - px(style.borderRightWidth) - px(style.paddingRight),
  }
}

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

// One element for each change, in the order of the changes
function sync(layer, count, make) {
  while (layer.children.length < count) layer.append(make())
  while (layer.children.length > count) layer.lastChild.remove()
  return [...layer.children]
}

// The shape behind one change. The first block decides which side the bar is on
function shapeFor(run, rectOf, column) {
  const { units } = session
  const first = units[run[0]].node,
    last = units[run[1]].node
  const box = union(
    units.slice(run[0], run[1] + 1).map(({ node }) => rectOf(node)),
  )
  const before = units[run[0] - 1],
    after = units[run[1] + 1]
  const above = prevBottomBefore(first),
    below = nextTopAfter(last)
  const up = freeReach(
    before ? box.top - rectOf(before.node).bottom : Infinity,
    above === null ? null : box.top - above,
  )
  const down = freeReach(
    after ? rectOf(after.node).top - box.bottom : Infinity,
    below === null ? null : below - box.bottom,
  )
  return {
    run: box,
    down,
    ...shapeBox({ run: box, column, rtl: isRtl(first), up, down }),
  }
}

// Where the button of one change goes: at the end of the last line, flush with the end of the shape
// (or with the column, when the end of the shape is the side of the bar)
function spotFor(run, shape, column, pillSize) {
  const { units } = session
  const last = units[run[1]].node
  const rtl = isRtl(last)
  const inTable = last.tagName === 'TR'
  // In a table the button belongs to the last cell of the last row, or past the end of the table
  const holder = inTable && last.lastElementChild ? last.lastElementChild : last
  const box = holder.getBoundingClientRect()
  const table = inTable ? last.closest('table')?.getBoundingClientRect() : null
  const row = inTable ? last.getBoundingClientRect() : null
  const shapeEnd = buttonEdge({ shape, column, rtl })
  return placeMarkButton({
    run: shape.run,
    lastLine: lastLineOf(holder),
    edge: inTable ? (rtl ? box.left : box.right) : shapeEnd,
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
    below: shape.down,
    pill: pillSize,
    view: { width: innerWidth, height: innerHeight },
  })
}

export function placeChangePill() {
  const { units } = session
  const runs = changeRuns()
  const shapes = sync(shapeLayer, runs.length, () =>
    element('div', 'mdp-shape'),
  )
  const pills = sync(pillLayer, runs.length, makePill)
  // First everything is measured, then everything is written
  const measured = new Map()
  const rectOf = (node) => {
    if (!measured.has(node)) measured.set(node, node.getBoundingClientRect())
    return measured.get(node)
  }
  const column = runs.length ? columnEdges() : null
  const pillSize = pills[0]?.getBoundingClientRect()
  const now = currentRun()
  const hidden = runs.map((run) => !!units[run[0]].node.closest('.mdp-hidden'))
  const boxes = runs.map((run, i) =>
    hidden[i] ? null : shapeFor(run, rectOf, column),
  )
  const spots = runs.map((run, i) =>
    boxes[i] ? spotFor(run, boxes[i], column, pillSize) : null,
  )
  runs.forEach((run, index) => {
    const shape = shapes[index],
      pill = pills[index],
      box = boxes[index],
      spot = spots[index]
    const current = String(!!now && now[0] === run[0] && now[1] === run[1])
    shape.hidden = !box
    pill.hidden = !spot
    if (box) {
      setStyle(shape, 'top', `${box.top + scrollY}px`)
      setStyle(shape, 'left', `${box.left + scrollX}px`)
      setStyle(shape, 'width', `${box.width}px`)
      setStyle(shape, 'height', `${box.height}px`)
      setAttribute(shape, 'data-side', box.side)
      setAttribute(shape, 'data-current', current)
      // The tab of the button hangs from the bottom corner at the end of the last block: that corner is square
      const tab = spot && (spot.where === 'under' || spot.where === 'over')
      setAttribute(
        shape,
        'data-tab',
        tab ? (isRtl(units[run[1]].node) ? 'left' : 'right') : '',
      )
      const fresh = units
        .slice(run[0], run[1] + 1)
        .some(({ node }) => node.classList.contains('mdp-fresh'))
      if (shape.classList.contains('mdp-fresh') !== fresh)
        shape.classList.toggle('mdp-fresh', fresh)
    }
    if (!spot) return
    setAttribute(pill, 'data-first', String(run[0]))
    setAttribute(pill, 'data-where', spot.where)
    setAttribute(
      pill,
      'data-on',
      units[run[1]].node.tagName === 'PRE' ? 'code' : 'text',
    )
    setAttribute(pill, 'data-current', current)
    setStyle(pill, 'top', `${spot.top + scrollY}px`)
    setStyle(pill, 'left', `${spot.left + scrollX}px`)
  })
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
  // Whatever else moves the text (an image or a font that loads late, a narrower column): follow it
  if (typeof ResizeObserver !== 'undefined' && root())
    new ResizeObserver(() => requestAnimationFrame(placeChangePill)).observe(
      root(),
    )
  document.fonts?.ready.then(placeChangePill)
}
