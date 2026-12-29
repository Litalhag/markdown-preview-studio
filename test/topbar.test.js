// The top bar: structure and texts. Layout (widths, themes) can't be tested without a real browser.
const test = require('node:test');
const assert = require('node:assert');
const { Preview } = require('./harness');

test('one bar holds the changes and the buttons; no changes hides only the changes side', async () => {
  const p = await new Preview().show('# Title\n\n## Part\n\nB\n');
  const bar = p.document.querySelector('.mdp-top');
  assert.ok(bar.querySelector('.mdp-changes') && bar.querySelector('.mdp-tools'));
  assert.strictEqual(bar.querySelector('.mdp-changes').hidden, true);
  assert.ok(!bar.querySelector('.mdp-tools').hidden);
});

test('only removed: "1 removed", and no arrows to step through', async () => {
  const p = await new Preview().show('# Title\n\nB\n\nC\n');
  await p.show('# Title\n\nB\n');
  assert.strictEqual(p.bar, '1 removed');
  for (const arrow of p.document.querySelectorAll('.mdp-top [data-step]')) assert.strictEqual(arrow.style.display, 'none');
});

test('changed and removed together, with the full text for tooltip and screen readers', async () => {
  const p = await new Preview().show('# Title\n\nB\n\nC\n\nD\n');
  await p.show('# Title\n\nB changed\n');
  assert.strictEqual(p.bar, '1 changed, 2 removed');
  const status = p.document.querySelector('.mdp-status');
  assert.strictEqual(status.getAttribute('aria-label'), '1 new or changed, 2 removed');
  assert.strictEqual(status.title, '1 new or changed, 2 removed');
  const read = p.document.querySelector('.mdp-top [data-act="read-all"]');
  assert.strictEqual(read.title, 'Mark all as read');
  assert.strictEqual(read.getAttribute('aria-label'), 'Mark all as read');
  const button = p.pills[0].querySelector('button');
  assert.strictEqual(button.title, 'Mark this change as read');
  assert.strictEqual(button.getAttribute('aria-label'), 'Mark this change as read');
});

test('a Hebrew document swaps the sides, with or without headings', async () => {
  const headed = await new Preview().show('# כותרת\n\nפסקה בעברית.\n');
  assert.strictEqual(headed.document.body.dataset.mdpSide, 'right');
  const plain = await new Preview().show('פסקה בעברית בלי כותרת.\n');
  assert.strictEqual(plain.document.body.dataset.mdpSide, 'right');
  const english = await new Preview().show('Just a paragraph.\n');
  assert.strictEqual(english.document.body.dataset.mdpSide, 'left');
});

test('the arrows highlight one change at a time, through live updates, until it is read', async () => {
  const doc = (...blocks) => '# Title\n\n' + blocks.join('\n\n') + '\n';
  const p = await new Preview().show(doc('A', 'B', 'C', 'D', 'E'));
  await p.show(doc('A new', 'B', 'C new', 'D', 'E new'));
  const current = () => [...p.document.querySelectorAll('.mdp-current')].map((node) => node.textContent);
  const press = (step) => p.document.querySelector(`.mdp-top [data-step="${step}"]`).click();
  assert.deepStrictEqual(current(), [], 'nothing before the first click');
  press(1);
  assert.deepStrictEqual(current(), ['A new']);
  press(1);
  assert.deepStrictEqual(current(), ['C new']);
  press(-1);
  assert.deepStrictEqual(current(), ['A new']);
  press(1);
  // the agent adds a block above: the highlight stays on the same block
  await p.show(doc('Zero', 'A new', 'B', 'C new', 'D', 'E new'));
  assert.deepStrictEqual(current(), ['C new']);
  press(1);
  assert.deepStrictEqual(current(), ['E new'], 'and the arrows continue from it');
  // the block goes back to what was read: no longer a change
  await p.show(doc('Zero', 'A new', 'B', 'C new', 'D', 'E'));
  assert.deepStrictEqual(current(), []);
  press(1);
  assert.deepStrictEqual(current(), ['Zero', 'A new'], 'neighboring changes are one stop, highlighted together');
  p.markAsRead();
  assert.deepStrictEqual(current(), []);
});
