const test = require('node:test');
const assert = require('node:assert');
const { Preview } = require('./harness');

// ---------- Text directly inside raw HTML ----------
const wrapped = (first) => `<div dir="rtl">\n${first}\n\n# Title\n\nParagraph one.\n\nParagraph two.\n\n</div>\n`;

test('loose text in a <div> is marked once, not the whole wrapper', async () => {
  const p = await new Preview().show(wrapped('First sentence.'));
  assert.deepStrictEqual(p.marked, [], 'first open: nothing is news');
  await p.show(wrapped('New sentence.\nFirst sentence.'));
  assert.ok(p.marked.some((text) => text.includes('New sentence')), 'the new text is marked: ' + JSON.stringify(p.marked));
  assert.ok(!p.marked.some((text) => text.includes('Paragraph one')), 'the wrapper is not marked: ' + JSON.stringify(p.marked));
  assert.strictEqual(p.bar, '1 changed');
});

test('loose text changed by the agent shows the bar and survives closing the file', async () => {
  const p = await new Preview().show(wrapped('First sentence.'));
  await p.show(wrapped('First sentence.\nNew sentence.'));
  assert.strictEqual(p.bar, '1 changed');
  const again = await p.reopen().show(wrapped('First sentence.\nNew sentence.'));
  assert.strictEqual(again.bar, '1 changed');
});

test('loose text: two updates in a row, no refresh loop, no double wrapping', async () => {
  const p = await new Preview().show(wrapped('First sentence.'));
  await p.show(wrapped('First sentence.\nSecond.'));
  await p.show(wrapped('First sentence.\nSecond.\nThird.'));
  assert.strictEqual(p.bar, '1 changed');
  assert.strictEqual(p.document.querySelectorAll('.mdp-loose').length, 1, 'one span per run');
  assert.strictEqual(p.document.querySelectorAll('.mdp-loose .mdp-loose').length, 0, 'never nested');
  assert.ok(p.marked[0].includes('Third.'));
  assert.strictEqual(await p.mutations(), 0, 'the page is quiet after the last update');
});

test('loose text: inline tags join the run, blocks split it', async () => {
  const source = (extra) => `<div>\nHello <b>bold</b> text${extra}\n\n# Title\n\nPara.\n\n</div>\n`;
  const p = await new Preview().show(source(''));
  await p.show(source(' and more'));
  assert.deepStrictEqual(p.marked, ['Hello bold text and more']);
  assert.strictEqual(p.document.querySelectorAll('.mdp-loose').length, 1);
});

test('loose text: our buttons, code blocks, scripts and styles are not tracked', async () => {
  const source = (extra) => `<div>\n<style>.x { color: red; }${extra}</style>\n<script>var a = 1${extra}</script>\n\n# Title\n\n\`\`\`js\nconst a = 1;\n\`\`\`\n\n</div>\n`;
  const p = await new Preview().show(source(''));
  await p.show(source('1'));
  assert.deepStrictEqual(p.marked, [], 'script/style content is not text');
  for (const span of p.document.querySelectorAll('.mdp-loose')) assert.ok(!span.querySelector('.mdp-bar, .mdp-section, button'), 'no buttons inside');
  assert.strictEqual(p.document.querySelectorAll('.mdp-loose').length, 0);
});

test('loose text: a list item and a table cell inside a <div> are counted once', async () => {
  const source = (extra) => `<div>\n\n- item${extra}\n\n| a | b |\n| - | - |\n| c | d${extra} |\n\n</div>\n`;
  const p = await new Preview().show(source(''));
  await p.show(source(' two'));
  assert.deepStrictEqual(p.marked.sort(), ['c d two', 'item two']);
  assert.strictEqual(p.document.querySelectorAll('.mdp-loose').length, 0, 'tracked blocks are not wrapped again');
});

// ---------- Compare with what was read, not with the last render ----------
test('after two quick edits only A is marked, B (already read) is not', async () => {
  const p = await new Preview().show('# Title\n\nB\n');
  await p.show('# Title\n\nA\nB\n');
  assert.deepStrictEqual(p.marked, ['A B']);
  await p.show('# Title\n\nA\n\nB\n');
  assert.deepStrictEqual(p.marked, ['A']);
  assert.strictEqual(p.bar, '1 changed', 'nothing is "removed"');
});

