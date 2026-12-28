// What the preview knows right now. One object, so every module sees the same values.
export const session = {
  headings: [], // the headings of the document
  units: [], // the blocks that can be marked as changed: { node, key }
  tracked: null, // what this file looked like, and which parts are still unread
  current: null, // the change the arrows are on: its place among the units
  narrowOpen: false, // in a narrow preview the contents cover the text, so they start closed
}

export const narrow = matchMedia('(max-width: 760px)')
