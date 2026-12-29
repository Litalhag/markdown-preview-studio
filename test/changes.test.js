const test = require('node:test');
const assert = require('node:assert');
const { Preview, settle } = require('./harness');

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

// ---------- My own typing, Mark all as read, saved state ----------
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

test('Mark all as read clears everything, and stays cleared after reopening', async () => {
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

// ---------- Mark one change as read ----------
// A change is a run of neighboring new blocks: the arrows stop once on it, and the "Mark as read" button reads all of it
const doc = (...blocks) => '# Title\n\n' + blocks.join('\n\n') + '\n';
const threeChanges = async () => {
  const p = await new Preview().show(doc('A', 'B', 'C', 'D', 'E'));
  await p.show(doc('A new', 'B', 'C new', 'D', 'E new'));
  return p;
};

test('the label says "3 changed" until the arrows are used, then "1 of 3"', async () => {
  const p = await threeChanges();
  assert.strictEqual(p.bar, '3 changed');
  assert.strictEqual(p.pills.length, 3, 'every change has its button, all the time');
  assert.strictEqual(p.pill, null, 'none of them is the current one yet');
  assert.strictEqual(p.readNext.style.display, 'none', '"Read, next" waits for the first arrow click');
  p.step(1);
  assert.strictEqual(p.bar, '1 of 3');
  assert.strictEqual(p.pills.length, 3);
  assert.deepStrictEqual(p.pills.map((pill) => pill.dataset.current), ['true', 'false', 'false']);
  p.step(1);
  assert.strictEqual(p.bar, '2 of 3');
  assert.deepStrictEqual(p.pills.map((pill) => pill.dataset.current), ['false', 'true', 'false']);
  p.step(-1);
  p.step(-1);
  assert.strictEqual(p.bar, '3 of 3', 'wraps around');
});

test('the buttons are not in the document, and the top bar has no check button', async () => {
  const p = await threeChanges();
  p.step(1);
  assert.ok(!p.document.querySelector('.markdown-body .mdp-change-pill'), 'they do not move the text');
  assert.ok(p.document.querySelector('#mdp-ui .mdp-change-pill'));
  assert.ok(!p.document.querySelector('.mdp-top [data-act="read-one"], .mdp-counter'));
  assert.ok(p.document.querySelector('.mdp-top [data-act="read-all"]'), 'Mark all as read stays');
  assert.strictEqual(p.pill.textContent.trim(), 'Mark as read');
});

test('mark one read: only that change, the count goes down, the next one becomes current', async () => {
  const p = await threeChanges();
  p.step(1);
  p.step(1); // C new
  p.markChangeAsRead();
  assert.deepStrictEqual(p.marked, ['A new', 'E new']);
  assert.deepStrictEqual(p.current, ['E new'], 'the next unread change is current');
  assert.strictEqual(p.bar, '2 of 2');
  assert.strictEqual(p.pill.hidden, false, 'and the button moved on with it');
});

test('mark one read: after the last change the next one is the first, wrapping around', async () => {
  const p = await threeChanges();
  p.step(-1); // E new
  p.markChangeAsRead();
  assert.deepStrictEqual(p.current, ['A new']);
  assert.strictEqual(p.bar, '1 of 2');
});

test('a run of neighboring changes is one change: one stop, one count, all of it highlighted and read together', async () => {
  const p = await new Preview().show(doc('A', 'B', 'C', 'D'));
  await p.show(doc('A', 'New one', 'New two', 'B', 'C', 'D new'));
  assert.strictEqual(p.bar, '2 changed', 'the two neighboring blocks count once');
  p.step(1);
  assert.deepStrictEqual(p.current, ['New one', 'New two'], 'the whole run is highlighted');
  assert.strictEqual(p.bar, '1 of 2');
  p.step(1);
  assert.deepStrictEqual(p.current, ['D new']);
  p.step(1);
  assert.deepStrictEqual(p.current, ['New one', 'New two'], 'and it is a single stop');
  p.markChangeAsRead();
  assert.deepStrictEqual(p.marked, ['D new']);
  assert.strictEqual(p.bar, '1 of 1');
  assert.deepStrictEqual(p.current, ['D new']);
});

test('the button of a change that is not the current one marks that change, and the next one becomes current', async () => {
  const p = await threeChanges();
  p.markChange(1); // C new, nothing is current
  assert.deepStrictEqual(p.marked, ['A new', 'E new']);
  assert.deepStrictEqual(p.current, ['E new'], 'the next unread one after the one I read');
  assert.strictEqual(p.pills.length, 2);
  p.markChange(0); // A new, while E new is current
  assert.deepStrictEqual(p.marked, ['E new']);
  assert.deepStrictEqual(p.current, ['E new']);
});

test('"Read, next" in the top bar does the same as the button on the current change', async () => {
  const p = await threeChanges();
  p.step(1); // A new
  assert.strictEqual(p.readNext.style.display, '');
  assert.strictEqual(p.readNext.textContent.trim(), 'Read, next');
  assert.strictEqual(p.readNext.title, 'Mark this change as read and go to the next');
  p.readNext.click();
  assert.deepStrictEqual(p.marked, ['C new', 'E new']);
  assert.deepStrictEqual(p.current, ['C new']);
  assert.strictEqual(p.bar, '1 of 2');
  p.readNext.click();
  p.readNext.click();
  assert.strictEqual(p.bar, '');
  assert.strictEqual(p.document.querySelector('.mdp-changes').hidden, true);
  const again = await p.reopen().show(doc('A new', 'B', 'C new', 'D', 'E new'));
  assert.strictEqual(again.readNext.style.display, 'none', 'and it waits again after reopening');
});

test('after reading a change the page only scrolls when the next change is out of sight', async () => {
  const p = await threeChanges();
  let scrolled = 0;
  p.window.Element.prototype.scrollIntoView = function () { scrolled++; };
  p.step(1);
  assert.strictEqual(scrolled, 1, 'the arrows always scroll');
  p.markChangeAsRead(); // C new is next, and it is on screen (jsdom has no layout: everything is in view)
  assert.strictEqual(scrolled, 1);
  const far = [...p.document.querySelectorAll('.mdp-new')].find((node) => node.textContent === 'E new');
  far.getBoundingClientRect = () => ({ top: 5000, bottom: 5030, left: 0, right: 100, width: 100, height: 30 });
  p.markChangeAsRead(); // E new is next, and it is far below
  assert.strictEqual(scrolled, 2);
});

test('mark one read: it is still read after closing and reopening the file', async () => {
  const p = await threeChanges();
  p.step(1);
  p.markChangeAsRead(); // A new
  const again = await p.reopen().show(doc('A new', 'B', 'C new', 'D', 'E new'));
  assert.deepStrictEqual(again.marked, ['C new', 'E new']);
  assert.strictEqual(again.bar, '2 changed');
  assert.strictEqual(again.pills.length, 2, 'a button on each change that is left');
  assert.strictEqual(again.pill, null);
});

test('mark one read, then the agent edits again: the read one stays read, the new edit is marked', async () => {
  const p = await threeChanges();
  p.step(1);
  p.markChangeAsRead(); // A new
  await p.show(doc('A new', 'B', 'C new', 'D', 'E new', 'F from the agent'));
  assert.deepStrictEqual(p.marked, ['C new', 'E new', 'F from the agent']);
  assert.strictEqual(p.bar, '1 of 2', '"E new" and the new block next to it are one change');
  assert.deepStrictEqual(p.current, ['C new'], 'the arrows stay where they were');
  await p.show(doc('Zero', 'A new', 'B', 'C new', 'D', 'E new', 'F from the agent'));
  assert.ok(!p.marked.includes('A new'));
  assert.ok(p.marked.includes('Zero'));
});

test('I mark a change as read, then the agent changes the text inside it: those blocks are unread again', async () => {
  const p = await new Preview().show(doc('A', 'B', 'C'));
  await p.show(doc('A', 'New one', 'New two', 'B', 'C'));
  p.step(1);
  p.markChangeAsRead();
  assert.strictEqual(p.bar, '');
  await p.show(doc('A', 'New one', 'New two edited', 'B', 'C'));
  assert.deepStrictEqual(p.marked, ['New two edited'], 'only the text I did not read');
  assert.strictEqual(p.bar, '1 changed');
  await p.show(doc('A', 'New one rewritten', 'New two edited', 'B', 'C'));
  assert.deepStrictEqual(p.marked, ['New one rewritten', 'New two edited']);
  assert.strictEqual(p.bar, '1 changed', 'neighbors again: one change');
  assert.strictEqual((await p.reopen().show(doc('A', 'New one rewritten', 'New two edited', 'B', 'C'))).bar, '1 changed');
});

test('marking the last change hides the changes side of the bar and the button', async () => {
  const p = await new Preview().show(doc('A', 'B'));
  await p.show(doc('A new', 'B'));
  p.step(1);
  p.markChangeAsRead();
  assert.strictEqual(p.document.querySelector('.mdp-changes').hidden, true);
  assert.strictEqual(p.pills.length, 0);
  assert.deepStrictEqual(p.marked, []);
  assert.deepStrictEqual(p.current, []);
  assert.ok(!p.document.querySelector('.mdp-tools').hidden, 'the buttons side stays');
  assert.strictEqual((await p.reopen().show(doc('A new', 'B'))).bar, '');
});

test('marking the last change keeps "removed" and Mark all as read until they are cleared', async () => {
  const p = await new Preview().show(doc('A', 'B', 'C'));
  await p.show(doc('A new', 'B'));
  assert.strictEqual(p.bar, '1 changed, 1 removed');
  p.step(1);
  assert.strictEqual(p.bar, '1 of 1, 1 removed');
  p.markChangeAsRead();
  assert.strictEqual(p.bar, '1 removed');
  assert.strictEqual(p.pills.length, 0);
  for (const arrow of p.document.querySelectorAll('.mdp-top [data-step]')) assert.strictEqual(arrow.style.display, 'none');
  p.markAsRead();
  assert.strictEqual(p.bar, '');
});

test('marking a rewritten block as read does not turn the block it replaced into "removed"', async () => {
  const edit = (parts) => { parts[2][1] = 'Paragraph 3, rewritten.'; parts[4].splice(2, 1); parts[0].push('Added at the end of part 1.'); return parts; };
  const p = await afterReading(plan(edit));
  assert.strictEqual(p.bar, '2 changed, 1 removed');
  p.step(1); // Added at the end of part 1
  p.markChangeAsRead();
  assert.strictEqual(p.bar, '1 of 1, 1 removed');
  p.markChangeAsRead(); // Paragraph 3, rewritten
  assert.strictEqual(p.bar, '1 removed');
  assert.strictEqual((await p.reopen().show(plan(edit))).bar, '1 removed');
});

test('mark one read works in a Hebrew document', async () => {
  const hebrew = (...blocks) => '# כותרת\n\n' + blocks.join('\n\n') + '\n';
  const p = await new Preview().show(hebrew('א', 'ב', 'ג'));
  await p.show(hebrew('א חדש', 'ב', 'ג חדש'));
  assert.strictEqual(p.document.body.dataset.mdpSide, 'right');
  assert.strictEqual(p.bar, '2 changed');
  p.step(1);
  assert.strictEqual(p.bar, '1 of 2');
  p.markChangeAsRead();
  assert.deepStrictEqual(p.marked, ['ג חדש']);
  assert.strictEqual(p.bar, '1 of 1');
  const again = await p.reopen().show(hebrew('א חדש', 'ב', 'ג חדש'));
  assert.deepStrictEqual(again.marked, ['ג חדש']);
});

test('mark one read: the page stays quiet, no refresh loop', async () => {
  const p = await threeChanges();
  p.step(1);
  p.markChangeAsRead();
  assert.strictEqual(await p.mutations(), 0);
  p.step(1);
  assert.strictEqual(await p.mutations(), 0, 'and so do the buttons and the fill between blocks');
});

// ---------- How the button looks and where it is placed ----------
test('the button of the current change is marked, the others are not', async () => {
  const p = await threeChanges();
  assert.ok(p.pills.every((pill) => pill.dataset.current === 'false'));
  p.step(1);
  p.step(1);
  assert.deepStrictEqual(p.pills.map((pill) => pill.dataset.current), ['false', 'true', 'false']);
});

test('the button is in the page coordinates: it moves with the text, not with the window', async () => {
  const p = await threeChanges();
  assert.ok(['line', 'under', 'over'].includes(p.pills[0].dataset.where));
  assert.strictEqual(p.pills[0].style.position, '', 'never fixed to the window');
});

test('a changed table row: the button is placed for a table, and reading it works', async () => {
  const table = (cell) => `| a | b |\n| - | - |\n| c | ${cell} |\n`;
  const p = await new Preview().show('# Title\n\n' + table('d'));
  await p.show('# Title\n\n' + table('d changed'));
  assert.deepStrictEqual(p.marked, ['c d changed']);
  assert.strictEqual(p.pills.length, 1);
  assert.strictEqual(p.pills[0].dataset.where, 'outside', 'jsdom has no layout, so the table has room on its right');
  p.step(1);
  p.markChangeAsRead();
  assert.strictEqual(p.bar, '');
});

test('a changed code block gets the code background, not the tint', async () => {
  const code = (text) => '# Title\n\nText.\n\n```js\n' + text + '\n```\n';
  const p = await new Preview().show(code('a = 1'));
  await p.show(code('a = 2'));
  assert.strictEqual(p.pills[0].dataset.on, 'code');
});

// ---------- One shape behind each change ----------
// jsdom has no layout: every block is 30px high with `gap`px between neighbors, the column is 100..700,
// and a list item starts 40px further in
const geometry = (page, gap) => page.window.eval(`HTMLElement.prototype.getBoundingClientRect = function () {
  const zero = { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
  if (this.classList.contains('mdp-change-pill')) return { top: 0, bottom: 20, left: 0, right: 100, width: 100, height: 20 };
  if (this.classList.contains('markdown-body')) return { top: 0, bottom: 3000, left: 100, right: 700, width: 600, height: 3000 };
  const n = [...document.querySelectorAll('.markdown-body > :not(#mdp-config), li')].indexOf(this);
  if (n < 0) return zero;
  const top = n * (30 + ${gap}), left = this.tagName === 'LI' ? 140 : 100;
  return { top, bottom: top + 30, left, right: 700, width: 700 - left, height: 30 };
}`);
const boxOf = (shape) => ['top', 'left', 'width', 'height'].map((name) => parseFloat(shape.style[name]));

test('one shape for each change, from its first block to its last, on the edges of the column', async () => {
  const p = await new Preview().show(doc('A', 'B', 'C', 'D'));
  geometry(p, 16);
  await p.show(doc('A', 'New one', 'New two', 'New three', 'B', 'C', 'D new'));
  assert.strictEqual(p.shapes.length, 2, 'a run of three blocks is one shape, the other change is another');
  assert.strictEqual(p.pills.length, 2);
  // blocks are 46px apart: "New one" is the third block (top 92), "New three" the fifth (bottom 214)
  assert.deepStrictEqual(boxOf(p.shapes[0]), [88, 92, 613, 130], '4px above and below, 8px out on the bar side, 5px on the other');
  assert.strictEqual(p.shapes[0].dataset.side, 'left');
  assert.deepStrictEqual(p.document.querySelectorAll('.mdp-new').length, 4, 'the blocks keep their marker, they are not painted');
});

test('a paragraph and a list in one change: one shape, the list does not step in', async () => {
  const mixed = (...parts) => '# Title\n\n' + parts.join('\n\n') + '\n';
  const p = await new Preview().show(mixed('A', '- one\n- two', 'B'));
  geometry(p, 16);
  await p.show(mixed('A', 'New paragraph', '- new one\n- new two', 'B'));
  assert.strictEqual(p.shapes.length, 1);
  const [, left, width] = boxOf(p.shapes[0]);
  assert.strictEqual(left, 92, 'the edge of the column, not the edge of the list item');
  assert.strictEqual(width, 613);
});

test('a tight list: the extra tint does not reach into the items next to the change', async () => {
  const list = (...items) => '# Title\n\n' + items.map((item) => `- ${item}`).join('\n') + '\n';
  const p = await new Preview().show(list('one', 'two', 'three'));
  geometry(p, 0);
  await p.show(list('one', 'two changed', 'three'));
  const [top, , , height] = boxOf(p.shapes[0]);
  assert.deepStrictEqual([top, height], [90, 30], 'exactly the item: nothing above, nothing below');
});

test('the tint reaches only as far as the free space: 2px free means 2px', async () => {
  const p = await new Preview().show(doc('A', 'B'));
  geometry(p, 2);
  await p.show(doc('A', 'New', 'B'));
  const [top, , , height] = boxOf(p.shapes[0]);
  assert.deepStrictEqual([top, height], [2 * 32 - 2, 30 + 4]);
});

test('a Hebrew change has its bar on the right, and the first block decides in a mixed change', async () => {
  const hebrew = (...blocks) => '# כותרת\n\n' + blocks.join('\n\n') + '\n';
  const p = await new Preview().show(hebrew('א', 'ב'));
  geometry(p, 16);
  await p.show(hebrew('א', 'חדש', 'ב'));
  assert.strictEqual(p.shapes[0].dataset.side, 'right');
  const [, left, width] = boxOf(p.shapes[0]);
  assert.deepStrictEqual([left, width], [95, 613], '5px out on the left, 8px on the right');
  const mixed = await new Preview().show(doc('A', 'B'));
  geometry(mixed, 16);
  await mixed.show('# Title\n\nA\n\nEnglish first\n\nעברית אחר כך\n\nB\n');
  assert.strictEqual(mixed.shapes.length, 1);
  assert.strictEqual(mixed.shapes[0].dataset.side, 'left', 'the first block is English');
});

test('the shape of the current change has the current color, and follows the arrows', async () => {
  const p = await threeChanges();
  assert.ok(p.shapes.every((shape) => shape.dataset.current === 'false'));
  p.step(1);
  p.step(1);
  assert.deepStrictEqual(p.shapes.map((shape) => shape.dataset.current), ['false', 'true', 'false']);
});

test('new text makes the shape of its change flash, and only for a moment', async () => {
  const p = await new Preview().show(doc('A', 'B'));
  assert.strictEqual(p.document.querySelectorAll('.mdp-shape.mdp-fresh').length, 0, 'nothing is new when the file opens');
  await p.show(doc('A', 'New', 'B'));
  assert.strictEqual(p.document.querySelectorAll('.mdp-shape.mdp-fresh').length, 1);
  assert.strictEqual(p.document.querySelectorAll('.markdown-body .mdp-fresh').length, 1, 'the block only carries the marker');
  await settle(1700);
  assert.strictEqual(p.document.querySelectorAll('.mdp-fresh').length, 0);
});

test('the tab under the last block joins the corner of the shape; reading the change removes the shape', async () => {
  const p = await new Preview().show(doc('A', 'B'));
  geometry(p, 40); // room for the tab under the change
  await p.show(doc('A', 'New', 'B'));
  assert.strictEqual(p.pills[0].dataset.where, 'under');
  assert.strictEqual(p.shapes[0].dataset.tab, 'right');
  p.markChange(0);
  assert.strictEqual(p.shapes.length, 0);
  assert.strictEqual(p.document.querySelectorAll('.mdp-shape').length, 0);
});

test('a folded change has no shape and no button', async () => {
  const p = await new Preview().show(doc('A', 'B'));
  await p.show(doc('A', 'New', 'B'));
  assert.strictEqual(p.shapes.length, 1);
  p.document.querySelector('.mdp-new').classList.add('mdp-hidden');
  p.window.dispatchEvent(new p.window.Event('resize'));
  assert.strictEqual(p.shapes.length, 0);
  assert.strictEqual(p.pills.length, 0);
});

test('the shapes are in their own layer, not in the document', async () => {
  const p = await threeChanges();
  assert.ok(!p.document.querySelector('.markdown-body .mdp-shape'));
  assert.strictEqual(p.document.querySelectorAll('#mdp-ui .mdp-shapes .mdp-shape').length, 3);
});

test('a change that ends the other way than it starts: the button stays off the bar', async () => {
  const left = async (source) => {
    const p = await new Preview().show(doc('A', 'B'));
    geometry(p, 16);
    await p.show(source);
    return { p, pill: p.pills[0], shape: p.shapes[0] };
  };
  // English first, Hebrew last: the bar is on the left, and the button is at the left end of the Hebrew paragraph
  const mixed = await left('# Title\n\nA\n\nEnglish first\n\nעברית בסוף\n\nB\n');
  assert.strictEqual(mixed.shape.dataset.side, 'left');
  assert.strictEqual(parseFloat(mixed.pill.style.left), 100, 'it starts where the text column starts (the shape starts at 92)');
  // Hebrew first, English last: the bar is on the right, and the button ends where the column ends
  const reverse = await left('# Title\n\nA\n\nעברית קודם\n\nEnglish last\n\nB\n');
  assert.strictEqual(reverse.shape.dataset.side, 'right');
  assert.strictEqual(parseFloat(reverse.pill.style.left) + 100, 700, 'its right end is the end of the column (the shape ends at 708)');
  // Not mixed: flush with the end of the shape, as before
  const english = await left(doc('A', 'English only', 'B'));
  assert.strictEqual(parseFloat(english.pill.style.left) + 100, 705);
  const hebrew = await left('# Title\n\nA\n\nרק עברית\n\nB\n');
  assert.strictEqual(parseFloat(hebrew.pill.style.left), 95);
});
