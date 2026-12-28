// The contents list: headings with their tasks, changes and size, and the reading progress bar.
import { UNITS } from './blocks.js'
import { applyChoices } from './choices.js'
import { config, load, save, sourceLines } from './config.js'
import { all, element, levelOf, lineOf, textOf } from './dom.js'
import { reveal } from './folding.js'
import { placeSelectionPill } from './copy-for-agent.js'
import { narrow, session } from './session.js'
import { taskState } from './tasks.js'
import { readsRightToLeft } from './text-direction.js'
import { estimateTokens, shortCount } from './tokens.js'
import { progress, selectionPill, toc } from './ui.js'

const MAX_LISTED_LEVEL = 4 // h5 and h6 stay out of the list
const listedHeadings = () =>
  session.headings.filter((heading) => levelOf(heading) <= MAX_LISTED_LEVEL)

let signature = null // what the list was built from, so an unchanged list is not rebuilt
let showSizes = load('sizes') ?? false

// One row per listed heading, with the tasks and the size of its section (subsections included)
function collectRows(listed) {
  const tasks = all('li')
    .map((node) => ({ node, done: taskState(node) }))
    .filter((task) => task.done !== null)
  const taskOf = new Map(tasks.map((task) => [task.node, task.done]))
  const unread = new Set(
    session.units
      .filter((unit, index) => session.tracked?.unread[index])
      .map((unit) => unit.node),
  )
  const lines = sourceLines()
  const top = listed.reduce(
    (lowest, heading) => Math.min(lowest, levelOf(heading)),
    6,
  )
  // One pass, top to bottom. Tasks and size include subsections; the dot shows only on the closest section
  const isListed = new Set(listed)
  const rows = [],
    open = []
  const close = (level, line) => {
    while (open.length && open.at(-1).level >= level) {
      const row = open.pop()
      row.size =
        row.line === null
          ? 0
          : estimateTokens(
              lines.slice(row.line, line ?? lines.length).join('\n'),
            )
    }
  }
  for (const node of all(UNITS)) {
    if (isListed.has(node)) {
      const level = levelOf(node),
        line = lineOf(node)
      close(level, line)
      const row = {
        name: textOf(node),
        depth: level - top,
        level,
        line,
        all: 0,
        done: 0,
        unread: false,
        size: 0,
      }
      rows.push(row)
      open.push(row)
    }
    if (unread.has(node) && rows.length) rows.at(-1).unread = true
    if (taskOf.has(node))
      for (const row of open) {
        row.all++
        if (taskOf.get(node)) row.done++
      }
  }
  close(0)
  return { rows, tasks }
}

function rowButton(row, index) {
  const item = element('button')
  item.dataset.index = index
  item.style.setProperty('--depth', row.depth)
  const name = element('span', 'mdp-name')
  name.textContent = row.name
  item.append(name)
  if (row.unread) {
    const dot = element('span', 'mdp-dot')
    dot.title = 'Changed'
    item.append(dot)
  }
  const number = showSizes
    ? shortCount(row.size)
    : row.all
      ? `${row.done}/${row.all}`
      : ''
  if (number) {
    const label = element('span', 'mdp-count')
    label.dir = 'ltr'
    label.textContent = number
    item.append(label)
  }
  return item
}

function taskMeter(done, count, rtl) {
  const meter = element('button', 'mdp-tasks')
  meter.title = rtl ? 'למשימה הפתוחה הבאה' : 'Go to the next open task'
  meter.textContent = rtl
    ? `${done} מתוך ${count} משימות`
    : `${done} of ${count} tasks done`
  meter.append(
    element(
      'span',
      'mdp-meter',
      `<i style="width:${(done / count) * 100}%"></i>`,
    ),
  )
  return meter
}

function sizeButton(total, rtl) {
  const weight = element('button', 'mdp-weight')
  weight.title = rtl
    ? 'הערכה גסה. לחיצה מציגה את הגודל של כל סעיף'
    : 'A rough estimate. Click to show the size of each section'
  weight.setAttribute('aria-pressed', String(showSizes))
  weight.textContent = rtl
    ? `בערך ${shortCount(total)} טוקנים`
    : `About ${shortCount(total)} tokens`
  return weight
}

export function buildContents() {
  const { headings } = session
  const letters = (headings.length ? headings : all('p, li, .mdp-loose'))
    .map(textOf)
    .join(' ')
  const rtl = readsRightToLeft(letters)
  document.body.dataset.mdpSide = rtl ? 'right' : 'left'

  const { rows, tasks } = collectRows(listedHeadings())
  const total = estimateTokens(config().source)
  const done = tasks.filter((task) => task.done).length
  const nextSignature = JSON.stringify([
    rtl,
    rows,
    done,
    tasks.length,
    total,
    showSizes,
  ])
  if (nextSignature === signature) return
  signature = nextSignature

  const title = element('h2')
  title.textContent = rtl ? 'תוכן עניינים' : 'Contents'
  const parts = [title, ...rows.map(rowButton)]
  if (tasks.length) parts.unshift(taskMeter(done, tasks.length, rtl))
  if (total) parts.push(sizeButton(total, rtl))
  toc.replaceChildren(...parts)
}

export function watchContents() {
  toc.addEventListener('click', (event) => {
    const button = event.target.closest('button')
    if (!button) return
    if (button.className === 'mdp-weight') {
      save('sizes', (showSizes = !showSizes))
      buildContents()
      return onScroll()
    }
    if (button.className === 'mdp-tasks') {
      const open = all('li').find((item) => taskState(item) === false)
      if (open) reveal(open, 'center')
    } else reveal(listedHeadings()[button.dataset.index])
    if (narrow.matches) {
      session.narrowOpen = false
      applyChoices()
    }
  })
}

// Moves the progress bar and marks the heading you are reading in the list
export function onScroll() {
  const page = document.documentElement
  const room = page.scrollHeight - innerHeight
  progress.style.transform = `scaleX(${room > 0 ? Math.min(1, scrollY / room) : 0})`
  if (!selectionPill.hidden) placeSelectionPill()
  if (toc.hidden) return
  const listed = listedHeadings()
  const visible = (heading) => !heading.closest('.mdp-hidden')
  let current = listed.findLastIndex(
    (heading) => visible(heading) && heading.getBoundingClientRect().top < 90,
  )
  if (room > 0 && scrollY >= room - 2) current = listed.findLastIndex(visible)
  for (const item of toc.querySelectorAll('[data-index]')) {
    if (+item.dataset.index !== Math.max(0, current)) {
      item.removeAttribute('aria-current')
      continue
    }
    if (item.hasAttribute('aria-current')) continue
    item.setAttribute('aria-current', 'true')
    const box = item.getBoundingClientRect(),
      view = toc.getBoundingClientRect()
    if (box.top < view.top || box.bottom > view.bottom)
      toc.scrollTop += box.top - view.top - view.height / 2
  }
}
