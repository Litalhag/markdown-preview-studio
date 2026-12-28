import { ICONS } from './icons.js'

const FEEDBACK_MS = 1400

// Copies text, then shows "copied" on the button for a moment.
// With a label, the button also turns into a check mark and that label
export async function copy(text, button, label) {
  await navigator.clipboard.writeText(text)
  button.classList.add('mdp-copied')
  const before = (button.mdpIdle ??= button.innerHTML)
  if (label !== undefined) button.innerHTML = ICONS.done + label
  clearTimeout(button.mdpTimer)
  button.mdpTimer = setTimeout(() => {
    button.classList.remove('mdp-copied')
    if (label !== undefined) button.innerHTML = before
  }, FEEDBACK_MS)
}
