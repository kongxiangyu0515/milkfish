import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, renameSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { z } from 'zod'
import { ffmpeg } from '../v6-cdp-engine/media'
import { discover, execute } from './engine'
import { externalShot } from './gallery-contract'
import { confined, library, readIndex } from './gallery-files'
import { checkFrames, fingerprint } from './gallery'
import { galleryBindings } from './gallery-bind'

// Local consumer of the web board backup. Do not trust slot definitions from exported JSON.
const [dir, board, index = '0'] = process.argv.slice(2)
const root = library(dir!)
const shot = z
  .object({ externalAep: externalShot.array() })
  .parse(JSON.parse(readFileSync(board!, 'utf8').replace(/^\uFEFF/, ''))).externalAep[Number(index)]
if (!shot) throw Error('Missing external shot')
const template = readIndex(root).find((t) => t.id === shot.templateId)
if (
  !template ||
  template.code !== shot.code ||
  template.compName !== shot.compName ||
  template.aepPath !== shot.aepPath ||
  template.fingerprint !== shot.fingerprint ||
  (await fingerprint(template.aepPath)) !== shot.fingerprint
)
  throw Error('Template changed. Re-ingest and reselect the shot.')
const output = confined(root, join(root, template.code + '-' + Number(index) + '.mp4'))
if (existsSync(output)) throw Error('Output already exists')
const work = mkdtempSync(join(tmpdir(), 'milkfish-bind-'))
const pending = join(root, randomUUID() + '.mp4')
try {
  const { source, slots, t } = await galleryBindings(template, shot, work)
  const project = join(work, 'bound.aep')
  await execute('template', work, { template: source, output: project, slots })
  if ((await fingerprint(source)) !== shot.fingerprint) throw Error('Project changed')
  const avi = join(work, 'render.avi')
  const opts = { windowsHide: true, timeout: 3600000, stdio: 'inherit' as const }
  execFileSync(
    discover().render,
    ['-mem_usage', '15', '32', '-project', project, '-comp', t.compName, '-output', avi],
    opts,
  )
  // Align the rendered clip as a whole without editing any AE keyframes.
  const fps = t.compositions.find((c) => c.name === t.compName)!.fps
  checkFrames(avi, Math.round(t.durationSec * fps))
  const frames = Math.max(1, Math.round(shot.durationSec * fps))
  execFileSync(
    ffmpeg,
    [
      '-v',
      'error',
      '-n',
      '-i',
      avi,
      '-an',
      '-vf',
      'setpts=(PTS-STARTPTS)*' +
        shot.durationSec / t.durationSec +
        ',fps=' +
        fps +
        ',tpad=stop_mode=clone:stop_duration=1',
      '-frames:v',
      String(frames),
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '16',
      pending,
    ],
    opts,
  )
  checkFrames(pending, frames, frames / fps)
  renameSync(pending, output)
  console.log(output)
} finally {
  rmSync(pending, { force: true })
  rmSync(work, { recursive: true, force: true, maxRetries: 5 })
}
