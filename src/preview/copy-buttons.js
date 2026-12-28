// Copy buttons: one on every code block, one for each inline code, and tools beside each heading.
import { ICONS } from './icons.js'
import { copy } from './clipboard.js'
import { config, sourceLines } from './config.js'
import { all, element, lineOf } from './dom.js'
import { fold, isFolded } from './folding.js'
import { agentMessage } from './lines.js'
import { session } from './session.js'
import { sectionEnd } from './source.js'

// The commands of a shell block, or the whole text of any other block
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

export function decorateBlocks() {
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
      copy(blockText(pre.querySelector('code')), button, '<span>Copied</span>')
    })
    bar.append(language, button)
    pre.append(bar)
  }
  for (const code of all(':not(pre) > code:not([title])'))
    code.title = 'Click to copy'
}

const sectionButton = (act, label, icon) =>
  `<button type="button" data-act="${act}" title="${label}" aria-label="${label}">${icon}</button>`

export function decorateHeadings() {
  for (const heading of session.headings) {
    if (heading.querySelector(':scope > .mdp-section')) continue
    const hasSource = lineOf(heading) !== null
    const tools = element(
      'span',
      'mdp-section',
      sectionButton('fold', 'Fold section', ICONS.fold) +
        (hasSource
          ? sectionButton('copy', 'Copy section as Markdown', ICONS.copy) +
            sectionButton('agent', 'Copy section for your agent', ICONS.agent)
          : ''),
    )
    tools.addEventListener('click', (event) => {
      event.stopPropagation()
      const button = event.target.closest('button')
      if (!button) return
      if (button.dataset.act === 'fold')
        return fold(heading, !isFolded(heading))
      const from = lineOf(heading),
        to = sectionEnd(heading)
      const markdown = sourceLines().slice(from, to).join('\n')
      copy(
        button.dataset.act === 'copy'
          ? markdown
          : agentMessage(config().file, markdown, from, to),
        button,
        '',
      )
    })
    heading.append(tools)
  }
}

// A click on inline code copies it. Leave links and text selection alone
export function watchInlineCode() {
  document.addEventListener('click', (event) => {
    const code = event.target.closest?.('.markdown-body :not(pre) > code')
    if (code && !code.closest('a') && !String(getSelection()))
      copy(code.textContent, code)
  })
}
