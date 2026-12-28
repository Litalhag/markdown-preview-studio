const test = require('node:test')
const assert = require('node:assert')

const load = () => import('../../src/preview/tokens.js')

test('estimateTokens: about a quarter of the characters in English', async () => {
  const { estimateTokens } = await load()
  assert.strictEqual(estimateTokens(''), 0)
  assert.strictEqual(estimateTokens('a'.repeat(400)), 100)
})

test('estimateTokens: other scripts cost more per character', async () => {
  const { estimateTokens } = await load()
  assert.strictEqual(estimateTokens('א'.repeat(400)), 200)
})

test('shortCount shortens thousands', async () => {
  const { shortCount } = await load()
  assert.strictEqual(shortCount(0), '0')
  assert.strictEqual(shortCount(999), '999')
  assert.strictEqual(shortCount(1000), '1k')
  assert.strictEqual(shortCount(1234), '1.2k')
  assert.strictEqual(shortCount(15000), '15k')
})
