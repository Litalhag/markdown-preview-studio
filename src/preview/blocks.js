// The blocks that can be marked as changed, and a key for each one that says whether its text changed.
import { config } from './config.js'
import { HEADINGS, all, element, root, textOf } from './dom.js'
import { hash } from './diff.js'
import { taskState } from './tasks.js'

// Text that markdown-it left directly inside raw HTML (for example after <div dir="rtl"> with no blank line) has no
// <p> around it. Each run of it gets its own <span class="mdp-loose">, so it can be tracked and marked on its own
export const UNITS = `p, li, pre, tr, .mdp-loose, ${HEADINGS}`
const INLINE =
  /^(A|ABBR|B|BDI|BDO|BR|CITE|CODE|DEL|DFN|EM|I|INS|KBD|MARK|Q|S|SAMP|SMALL|SPAN|STRONG|SUB|SUP|TIME|U|VAR|WBR)$/
// Counted on their own, not text, or our own buttons
const NOT_LOOSE = `p, li, pre, tr, ${HEADINGS}, script, style, template, textarea, noscript, #mdp-config, .mdp-bar, .mdp-section, .mdp-check`

const joins = (node) =>
  node &&
  (node.nodeType === 3 ||
    (node.nodeType === 1 &&
      INLINE.test(node.tagName) &&
      !node.matches(NOT_LOOSE)))

function wrapLooseText() {
  const top = root()
  if (!top) return
  const walker = document.createTreeWalker(top, NodeFilter.SHOW_TEXT)
  const starts = new Set()
  for (let text; (text = walker.nextNode());) {
    if (!text.data.trim() || text.parentElement.closest(NOT_LOOSE)) continue
    let at = text // up through inline tags (and our own span), to the node that sits among the blocks
    while (at.parentElement !== top && INLINE.test(at.parentElement.tagName))
      at = at.parentElement
    while (joins(at.previousSibling)) at = at.previousSibling
    starts.add(at)
  }
  for (const first of starts) {
    const run = []
    for (let node = first; joins(node); node = node.nextSibling) run.push(node)
    if (run.length === 1 && run[0].classList?.contains('mdp-loose')) continue // wrapped before, nothing changed
    const span = element('span', 'mdp-loose')
    first.before(span)
    // Spans from an earlier pass are opened up and rebuilt as one
    span.append(
      ...run.flatMap((node) =>
        node.classList?.contains('mdp-loose') ? [...node.childNodes] : [node],
      ),
    )
    for (const node of run)
      if (node.classList?.contains('mdp-loose')) node.remove()
  }
}

// The text that counts for a block, or null when it has none of its own
function textOfUnit(node) {
  let text =
    node.tagName === 'PRE'
      ? (node.querySelector('code')?.textContent ?? node.textContent)
      : textOf(node)
  // A list item that holds paragraphs is counted through them, except for its check mark
  if (node.tagName === 'LI' && node.querySelector(':scope > p')) text = ''
  if (node.tagName === 'P' && node.closest('tr')) text = ''
  return text.trim() ? text : null
}

// '+' for a task that is done, '-' for one that isn't, '' for a block that is no task
function taskMark(node) {
  const item = node.closest('li')
  const isTaskBlock =
    item &&
    (node === item ||
      (node.parentElement === item && node === item.firstElementChild))
  const done = isTaskBlock ? taskState(item) : null
  return done === null ? '' : done ? '+' : '-'
}

export function collectUnits() {
  if (config().track === 'on') wrapLooseText()
  return all(UNITS)
    .map((node) => {
      const text = textOfUnit(node)
      if (text === null) return null
      return { node, key: hash(node.tagName + taskMark(node) + text) }
    })
    .filter(Boolean)
}
