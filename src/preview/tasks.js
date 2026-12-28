// Task lists: "[ ]" and "[x]" at the start of a list item become a check mark.
import { ICONS } from './icons.js'
import { all, element } from './dom.js'

export function decorateTasks() {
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
export function taskState(item) {
  const check = [
    ...item.querySelectorAll('.mdp-check, input[type="checkbox"]'),
  ].find((node) => node.closest('li') === item)
  return check
    ? check.matches('input')
      ? check.checked
      : check.hasAttribute('data-done')
    : null
}