test('delete a block, then put it back: nothing marked, nothing removed', async () => {
  const p = await new Preview().show('# Title\n\nB\n\nC\n');
  await p.show('# Title\n\nB\n');
  assert.strictEqual(p.bar, '1 removed');
  await p.show('# Title\n\nB\n\nC\n');
  assert.deepStrictEqual(p.marked, []);
  assert.strictEqual(p.bar, '');
});

test('the result survives closing and reopening the file', async () => {
  const p = await new Preview().show('# Title\n\nB\n');
  await p.show('# Title\n\nA\nB\n');
  await p.show('# Title\n\nA\n\nB\n');
  const again = await p.reopen().show('# Title\n\nA\n\nB\n');
  assert.deepStrictEqual(again.marked, ['A']);
  assert.strictEqual(again.bar, '1 changed');
});

test('a block the agent only moved is not new and not removed', async () => {
  const p = await new Preview().show('# Title\n\nP\n\nQ\n\nR\n');
  await p.show('# Title\n\nR\n\nP\n\nQ\n');
  assert.deepStrictEqual(p.marked, []);
  assert.strictEqual(p.bar, '', 'no "removed" either');
  const again = await p.reopen().show('# Title\n\nR\n\nP\n\nQ\n');
  assert.strictEqual(again.bar, '');
});

test('moved and changed together: only the changed one is marked', async () => {
  const p = await new Preview().show('# Title\n\nP\n\nQ\n\nR\n');
  await p.show('# Title\n\nR\n\nP\n\nQ changed\n');
  assert.deepStrictEqual(p.marked, ['Q changed']);
  assert.strictEqual(p.bar, '1 changed', 'Q turned into Q changed: a rewrite, not a removal');
});

test('I read one copy, the agent adds an identical second one: the second is new', async () => {
  const p = await new Preview().show('# Title\n\nSame\n\nOther\n');
  await p.show('# Title\n\nSame\n\nOther\n\nSame\n');
  assert.deepStrictEqual(p.marked, ['Same']);
  assert.strictEqual(p.bar, '1 changed');
  const again = await p.reopen().show('# Title\n\nSame\n\nOther\n\nSame\n');
  assert.deepStrictEqual(again.marked, ['Same']);
});

test('I read two copies and the agent moves one: nothing is new', async () => {
  const p = await new Preview().show('# Title\n\nSame\n\nOther\n\nSame\n');
  await p.show('# Title\n\nSame\n\nSame\n\nOther\n');
  assert.deepStrictEqual(p.marked, []);
  assert.strictEqual(p.bar, '');
});

// ---------- My own typing, Mark as read, saved state ----------
test('my own typing is read, the agent edits around it stay marked', async () => {
  const p = await new Preview().show('# Title\n\nB\n');
  await p.show('# Title\n\nB\n\nAgent one\n');
  await p.show('# Title\n\nMine\n\nB\n\nAgent one\n', 'you');
  assert.deepStrictEqual(p.marked, ['Agent one'], 'typing is not marked, the earlier agent text still is');
  await p.show('# Title\n\nMine\n\nB\n\nAgent one\n\nAgent two\n');
  assert.deepStrictEqual(p.marked, ['Agent one', 'Agent two']);
  const again = await p.reopen().show('# Title\n\nMine\n\nB\n\nAgent one\n\nAgent two\n');
  assert.deepStrictEqual(again.marked, ['Agent one', 'Agent two']);
});

test('I rewrite a block of mine, then the agent changes it again', async () => {
  const p = await new Preview().show('# Title\n\nB\n');
  await p.show('# Title\n\nB\n\nMine\n', 'you');
  await p.show('# Title\n\nB\n\nMine edited\n', 'you');
  assert.deepStrictEqual(p.marked, []);
  await p.show('# Title\n\nB\n\nMine edited by agent\n');
  assert.deepStrictEqual(p.marked, ['Mine edited by agent']);
});

