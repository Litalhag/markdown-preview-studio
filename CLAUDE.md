# Markdown Preview Studio

A VS Code extension that adds a top bar, themes, a table of contents, change tracking and copy buttons to VS Code's built-in Markdown preview. The behavior is covered by tests: change it only on purpose.

## Structure

| Path                                    | What it is                                                                                                                              |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `extension.js`                          | Runs in VS Code. Registers the commands, and puts the settings and the file's text inside the rendered HTML (`<span id="mdp-config">`). |
| `themes.json`                           | The one list of themes. `extension.js` requires it; the preview script gets it bundled in.                                              |
| `src/preview/`                          | Source of the preview script, as small ES modules. `index.js` is the entry point.                                                       |
| `src/styles/`                           | Source of the preview styles, split by feature. `index.css` imports them in order (the order matters).                                  |
| `media/preview.js`, `media/preview.css` | **Built files, not in git.** What VS Code loads. Never edit them.                                                                       |
| `media/themes.css`                      | The colors of each theme. Edited by hand, loaded as is.                                                                                 |
| `scripts/build.mjs`                     | The esbuild script.                                                                                                                     |
| `test/`                                 | Page tests (jsdom, they run the built `media/preview.js`) and `test/unit/` (pure logic, no DOM).                                        |

The preview script and the extension run apart: the extension can't call the script and the script can't read settings. So they only talk through the `mdp-config` element.

### Inside `src/preview/`

- Pure logic, no DOM, unit tested: `diff.js` (what is unread), `text-direction.js`, `lines.js` (line numbers, the "copy for agent" text), `tokens.js`.
- The page: `dom.js` (helpers), `config.js` (settings and saved choices), `session.js` (shared state), `ui.js` (builds the top bar, menu, contents and pill).
- Features: `changes.js` and `blocks.js` (change tracking), `topbar.js`, `choices.js` and `themes.js`, `contents.js`, `folding.js`, `tasks.js`, `direction.js`, `copy-buttons.js`, `copy-for-agent.js`, `clipboard.js`, `source.js`.
- Modules import each other in a circle in places (for example `changes.js` and `topbar.js`). That is fine, because they only use each other's functions after everything has loaded. Don't run code that needs another module at the top level of a file.
- `src/package.json` sets `"type": "module"` so Node can load these files in the unit tests.

VS Code loads preview scripts one by one and async, so the script must stay **one bundled file**.

## Commands

```sh
npm install
npm run build     # src/ -> media/preview.js and media/preview.css
npm run watch     # the same, again on every save
npm test          # builds first (pretest), then runs every test in test/
npm run package   # builds first (vscode:prepublish), then makes the .vsix
npm run format -- <files>   # prettier: single quotes, no semicolons
```

**Build before you run the Extension Development Host (F5).** The built files are not in git, so a fresh clone has no `media/preview.js` until you run `npm run build`. Keep `npm run watch` open while you work, then reload the preview.

## Rules

- Packaging builds first, and `src/`, `scripts/`, `test/` and this file stay out of the `.vsix` (see `.vscodeignore`). Because of that, `extension.js` stays in the root and must never `require` anything from `src/`.
- To add a theme: add it to `themes.json`, add its colors to `media/themes.css`, and add its id to the `enum` in `package.json`. `test/unit/themes.test.js` fails if one of them is missing.
- Run prettier only on the files you change, so a diff shows only what you meant.
