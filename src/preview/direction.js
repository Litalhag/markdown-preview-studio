// Right-to-left text: each block gets the direction its own text reads in.
import { config } from './config.js'
import { HEADINGS, all, setAttribute } from './dom.js'
import { detectDirection } from './text-direction.js'

// The text of a block itself: not code, not nested lists, not our own buttons
const prose = (node) =>
  [...node.childNodes]
    .map((child) =>
      child.nodeType === 3
        ? child.data
        : child.nodeType !== 1 ||
            /^(CODE|PRE|UL|OL)$/.test(child.tagName) ||
            child.closest('.mdp-section, .mdp-check')
          ? ''
          : prose(child),
    )
    .join(' ')

export function setDirections() {
  if (config().direction !== 'on') return
  const main =
    detectDirection(all(`p, li, ${HEADINGS}`).map(prose).join(' ')) ?? 'ltr'
  for (const node of all(`p, li, ul, ol, blockquote, table, ${HEADINGS}`)) {
    // dir="auto" comes from VS Code. Anything else was written by the author, so it stays
    if (
      node.hasAttribute('dir') &&
      node.dir !== 'auto' &&
      !node.hasAttribute('data-mdp-dir')
    )
      continue
    const wrapper = node.parentElement.closest('[dir="rtl"], [dir="ltr"]')
    if (wrapper && !wrapper.hasAttribute('data-mdp-dir')) {
      setAttribute(node, 'dir', wrapper.dir)
      setAttribute(node, 'data-mdp-dir', '')
      continue
    }
    const text = /^(UL|OL|TABLE|BLOCKQUOTE)$/.test(node.tagName)
      ? node.textContent
      : prose(node)
    const list =
      node.tagName === 'LI' ? node.parentElement.getAttribute('dir') : null
    setAttribute(node, 'data-mdp-dir', '')
    setAttribute(node, 'dir', detectDirection(text) ?? list ?? main)
  }
}