test('I delete a block myself: not removed. The agent deletes one: counted', async () => {
  const p = await new Preview().show('# Title\n\nB\n\nC\n\nD\n');
  await p.show('# Title\n\nB\n\nD\n', 'you');
  assert.strictEqual(p.bar, '');
  await p.show('# Title\n\nB\n');
  assert.strictEqual(p.bar, '1 removed');
  await p.show('# Title\n\nB\n\nMine\n', 'you');
  assert.strictEqual(p.bar, '1 removed', 'typing does not clear what the agent removed');
});

test('Mark as read clears everything, and stays cleared after reopening', async () => {
  const p = await new Preview().show('# Title\n\nB\n\nC\n');
  await p.show('# Title\n\nB\n\nNew\n');
  assert.strictEqual(p.bar, '1 changed');
  p.markAsRead();
  assert.deepStrictEqual(p.marked, []);
  assert.strictEqual(p.bar, '');
  const again = await p.reopen().show('# Title\n\nB\n\nNew\n');
  assert.strictEqual(again.bar, '');
});

test('edited while the file was closed: marked on reopen', async () => {
  const p = await new Preview().show('# Title\n\nB\n');
  const again = await p.reopen().show('# Title\n\nB\n\nWritten while closed\n');
  assert.deepStrictEqual(again.marked, ['Written while closed']);
});

test('state saved by version 1.0.0 is understood: what was unread stays unread', async () => {
  // Same document, first as 1.0.0 saw it, with one block still unread
  const first = await new Preview().show('# Title\n\nB\n\nC\n');
  const key = `mdp-read-${first.id}`;
  const keys = JSON.parse(first.storage[key]).keys;
  const old = { [key]: JSON.stringify({ keys, unread: [0, 0, 1], removed: 1 }) };
  const p = await new Preview(old).show('# Title\n\nB\n\nC\n');
  assert.deepStrictEqual(p.marked, ['C'], 'C was unread in 1.0.0 and still is');
  assert.ok(JSON.parse(p.storage[key]).read, 'saved again in the new format');
});

// ---------- "removed": a rewrite is only a new block in the same place as the old one ----------
// Six sections with two paragraphs each, like the manual test
const plan = (edit = (parts) => parts) => {
  const parts = Array.from({ length: 6 }, (_, i) => [`## Part ${i + 1}`, `Paragraph ${i + 1}.`, `Another paragraph in part ${i + 1}.`]);
  return '# Plan\n\n' + edit(parts).flat().join('\n\n') + '\n';
};
const afterReading = async (next, first = plan()) => (await new Preview().show(first)).show(next);

test('removed: the agent adds a line at the end and deletes a paragraph in Part 2', async () => {
  const p = await afterReading(plan((parts) => { parts[1].splice(2, 1); parts[5].push('A line from the agent.'); return parts; }));
  assert.strictEqual(p.bar, '1 changed, 1 removed');
});

test('removed: an addition in an early section and a deletion in a later one', async () => {
  const p = await afterReading(plan((parts) => { parts[0].push('New here.'); parts[4].splice(2, 1); return parts; }));
  assert.strictEqual(p.bar, '1 changed, 1 removed');
});

test('removed: a rewrite in place is one change, nothing removed', async () => {
  const p = await afterReading(plan((parts) => { parts[2][1] = 'Paragraph 3, rewritten.'; return parts; }));
  assert.strictEqual(p.bar, '1 changed');
});

test('removed: two deletions and one addition in the same gap', async () => {
  const p = await afterReading(plan((parts) => { parts[2].splice(1, 2, 'One paragraph instead of two.'); return parts; }));
  assert.strictEqual(p.bar, '1 changed, 1 removed');
});

test('removed: still counted when the agent adds elsewhere after I typed', async () => {
  const p = await afterReading('# T\n\nA\n\nC\n', '# T\n\nA\n\nB\n\nC\n');
  assert.strictEqual(p.bar, '1 removed');
  await p.show('# T\n\nA\n\nC\n\nMine\n', 'you');
  assert.strictEqual(p.bar, '1 removed');
  await p.show('# T\n\nA\n\nC\n\nMine\n\nAgent\n');
  assert.strictEqual(p.bar, '1 changed, 1 removed');
});
