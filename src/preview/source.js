// Where blocks of the page sit in the Markdown source. The page gives each block a data-line.
import { sourceLines } from './config.js'
import { all, levelOf, lineOf } from './dom.js'
import { firstLineAfter, trimEnd } from './lines.js'
import { session } from './session.js'

// First line after this block: where the next block that isn't inside it starts
export function lineAfter(block) {
  const later = all('[data-line]')
    .filter(
      (node) =>
        !block.contains(node) &&
        block.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING,
    )
    .map(lineOf)
  return firstLineAfter(lineOf(block), later, sourceLines().length)
}

// Markdown lines [from, to), without blank lines at the end
export const trimmedEnd = (from, to) => trimEnd(sourceLines(), from, to)

// The end of a heading's section: where the next heading of the same or a higher level starts
export function sectionEnd(heading) {
  const { headings } = session
  const next = headings
    .slice(headings.indexOf(heading) + 1)
    .find((item) => levelOf(item) <= levelOf(heading))
  return trimmedEnd(lineOf(heading), lineOf(next) ?? sourceLines().length)
}
