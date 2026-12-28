// The theme and the contents list: the setting is the default, a click in the preview overrides it.
import { choice, config, rememberChoice } from './config.js'
import { onScroll } from './contents.js'
import { narrow, session } from './session.js'
import { isTheme, DEFAULT_THEME } from './themes.js'
import { contentsButton, menu, toc } from './ui.js'

export function choose(key, value) {
  rememberChoice(key, value)
  applyChoices()
}

// Puts the chosen theme and contents list on the page
export function applyChoices() {
  const settings = config()
  const theme = choice('theme', settings.theme)
  const { body } = document
  body.dataset.mdpTheme = isTheme(theme) ? theme : DEFAULT_THEME
  for (const button of menu.children)
    button.setAttribute(
      'aria-checked',
      String(button.dataset.theme === body.dataset.mdpTheme),
    )
  const { headings } = session
  // A contents list is only useful from two headings up
  const wanted = narrow.matches
    ? session.narrowOpen
    : choice('contents', settings.contents) === 'on'
  const on = wanted && headings.length > 1
  contentsButton.style.display = headings.length < 2 ? 'none' : ''
  toc.hidden = !on
  body.dataset.mdpContents = on ? 'on' : 'off'
  contentsButton.setAttribute('aria-pressed', String(on))
  onScroll()
}
