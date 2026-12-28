const test = require('node:test')
const assert = require('node:assert')

const load = () => import('../../src/preview/diff.js')

test('match pairs equal keys and leaves new ones at -1', async () => {
  const { match } = await load()
  assert.deepStrictEqual(match([1, 2, 3], [1, 2, 3]), [0, 1, 2])
  assert.deepStrictEqual(match([1, 2, 3], [1, 9, 2, 3]), [0, -1, 1, 2])
  assert.deepStrictEqual(match([1, 2, 3], [1, 3]), [0, 2])
  assert.deepStrictEqual(match([], [5, 6]), [-1, -1])
})

test('match keeps the order: it never pairs blocks that crossed', async () => {
  const { match } = await load()
  const found = match([1, 2, 3, 4], [1, 4, 3, 2])
  const paired = found.filter((place) => place >= 0)
  assert.deepStrictEqual(
    paired,
    [...paired].sort((a, b) => a - b),
  )
})

test('match still works for a huge rewrite', async () => {
  const { match } = await load()
  const before = Array.from({ length: 2500 }, (_, i) => i)
  const after = Array.from({ length: 2500 }, (_, i) => i + 1000)
  const found = match(before, after)
  assert.strictEqual(found.length, 2500)
  assert.strictEqual(found[0], 1000)
  assert.strictEqual(found[2499], -1)
})

test('compare: everything read means nothing unread', async () => {
  const { compare } = await load()
  const result = compare([1, 2, 3], [1, 2, 3])
  assert.deepStrictEqual(result.unread, [0, 0, 0])
  assert.strictEqual(result.removed, 0)
})

test('compare: an added block is unread', async () => {
  const { compare } = await load()
  const result = compare([1, 2], [1, 9, 2])
  assert.deepStrictEqual(result.unread, [0, 1, 0])
  assert.strictEqual(result.removed, 0)
})

test('compare: a removed block is counted', async () => {
  const { compare } = await load()
  const result = compare([1, 2, 3], [1, 3])
  assert.deepStrictEqual(result.unread, [0, 0])
  assert.strictEqual(result.removed, 1)
})

test('compare: a rewritten block is changed, not removed', async () => {
  const { compare } = await load()
  const result = compare([1, 2, 3], [1, 9, 3])
  assert.deepStrictEqual(result.unread, [0, 1, 0])
  assert.strictEqual(result.removed, 0)
})

test('compare: a block that only moved is still read', async () => {
  const { compare } = await load()
  const result = compare([1, 2, 3], [3, 1, 2])
  assert.deepStrictEqual(result.unread, [0, 0, 0])
  assert.strictEqual(result.removed, 0)
})

test('compare: two identical blocks need two read copies', async () => {
  const { compare } = await load()
  assert.deepStrictEqual(compare([7], [7, 7]).unread, [0, 1])
  assert.deepStrictEqual(compare([7, 7], [7, 7]).unread, [0, 0])
})

test('compare: partner and used say which read block each block is', async () => {
  const { compare } = await load()
  const result = compare([1, 2, 3], [1, 9, 3])
  assert.deepStrictEqual(result.partner, [0, -1, 2])
  assert.deepStrictEqual(result.used.sort(), [0, 2])
})

// The state that trackChanges keeps for a file, built the way it builds it
const stateOf = (compare, read, keys) => ({
  keys,
  read,
  ...compare(read, keys),
})

test('readAfterTyping: what I typed counts as read', async () => {
  const { readAfterTyping, compare } = await load()
  const before = stateOf(compare, [1, 2], [1, 2])
  assert.deepStrictEqual(readAfterTyping(before, [1, 5, 2]), [1, 5, 2])
})

test('readAfterTyping: what the agent wrote earlier stays unread', async () => {
  const { readAfterTyping, compare } = await load()
  const before = stateOf(compare, [1, 2], [1, 8, 2]) // the agent added 8
  assert.deepStrictEqual(before.unread, [0, 1, 0])
  const read = readAfterTyping(before, [1, 8, 5, 2]) // I typed 5
  assert.deepStrictEqual(read, [1, 5, 2])
  assert.deepStrictEqual(compare(read, [1, 8, 5, 2]).unread, [0, 1, 0, 0])
})

test('readAfterTyping: a block the agent removed keeps its place', async () => {
  const { readAfterTyping, compare } = await load()
  const before = stateOf(compare, [1, 2, 3], [1, 3]) // the agent removed 2
  assert.deepStrictEqual(readAfterTyping(before, [1, 3, 4]), [1, 2, 3, 4])
})

test('readAfterTyping: a block I deleted is simply gone', async () => {
  const { readAfterTyping, compare } = await load()
  const before = stateOf(compare, [1, 2, 3], [1, 2, 3])
  assert.deepStrictEqual(readAfterTyping(before, [1, 3]), [1, 3])
})

test('hash: same text, same number; different text, different number', async () => {
  const { hash } = await load()
  assert.strictEqual(hash('hello'), hash('hello'))
  assert.notStrictEqual(hash('hello'), hash('hellp'))
  assert.strictEqual(hash(''), 5381)
})

test('runsOf: neighboring unread blocks are one run', async () => {
  const { runsOf } = await load()
  assert.deepStrictEqual(runsOf([0, 1, 1, 0, 1, 0, 0, 1, 1, 1]), [
    [1, 2],
    [4, 4],
    [7, 9],
  ])
  assert.deepStrictEqual(runsOf([0, 0]), [])
})

test('readRun: reads one run, the other runs stay unread', async () => {
  const { compare, readRun, runsOf } = await load()
  const read = [1, 2, 3, 4]
  const keys = [1, 9, 8, 2, 3, 7, 4]
  const tracked = { keys, read, ...compare(read, keys) }
  assert.deepStrictEqual(runsOf(tracked.unread), [
    [1, 2],
    [5, 5],
  ])
  const after = readRun(tracked, 1, 2)
  assert.deepStrictEqual(compare(after, keys).unread, [0, 0, 0, 0, 0, 1, 0])
  assert.deepStrictEqual(after, [1, 9, 8, 2, 3, 4])
})

test('readRun: a read block the agent removed stays removed', async () => {
  const { compare, readRun } = await load()
  const read = [1, 2, 3]
  const keys = [1, 3, 9]
  const tracked = { keys, read, ...compare(read, keys) }
  assert.strictEqual(tracked.removed, 1)
  const result = compare(readRun(tracked, 2, 2), keys)
  assert.strictEqual(result.removed, 1)
  assert.deepStrictEqual(result.unread, [0, 0, 0])
})

test('readRun: a block that replaced a read one takes it along, so nothing becomes removed', async () => {
  const { compare, readRun } = await load()
  const read = [1, 2, 3]
  const keys = [1, 9, 3]
  const tracked = { keys, read, ...compare(read, keys) }
  assert.strictEqual(tracked.removed, 0)
  const after = readRun(tracked, 1, 1)
  assert.deepStrictEqual(after, [1, 9, 3])
  assert.strictEqual(compare(after, keys).removed, 0)
})

test('readRun: identical blocks, only the unread copy is read', async () => {
  const { compare, readRun } = await load()
  const read = [5, 6]
  const keys = [5, 6, 5]
  const tracked = { keys, read, ...compare(read, keys) }
  const after = readRun(tracked, 2, 2)
  assert.deepStrictEqual(compare(after, keys).unread, [0, 0, 0])
})
