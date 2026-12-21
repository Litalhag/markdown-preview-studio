;(() => {
  // id, name, page color, accent color
  const THEMES = [
    [
      'auto',
      'Auto',
      'var(--vscode-editor-background)',
      'var(--vscode-editor-foreground)',
    ],
    ['paper', 'Paper', '#ffffff', '#2457d6'],
    ['sand', 'Sand', '#f6efe0', '#a04414'],
    ['blossom', 'Blossom', '#fff8fa', '#bd2b68'],
    ['midnight', 'Midnight', '#0f1626', '#78b0ff'],
    ['forest', 'Forest', '#12201b', '#e6bd5c'],
    ['synth', 'Synth', '#1b1330', '#ff7ac6'],
    ['mono', 'Mono', '#ffffff', '#1f1f1f'],
    ['ocean', 'Ocean', '#f3f9fb', '#0a7189'],
    ['dusk', 'Dusk', '#231a20', '#ff9a5c'],
    ['mint', 'Mint', '#f2faf6', '#0d7055'],
    ['contrast', 'High Contrast', '#000000', '#ffd400'],
  ]
  const icon = (paths) =>
    `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`
  const ICONS = {
    copy: icon(
      '<rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5 15a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2"/>',
    ),
    done: icon('<path d="M4 12.5l5 5L20 6.5"/>'),
    contents: icon('<path d="M4 6h16M8 12h12M8 18h12M4 12h.01M4 18h.01"/>'),
    theme: icon(
      '<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor"/>',
    ),
    fold: icon('<path d="M6 9l6 6 6-6"/>'),
    agent: icon(
      '<path d="M21 12a8 8 0 0 1-8 8H4l2-3.2A8 8 0 1 1 21 12z"/><path d="M9 12h7M13 9l3 3-3 3"/>',
    ),
    up: icon('<path d="M6 15l6-6 6 6"/>'),
    down: icon('<path d="M6 9l6 6 6-6"/>'),
  }
  const HEADINGS = 'h1, h2, h3, h4, h5, h6'
  const body = document.body
  const narrow = matchMedia('(max-width: 760px)')
  let narrowOpen = false // in a narrow preview the contents cover the text, so they start closed
  let headings = []
  let units = []
  let state = null // what this file looked like, and which parts are still unread
  let current = null // the change the arrows are on: its place among the blocks

  const root = () => document.querySelector('.markdown-body')
  const all = (selector) => [...(root()?.querySelectorAll(selector) ?? [])]
  const config = () => ({
    theme: 'paper',
    contents: 'on',
    track: 'off',
    direction: 'on',
    file: '',
    id: '',
    by: 'other',
    source: '',
    ...document.getElementById('mdp-config')?.dataset,
  })
  function load(key) {
    try {
      return JSON.parse(localStorage.getItem('mdp-' + key))
    } catch {
      return null
    }
  }
  function save(key, value) {
    try {
      localStorage.setItem('mdp-' + key, JSON.stringify(value))
    } catch {}
  }
  function element(tag, className, content = '') {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (tag === 'button') node.type = 'button'
    node.innerHTML = content
    return node
  }
  function setAttribute(node, name, value) {
    if (node.getAttribute(name) !== value) node.setAttribute(name, value)
  }

  /* ---------- Choices: the setting is the default, a click in the preview overrides it ---------- */
  const memory = {}
  function choice(key, setting) {
    const saved = load(key) ?? memory[key]
    // Once the setting itself changes, it wins again
    return saved && saved.setting === setting ? saved.value : setting
  }
  function choose(key, value) {
    memory[key] = { setting: config()[key], value }
    save(key, memory[key])
    applyChoices()
  }

  /* ---------- Reading the document ---------- */
  // Text of an element without our own buttons, and without nested lists (they count on their own)
  function ownText(node) {
    let text = ''
    for (const child of node.childNodes) {
      if (child.nodeType === 3) text += child.data
      else if (
        child.nodeType === 1 &&
        !/^(UL|OL)$/.test(child.tagName) &&
        !/\bmdp-(bar|check|section)\b/.test(child.getAttribute('class') ?? '')
      )
        text += ownText(child)
    }
    return text
  }
  const textOf = (node) => ownText(node).replace(/\s+/g, ' ').trim()
  const levelOf = (heading) => +heading.tagName[1]
  const lineOf = (node) =>
    node?.dataset.line === undefined ? null : +node.dataset.line
  // First line after this block: where the next block that isn't inside it starts
  function lineAfter(block) {
    const start = lineOf(block)
    const lines = all('[data-line]')
      .filter(
        (node) =>
          !block.contains(node) &&
          block.compareDocumentPosition(node) &
            Node.DOCUMENT_POSITION_FOLLOWING,
      )
      .map(lineOf)
      .filter((line) => line > start)
    return lines.length ? Math.min(...lines) : sourceLines().length
  }
  const sourceLines = () => config().source.split('\n')
  // Markdown lines [from, to), without blank lines at the end
  function trimEnd(from, to) {
    const lines = sourceLines()
    while (to > from + 1 && !lines[to - 1]?.trim()) to--
    return to
  }
  function sectionEnd(heading) {
    const next = headings
      .slice(headings.indexOf(heading) + 1)
      .find((item) => levelOf(item) <= levelOf(heading))
    return trimEnd(lineOf(heading), lineOf(next) ?? sourceLines().length)
  }

  /* ---------- Copy ---------- */
  async function copy(text, button, label) {
    await navigator.clipboard.writeText(text)
    button.classList.add('mdp-copied')
    const before = (button.mdpIdle ??= button.innerHTML)
    if (label !== undefined) button.innerHTML = ICONS.done + label
    clearTimeout(button.mdpTimer)
    button.mdpTimer = setTimeout(() => {
      button.classList.remove('mdp-copied')
      if (label !== undefined) button.innerHTML = before
    }, 1400)
  }
  function blockText(code) {
    // No trailing newline, so pasting in a terminal doesn't run the last command
    const text = code.textContent.replace(/\n+$/, '')
    const shell = /language-(bash|sh|shell|zsh|console|shellsession)\b/.test(
      code.className,
    )
    const commands = text.split('\n').filter((line) => /^\s*\$ /.test(line))
    // "$ npm install" → "npm install", leaving out any printed output
    return shell && commands.length
      ? commands.map((line) => line.replace(/^\s*\$ /, '')).join('\n')
      : text
  }
  // from and to are 0-based, to is exclusive
  function forAgent(text, from, to) {
    const { file } = config()
    const lines =
      from === null
        ? ''
        : to - from > 1
          ? `, lines ${from + 1}-${to}`
          : `, line ${from + 1}`
    const quote = text
      .trim()
      .split('\n')
      .map((line) => `> ${line}`.trimEnd())
      .join('\n')
    return `In ${file || 'this file'}${lines}:\n\n${quote}\n\n`
  }
  function linesOfSelection(range) {
    const blockOf = (node) =>
      (node.nodeType === 1 ? node : node.parentElement)?.closest('[data-line]')
    const inCode = (block, node, offset) => {
      const before = document.createRange()
      before.setStart(block, 0)
      before.setEnd(node, offset)
      return lineOf(block) + 1 + before.toString().split('\n').length - 1 // +1 for the ``` line
    }
    // Selecting whole paragraphs ends at the very start of the next one: step back to the last selected text
    let { endContainer, endOffset } = range
    if (endOffset === 0 || endContainer.nodeType === 1) {
      const walker = document.createTreeWalker(
        range.commonAncestorContainer,
        NodeFilter.SHOW_TEXT,
      )
      let last = null
      while (walker.nextNode()) {
        const node = walker.currentNode
        if (
          !range.intersectsNode(node) ||
          !node.data.trim() ||
          node.parentElement.closest('.mdp-bar, .mdp-section')
        )
          continue
        if (node === endContainer && endOffset === 0) continue
        const start = document.createRange()
        start.setStart(node, 0)
        if (range.compareBoundaryPoints(Range.START_TO_END, start) > 0)
          last = node
      }
      if (last) {
        endContainer = last
        endOffset = last.data.length
      }
    }
    const first = blockOf(range.startContainer),
      last = blockOf(endContainer)
    if (!first || !last) return [null, null]
    const fenced = (block) =>
      block.matches('pre > code') &&
      /^\s*(```|~~~)/.test(sourceLines()[lineOf(block)] ?? '')
    const from = fenced(first)
      ? inCode(first, range.startContainer, range.startOffset)
      : lineOf(first)
    let to
    if (fenced(last)) {
      const rest =
        endContainer.nodeType === 3 &&
        endContainer.data.slice(0, endOffset).endsWith('\n')
          ? 0
          : 1
      to = inCode(last, endContainer, endOffset) + rest
    } else to = trimEnd(lineOf(last), lineAfter(last))
    return [from, Math.max(to, from + 1)]
  }

  /* ---------- Small additions inside the document ---------- */
  function setDirections() {
    if (config().direction !== 'on') return
    const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/g
    const prose = (node) =>
      [...node.childNodes]
        .map((child) =>
          child.nodeType === 3
            ? child.data
            : child.nodeType !== 1 ||
                /^(CODE|PRE|UL|OL)$/.test(child.tagName) ||
                child.closest('.mdp-section, .mdp-check')
              ? ''
              : prose(child),
        )
        .join(' ')
    const direction = (text) => {
      const rtl = text.match(RTL)?.length ?? 0,
        ltr = text.match(/[a-z\u00c0-\u024f]/gi)?.length ?? 0
      // Hebrew tech writing is full of English names, so a third of the letters is enough
      return rtl + ltr === 0 ? null : rtl * 2 >= ltr ? 'rtl' : 'ltr'
    }
    const main =
      direction(all(`p, li, ${HEADINGS}`).map(prose).join(' ')) ?? 'ltr'
    for (const node of all(`p, li, ul, ol, blockquote, table, ${HEADINGS}`)) {
      // dir="auto" comes from VS Code. Anything else was written by the author, so it stays
      if (
        node.hasAttribute('dir') &&
        node.dir !== 'auto' &&
        !node.hasAttribute('data-mdp-dir')
      )
        continue
      const wrapper = node.parentElement.closest('[dir="rtl"], [dir="ltr"]')
      if (wrapper && !wrapper.hasAttribute('data-mdp-dir')) {
        setAttribute(node, 'dir', wrapper.dir)
        setAttribute(node, 'data-mdp-dir', '')
        continue
      }
      const text = /^(UL|OL|TABLE|BLOCKQUOTE)$/.test(node.tagName)
        ? node.textContent
        : prose(node)
      const list =
        node.tagName === 'LI' ? node.parentElement.getAttribute('dir') : null
      setAttribute(node, 'data-mdp-dir', '')
      setAttribute(node, 'dir', direction(text) ?? list ?? main)
    }
  }
  function decorateTasks() {
    for (const item of all('li')) {
      const holder =
        item.firstElementChild?.tagName === 'P' && !item.firstChild.data?.trim()
          ? item.firstElementChild
          : item
      const first = holder.firstChild
      const match =
        first?.nodeType === 3 && first.data.match(/^\s*\[([ xX])\]\s+/)
      if (match) {
        first.data = first.data.slice(match[0].length)
        const check = element('span', 'mdp-check', ICONS.done)
        check.setAttribute('role', 'img')
        check.setAttribute('aria-label', match[1] === ' ' ? 'To do' : 'Done')
        check.toggleAttribute('data-done', match[1] !== ' ')
        first.before(check)
      }
      if (
        holder.firstChild?.className === 'mdp-check' &&
        !item.classList.contains('mdp-task')
      )
        item.classList.add('mdp-task')
    }
  }
  // Our own check, or a checkbox that another extension rendered. null when it isn't a task
  function taskState(item) {
    const check = [
      ...item.querySelectorAll('.mdp-check, input[type="checkbox"]'),
    ].find((node) => node.closest('li') === item)
    return check
      ? check.matches('input')
        ? check.checked
        : check.hasAttribute('data-done')
      : null
  }
  function decorateBlocks() {
    for (const code of all('pre > code')) {
      const pre = code.parentElement
      if (!pre.classList.contains('mdp-block')) pre.classList.add('mdp-block')
      if (pre.querySelector('.mdp-bar')) continue
      const bar = element('div', 'mdp-bar')
      const language = element('span')
      language.textContent =
        code.className.match(/language-([\w+#-]+)/)?.[1] ?? 'text'
      const button = element(
        'button',
        'mdp-copy',
        ICONS.copy + '<span>Copy</span>',
      )
      button.addEventListener('click', (event) => {
        event.stopPropagation()
        copy(
          blockText(pre.querySelector('code')),
          button,
          '<span>Copied</span>',
        )
      })
      bar.append(language, button)
      pre.append(bar)
    }
    for (const code of all(':not(pre) > code:not([title])'))
      code.title = 'Click to copy'
  }
  function decorateHeadings() {
    for (const heading of headings) {
      if (heading.querySelector(':scope > .mdp-section')) continue
      const tools = element(
        'span',
        'mdp-section',
        `<button type="button" data-act="fold" title="Fold section" aria-label="Fold section">${ICONS.fold}</button>` +
          (lineOf(heading) === null
            ? ''
            : `<button type="button" data-act="copy" title="Copy section as Markdown" aria-label="Copy section as Markdown">${ICONS.copy}</button>` +
              `<button type="button" data-act="agent" title="Copy section for your agent" aria-label="Copy section for your agent">${ICONS.agent}</button>`),
      )
      tools.addEventListener('click', (event) => {
        event.stopPropagation()
        const button = event.target.closest('button')
        if (!button) return
        if (button.dataset.act === 'fold')
          return fold(heading, !folded.has(foldKey(heading)))
        const from = lineOf(heading),
          to = sectionEnd(heading)
        const markdown = sourceLines().slice(from, to).join('\n')
        copy(
          button.dataset.act === 'copy'
            ? markdown
            : forAgent(markdown, from, to),
          button,
          '',
        )
      })
      heading.append(tools)
    }
  }
  document.addEventListener('click', (event) => {
    const code = event.target.closest?.('.markdown-body :not(pre) > code')
    // Leave links and text selection alone
    if (code && !code.closest('a') && !String(getSelection()))
      copy(code.textContent, code)
  })

  /* ---------- Folding ---------- */
  const folded = new Set()
  const foldKey = (heading) => levelOf(heading) + textOf(heading)
  function fold(heading, close) {
    folded[close ? 'add' : 'delete'](foldKey(heading))
    applyFolds()
    onScroll()
  }
  function applyFolds() {
    const hidden = new Set()
    for (const heading of headings) {
      const closed = folded.has(foldKey(heading))
      if (heading.classList.contains('mdp-folded') !== closed)
        heading.classList.toggle('mdp-folded', closed)
      const button = heading.querySelector(
        ':scope > .mdp-section [data-act="fold"]',
      )
      if (button) setAttribute(button, 'aria-expanded', String(!closed))
      if (!closed) continue
      for (
        let next = heading.nextElementSibling;
        next;
        next = next.nextElementSibling
      ) {
        if (next.matches(HEADINGS) && levelOf(next) <= levelOf(heading)) break
        hidden.add(next)
      }
    }
    for (const node of all('.mdp-hidden'))
      if (!hidden.has(node)) node.classList.remove('mdp-hidden')
    for (const node of hidden)
      if (!node.classList.contains('mdp-hidden'))
        node.classList.add('mdp-hidden')
  }
  function reveal(target, block = 'start') {
    if (target.closest('.mdp-hidden')) {
      // Open the sections around it
      let level = target.matches(HEADINGS) ? levelOf(target) : 7
      for (const heading of [...headings].reverse()) {
        if (
          heading.compareDocumentPosition(target) &
            Node.DOCUMENT_POSITION_FOLLOWING &&
          levelOf(heading) < level
        ) {
          level = levelOf(heading)
          folded.delete(foldKey(heading))
        }
      }
      applyFolds()
    }
    target.scrollIntoView({ block })
  }

  /* ---------- What changed since you last read the file ---------- */
  function hash(text) {
    let value = 5381
    for (let i = 0; i < text.length; i++)
      value = ((value * 33) ^ text.charCodeAt(i)) | 0
    return value
  }
  // Text that markdown-it left directly inside raw HTML (for example after <div dir="rtl"> with no blank line) has no
  // <p> around it. Each run of it gets its own <span class="mdp-loose">, so it can be tracked and marked on its own
  const UNITS = `p, li, pre, tr, .mdp-loose, ${HEADINGS}`
  const INLINE =
    /^(A|ABBR|B|BDI|BDO|BR|CITE|CODE|DEL|DFN|EM|I|INS|KBD|MARK|Q|S|SAMP|SMALL|SPAN|STRONG|SUB|SUP|TIME|U|VAR|WBR)$/
  // Counted on their own, not text, or our own buttons
  const NOT_LOOSE = `p, li, pre, tr, ${HEADINGS}, script, style, template, textarea, noscript, #mdp-config, .mdp-bar, .mdp-section, .mdp-check`
  const joins = (node) =>
    node &&
    (node.nodeType === 3 ||
      (node.nodeType === 1 &&
        INLINE.test(node.tagName) &&
        !node.matches(NOT_LOOSE)))
  function wrapLooseText() {
    const top = root()
    if (!top) return
    const walker = document.createTreeWalker(top, NodeFilter.SHOW_TEXT)
    const starts = new Set()
    for (let text; (text = walker.nextNode()); ) {
      if (!text.data.trim() || text.parentElement.closest(NOT_LOOSE)) continue
      let at = text // up through inline tags (and our own span), to the node that sits among the blocks
      while (at.parentElement !== top && INLINE.test(at.parentElement.tagName))
        at = at.parentElement
      while (joins(at.previousSibling)) at = at.previousSibling
      starts.add(at)
    }
    for (const first of starts) {
      const run = []
      for (let node = first; joins(node); node = node.nextSibling)
        run.push(node)
      if (run.length === 1 && run[0].classList?.contains('mdp-loose')) continue // wrapped before, nothing changed
      const span = element('span', 'mdp-loose')
      first.before(span)
      // Spans from an earlier pass are opened up and rebuilt as one
      span.append(
        ...run.flatMap((node) =>
          node.classList?.contains('mdp-loose') ? [...node.childNodes] : [node],
        ),
      )
      for (const node of run)
        if (node.classList?.contains('mdp-loose')) node.remove()
    }
  }
  function collectUnits() {
    if (config().track === 'on') wrapLooseText()
    return all(UNITS)
      .map((node) => {
        let text =
          node.tagName === 'PRE'
            ? (node.querySelector('code')?.textContent ?? node.textContent)
            : textOf(node)
        // A list item that holds paragraphs is counted through them, except for its check mark
        if (node.tagName === 'LI' && node.querySelector(':scope > p')) text = ''
        if (node.tagName === 'P' && node.closest('tr')) text = ''
        if (!text.trim()) return null
        const item = node.closest('li')
        const task =
          item &&
          (node === item ||
            (node.parentElement === item && node === item.firstElementChild))
            ? taskState(item)
            : null
        return {
          node,
          key: hash(
            node.tagName + (task === null ? '' : task ? '+' : '-') + text,
          ),
        }
      })
      .filter(Boolean)
  }
  // For each new key: its place in the old list, or -1
  function match(before, after) {
    const found = new Array(after.length).fill(-1)
    let start = 0,
      endA = before.length,
      endB = after.length
    while (start < endA && start < endB && before[start] === after[start])
      found[start] = start++
    while (endA > start && endB > start && before[endA - 1] === after[endB - 1])
      found[--endB] = --endA
    const rows = endA - start,
      columns = endB - start
    if (rows * columns > 4e6) {
      // huge rewrite: a rough match is enough
      const places = new Map()
      for (let i = endA - 1; i >= start; i--)
        places.set(before[i], [...(places.get(before[i]) ?? []), i])
      for (let j = start; j < endB; j++)
        found[j] = places.get(after[j])?.pop() ?? -1
      return found
    }
    const width = columns + 1,
      best = new Uint32Array((rows + 1) * width)
    for (let i = rows - 1; i >= 0; i--)
      for (let j = columns - 1; j >= 0; j--) {
        best[i * width + j] =
          before[start + i] === after[start + j]
            ? best[(i + 1) * width + j + 1] + 1
            : Math.max(best[(i + 1) * width + j], best[i * width + j + 1])
      }
    for (let i = 0, j = 0; i < rows && j < columns; ) {
      if (before[start + i] === after[start + j])
        found[start + j++] = start + i++
      else if (best[(i + 1) * width + j] >= best[i * width + j + 1]) i++
      else j++
    }
    return found
  }
  // The unread blocks in `keys`, judged against `read`: the blocks that were read, in order.
  // A block that only moved is still read, so it is paired with a read copy nobody else used.
  // Two identical blocks need two read copies: if only one was read, the other is new
  function compare(read, keys) {
    const found = match(read, keys)
    const used = new Set(found.filter((place) => place >= 0))
    const spare = new Map()
    read.forEach((key, place) => {
      if (!used.has(place)) spare.set(key, [...(spare.get(key) ?? []), place])
    })
    // For each block: the place in `read` of the block it is, or -1 when it's new
    const partner = found.map((place, index) => {
      if (place >= 0) return place
      const copy = spare.get(keys[index])?.shift()
      if (copy === undefined) return -1
      used.add(copy)
      return copy
    })
    const unread = partner.map((place) => (place < 0 ? 1 : 0))
    return {
      unread,
      removed: countRemoved(read.length, used, partner),
      partner,
      used: [...used],
    }
  }
  // A read block that is gone was rewritten, not removed, when a new block took its place: one with the same unchanged
  // block before it, or after it. Each new block stands in for one gone block only
  function countRemoved(length, used, partner) {
    // Places in `read` of the nearest unchanged blocks around `at`. -1 is the start, `length` is the end
    const around = (at, size, placeOf) =>
      [-1, 1].map((step) => {
        for (let i = at + step; i >= 0 && i < size; i += step)
          if (placeOf(i) >= 0) return placeOf(i)
        return step < 0 ? -1 : length
      })
    const gone = []
    for (let i = 0; i < length; i++)
      if (!used.has(i))
        gone.push(around(i, length, (j) => (used.has(j) ? j : -1)))
    let added = []
    partner.forEach((place, i) => {
      if (place < 0) added.push(around(i, partner.length, (j) => partner[j]))
    })
    for (const side of [0, 1]) {
      // the same block before, then the same block after
      added = added.filter((block) => {
        const at = gone.findIndex((old) => old[side] === block[side])
        if (at >= 0) gone.splice(at, 1)
        return at < 0
      })
    }
    return gone.length
  }
  // I typed this change: what I wrote counts as read, what the agent wrote earlier stays unread.
  // Blocks the agent removed keep their place: after the same block they followed
  function readAfterTyping(before, keys) {
    const found = match(before.keys, keys)
    const nowAt = new Map() // place in `read` -> place in the new document
    found.forEach((old, index) => {
      if (old >= 0 && before.partner[old] >= 0)
        nowAt.set(before.partner[old], index)
    })
    const used = new Set(before.used)
    const removedAfter = new Map() // place in the new document -> removed blocks that follow it
    let anchor = -1
    before.read.forEach((key, place) => {
      if (used.has(place)) anchor = nowAt.get(place) ?? anchor
      else removedAfter.set(anchor, [...(removedAfter.get(anchor) ?? []), key])
    })
    const read = [...(removedAfter.get(-1) ?? [])]
    keys.forEach((key, index) => {
      // A block that I deleted is simply not here
      if (found[index] < 0 || !before.unread[found[index]]) read.push(key)
      read.push(...(removedAfter.get(index) ?? []))
    })
    return read
  }
  function trackChanges() {
    const { id, by, track } = config()
    units = collectUnits()
    if (track !== 'on' || !id) {
      state = null
      return showChanges()
    }
    const keys = units.map((unit) => unit.key)
    if (state?.id !== id) {
      current = null
      const saved = load('read-' + id)
      // Older versions saved no list of what was read: the blocks that weren't marked were read
      const read =
        saved?.read ??
        (saved?.keys
          ? saved.keys.filter((key, index) => !saved.unread?.[index])
          : keys)
      const before = saved?.keys ?? keys
      state = { id, keys: before, read, ...compare(read, before) }
    }
    const changed =
      keys.length !== state.keys.length ||
      keys.some((key, index) => key !== state.keys[index])
    let fresh = []
    if (changed) {
      const read = by === 'you' ? readAfterTyping(state, keys) : state.read
      const found = match(state.keys, keys)
      const key = state.keys[current]
      state = { id, keys, read, ...compare(read, keys) }
      if (current !== null) {
        let place = found.indexOf(current)
        if (place < 0)
          place = keys.findIndex(
            (item, index) => item === key && state.unread[index],
          ) // it moved
        current = place < 0 ? null : place
      }
      // Flash only what is new since the last render
      fresh = units.filter(
        (unit, index) => state.unread[index] && found[index] < 0,
      )
    }
    // Also once for a state saved by an older version, so it is moved to the new format
    if (changed || !load('read-' + id)?.read) remember()
    units.forEach(({ node }, index) => {
      const on = !!state.unread[index]
      if (node.classList.contains('mdp-new') !== on)
        node.classList.toggle('mdp-new', on)
    })
    for (const { node } of fresh) {
      node.classList.add('mdp-fresh')
      setTimeout(() => node.classList.remove('mdp-fresh'), 1500)
    }
    showChanges()
  }
  function remember() {
    const { id, keys, read } = state
    save('read-' + id, { keys, read })
    // Keep the 60 files read most recently
    const recent = [id, ...(load('recent') ?? []).filter((item) => item !== id)]
    for (const old of recent.splice(60)) {
      try {
        localStorage.removeItem('mdp-read-' + old)
      } catch {}
    }
    save('recent', recent)
  }
  // Neighboring new blocks are one stop for the arrows
  function changeStops() {
    return units
      .filter((unit, index) => state?.unread[index] && !state.unread[index - 1])
      .map((unit) => unit.node)
  }
  function showChanges() {
    const added = state?.unread.filter(Boolean).length ?? 0,
      removed = state?.removed ?? 0
    changes.hidden = !added && !removed
    // The words are separate elements, so a narrow preview can show the numbers alone
    const part = (name, count, word) =>
      count &&
      `<span class="mdp-${name}">${count}<span class="mdp-word"> ${word}</span></span>`
    const html = [
      part('added', added, 'changed'),
      part('removed', removed, 'removed'),
    ]
      .filter(Boolean)
      .join('<span class="mdp-sep">, </span>')
    const label = changes.querySelector('.mdp-label')
    if (label.innerHTML !== html) label.innerHTML = html
    const status = changes.querySelector('.mdp-status')
    const full = [
      added && `${added} new or changed`,
      removed && `${removed} removed`,
    ]
      .filter(Boolean)
      .join(', ')
    setAttribute(status, 'title', full)
    setAttribute(status, 'aria-label', full)
    changes.classList.toggle('mdp-both', !!added && !!removed) // a longer label needs room sooner
    for (const button of changes.querySelectorAll('[data-step]'))
      button.style.display = added ? '' : 'none'
    if (!added)
      all('.mdp-new').forEach((node) =>
        node.classList.remove('mdp-new', 'mdp-fresh'),
      )
    showCurrent()
  }
  // Highlight the block the arrows are on, for as long as it is a change
  function showCurrent() {
    if (!state?.unread[current]) current = null
    const node = current === null ? null : units[current].node
    for (const other of all('.mdp-current'))
      if (other !== node) other.classList.remove('mdp-current')
    if (node && !node.classList.contains('mdp-current'))
      node.classList.add('mdp-current')
  }
  function goToChange(step) {
    const stops = changeStops()
    const from = stops.indexOf(units[current]?.node)
    const stop =
      stops[
        from < 0
          ? step > 0
            ? 0
            : stops.length - 1
          : (from + step + stops.length) % stops.length
      ]
    if (!stop) return
    current = units.findIndex((unit) => unit.node === stop)
    showCurrent()
    reveal(stop, 'center')
  }
  function markAsRead() {
    state = {
      ...state,
      read: [...state.keys],
      ...compare(state.keys, state.keys),
    }
    remember()
    showChanges()
    buildContents()
    applyChoices()
  }

  /* ---------- Interface ---------- */
  const ui = document.createElement('div')
  ui.id = 'mdp-ui'
  ui.innerHTML = `
    <div class="mdp-progress"></div>
    <nav class="mdp-toc" aria-label="Contents" hidden></nav>
    <div class="mdp-top">
      <div class="mdp-changes" hidden>
        <span class="mdp-status" role="status"><i class="mdp-change-dot"></i><span class="mdp-label"></span></span>
        <button type="button" data-step="-1" title="Previous change" aria-label="Previous change">${ICONS.up}</button>
        <button type="button" data-step="1" title="Next change" aria-label="Next change">${ICONS.down}</button>
        <button type="button" data-act="read" title="Mark as read" aria-label="Mark as read">${ICONS.done}<span class="mdp-read-text">Mark as read</span></button>
      </div>
      <div class="mdp-tools">
        <button type="button" data-act="contents" title="Table of contents" aria-label="Table of contents">${ICONS.contents}</button>
        <button type="button" data-act="theme" title="Theme" aria-label="Theme" aria-expanded="false">${ICONS.theme}</button>
      </div>
    </div>
    <div class="mdp-menu" role="menu" hidden>${THEMES.map(
      ([id, name, page, dot]) =>
        `<button type="button" role="menuitemradio" data-theme="${id}"><span class="mdp-swatch" style="background:${page};--dot:${dot}"></span>${name}</button>`,
    ).join('')}</div>
    <div class="mdp-pill mdp-selection" hidden><button type="button">${ICONS.agent}Copy for agent</button></div>`
  const toc = ui.querySelector('.mdp-toc')
  const menu = ui.querySelector('.mdp-menu')
  const contentsButton = ui.querySelector('[data-act="contents"]')
  const themeButton = ui.querySelector('[data-act="theme"]')
  const progress = ui.querySelector('.mdp-progress')
  const changes = ui.querySelector('.mdp-changes')
  const topBar = ui.querySelector('.mdp-top')
  const selectionPill = ui.querySelector('.mdp-selection')

  function showMenu(open) {
    menu.hidden = !open
    themeButton.setAttribute('aria-expanded', String(open))
  }
  contentsButton.addEventListener('click', () => {
    if (narrow.matches) {
      narrowOpen = toc.hidden
      applyChoices()
    } else choose('contents', toc.hidden ? 'on' : 'off')
  })
  narrow.addEventListener('change', () => {
    narrowOpen = false
    applyChoices()
  })
  themeButton.addEventListener('click', () => showMenu(menu.hidden))
  menu.addEventListener('click', (event) => {
    const button = event.target.closest('button')
    if (button) {
      choose('theme', button.dataset.theme)
      showMenu(false)
    }
  })
  changes.addEventListener('click', (event) => {
    const button = event.target.closest('button')
    if (button?.dataset.step) goToChange(+button.dataset.step)
    else if (button) markAsRead()
  })
  document.addEventListener('click', (event) => {
    if (!event.target.closest?.('.mdp-menu, .mdp-tools')) showMenu(false)
  })
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      showMenu(false)
      selectionPill.hidden = true
    }
  })

  /* Copy for agent: appears next to selected text */
  function selectedRange() {
    const selection = getSelection()
    const range =
      selection.rangeCount &&
      !selection.isCollapsed &&
      selection.toString().trim()
        ? selection.getRangeAt(0)
        : null
    return range && root()?.contains(range.commonAncestorContainer)
      ? range
      : null
  }
  function placeSelectionPill() {
    const range = selectedRange()
    const box =
      range &&
      [...range.getClientRects()]
        .filter(
          (rect) =>
            rect.width &&
            rect.bottom > topBar.offsetHeight &&
            rect.top < innerHeight,
        )
        .at(-1)
    selectionPill.hidden = !box
    if (!box) return
    const { width, height } = selectionPill.getBoundingClientRect()
    const top =
      box.bottom + 8 + height < innerHeight
        ? box.bottom + 8
        : box.top - height - 8
    selectionPill.style.top = `${Math.max(topBar.offsetHeight + 8, top)}px`
    selectionPill.style.left = `${Math.min(innerWidth - width - 8, Math.max(8, box.left + box.width / 2 - width / 2))}px`
  }
  document.addEventListener('mouseup', (event) => {
    if (!selectionPill.contains(event.target)) setTimeout(placeSelectionPill)
  })
  document.addEventListener('keyup', (event) => {
    if (event.shiftKey || event.key === 'Shift') placeSelectionPill()
  })
  document.addEventListener('selectionchange', () => {
    if (!selectedRange()) selectionPill.hidden = true
  })
  selectionPill.addEventListener('mousedown', (event) => event.preventDefault()) // keep the selection
  selectionPill.querySelector('button').addEventListener('click', (event) => {
    const range = selectedRange()
    if (range)
      copy(
        forAgent(
          getSelection()
            .toString()
            .replace(/\n{3,}/g, '\n\n'),
          ...linesOfSelection(range),
        ),
        event.currentTarget,
        'Copied',
      )
  })

  function applyChoices() {
    const settings = config()
    const theme = choice('theme', settings.theme)
    body.dataset.mdpTheme = THEMES.some(([id]) => id === theme)
      ? theme
      : 'paper'
    for (const button of menu.children)
      button.setAttribute(
        'aria-checked',
        String(button.dataset.theme === body.dataset.mdpTheme),
      )
    // A contents list is only useful from two headings up
    const wanted = narrow.matches
      ? narrowOpen
      : choice('contents', settings.contents) === 'on'
    const on = wanted && headings.length > 1
    contentsButton.style.display = headings.length < 2 ? 'none' : ''
    toc.hidden = !on
    body.dataset.mdpContents = on ? 'on' : 'off'
    contentsButton.setAttribute('aria-pressed', String(on))
    onScroll()
  }

  /* ---------- Contents, with tasks, changes and size per section ---------- */
  let signature = null
  let showSizes = load('sizes') ?? false
  // About 4 characters per token in English, closer to 2 in other scripts. An estimate, never exact
  const tokens = (text) =>
    Math.round(
      text.length / 4 + (text.match(/[\u0250-\uffff]/g)?.length ?? 0) / 4,
    )
  const short = (count) =>
    count < 1000
      ? String(count)
      : (count / 1000).toFixed(1).replace('.0', '') + 'k'

  function buildContents() {
    const listed = headings.filter((heading) => levelOf(heading) <= 4)
    const letters = (headings.length ? headings : all('p, li, .mdp-loose'))
      .map(textOf)
      .join(' ')
    const count = (pattern) => letters.match(pattern)?.length ?? 0
    const rtl = count(/[\u0590-\u08ff]/g) * 2 > count(/[a-z]/gi)
    body.dataset.mdpSide = rtl ? 'right' : 'left'

    const tasks = all('li')
      .map((node) => ({ node, done: taskState(node) }))
      .filter((task) => task.done !== null)
    const taskOf = new Map(tasks.map((task) => [task.node, task.done]))
    const unread = new Set(
      units
        .filter((unit, index) => state?.unread[index])
        .map((unit) => unit.node),
    )
    const lines = sourceLines()
    const total = tokens(config().source)
    const top = listed.reduce(
      (lowest, heading) => Math.min(lowest, levelOf(heading)),
      6,
    )

    // One pass, top to bottom. Tasks and size include subsections; the dot shows only on the closest section
    const isListed = new Set(listed)
    const rows = [],
      open = []
    const close = (level, line) => {
      while (open.length && open.at(-1).level >= level) {
        const row = open.pop()
        row.size =
          row.line === null
            ? 0
            : tokens(lines.slice(row.line, line ?? lines.length).join('\n'))
      }
    }
    for (const node of all(UNITS)) {
      if (isListed.has(node)) {
        const level = levelOf(node),
          line = lineOf(node)
        close(level, line)
        const row = {
          name: textOf(node),
          depth: level - top,
          level,
          line,
          all: 0,
          done: 0,
          unread: false,
          size: 0,
        }
        rows.push(row)
        open.push(row)
      }
      if (unread.has(node) && rows.length) rows.at(-1).unread = true
      if (taskOf.has(node))
        for (const row of open) {
          row.all++
          if (taskOf.get(node)) row.done++
        }
    }
    close(0)
    const done = tasks.filter((task) => task.done).length
    const nextSignature = JSON.stringify([
      rtl,
      rows,
      done,
      tasks.length,
      total,
      showSizes,
    ])
    if (nextSignature === signature) return
    signature = nextSignature

    const title = element('h2')
    title.textContent = rtl ? 'תוכן עניינים' : 'Contents'
    const items = rows.map((row, index) => {
      const item = element('button')
      item.dataset.index = index
      item.style.setProperty('--depth', row.depth)
      const name = element('span', 'mdp-name')
      name.textContent = row.name
      item.append(name)
      if (row.unread) {
        const dot = element('span', 'mdp-dot')
        dot.title = 'Changed'
        item.append(dot)
      }
      const number = showSizes
        ? short(row.size)
        : row.all
          ? `${row.done}/${row.all}`
          : ''
      if (number) {
        const label = element('span', 'mdp-count')
        label.dir = 'ltr'
        label.textContent = number
        item.append(label)
      }
      return item
    })
    const parts = [title, ...items]
    if (tasks.length) {
      const meter = element('button', 'mdp-tasks')
      meter.title = rtl ? 'למשימה הפתוחה הבאה' : 'Go to the next open task'
      meter.textContent = rtl
        ? `${done} מתוך ${tasks.length} משימות`
        : `${done} of ${tasks.length} tasks done`
      meter.append(
        element(
          'span',
          'mdp-meter',
          `<i style="width:${(done / tasks.length) * 100}%"></i>`,
        ),
      )
      parts.unshift(meter)
    }
    if (total) {
      const weight = element('button', 'mdp-weight')
      weight.title = rtl
        ? 'הערכה גסה. לחיצה מציגה את הגודל של כל סעיף'
        : 'A rough estimate. Click to show the size of each section'
      weight.setAttribute('aria-pressed', String(showSizes))
      weight.textContent = rtl
        ? `בערך ${short(total)} טוקנים`
        : `About ${short(total)} tokens`
      parts.push(weight)
    }
    toc.replaceChildren(...parts)
  }
  toc.addEventListener('click', (event) => {
    const button = event.target.closest('button')
    if (!button) return
    if (button.className === 'mdp-weight') {
      save('sizes', (showSizes = !showSizes))
      buildContents()
      return onScroll()
    }
    if (button.className === 'mdp-tasks') {
      const open = all('li').find((item) => taskState(item) === false)
      if (open) reveal(open, 'center')
    } else
      reveal(
        headings.filter((heading) => levelOf(heading) <= 4)[
          button.dataset.index
        ],
      )
    if (narrow.matches) {
      narrowOpen = false
      applyChoices()
    }
  })
  function onScroll() {
    const page = document.documentElement
    const room = page.scrollHeight - innerHeight
    progress.style.transform = `scaleX(${room > 0 ? Math.min(1, scrollY / room) : 0})`
    if (!selectionPill.hidden) placeSelectionPill()
    if (toc.hidden) return
    const listed = headings.filter((heading) => levelOf(heading) <= 4)
    const visible = (heading) => !heading.closest('.mdp-hidden')
    let current = listed.findLastIndex(
      (heading) => visible(heading) && heading.getBoundingClientRect().top < 90,
    )
    if (room > 0 && scrollY >= room - 2) current = listed.findLastIndex(visible)
    for (const item of toc.querySelectorAll('[data-index]')) {
      if (+item.dataset.index !== Math.max(0, current)) {
        item.removeAttribute('aria-current')
        continue
      }
      if (item.hasAttribute('aria-current')) continue
      item.setAttribute('aria-current', 'true')
      const box = item.getBoundingClientRect(),
        view = toc.getBoundingClientRect()
      if (box.top < view.top || box.bottom > view.bottom)
        toc.scrollTop += box.top - view.top - view.height / 2
    }
  }

  /* ---------- Start, and again whenever the document changes ---------- */
  function refresh() {
    if (!ui.isConnected) body.append(ui)
    headings = all(HEADINGS).filter(textOf)
    decorateTasks()
    setDirections()
    decorateBlocks()
    decorateHeadings()
    applyFolds()
    trackChanges()
    buildContents()
    applyChoices()
  }
  let queued = false
  function queueRefresh() {
    if (queued) return
    queued = true
    requestAnimationFrame(() => {
      queued = false
      refresh()
    })
  }
  refresh()
  addEventListener('scroll', onScroll, { passive: true })
  addEventListener('resize', onScroll)
  addEventListener('vscode.markdown.updateContent', queueRefresh)
  new MutationObserver((list) => {
    if (
      list.some(
        ({ target }) =>
          !ui.contains(target) && !target.closest?.('.mdp-bar, .mdp-section'),
      )
    )
      queueRefresh()
  }).observe(body, { childList: true, subtree: true })
})()
