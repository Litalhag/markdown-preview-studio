// Line numbers of the Markdown source. Pure functions: no DOM.
// Lines are 0-based. A range [from, to) leaves out `to`.

// The end of a range [from, to), without blank lines at the end
export function trimEnd(lines, from, to) {
  while (to > from + 1 && !lines[to - 1]?.trim()) to--
  return to
}

// The first line after a block: the smallest line of the blocks that come later, or the end of the file
export function firstLineAfter(start, laterLines, total) {
  const after = laterLines.filter((line) => line > start)
  return after.length ? Math.min(...after) : total
}

// What a reader would call these lines: ", line 3" or ", lines 3-5". Nothing when the place is unknown
export function lineLabel(from, to) {
  if (from === null) return ''
  return to - from > 1 ? `, lines ${from + 1}-${to}` : `, line ${from + 1}`
}

// The text as a quote that an agent can be told about: where it is, then every line after "> "
export function agentMessage(file, text, from, to) {
  const quote = text
    .trim()
    .split('\n')
    .map((line) => `> ${line}`.trimEnd())
    .join('\n')
  return `In ${file || 'this file'}${lineLabel(from, to)}:\n\n${quote}\n\n`
}
