import { realpathSync, statSync } from 'node:fs'
import { win32 } from 'node:path'

const extensions = {
  media: /^\.(?:mp4|mov|avi|mkv|webm|png|jpe?g|webp|tiff?|psd|ai|wav|mp3|m4a|aac)$/i,
  AEP: /^\.aepx?$/i,
}
const unsafeArgument = /["\x00-\x1f\x7f-\x9f\u2028\u2029]|\\\s*$/

export function assertComposition(comp: string) {
  if (!comp.trim() || /^\s*-/.test(comp) || unsafeArgument.test(comp))
    throw Error('Invalid AE composition name')
}

// Validate the spelling given to Node and the actual path handed to ExtendScript.
// A link named clip.mp4 must not turn a non-media target into a valid replacement.
function inputFile(file: string, kind: keyof typeof extensions) {
  function check(path: string) {
    const rest = path.replace(/^[a-z]:[\\/]/i, '')
    if (
      !extensions[kind].test(win32.extname(path)) ||
      unsafeArgument.test(path) ||
      /:|%[a-f\d]{2}/i.test(rest) ||
      (kind === 'media' && rest.split(/[\\/]/).some((part) => part.trim() === '..'))
    )
      throw Error('Invalid ' + kind + ' path')
  }
  // Keep parent segments visible until checked. Reject Windows alternate streams
  // and URI escapes that AE File could interpret differently from the filesystem.
  check(file)
  if (!statSync(file, { throwIfNoEntry: false })?.isFile())
    throw Error('Expected existing ' + kind + ' file')
  const actual = realpathSync.native(file)
  check(actual)
  return actual
}

export const footageFile = (file: string) => inputFile(file, 'media')
export const projectFile = (file: string) => inputFile(file, 'AEP')
