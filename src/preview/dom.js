// Small helpers for reading and building the page.

export const HEADINGS = 'h1, h2, h3, h4, h5, h6'

export const root = () => document.querySelector('.markdown-body')
export const all = (selector) => [...(root()?.querySelectorAll(selector) ?? [])]

export function element(tag, className, content = '') {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (tag === 'button') node.type = 'button'
  node.innerHTML = content
  return node
}

// Only touches the page when the value really changes, so observers don't see a change that isn't one
export function setAttribute(node, name, value) {
  if (node.getAttribute(name) !== value) node.setAttribute(name, value)
}

// Text of an element without our own buttons, and without nested lists (they count on their own)
function ownText(node) {
  let text = ''
  for (const child of node.childNodes) {
    if (child.nodeType === 3) text += child.data
    else if (
      child.nodeType === 1 &&
      !/^(UL|OL)$/.test(child.tagName) &&
      !/\bmdp-(bar|check|section)\b/.test(child.getAttribute('class') ?? '')
    )
      text += ownText(child)
  }
  return text
}

export const textOf = (node) => ownText(node).replace(/\s+/g, ' ').trim()
export const levelOf = (heading) => +heading.tagName[1]
export const lineOf = (node) =>
  node?.dataset.line === undefined ? null : +node.dataset.line
