# Markdown Preview Studio

![Markdown Preview Studio demo](images/demo.gif)

**Read what your coding agent wrote, faster.** Plans, specs, `AGENTS.md` and READMEs get a preview that shows what changed, tracks tasks and is pleasant to read. It works inside VS Code's built-in Markdown preview, so there is no new editor to learn.

![The same document in the Paper and Synth themes](images/hero.png)

## See what changed

When an agent rewrites a file, the new parts are marked in the text and in the table of contents. A run of neighboring changed blocks counts as one change. Each change has its own **Mark as read** button, so you can read them one by one. Or step through them with the arrows: the top bar shows where you are, like "2 of 3", and **Read, next** marks the current change and moves to the next one. **Mark all as read** clears everything. Marks stay until you clear them, even if you close the file. What you type yourself is not marked.

![New paragraphs marked in a plan, with task progress](images/changes.png)

## Point your agent at the right lines

Select text and choose **Copy for agent**. You get a quote with the file name and line numbers, ready to paste into any agent:

```text
In docs/plan.md, line 37:

> Two people may edit the same item at once. The last change wins.
```

![Selected text with the Copy for agent button](images/copy-for-agent.png)

## Everything else

- **Task progress:** `- [ ]` lists become checkboxes, with a count for the file and for each section.
- **One-click copy:** code blocks, inline code, or a whole section as Markdown. Shell prompts (`$`) and printed output are left out.
- **Table of contents** that follows you as you scroll. Switch it on or off in the corner.
- **Fold sections** you don't need right now.
- **Size:** a rough token estimate for the file. Click it to see each section.
- **Right to left:** Hebrew, Arabic and English paragraphs each get the right direction.
- **Twelve themes:** Auto, Paper, Sand, Blossom, Mono, Ocean, Mint, Midnight, Forest, Synth, Dusk and High Contrast.

![All twelve themes](images/themes.png)

## Use

Open a `.md` file and press `Cmd+Shift+V` (`Ctrl+Shift+V` on Windows and Linux).

Nothing showing? Another extension, such as Markdown Preview Enhanced, may be opening its own preview. Run **Markdown: Open Preview** from the Command Palette.

## Settings

| Setting                               | Default | What it does                                                                                                     |
| ------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------- |
| `markdownPreviewStudio.theme`         | `paper` | `auto`, `paper`, `sand`, `blossom`, `mono`, `ocean`, `mint`, `midnight`, `forest`, `synth`, `dusk` or `contrast` |
| `markdownPreviewStudio.contents`      | `true`  | Show the table of contents                                                                                       |
| `markdownPreviewStudio.trackChanges`  | `true`  | Mark what changed since you last read the file                                                                   |
| `markdownPreviewStudio.autoDirection` | `true`  | Set the direction of each paragraph by its language                                                              |

## Privacy

Nothing leaves your computer. The extension makes no network requests.
