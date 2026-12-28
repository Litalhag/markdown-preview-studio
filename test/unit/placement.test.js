const test = require('node:test')
const assert = require('node:assert')

const load = () => import('../../src/preview/placement.js')

const pill = { width: 100, height: 24 }
const view = { width: 600, height: 800 }
const box = (top, bottom, left = 40, right = 560) => ({
  top,
  bottom,
  left,
  right,
})
const base = {
  run: box(200, 260),
  lastLine: box(233, 260, 40, 300),
  edge: 560,
  rtl: false,
  nextTop: 290,
  pill,
  view,
  barHeight: 46,
}

test('placeMarkButton: in the gap under the change, at its right edge', async () => {
  const { placeMarkButton } = await load()
  const spot = placeMarkButton(base)
  assert.strictEqual(spot.where, 'gap')
  assert.strictEqual(spot.left, 460)
  assert.ok(
    spot.top >= 260 && spot.top + pill.height <= 290,
    'between the change and the next block',
  )
})

test('placeMarkButton: a Hebrew change gets it at the left edge', async () => {
  const { placeMarkButton } = await load()
  const spot = placeMarkButton({
    ...base,
    rtl: true,
    edge: 40,
    lastLine: box(233, 260, 200, 560),
  })
  assert.strictEqual(spot.where, 'gap')
  assert.strictEqual(spot.left, 40)
})

test('placeMarkButton: it stays inside the window, also in a narrow one', async () => {
  const { placeMarkButton } = await load()
  const narrow = { width: 150, height: 800 }
  const spot = placeMarkButton({
    ...base,
    view: narrow,
    edge: 140,
    run: box(200, 260, 10, 140),
  })
  assert.ok(spot.left >= 8 && spot.left + pill.width <= narrow.width - 8)
  const rtl = placeMarkButton({
    ...base,
    view: narrow,
    rtl: true,
    edge: 10,
    run: box(200, 260, 10, 140),
  })
  assert.ok(rtl.left >= 8)
})

test('placeMarkButton: no gap, but room at the end of the last line: it goes there', async () => {
  const { placeMarkButton } = await load()
  const spot = placeMarkButton({ ...base, nextTop: 262 })
  assert.strictEqual(spot.where, 'line')
  assert.ok(
    spot.top >= 233 && spot.top + pill.height <= 260,
    'inside the last line',
  )
  const rtl = placeMarkButton({
    ...base,
    nextTop: 262,
    rtl: true,
    edge: 40,
    lastLine: box(233, 260, 300, 560),
  })
  assert.strictEqual(rtl.where, 'line')
})

test('placeMarkButton: no gap and no room on the last line: it covers the first line of the next block', async () => {
  const { placeMarkButton } = await load()
  const spot = placeMarkButton({
    ...base,
    nextTop: 262,
    lastLine: box(233, 260, 40, 540),
  })
  assert.strictEqual(spot.where, 'over')
  assert.strictEqual(spot.top, 262)
})

test('placeMarkButton: the last block of the document has all the room it needs below', async () => {
  const { placeMarkButton } = await load()
  assert.strictEqual(placeMarkButton({ ...base, nextTop: null }).where, 'gap')
})

test('placeMarkButton: a change that goes below the window keeps the button at the bottom of it', async () => {
  const { placeMarkButton } = await load()
  const spot = placeMarkButton({
    ...base,
    run: box(500, 2000),
    lastLine: box(1970, 2000, 40, 300),
    nextTop: 2030,
  })
  assert.strictEqual(spot.where, 'stuck')
  assert.strictEqual(spot.top, 800 - 24 - 8)
})

test('placeMarkButton: it never goes under the top bar, and is null when the change is off screen', async () => {
  const { placeMarkButton } = await load()
  const spot = placeMarkButton({
    ...base,
    run: box(-300, 50),
    lastLine: box(20, 50, 40, 300),
    nextTop: 51,
  })
  assert.ok(spot.top >= 46 + 8)
  assert.strictEqual(
    placeMarkButton({ ...base, run: box(-300, 30) }),
    null,
    'above the top bar',
  )
  assert.strictEqual(
    placeMarkButton({ ...base, run: box(900, 960) }),
    null,
    'below the window',
  )
})
