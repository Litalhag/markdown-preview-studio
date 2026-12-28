// "Copy for agent": a pill next to selected text that copies it as a quote with its file and line numbers.
import { copy } from './clipboard.js'
import { config, sourceLines } from './config.js'
import { lineOf, root } from './dom.js'
import { agentMessage } from './lines.js'
import { lineAfter, trimmedEnd } from './source.js'
import { selectionPill, topBar } from './ui.js'

const GAP = 8 // space between the pill and the text, and between the pill and the edges

// The selected range, when it is a real selection inside the document
function selectedRange() {
  const selection = getSelection()
  const range =
    selection.rangeCount &&
    !selection.isCollapsed &&
    selection.toString().trim()
      ? selection.getRangeAt(0)
      : null
  return range && root()?.contains(range.commonAncestorContainer) ? range : null
}

// When a selection ends at the very start of the next block, the last selected text is in the block before it
function lastSelectedText(range) {
  const walker = document.createTreeWalker(
    range.commonAncestorContainer,
    NodeFilter.SHOW_TEXT,
  )
  const { endContainer, endOffset } = range
  let last = null
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (
      !range.intersectsNode(node) ||
      !node.data.trim() ||
      node.parentElement.closest('.mdp-bar, .mdp-section')
    )
      continue
    if (node === endContainer && endOffset === 0) continue
    const start = document.createRange()
    start.setStart(node, 0)
    if (range.compareBoundaryPoints(Range.START_TO_END, start) > 0) last = node
  }
  return last
}

// The source lines [from, to) that a selection covers, or [null, null] when it isn't in the source
function linesOfSelection(range) {
  const blockOf = (node) =>
    (node.nodeType === 1 ? node : node.parentElement)?.closest('[data-line]')
  // The line of a point inside a fenced code block: the fence takes the first line
  const inCode = (block, node, offset) => {
    const before = document.createRange()
    before.setStart(block, 0)
    before.setEnd(node, offset)
    return lineOf(block) + 1 + before.toString().split('\n').length - 1
  }
  // Selecting whole paragraphs ends at the very start of the next one: step back to the last selected text
  let { endContainer, endOffset } = range
  if (endOffset === 0 || endContainer.nodeType === 1) {
    const last = lastSelectedText(range)
    if (last) {
      endContainer = last
      endOffset = last.data.length
    }
  }
  const first = blockOf(range.startContainer),
    last = blockOf(endContainer)
  if (!first || !last) return [null, null]
  const fenced = (block) =>
    block.matches('pre > code') &&
    /^\s*(```|~~~)/.test(sourceLines()[lineOf(block)] ?? '')
  const from = fenced(first)
    ? inCode(first, range.startContainer, range.startOffset)
    : lineOf(first)
  let to
  if (fenced(last)) {
    const rest =
      endContainer.nodeType === 3 &&
      endContainer.data.slice(0, endOffset).endsWith('\n')
        ? 0
        : 1
    to = inCode(last, endContainer, endOffset) + rest
  } else to = trimmedEnd(lineOf(last), lineAfter(last))
  return [from, Math.max(to, from + 1)]
}

// Shows the pill below the selection (or above it, when there is no room), or hides it
export function placeSelectionPill() {
  const range = selectedRange()
  const box =
    range &&
    [...range.getClientRects()]
      .filter(
        (rect) =>
          rect.width &&
          rect.bottom > topBar.offsetHeight &&
          rect.top < innerHeight,
      )
      .at(-1)
  selectionPill.hidden = !box
  if (!box) return
  const { width, height } = selectionPill.getBoundingClientRect()
  const top =
    box.bottom + GAP + height < innerHeight
      ? box.bottom + GAP
      : box.top - height - GAP
  selectionPill.style.top = `${Math.max(topBar.offsetHeight + GAP, top)}px`
  selectionPill.style.left = `${Math.min(innerWidth - width - GAP, Math.max(GAP, box.left + box.width / 2 - width / 2))}px`
}

export function watchSelection() {
  document.addEventListener('mouseup', (event) => {
    if (!selectionPill.contains(event.target)) setTimeout(placeSelectionPill)
  })
  document.addEventListener('keyup', (event) => {
    if (event.shiftKey || event.key === 'Shift') placeSelectionPill()
  })
  document.addEventListener('selectionchange', () => {
    if (!selectedRange()) selectionPill.hidden = true
  })
  selectionPill.addEventListener('mousedown', (event) => event.preventDefault()) // keep the selection
  selectionPill.querySelector('button').addEventListener('click', (event) => {
    const range = selectedRange()
    if (!range) return
    const text = getSelection()
      .toString()
      .replace(/\n{3,}/g, '\n\n')
    const message = agentMessage(
      config().file,
      text,
      ...linesOfSelection(range),
    )
    copy(message, event.currentTarget, 'Copied')
  })
}
