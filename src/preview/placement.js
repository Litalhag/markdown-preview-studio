// Where the "Mark as read" button of a change goes. No DOM: the caller measures, this decides.
// Every number is in pixels, relative to the viewport. The boxes are { top, bottom, left, right }.
//
//   run       the box around all the blocks of the change
//   lastLine  the box of the last line of text of its last block (or null)
//   edge      the inline-end edge of the last block: its right edge, or its left edge when it reads right to left
//   nextTop   the top of whatever comes after the change (or null when nothing does)
//
// The button goes, in this order:
//   'gap'   under the change, in the space between it and the next block
//   'line'  at the end of the last line, when that line leaves room for it
//   'over'  just under the change, on top of the first line of the next block (the only place that covers text)
//   'stuck' when the end of a long change is below the window: at the bottom of the window, over the visible part
// Returns null when no part of the change is on screen.
export function placeMarkButton({
  run,
  lastLine,
  edge,
  rtl,
  nextTop,
  pill,
  view,
  barHeight,
  gap = 8,
}) {
  if (run.bottom < barHeight || run.top > view.height) return null
  const left = Math.max(
    gap,
    Math.min(view.width - pill.width - gap, rtl ? edge : edge - pill.width),
  )
  const space = nextTop === null ? Infinity : nextTop - run.bottom
  const room = lastLine && (rtl ? lastLine.left - edge : edge - lastLine.right)
  let where, top
  if (space >= pill.height) {
    where = 'gap'
    top = run.bottom + Math.min((space - pill.height) / 2, 6)
  } else if (lastLine && room >= pill.width + gap) {
    where = 'line'
    top = lastLine.top + (lastLine.bottom - lastLine.top - pill.height) / 2
  } else {
    where = 'over'
    top = run.bottom + 2
  }
  const lowest = view.height - pill.height - gap
  if (top > lowest) {
    where = 'stuck'
    top = lowest
  }
  return { top: Math.max(barHeight + gap, top), left, where }
}
