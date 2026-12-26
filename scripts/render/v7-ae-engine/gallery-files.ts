import { createHash } from 'node:crypto'
import { createReadStream, lstatSync, realpathSync, readFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve, relative, isAbsolute, parse } from 'node:path'
import { makeShot, type ExternalShot, safePath, templateSchema, type Template } from './gallery-contract'

export const cacheName = '.milkfish-previews'
export const indexName = 'templates.json'
export function inside(root: string, path: string) {
  const rel = relative(root, path)
  return !isAbsolute(rel) && rel !== '..' && !/^\.\.[\\/]/.test(rel)
}
export function library(dir: string) {
  if (!safePath(dir) || !isAbsolute(dir) || resolve(dir) === parse(resolve(dir)).root)
    throw Error('Invalid library')
  const actual = realpathSync.native(dir)
  // Windows may expand a mapped drive to a UNC path. Keep the drive spelling
  // for AE and JSON while comparing canonical paths for every boundary check.
  const mapped = process.platform === 'win32' && actual.startsWith('\\\\')
  const root = mapped ? resolve(dir) : actual
  const repo = realpathSync.native(process.cwd().replace(/[\\/]apps[\\/]web$/i, ''))
  if (mapped && !inside(realpathSync.native(parse(root).root), actual)) throw Error('Invalid mapping')
  if (
    !safePath(root) ||
    root === parse(root).root ||
    inside(repo, actual) ||
    inside(actual, repo) ||
    !lstatSync(root).isDirectory()
  )
    throw Error('Expected external directory')
  return root
}
// Check each existing component, including junctions and dangling symlinks.
export function confined(root: string, path: string) {
  if (!safePath(path) || !inside(root, path)) throw Error('Unsafe path')
  const actualRoot = realpathSync.native(root)
  let part = root
  for (const segment of relative(root, path).split(/[\\/]/)) {
    part = join(part, segment)
    const stat = lstatSync(part, { throwIfNoEntry: false })
    if (
      stat &&
      (stat.isSymbolicLink() ||
        (!stat.isDirectory() && (!stat.isFile() || stat.nlink !== 1)) ||
        !inside(actualRoot, realpathSync.native(part)))
    )
      throw Error('Unsafe link')
  }
  return part
}
export function readIndex(root: string, onlyId?: string): Template[] {
  const path = confined(root, join(root, indexName))
  if (!existsSync(path)) return []
  if (lstatSync(path).size > 32 * 1024 * 1024) throw Error('Index too large')
  const entries = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''))
  // A range request must not stat every other project on a mapped drive.
  const templates = templateSchema
    .array()
    .parse(
      onlyId
        ? entries.filter((t: unknown) => t && typeof t === 'object' && 'id' in t && t.id === onlyId)
        : entries,
    )
  const seen = new Set<string>()
  for (const t of templates) {
    if (
      seen.has(t.id) ||
      t.previewVideoPath !== join(root, cacheName, t.id + '.mp4') ||
      confined(root, t.aepPath) !== t.aepPath
    )
      throw Error('Invalid index')
    seen.add(t.id)
    confined(root, t.previewVideoPath)
  }
  return templates
}

export async function fingerprint(file: string) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

// A basket may span several libraries, with projects nested under each root.
// Resolve each entry against its own on-disk index, never client-supplied slot definitions.
export async function indexedTemplate(shot: ExternalShot) {
  for (let dir = dirname(shot.aepPath); dir !== dirname(dir); dir = dirname(dir)) {
    if (!existsSync(join(dir, indexName))) continue
    const template = readIndex(library(dir), shot.templateId)[0]
    if (!template) continue
    if (
      template.code !== shot.code ||
      template.compName !== shot.compName ||
      template.aepPath !== shot.aepPath ||
      template.fingerprint !== shot.fingerprint ||
      (await fingerprint(template.aepPath)) !== shot.fingerprint
    ) break
    makeShot(template, shot.slots, shot.durationSec, shot.brandPalette)
    return template
  }
  throw Error('Template changed. Re-ingest and reselect the shot.')
}
