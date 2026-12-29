const test = require('node:test')
const assert = require('node:assert')

const load = () => import('../../src/preview/placement.js')

const pill = { width: 100, height: 20 }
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
  edge: 565, // the highlight reaches 5px past the block
  rtl: false,
  nextTop: 290,
  pill,
  view,
}

test('placeMarkButton: at the end of the last line, flush with the end of the highlight', async () => {
  const { placeMarkButton } = await load()
  const spot = placeMarkButton(base)
  assert.strictEqual(spot.where, 'line')
  assert.strictEqual(
    spot.left + pill.width,
    565,
    'its end is the end of the highlight',
  )
  assert.ok(
    spot.top >= 233 && spot.top + pill.height <= 260,
    'inside the last line',
  )
})

test('placeMarkButton: a Hebrew change gets it at the left end', async () => {
  const { placeMarkButton } = await load()
  const spot = placeMarkButton({
    ...base,
    rtl: true,
    edge: 35,
    lastLine: box(233, 260, 200, 560),
  })
  assert.strictEqual(spot.where, 'line')
  assert.strictEqual(spot.left, 35)
})

test('placeMarkButton: a few pixels between the text and the button are enough to stay on the line', async () => {
  const { placeMarkButton } = await load()
  // 105px of room for a 100px button: it fits, so it does not go under the block
  const spot = placeMarkButton({ ...base, lastLine: box(233, 260, 40, 460) })
  assert.strictEqual(spot.where, 'line')
  const tight = placeMarkButton({ ...base, lastLine: box(233, 260, 40, 463) })
  assert.strictEqual(
    tight.where,
    'under',
    'with less than 4px to spare it does not',
  )
})

test('placeMarkButton: a last line with no room: right under the change, touching it', async () => {
  const { placeMarkButton } = await load()
  const spot = placeMarkButton({ ...base, lastLine: box(233, 260, 40, 540) })
  assert.strictEqual(spot.where, 'under')
  assert.strictEqual(
    spot.top,
    260,
    'no space between the change and the button',
  )
  assert.strictEqual(spot.left + pill.width, 565)
})

test('placeMarkButton: the tab hangs from the bottom of the shape, which reaches a little under the block', async () => {
  const { placeMarkButton } = await load()
  const spot = placeMarkButton({
    ...base,
    lastLine: box(233, 260, 40, 540),
    below: 4,
  })
  assert.strictEqual(spot.where, 'under')
  assert.strictEqual(spot.top, 264)
  const tight = placeMarkButton({
    ...base,
    lastLine: box(233, 260, 40, 540),
    nextTop: 280,
    below: 4,
  })
  assert.strictEqual(
    tight.where,
    'over',
    'the shape takes part of the space under the block',
  )
})

test('placeMarkButton: the extra tint under the block does not push the button off its line', async () => {
  const { placeMarkButton } = await load()
  const spot = placeMarkButton({ ...base, nextTop: 262, below: 4 })
  assert.strictEqual(spot.where, 'line')
})

test('placeMarkButton: under the last block of the document, there is always room', async () => {
  const { placeMarkButton } = await load()
  const spot = placeMarkButton({ ...base, lastLine: null, nextTop: null })
  assert.strictEqual(spot.where, 'under')
})

test('placeMarkButton: no room on the line and no space under it: it covers the next block', async () => {
  const { placeMarkButton } = await load()
  const spot = placeMarkButton({
    ...base,
    lastLine: box(233, 260, 40, 540),
    nextTop: 270,
  })
  assert.strictEqual(spot.where, 'over')
  assert.strictEqual(spot.top, 260)
})

