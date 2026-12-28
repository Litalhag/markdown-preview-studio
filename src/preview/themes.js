// The theme list lives in themes.json at the project root: the extension reads it at run time,
// and the bundler copies it into this script.
import list from '../../themes.json'

export const THEMES = list
export const DEFAULT_THEME = 'paper'

export const isTheme = (id) => THEMES.some((theme) => theme.id === id)

// The button that picks a theme in the menu
export const themeButton = ({ id, name, page, accent }) =>
  `<button type="button" role="menuitemradio" data-theme="${id}"><span class="mdp-swatch" style="background:${page};--dot:${accent}"></span>${name}</button>`
