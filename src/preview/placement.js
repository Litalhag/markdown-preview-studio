// Where the "Mark as read" button of a change goes. No DOM: the caller measures, this decides.
// Every number is in pixels, relative to the viewport. The boxes are { top, bottom, left, right }.
//
//   run       the box around all the blocks of the change
//   lastLine  the box of the last line of text of its last block (or null)
//   edge      the inline-end edge of the highlight: its right edge, or its left edge when it reads right to left
//   nextTop   the top of whatever comes after the change (or null when nothing does)
//   below     how far the shape reaches under the run (a few pixels of tint); the tab hangs from its edge
//   outside   for a change that ends in a table row: { edge, top, bottom } of the table's inline end and that row
//
// The button goes, in this order:
//   'outside' a table that is narrower than the window: just past the table's inline end, on the line of the row
//   'line'    at the end of the last line, inside the highlight, flush with its inline end
//   'under'   right under the change, touching it, like a tab that hangs from it
//   'over'    the same place, when there is no space for it: it covers the first line of the next block
// Every change gets a spot, also one that is off screen: the button is in page coordinates and scrolls with the text.
export function placeMarkButton({
  run,
  lastLine,
  edge,
  rtl,
  nextTop,
  below = 0,
  outside = null,
  pill,
  view,
  gap = 8,
}) {
  const clamp = (left) =>
    Math.max(gap, Math.min(view.width - pill.width - gap, left))
  const beyond = 4 // between a table and the button next to it
  const touch = 4 // between the end of the text and the button on the same line
  const roomOutside =
    outside && (rtl ? outside.edge - gap : view.width - outside.edge - gap)
  let where, top, left
  if (outside && roomOutside >= pill.width + beyond) {
    where = 'outside'
    left = rtl ? outside.edge - beyond - pill.width : outside.edge + beyond
    top = outside.top + (outside.bottom - outside.top - pill.height) / 2
  } else {
    left = clamp(rtl ? edge : edge - pill.width)
    const room =
      lastLine && (rtl ? lastLine.left - edge : edge - lastLine.right)
    if (lastLine && room >= pill.width + touch) {
      where = 'line'
      top = lastLine.top + (lastLine.bottom - lastLine.top - pill.height) / 2
    } else {
      const space = nextTop === null ? Infinity : nextTop - run.bottom - below
      where = space >= pill.height ? 'under' : 'over'
      top = run.bottom + below
    }
  }
  return { top, left, where }
}
