// A simulated preview page: jsdom + markdown-it + the real media/preview.js.
// Updates are applied with morphdom, like VS Code does when the document changes.
const { JSDOM } = require('jsdom');
const MarkdownIt = require('markdown-it');
const morphdom = require('morphdom');
const fs = require('fs');
const path = require('path');

const SCRIPT = fs.readFileSync(path.join(__dirname, '..', 'media', 'preview.js'), 'utf8');
const md = new MarkdownIt({ html: true });
md.core.ruler.push('lines', (state) => { // like VS Code: data-line on top-level blocks
  for (const token of state.tokens) if (token.map && token.level === 0 && token.nesting >= 0) token.attrSet('data-line', String(token.map[0]));
});
const escape = (text) => md.utils.escapeHtml(text).replace(/\n/g, '&#10;');
const settle = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));

// Wait until the page stops changing by itself: no change for `still` ms. If it never stops within `limit` ms,
// fail: that is what a real refresh loop looks like
async function untilQuiet(window, { still = 80, limit = 3000 } = {}) {
  const frame = () => new Promise((resolve) => window.requestAnimationFrame(resolve));
  await frame(); await frame(); // a refresh that was queued for the next frame has run by now
  let last = Date.now();
  const watcher = new window.MutationObserver(() => { last = Date.now(); });
  watcher.observe(window.document.body, { childList: true, subtree: true, characterData: true, attributes: true });
  const start = Date.now();
  try {
    while (Date.now() - last < still) {
      if (Date.now() - start > limit) throw new Error(`The page was still changing after ${limit} ms: a refresh loop?`);
      await settle(10);
    }
  } finally { watcher.disconnect(); }
}

function html(source, id, by) {
  const config = `<span id="mdp-config" data-theme="paper" data-contents="on" data-track="on" data-direction="on" data-file="t.md" data-id="${id}" data-by="${by}" data-source="${escape(source)}" hidden></span>`;
  return config + md.render(source);
}

class Preview {
  constructor(storage = {}, id = 'file:///t.md') {
    this.id = id;
    this.window = new JSDOM('<!DOCTYPE html><body><div class="markdown-body"></div></body>', { url: 'https://webview.test/', runScripts: 'outside-only', pretendToBeVisual: true }).window;
    for (const [key, value] of Object.entries(storage)) this.window.localStorage.setItem(key, value);
    this.window.matchMedia = () => ({ matches: false, addEventListener() {} });
    this.window.Element.prototype.scrollIntoView = function () {};
    this.window.Range.prototype.getClientRects = () => []; // jsdom has no layout, and no line boxes
    this.started = false;
  }
  get document() { return this.window.document; }
  // The document changed: VS Code morphs the new HTML into the page, then tells the scripts
  async show(source, by = 'other') {
    const old = this.document.querySelector('.markdown-body');
    const next = this.document.createElement('div');
    next.className = 'markdown-body';
    next.innerHTML = html(source, this.id, by);
    if (!this.started) {
      old.replaceWith(next);
      this.window.eval(SCRIPT);
      this.started = true;
    } else {
      globalThis.HTMLElement = this.window.HTMLElement; // morphdom looks for it as a global, like in a browser
      morphdom(old, next, { childrenOnly: true });
      this.window.dispatchEvent(new this.window.CustomEvent('vscode.markdown.updateContent'));
    }
    await untilQuiet(this.window);
    return this;
  }
  get marked() { return [...this.document.querySelectorAll('.mdp-new')].map((node) => node.textContent.replace(/\s+/g, ' ').trim()); }
  get bar() { const pill = this.document.querySelector('.mdp-changes'); return pill.hidden ? '' : pill.querySelector('[role="status"]').textContent; }
  get storage() {
    const out = {}, store = this.window.localStorage;
    for (let i = 0; i < store.length; i++) out[store.key(i)] = store.getItem(store.key(i));
    return out;
  }
  markAsRead() { this.document.querySelector('.mdp-changes [data-act="read-all"]').click(); }
  // The arrows, and the "Mark as read" button that sits on a change
  step(direction) { this.document.querySelector(`.mdp-top [data-step="${direction}"]`).click(); }
  // Every change has its own button, in the order of the changes. The current change has the one marked as current
  get pills() { return [...this.document.querySelectorAll('.mdp-change-pill')].filter((pill) => !pill.hidden); }
  get pill() { return this.pills.find((pill) => pill.dataset.current === 'true') ?? null; }
  markChangeAsRead() { this.pill.querySelector('button').click(); }
  markChange(index) { this.pills[index].querySelector('button').click(); }
  // The top bar button for the change the arrows are on
  get readNext() { return this.document.querySelector('.mdp-changes [data-act="read-next"]'); }
  get joined() { return [...this.document.querySelectorAll('.mdp-join')].map((node) => node.textContent.replace(/\s+/g, ' ').trim()); }
  get current() { return [...this.document.querySelectorAll('.mdp-current')].map((node) => node.textContent.replace(/\s+/g, ' ').trim()); }
  // Close the file and open it again: only localStorage survives
  reopen() { return new Preview(this.storage, this.id); }
  // How many times the page changes by itself in the next while (a refresh loop would never stop)
  async mutations(ms = 250) {
    let count = 0;
    const watcher = new this.window.MutationObserver((list) => { count += list.length; });
    watcher.observe(this.document.body, { childList: true, subtree: true, characterData: true, attributes: true });
    await settle(ms);
    watcher.disconnect();
    return count;
  }
}
module.exports = { Preview, settle };
