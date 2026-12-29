// The shape behind one change: one tint and one side bar from its first block to its last. No DOM: the caller measures.
// Every number is in pixels, in the same coordinates as the boxes it is given.

export const BAR_OUT = 8 // how far the shape goes past the column on the side of the bar (3px of it is the bar)
export const SIDE_OUT = 5 // and on the other side
export const REACH = 4 // how much tint goes above the first block and below the last one

// How far the tint may go into the space next to a block: up to REACH, never into a neighbor.
// `space` is the free space up to the neighboring block, `other` up to the neighboring element (or null)
export function freeReach(space, other = null) {
  return Math.floor(Math.max(0, Math.min(REACH, space, other ?? Infinity)))
}

// run     { top, bottom }: from the top of the first block to the bottom of the last one
// column  { left, right }: the edges of the document column. Every kind of block gets the same edges
// rtl     true when the first block reads right to left: the bar is on the right
// up, down  how far the tint goes above and below (from freeReach)
export function shapeBox({ run, column, rtl, up, down }) {
  const left = column.left - (rtl ? SIDE_OUT : BAR_OUT)
  const right = column.right + (rtl ? BAR_OUT : SIDE_OUT)
  const top = run.top - up
  return {
    left,
    top,
    width: right - left,
    height: run.bottom + down - top,
    side: rtl ? 'right' : 'left',
  }
}

// The edge the "Mark as read" button lines up with: the end of the shape, where the last block ends (its right edge
// when it reads left to right, its left edge when it reads right to left).
// When the last block reads the other way than the first one, that end is the side of the bar. Then the button
// starts where the text column starts, and the bar stays whole
export function buttonEdge({ shape, column, rtl }) {
  const barIsAtEnd = (shape.side === 'left') === rtl
  if (barIsAtEnd) return rtl ? column.left : column.right
  return rtl ? shape.left : shape.left + shape.width
}
