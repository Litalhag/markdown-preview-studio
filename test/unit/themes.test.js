// The theme list lives in themes.json. Two places can't read it, so this test makes sure they agree with it.
const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..', '..')
const themes = require(path.join(root, 'themes.json'))
const ids = themes.map((theme) => theme.id)

test('every theme has a name, a description and two colors', () => {
  for (const theme of themes)
    for (const field of ['id', 'name', 'detail', 'page', 'accent'])
      assert.ok(theme[field], `${theme.id}: missing ${field}`)
})

test('theme ids are unique', () => {
  assert.strictEqual(new Set(ids).size, ids.length)
})

test('package.json offers the same themes, in the same order', () => {
  const { contributes } = require(path.join(root, 'package.json'))
  const setting =
    contributes.configuration.properties['markdownPreviewStudio.theme']
  assert.deepStrictEqual(setting.enum, ids)
  assert.strictEqual(setting.enumDescriptions?.length ?? ids.length, ids.length)
})

test('media/themes.css has the colors of every theme', () => {
  const css = fs.readFileSync(path.join(root, 'media', 'themes.css'), 'utf8')
  for (const id of ids)
    assert.ok(
      css.includes(`[data-mdp-theme='${id}']`),
      `${id}: no colors in themes.css`,
    )
})
