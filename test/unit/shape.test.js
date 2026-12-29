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
