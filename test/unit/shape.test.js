const test = require('node:test')
const assert = require('node:assert')

const load = () => import('../../src/preview/shape.js')
const column = { left: 100, right: 700 }

test('shapeBox: the edges of the column, 8px out on the bar side and 5px on the other', async () => {
  const { shapeBox } = await load()
  const run = { top: 200, bottom: 300 }
  assert.deepStrictEqual(
    shapeBox({ run, column, rtl: false, up: 4, down: 4 }),
    {
      left: 92,
      top: 196,
      width: 613,
      height: 108,
      side: 'left',
    },
  )
  const rtl = shapeBox({ run, column, rtl: true, up: 4, down: 4 })
  assert.deepStrictEqual([rtl.left, rtl.width, rtl.side], [95, 613, 'right'])
})

test('shapeBox: the edges do not depend on the blocks, only on the column', async () => {
  const { shapeBox } = await load()
  const a = shapeBox({
    run: { top: 0, bottom: 10 },
    column,
    rtl: false,
    up: 0,
    down: 0,
  })
  const b = shapeBox({
    run: { top: 500, bottom: 900 },
    column,
    rtl: false,
    up: 0,
    down: 0,
  })
  assert.deepStrictEqual([a.left, a.width], [b.left, b.width])
})

test('freeReach: up to 4px, never into a neighbor', async () => {
  const { freeReach } = await load()
  assert.strictEqual(freeReach(16), 4)
  assert.strictEqual(freeReach(Infinity), 4, 'nothing next to it')
  assert.strictEqual(freeReach(2), 2)
  assert.strictEqual(freeReach(0), 0, 'a tight list')
  assert.strictEqual(freeReach(-3), 0, 'a neighbor that overlaps')
  assert.strictEqual(
    freeReach(16, 1),
    1,
    'the nearer of the two neighbors counts',
  )
  assert.strictEqual(freeReach(16, null), 4)
})

test('buttonEdge: flush with the end of the shape, where the end is not the side of the bar', async () => {
  const { buttonEdge, shapeBox } = await load()
  const run = { top: 0, bottom: 100 }
  const ltr = shapeBox({ run, column, rtl: false, up: 0, down: 0 })
  const rtl = shapeBox({ run, column, rtl: true, up: 0, down: 0 })
  assert.strictEqual(buttonEdge({ shape: ltr, column, rtl: false }), 705)
  assert.strictEqual(buttonEdge({ shape: rtl, column, rtl: true }), 95)
})

test('buttonEdge: when the last block reads the other way, the button keeps off the bar', async () => {
  const { buttonEdge, shapeBox } = await load()
  const run = { top: 0, bottom: 100 }
  const bar = shapeBox({ run, column, rtl: false, up: 0, down: 0 }) // starts in English: the bar is on the left
  assert.strictEqual(
    buttonEdge({ shape: bar, column, rtl: true }),
    100,
    'from where the column starts, not the shape',
  )
  const right = shapeBox({ run, column, rtl: true, up: 0, down: 0 }) // starts in Hebrew: the bar is on the right
  assert.strictEqual(buttonEdge({ shape: right, column, rtl: false }), 700)
})
