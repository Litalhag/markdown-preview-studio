// Which way does a piece of text read? Pure functions over strings.

const RTL_LETTERS = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/g
const LATIN_LETTERS = /[a-z\u00c0-\u024f]/gi

// 'rtl' or 'ltr', or null when there are no letters at all.
// Hebrew tech writing is full of English names, so a third of the letters is enough
export function detectDirection(text) {
  const rtl = text.match(RTL_LETTERS)?.length ?? 0,
    ltr = text.match(LATIN_LETTERS)?.length ?? 0
  return rtl + ltr === 0 ? null : rtl * 2 >= ltr ? 'rtl' : 'ltr'
}

// Does the contents list belong on the right? Only counts basic Hebrew and Arabic against plain English letters
export function readsRightToLeft(text) {
  const count = (pattern) => text.match(pattern)?.length ?? 0
  return count(/[\u0590-\u08ff]/g) * 2 > count(/[a-z]/gi)
}
