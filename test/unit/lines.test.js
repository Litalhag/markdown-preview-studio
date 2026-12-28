const test = require('node:test')
const assert = require('node:assert')

const load = () => import('../../src/preview/lines.js')

test('trimEnd drops blank lines at the end of a range', async () => {
  const { trimEnd } = await load()
  const lines = ['# A', 'text', '', '', '# B']
  assert.strictEqual(trimEnd(lines, 0, 4), 2)
  assert.strictEqual(trimEnd(lines, 0, 5), 5)
})

test('trimEnd always keeps at least the first line', async () => {
  const { trimEnd } = await load()
  assert.strictEqual(trimEnd(['', '', ''], 0, 3), 1)
  assert.strictEqual(trimEnd(['a'], 0, 1), 1)
})

test('trimEnd treats lines of only spaces as blank', async () => {
  const { trimEnd } = await load()
  assert.strictEqual(trimEnd(['a', 'b', '   ', '\t'], 0, 4), 2)
})

test('firstLineAfter is the nearest later block, or the end of the file', async () => {
  const { firstLineAfter } = await load()
  assert.strictEqual(firstLineAfter(2, [9, 5, 7], 20), 5)
  assert.strictEqual(firstLineAfter(2, [2, 1], 20), 20) // nothing starts after line 2
  assert.strictEqual(firstLineAfter(0, [], 12), 12)
})

test('lineLabel counts from 1, and says "lines" for more than one', async () => {
  const { lineLabel } = await load()
  assert.strictEqual(lineLabel(0, 1), ', line 1')
  assert.strictEqual(lineLabel(4, 5), ', line 5')
  assert.strictEqual(lineLabel(4, 9), ', lines 5-9')
  assert.strictEqual(lineLabel(null, null), '')
})

test('agentMessage quotes the text with its file and lines', async () => {
  const { agentMessage } = await load()
  assert.strictEqual(
    agentMessage('docs/plan.md', 'First\n\nSecond', 2, 5),
    'In docs/plan.md, lines 3-5:\n\n> First\n>\n> Second\n\n',
  )
})

test('agentMessage works without a file name or a place', async () => {
  const { agentMessage } = await load()
  assert.strictEqual(
    agentMessage('', '  just this  ', null, null),
    'In this file:\n\n> just this\n\n',
  )
})
