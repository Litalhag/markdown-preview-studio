// Everything the preview adds on top of the document: the top bar, theme menu, contents list and selection pill.
// Built once. The other modules take their pieces from here.
import { ICONS } from './icons.js'
import { THEMES, themeButton as menuItem } from './themes.js'

export const ui = document.createElement('div')
ui.id = 'mdp-ui'
ui.innerHTML = `
    <div class="mdp-progress"></div>
    <nav class="mdp-toc" aria-label="Contents" hidden></nav>
    <div class="mdp-top">
      <div class="mdp-changes" hidden>
        <span class="mdp-status" role="status"><i class="mdp-change-dot"></i><span class="mdp-label"></span></span>
        <button type="button" data-step="-1" title="Previous change" aria-label="Previous change">${ICONS.up}</button>
        <button type="button" data-step="1" title="Next change" aria-label="Next change">${ICONS.down}</button>
        <button type="button" data-act="read-next" title="Mark this change as read and go to the next" aria-label="Mark this change as read and go to the next" style="display: none">${ICONS.done}<span class="mdp-next-text">Read, next</span></button>
        <button type="button" data-act="read-all" title="Mark all as read" aria-label="Mark all as read">${ICONS.doneAll}<span class="mdp-read-text">Mark all as read</span></button>
      </div>
      <div class="mdp-tools">
        <button type="button" data-act="contents" title="Table of contents" aria-label="Table of contents">${ICONS.contents}</button>
        <button type="button" data-act="theme" title="Theme" aria-label="Theme" aria-expanded="false">${ICONS.theme}</button>
      </div>
    </div>
    <div class="mdp-menu" role="menu" hidden>${THEMES.map(menuItem).join('')}</div>
    <div class="mdp-shapes"></div>
    <div class="mdp-pills"></div>
    <div class="mdp-pill mdp-selection" hidden><button type="button">${ICONS.agent}Copy for agent</button></div>`

export const toc = ui.querySelector('.mdp-toc')
export const menu = ui.querySelector('.mdp-menu')
export const contentsButton = ui.querySelector('[data-act="contents"]')
export const themeButton = ui.querySelector('[data-act="theme"]')
export const progress = ui.querySelector('.mdp-progress')
export const changesBar = ui.querySelector('.mdp-changes')
export const topBar = ui.querySelector('.mdp-top')
export const shapeLayer = ui.querySelector('.mdp-shapes')
export const pillLayer = ui.querySelector('.mdp-pills')
export const selectionPill = ui.querySelector('.mdp-selection')
