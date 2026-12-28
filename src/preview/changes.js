// What changed since you last read the file: which blocks are unread, and the arrows that walk through them.
// The comparing itself is in diff.js. This file keeps the result, stores it, and marks the blocks on the page.
import { buildContents } from './contents.js'
import { applyChoices } from './choices.js'
import { collectUnits } from './blocks.js'
import { compare, match, readAfterTyping } from './diff.js'
import { all } from './dom.js'
import { config, forget, load, save } from './config.js'
import { reveal } from './folding.js'
import { session } from './session.js'
import { showChanges } from './topbar.js'

const FRESH_MS = 1500
const RECENT_FILES = 60

// Reads the document again and brings the unread marks up to date
export function trackChanges() {
  const { id, by, track } = config()
  session.units = collectUnits()
  if (track !== 'on' || !id) {
    session.tracked = null
    return showChanges()
  }
  const keys = session.units.map((unit) => unit.key)
  if (session.tracked?.id !== id) openFile(id, keys)
  const tracked = session.tracked
  const changed =
    keys.length !== tracked.keys.length ||
    keys.some((key, index) => key !== tracked.keys[index])
  let fresh = []
  if (changed) fresh = applyChange(id, keys, by === 'you')
  // Also once for a state saved by an older version, so it is moved to the new format
  if (changed || !load('read-' + id)?.read) remember()
  session.units.forEach(({ node }, index) => {
    const on = !!session.tracked.unread[index]
    if (node.classList.contains('mdp-new') !== on)
      node.classList.toggle('mdp-new', on)
  })
  for (const { node } of fresh) {
    node.classList.add('mdp-fresh')
    setTimeout(() => node.classList.remove('mdp-fresh'), FRESH_MS)
  }
  showChanges()
}

// First time we see this file in this preview: start from what was saved, or from what is here now
function openFile(id, keys) {
  session.current = null
  const saved = load('read-' + id)
  // Older versions saved no list of what was read: the blocks that weren't marked were read
  const read =
    saved?.read ??
    (saved?.keys
      ? saved.keys.filter((key, index) => !saved.unread?.[index])
      : keys)
  const before = saved?.keys ?? keys
  session.tracked = { id, keys: before, read, ...compare(read, before) }
}

// The document changed. Updates what is read and unread, and returns the units that are new since the last render
function applyChange(id, keys, typedByMe) {
  const { tracked, units } = session
  const read = typedByMe ? readAfterTyping(tracked, keys) : tracked.read
  const found = match(tracked.keys, keys)
  const key = tracked.keys[session.current]
  session.tracked = { id, keys, read, ...compare(read, keys) }
  if (session.current !== null) {
    let place = found.indexOf(session.current)
    if (place < 0)
      place = keys.findIndex(
        (item, index) => item === key && session.tracked.unread[index],
      ) // it moved
    session.current = place < 0 ? null : place
  }
  // Flash only what is new since the last render
  return units.filter(
    (unit, index) => session.tracked.unread[index] && found[index] < 0,
  )
}

// Saves what was read, and forgets the files read longest ago
function remember() {
  const { id, keys, read } = session.tracked
  save('read-' + id, { keys, read })
  const recent = [id, ...(load('recent') ?? []).filter((item) => item !== id)]
  for (const old of recent.splice(RECENT_FILES)) forget('read-' + old)
  save('recent', recent)
}

// Neighboring new blocks are one stop for the arrows
function changeStops() {
  const { units, tracked } = session
  return units
    .filter(
      (unit, index) => tracked?.unread[index] && !tracked.unread[index - 1],
    )
    .map((unit) => unit.node)
}

// Highlight the block the arrows are on, for as long as it is a change
export function showCurrent() {
  const { tracked, units } = session
  if (!tracked?.unread[session.current]) session.current = null
  const node = session.current === null ? null : units[session.current].node
  for (const other of all('.mdp-current'))
    if (other !== node) other.classList.remove('mdp-current')
  if (node && !node.classList.contains('mdp-current'))
    node.classList.add('mdp-current')
}

// The arrows: step is 1 for the next change, -1 for the previous one. Wraps around
export function goToChange(step) {
  const { units } = session
  const stops = changeStops()
  const from = stops.indexOf(units[session.current]?.node)
  const stop =
    stops[
      from < 0
        ? step > 0
          ? 0
          : stops.length - 1
        : (from + step + stops.length) % stops.length
    ]
  if (!stop) return
  session.current = units.findIndex((unit) => unit.node === stop)
  showCurrent()
  reveal(stop, 'center')
}

export function markAsRead() {
  const { tracked } = session
  session.tracked = {
    ...tracked,
    read: [...tracked.keys],
    ...compare(tracked.keys, tracked.keys),
  }
  remember()
  showChanges()
  buildContents()
  applyChoices()
}