test('placeMarkButton: it stays inside the window, also in a narrow one', async () => {
  const { placeMarkButton } = await load()
  const narrow = { width: 150, height: 800 }
  const spot = placeMarkButton({
    ...base,
    view: narrow,
    edge: 145,
    lastLine: null,
    run: box(200, 260, 10, 140),
  })
  assert.ok(spot.left >= 8 && spot.left + pill.width <= narrow.width - 8)
  const rtl = placeMarkButton({
    ...base,
    view: narrow,
    rtl: true,
    edge: 5,
    lastLine: null,
    run: box(200, 260, 10, 140),
  })
  assert.ok(rtl.left >= 8)
})

test('placeMarkButton: a change that goes below the window keeps the button at its end, off screen', async () => {
  const { placeMarkButton } = await load()
  const spot = placeMarkButton({
    ...base,
    run: box(500, 2000),
    lastLine: box(1970, 2000, 40, 300),
    nextTop: 2030,
  })
  assert.strictEqual(
    spot.where,
    'line',
    'on the last line of the change, not stuck to the window',
  )
  assert.ok(
    spot.top >= 1970 && spot.top + pill.height <= 2000,
    'at the end of the change',
  )
  assert.ok(
    spot.top > view.height,
    'below the window: it comes into view when the page scrolls',
  )
  const under = placeMarkButton({
    ...base,
    run: box(500, 2000),
    lastLine: null,
    nextTop: 2030,
  })
  assert.strictEqual(under.top, 2000, 'also when it hangs under the change')
})

test('placeMarkButton: a change that is off screen still gets its place, in page coordinates', async () => {
  const { placeMarkButton } = await load()
  const above = placeMarkButton({
    ...base,
    run: box(-300, -240),
    lastLine: box(-267, -240, 40, 300),
    nextTop: -210,
  })
  assert.strictEqual(above.where, 'line')
  assert.ok(
    above.top < 0,
    'it is just above the window, and scrolls into view with the text',
  )
  const below = placeMarkButton({
    ...base,
    run: box(900, 960),
    lastLine: box(933, 960, 40, 300),
    nextTop: 990,
  })
  assert.strictEqual(
    below.where,
    'line',
    'a change that starts below the window gets its place at its end',
  )
})

// A change that ends in a table row
const table = {
  ...base,
  run: box(200, 260, 40, 400),
  edge: 400,
  lastLine: box(233, 260, 340, 395),
  outside: { edge: 400, top: 230, bottom: 260 },
}

test('placeMarkButton: a table narrower than the window: past its end, on the line of the row', async () => {
  const { placeMarkButton } = await load()
  const spot = placeMarkButton(table)
  assert.strictEqual(spot.where, 'outside')
  assert.strictEqual(spot.left, 404, 'just past the table')
  assert.ok(spot.top >= 230 && spot.top + pill.height <= 260, 'on the row')
})

test('placeMarkButton: a Hebrew table: past its left end', async () => {
  const { placeMarkButton } = await load()
  const spot = placeMarkButton({
    ...table,
    rtl: true,
    edge: 200,
    lastLine: box(233, 260, 205, 260),
    outside: { edge: 200, top: 230, bottom: 260 },
  })
  assert.strictEqual(spot.where, 'outside')
  assert.strictEqual(spot.left + pill.width, 196)
})

test('placeMarkButton: a table as wide as the window: inside the last cell', async () => {
  const { placeMarkButton } = await load()
  const full = {
    ...table,
    run: box(200, 260, 8, 592),
    edge: 592,
    lastLine: box(233, 260, 520, 560),
    outside: { edge: 592, top: 230, bottom: 260 },
  }
  const spot = placeMarkButton({ ...full, lastLine: box(233, 260, 520, 560) })
  assert.notStrictEqual(spot.where, 'outside')
  const roomy = placeMarkButton({ ...full, lastLine: box(233, 260, 300, 400) })
  assert.strictEqual(
    roomy.where,
    'line',
    'inside the cell, at the end of its text',
  )
  assert.strictEqual(roomy.left + pill.width, 592)
  assert.strictEqual(spot.where, 'under', 'a cell with no room: under the row')
})
