// A rough size of a text, in the units a coding agent is billed by. Pure functions over strings.

// About 4 characters per token in English, closer to 2 in other scripts. An estimate, never exact
export const estimateTokens = (text) =>
  Math.round(
    text.length / 4 + (text.match(/[\u0250-\uffff]/g)?.length ?? 0) / 4,
  )

// 950 -> "950", 1200 -> "1.2k", 3000 -> "3k"
export const shortCount = (count) =>
  count < 1000
    ? String(count)
    : (count / 1000).toFixed(1).replace('.0', '') + 'k'
