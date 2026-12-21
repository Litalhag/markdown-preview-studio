const vscode = require('vscode')

const SECTION = 'markdownPreviewStudio'
const THEMES = [
  ['auto', 'Auto', 'Follows your VS Code theme'],
  ['paper', 'Paper', 'Clean white'],
  ['sand', 'Sand', 'Warm and easy on the eyes'],
  ['blossom', 'Blossom', 'Light, with berry accents'],
  ['mono', 'Mono', 'Black and white'],
  ['ocean', 'Ocean', 'Light, with sea blues'],
  ['mint', 'Mint', 'Light and calm green'],
  ['midnight', 'Midnight', 'Deep blue'],
  ['forest', 'Forest', 'Dark green'],
  ['synth', 'Synth', 'Purple studio lights'],
  ['dusk', 'Dusk', 'Warm and dark'],
  ['contrast', 'High Contrast', 'Maximum contrast, easiest to read'],
]
const MAX_SOURCE = 1_000_000

const settings = () => vscode.workspace.getConfiguration(SECTION)

/** Files whose latest change was typed by the user, so the preview doesn't mark it as news. */
const typedByUser = new Set()

function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand(`${SECTION}.chooseTheme`, async () => {
      const current = settings().get('theme')
      const pick = await vscode.window.showQuickPick(
        THEMES.map(([id, label, detail]) => ({
          id,
          label,
          detail,
          description: id === current ? 'current' : '',
        })),
        { placeHolder: 'Preview theme' },
      )
      if (pick)
        await settings().update(
          'theme',
          pick.id,
          vscode.ConfigurationTarget.Global,
        )
    }),
    vscode.commands.registerCommand(`${SECTION}.toggleContents`, () =>
      settings().update(
        'contents',
        !settings().get('contents'),
        vscode.ConfigurationTarget.Global,
      ),
    ),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration(SECTION))
        vscode.commands.executeCommand('markdown.preview.refresh')
    }),
    vscode.workspace.onDidChangeTextDocument(({ document, contentChanges }) => {
      if (document.languageId !== 'markdown') return
      const key = document.uri.toString()
      // Agents write to disk, which leaves the document saved. Typing leaves it unsaved, in the active editor.
      // The first edit after a save is reported twice: the text while isDirty is still false, then an event with no
      // changes and isDirty true. So an unsaved document in the active editor counts even without changes
      if (
        document.isDirty &&
        vscode.window.activeTextEditor?.document === document
      )
        typedByUser.add(key)
      else if (contentChanges.length) typedByUser.delete(key)
      // No changes and saved: that is a save. The flag stays as it was
    }),
    vscode.workspace.onDidCloseTextDocument((document) =>
      typedByUser.delete(document.uri.toString()),
    ),
  )

  return {
    // The preview script can't read settings or files, so they travel inside the rendered HTML
    extendMarkdownIt(md) {
      const render = md.renderer.render
      md.renderer.render = function (tokens, options, env) {
        return (
          configTag(md, env?.currentDocument) +
          render.call(this, tokens, options, env)
        )
      }
      return md
    },
  }
}

function configTag(md, uri) {
  const onOff = (key) => (settings().get(key) ? 'on' : 'off')
  const id = uri?.toString()
  const document =
    id &&
    vscode.workspace.textDocuments.find((item) => item.uri.toString() === id)
  const source = document?.getText() ?? ''
  const data = {
    theme: settings().get('theme'),
    contents: onOff('contents'),
    // Old versions in a Git diff are not "news"
    track: ['file', 'untitled', 'vscode-remote'].includes(uri?.scheme)
      ? onOff('trackChanges')
      : 'off',
    direction: onOff('autoDirection'),
    file: uri ? vscode.workspace.asRelativePath(uri, false) : '',
    id: id ?? '',
    by: typedByUser.has(id) ? 'you' : 'other',
    source: source.length <= MAX_SOURCE ? source : '',
  }
  const attributes = Object.entries(data).map(
    ([key, value]) =>
      `data-${key}="${md.utils.escapeHtml(String(value)).replace(/\r?\n/g, '&#10;')}"`,
  )
  return `<span id="mdp-config" ${attributes.join(' ')} hidden></span>`
}

module.exports = { activate, deactivate() {} }
