// Settings and saved choices. The extension can't talk to this script, so its settings travel in the HTML
// (see configTag in extension.js). Choices made in the preview are kept in localStorage.

// What the extension said about this file, with defaults for when it said nothing
export const config = () => ({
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

export function load(key) {
  try {
    return JSON.parse(localStorage.getItem('mdp-' + key))
  } catch {
    return null
  }
}

export function save(key, value) {
  try {
    localStorage.setItem('mdp-' + key, JSON.stringify(value))
  } catch {}
}

export function forget(key) {
  try {
    localStorage.removeItem('mdp-' + key)
  } catch {}
}

export const sourceLines = () => config().source.split('\n')

// The setting is the default, a click in the preview overrides it
const memory = {}

export function choice(key, setting) {
  const saved = load(key) ?? memory[key]
  // Once the setting itself changes, it wins again
  return saved && saved.setting === setting ? saved.value : setting
}

export function rememberChoice(key, value) {
  memory[key] = { setting: config()[key], value }
  save(key, memory[key])
}
