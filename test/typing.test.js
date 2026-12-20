// Who made the last change: me (typing) or someone else (an agent writing to disk)?
// Runs the real extension.js with a fake `vscode`, and replays the events VS Code sends.
const test = require('node:test');
const assert = require('node:assert');
const Module = require('node:module');
const path = require('node:path');
const MarkdownIt = require('markdown-it');

const EXTENSION = path.join(__dirname, '..', 'extension.js');
const URI = 'file:///work/plan.md';

function setup() {
  const handlers = { change: [], save: [], close: [] };
  const document = { languageId: 'markdown', isDirty: false, getText: () => '', uri: { scheme: 'file', fsPath: '/work/plan.md', toString: () => URI } };
  const window = { activeTextEditor: { document }, showQuickPick() {} };
  const subscribe = (list) => (handler) => { list.push(handler); return { dispose() {} }; };
  const vscode = {
    ConfigurationTarget: { Global: 1 },
    commands: { registerCommand: () => ({ dispose() {} }), executeCommand() {} },
    window,
    workspace: {
      textDocuments: [document],
      asRelativePath: () => 'plan.md',
      getConfiguration: () => ({ get: (key) => ({ theme: 'paper', contents: true, trackChanges: true, autoDirection: true })[key], update() {} }),
      onDidChangeConfiguration: subscribe([]),
      onDidChangeTextDocument: subscribe(handlers.change),
      onDidSaveTextDocument: subscribe(handlers.save),
      onDidCloseTextDocument: subscribe(handlers.close),
    },
  };
  const load = Module._load;
  Module._load = function (request, ...rest) { return request === 'vscode' ? vscode : load.call(this, request, ...rest); };
  try {
    delete require.cache[require.resolve(EXTENSION)];
    var api = require(EXTENSION).activate({ subscriptions: [] });
  } finally { Module._load = load; }
  const md = new MarkdownIt();
  api.extendMarkdownIt(md);
  const at = { start: { line: 1, character: 0 }, end: { line: 1, character: 0 } };
  const send = (isDirty, texts) => {
    document.isDirty = isDirty;
    for (const handler of handlers.change) handler({ document, reason: undefined, contentChanges: texts.map((text) => ({ range: at, text })) });
  };
  return {
    document, window,
    // text arrived and VS Code still says "saved" / the document is unsaved / etc.
    change: (text, { dirty }) => send(dirty, [text]),
    noChange: ({ dirty }) => send(dirty, []),
    // the user saves: the document is clean again
    save() { send(false, []); for (const handler of handlers.save) handler(document); },
    // what the preview is told about the last change
    by() { return md.render('hello', { currentDocument: document.uri }).match(/data-by="(\w+)"/)[1]; },
  };
}

// What the log showed: 1) the text, isDirty=false  2) no changes, isDirty=true
const firstEditAfterSave = (s, text) => { s.change(text, { dirty: false }); s.noChange({ dirty: true }); };

test('first paste after a save is mine', async () => {
  const s = setup();
  firstEditAfterSave(s, 'x'.repeat(80));
  assert.strictEqual(s.by(), 'you');
});

test('first typed letter after a save is mine', async () => {
  const s = setup();
  firstEditAfterSave(s, 'a');
  assert.strictEqual(s.by(), 'you');
});

test('more typing while unsaved stays mine', async () => {
  const s = setup();
  firstEditAfterSave(s, 'a');
  s.change('b', { dirty: true });
  s.change('c', { dirty: true });
  assert.strictEqual(s.by(), 'you');
});

test('typing and saving right away: still mine', async () => {
  const s = setup();
  firstEditAfterSave(s, 'a');
  s.save();
  assert.strictEqual(s.by(), 'you', 'the save must not turn my text into the agent\'s');
});

test('an agent writes to disk while the file is open in the active editor: not mine', async () => {
  const s = setup();
  s.change('agent text', { dirty: false });
  assert.strictEqual(s.by(), 'other');
});

test('an agent writes to disk while another file is active: not mine', async () => {
  const s = setup();
  s.window.activeTextEditor = { document: { uri: { fsPath: '/work/other.md', toString: () => 'file:///work/other.md' } } };
  s.change('agent text', { dirty: false });
  assert.strictEqual(s.by(), 'other');
});

test('an agent writes to disk after I typed and saved: not mine', async () => {
  const s = setup();
  firstEditAfterSave(s, 'my text');
  s.save();
  assert.strictEqual(s.by(), 'you');
  s.change('agent text', { dirty: false });
  assert.strictEqual(s.by(), 'other');
});

test('a save with nothing typed leaves the flag as it is', async () => {
  const s = setup();
  s.change('agent text', { dirty: false });
  s.save();
  assert.strictEqual(s.by(), 'other');
});

test('unsaved edits made in a file that is not the active editor are not mine', async () => {
  const s = setup();
  s.window.activeTextEditor = undefined;
  s.change('written by an extension', { dirty: true });
  assert.strictEqual(s.by(), 'other');
});
