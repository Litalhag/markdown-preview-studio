// Which blocks of a document are unread? Pure functions over lists of block keys: no DOM, no storage.
// A "key" is a hash of one block's text. `read` is the list of keys the reader has already seen.

// For each new key: its place in the old list, or -1
export function match(before, after) {
  const found = new Array(after.length).fill(-1)
  let start = 0,
    endA = before.length,
    endB = after.length
  while (start < endA && start < endB && before[start] === after[start])
    found[start] = start++
  while (endA > start && endB > start && before[endA - 1] === after[endB - 1])
    found[--endB] = --endA
  const rows = endA - start,
    columns = endB - start
  if (rows * columns > 4e6) {
    // huge rewrite: a rough match is enough
    const places = new Map()
    for (let i = endA - 1; i >= start; i--)
      places.set(before[i], [...(places.get(before[i]) ?? []), i])
    for (let j = start; j < endB; j++)
      found[j] = places.get(after[j])?.pop() ?? -1
    return found
  }
  const width = columns + 1,
    best = new Uint32Array((rows + 1) * width)
  for (let i = rows - 1; i >= 0; i--)
    for (let j = columns - 1; j >= 0; j--) {
      best[i * width + j] =
        before[start + i] === after[start + j]
          ? best[(i + 1) * width + j + 1] + 1
          : Math.max(best[(i + 1) * width + j], best[i * width + j + 1])
    }
  for (let i = 0, j = 0; i < rows && j < columns;) {
    if (before[start + i] === after[start + j]) found[start + j++] = start + i++
    else if (best[(i + 1) * width + j] >= best[i * width + j + 1]) i++
    else j++
  }
  return found
}

// The unread blocks in `keys`, judged against `read`: the blocks that were read, in order.
// A block that only moved is still read, so it is paired with a read copy nobody else used.
// Two identical blocks need two read copies: if only one was read, the other is new
export function compare(read, keys) {
  const found = match(read, keys)
  const used = new Set(found.filter((place) => place >= 0))
  const spare = new Map()
  read.forEach((key, place) => {
    if (!used.has(place)) spare.set(key, [...(spare.get(key) ?? []), place])
  })
  // For each block: the place in `read` of the block it is, or -1 when it's new
  const partner = found.map((place, index) => {
    if (place >= 0) return place
    const copy = spare.get(keys[index])?.shift()
    if (copy === undefined) return -1
    used.add(copy)
    return copy
  })
  const unread = partner.map((place) => (place < 0 ? 1 : 0))
  return {
    unread,
    removed: countRemoved(read.length, used, partner),
    partner,
    used: [...used],
  }
}

// A read block that is gone was rewritten, not removed, when a new block took its place: one with the same unchanged
// block before it, or after it. Each new block stands in for one gone block only.
// Returns the gone blocks nobody took over, and for each new block the gone block (place in `read`) it replaced
export function rewrites(length, used, partner) {
  // Places in `read` of the nearest unchanged blocks around `at`. -1 is the start, `length` is the end
  const around = (at, size, placeOf) =>
    [-1, 1].map((step) => {
      for (let i = at + step; i >= 0 && i < size; i += step)
        if (placeOf(i) >= 0) return placeOf(i)
      return step < 0 ? -1 : length
    })
  const gone = []
  for (let i = 0; i < length; i++)
    if (!used.has(i))
      gone.push({
        place: i,
        around: around(i, length, (j) => (used.has(j) ? j : -1)),
      })
  let added = []
  partner.forEach((place, i) => {
    if (place < 0)
      added.push({
        index: i,
        around: around(i, partner.length, (j) => partner[j]),
      })
  })
  const taken = new Map() // place in the new document -> place in `read` it replaced
  for (const side of [0, 1]) {
    // the same block before, then the same block after
    added = added.filter((block) => {
      const at = gone.findIndex(
        (old) => old.around[side] === block.around[side],
      )
      if (at >= 0) taken.set(block.index, gone.splice(at, 1)[0].place)
      return at < 0
    })
  }
  return { gone: gone.map((old) => old.place), taken }
}

const countRemoved = (length, used, partner) =>
  rewrites(length, used, partner).gone.length

// The runs of neighboring unread blocks, as [first, last] places. A run is one change for the arrows
export function runsOf(unread) {
  const runs = []
  unread.forEach((on, index) => {
    if (!on) return
    if (unread[index - 1]) runs.at(-1)[1] = index
    else runs.push([index, index])
  })
  return runs
}

// The `read` list after marking the blocks from `first` to `last` as read, and nothing else.
// Blocks the agent removed keep their place. A gone block that one of these blocks replaced goes away with it,
// or it would start to count as removed
export function readRun(tracked, first, last) {
  const { keys, read, unread, partner } = tracked
  const used = new Set(tracked.used)
  const { taken } = rewrites(read.length, used, partner)
  const replaced = new Set()
  for (let i = first; i <= last; i++)
    if (taken.has(i)) replaced.add(taken.get(i))
  const nowAt = new Map() // place in `read` -> place in the document
  partner.forEach((place, index) => {
    if (place >= 0) nowAt.set(place, index)
  })
  const removedAfter = new Map() // place in the document -> removed blocks that follow it
  let anchor = -1
  read.forEach((key, place) => {
    if (used.has(place)) anchor = nowAt.get(place) ?? anchor
    else if (!replaced.has(place))
      removedAfter.set(anchor, [...(removedAfter.get(anchor) ?? []), key])
  })
  const result = [...(removedAfter.get(-1) ?? [])]
  keys.forEach((key, index) => {
    if (!unread[index] || (index >= first && index <= last)) result.push(key)
    result.push(...(removedAfter.get(index) ?? []))
  })
  return result
}

// I typed this change: what I wrote counts as read, what the agent wrote earlier stays unread.
// Blocks the agent removed keep their place: after the same block they followed
export function readAfterTyping(before, keys) {
  const found = match(before.keys, keys)
  const nowAt = new Map() // place in `read` -> place in the new document
  found.forEach((old, index) => {
    if (old >= 0 && before.partner[old] >= 0)
      nowAt.set(before.partner[old], index)
  })
  const used = new Set(before.used)
  const removedAfter = new Map() // place in the new document -> removed blocks that follow it
  let anchor = -1
  before.read.forEach((key, place) => {
    if (used.has(place)) anchor = nowAt.get(place) ?? anchor
    else removedAfter.set(anchor, [...(removedAfter.get(anchor) ?? []), key])
  })
  const read = [...(removedAfter.get(-1) ?? [])]
  keys.forEach((key, index) => {
    // A block that I deleted is simply not here
    if (found[index] < 0 || !before.unread[found[index]]) read.push(key)
    read.push(...(removedAfter.get(index) ?? []))
  })
  return read
}

// A small, fast hash of a block's text
export function hash(text) {
  let value = 5381
  for (let i = 0; i < text.length; i++)
    value = ((value * 33) ^ text.charCodeAt(i)) | 0
  return value
}
