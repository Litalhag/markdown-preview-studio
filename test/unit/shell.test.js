const test = require('node:test')
const assert = require('node:assert')

const copied = async (text) => {
  const { shellCommands } = await import('../../src/preview/shell.js')
  return shellCommands(text).join('\n')
}

test('a command on one line, without its output', async () => {
  assert.strictEqual(
    await copied('$ npm install\nadded 12 packages'),
    'npm install',
  )
})

test('lines after a backslash belong to the command', async () => {
  assert.strictEqual(
    await copied('$ docker run \\\n  --name db \\\n  postgres'),
    'docker run \\\n  --name db \\\n  postgres',
  )
})

test('spaces after the backslash still continue the command', async () => {
  assert.strictEqual(
    await copied('$ docker run \\  \n  postgres'),
    'docker run \\  \n  postgres',
  )
})

test('several commands, each with its own continuation lines', async () => {
  const text = [
    '$ docker build \\',
    '  -t app .',
    '$ docker run \\',
    '  --name db \\',
    '  app',
  ].join('\n')
  assert.strictEqual(
    await copied(text),
    'docker build \\\n  -t app .\ndocker run \\\n  --name db \\\n  app',
  )
})

test('output after a continued command is still removed', async () => {
  const text =
    '$ docker run \\\n  --name db \\\n  postgres\nstarted db\nready\n$ docker ps'
  assert.strictEqual(
    await copied(text),
    'docker run \\\n  --name db \\\n  postgres\ndocker ps',
  )
})

test('output between commands is removed', async () => {
  assert.strictEqual(
    await copied('$ ls\na.txt\nb.txt\n$ pwd\n/home'),
    'ls\npwd',
  )
})

test('a line that is not continued is output, even when it looks like a command part', async () => {
  assert.strictEqual(await copied('$ ls\n  --name db'), 'ls')
})

test('"> " lines right after a command continue it', async () => {
  assert.strictEqual(
    await copied('$ echo "one\n> two\n> three"'),
    'echo "one\ntwo\nthree"',
  )
})

test('a heredoc: the lines after "<<EOF" up to "EOF" are part of the command', async () => {
  const text = '$ cat <<EOF\n> hello\n>\n> world\n> EOF\nhello\n\nworld'
  assert.strictEqual(await copied(text), 'cat <<EOF\nhello\n\nworld\nEOF')
})

test('a "> " line after output is output, not a continuation', async () => {
  assert.strictEqual(await copied('$ ls\na.txt\n> not mine'), 'ls')
})

test('a "> " line that is not at the start of the line is not a prompt', async () => {
  assert.strictEqual(await copied('$ ls\n  > indented'), 'ls')
})

test('a block with no prompts has no commands, so it is copied as is', async () => {
  const { shellCommands } = await import('../../src/preview/shell.js')
  assert.deepStrictEqual(shellCommands('npm install\nnpm test'), [])
})

test('indented prompts are commands too', async () => {
  assert.strictEqual(await copied('  $ ls -la'), 'ls -la')
})
