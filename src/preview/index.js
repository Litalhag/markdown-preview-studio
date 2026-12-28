// The preview script: finds out what the extension said, decorates the document, and does it again
// whenever VS Code changes the document. Bundled into media/preview.js.
import { applyChoices } from './choices.js'
import { trackChanges } from './changes.js'
import {
  watchInlineCode,
  decorateBlocks,
  decorateHeadings,
} from './copy-buttons.js'
import { watchSelection } from './copy-for-agent.js'
import { buildContents, onScroll, watchContents } from './contents.js'
import { setDirections } from './direction.js'
import { HEADINGS, all, textOf } from './dom.js'
import { applyFolds } from './folding.js'
import { session } from './session.js'
import { decorateTasks } from './tasks.js'
import { watchChangePill } from './change-pill.js'
import { watchTopBar } from './topbar.js'
import { ui } from './ui.js'

function refresh() {
  if (!ui.isConnected) document.body.append(ui)
  session.headings = all(HEADINGS).filter(textOf)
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

// Changes that we made ourselves (the ui, our buttons) must not start another refresh
const isOurs = (target) =>
  ui.contains(target) || target.closest?.('.mdp-bar, .mdp-section')

watchInlineCode()
watchTopBar()
watchSelection()
watchChangePill()
watchContents()
refresh()
addEventListener('scroll', onScroll, { passive: true })
addEventListener('resize', onScroll)
addEventListener('vscode.markdown.updateContent', queueRefresh)
new MutationObserver((list) => {
  if (list.some(({ target }) => !isOurs(target))) queueRefresh()
}).observe(document.body, { childList: true, subtree: true })
