const test = require('node:test')
const assert = require('node:assert')

const load = () => import('../../src/preview/text-direction.js')

test('English reads left to right', async () => {
  const { detectDirection } = await load()
  assert.strictEqual(detectDirection('Hello, world'), 'ltr')
})

test('Hebrew and Arabic read right to left', async () => {
  const { detectDirection } = await load()
  assert.strictEqual(detectDirection('שלום עולם'), 'rtl')
  assert.strictEqual(detectDirection('مرحبا بالعالم'), 'rtl')
})

test('accented Latin letters count as left to right', async () => {
  const { detectDirection } = await load()
  assert.strictEqual(detectDirection('café über'), 'ltr')
})

test('Hebrew with English names stays right to left', async () => {
  const { detectDirection } = await load()
  assert.strictEqual(detectDirection('הפקודה git push שולחת את הקוד'), 'rtl')
})

test('a third of the letters in Hebrew is enough, less is not', async () => {
  const { detectDirection } = await load()
  assert.strictEqual(detectDirection('אב cdef'), 'rtl') // 2 of 6 letters: 2 * 2 >= 4
  assert.strictEqual(detectDirection('א bcdef'), 'ltr') // 1 of 6 letters
})

test('no letters means no direction', async () => {
  const { detectDirection } = await load()
  assert.strictEqual(detectDirection(''), null)
  assert.strictEqual(detectDirection('123 - ... !?'), null)
})

test('readsRightToLeft: the contents list goes on the right for Hebrew', async () => {
  const { readsRightToLeft } = await load()
  assert.strictEqual(readsRightToLeft('מבוא התקנה שימוש'), true)
  assert.strictEqual(readsRightToLeft('Intro Install Usage'), false)
  assert.strictEqual(readsRightToLeft(''), false)
})
