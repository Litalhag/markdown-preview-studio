// What to copy from a shell code block. Pure functions over strings: no DOM.

const COMMAND = /^\s*\$ /
const CONTINUATION_PROMPT = /^>( |$)/ // what a shell prints while a command goes on, for example in a heredoc
const ENDS_WITH_BACKSLASH = /\\\s*$/ // spaces after the backslash still count as a continuation

// The commands of a transcript, without the prompts and without what the commands printed.
// A command goes on while its line ends with a backslash, and on lines that start with the "> " prompt right after it.
// Returns the lines to copy: none when the text has no command in it
export function shellCommands(text) {
  const lines = []
  let goesOn = false // the last line ended with a backslash: the next one belongs to the command
  let inCommand = false // the last line was part of a command, not of its output
  for (const line of text.split('\n')) {
    let command = null
    if (COMMAND.test(line)) command = line.replace(COMMAND, '')
    else if (goesOn || (inCommand && CONTINUATION_PROMPT.test(line)))
      command = line.replace(CONTINUATION_PROMPT, '')
    inCommand = command !== null
    goesOn = inCommand && ENDS_WITH_BACKSLASH.test(command)
    if (inCommand) lines.push(command)
  }
  return lines
}
