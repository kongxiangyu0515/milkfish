import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { bindings, discover, execute } from './engine'
import { run } from '../v6-cdp-engine/media'
import { checkMotion, source as jsx, digest } from './gates'
import { masterAudio } from './foley'
import { alphaOptions, encodeAlpha } from './alpha'
import { assertComposition, projectFile } from './inputs'

const [mode, root, source, json, composition, ...flags] = process.argv.slice(2)
const dir = resolve(root || 'outputs/codex/.milkfish-v7')
mkdirSync(dir, { recursive: true })
function render(project: string, comp: string, file: string, queued = false) {
  assertComposition(comp)
  project = projectFile(project)
  if (existsSync(file)) throw Error('Output already exists ' + file)
  const { render: binary } = discover()
  const selection = queued ? ['-rqindex', '1'] : ['-comp', comp, '-output', file]
  const start = Date.now()
  const result = spawnSync(binary, ['-mem_usage', '15', '32', '-project', project, ...selection], {
    windowsHide: true,
    stdio: 'inherit',
    timeout: 3600000,
  })
  console.log('aerender ms', Date.now() - start)
  if (result.error || result.status !== 0 || !existsSync(file)) throw result.error || Error('aerender failed')
}
async function main() {
  const master = join(dir, 'milkfish-v7-commercial-master.aep')
  if (mode === 'health') {
    console.log(discover(), await execute('health', dir, {}))
  } else if (mode === 'master') {
    if (existsSync(master)) throw Error('Master exists')
    const proof = await execute('master', dir, {
      person: join(dir, 'person', 'person000.png'),
      output: master,
    })
    writeFileSync(join(dir, 'motion.txt'), proof)
    console.log(proof, checkMotion(jsx, proof))
  } else if (mode === 'render') {
    render(master, 'Milkfish V7', join(dir, 'final.avi'))
  } else if (mode === 'inspect' || mode === 'bind') {
    const template = projectFile(source ?? '')
    const output = mode === 'bind' ? join(dir, 'bound.aep') : undefined
    if (output && existsSync(output)) throw Error('Bound copy exists')
    const slots = output ? bindings(JSON.parse(readFileSync(json!, 'utf8').replace(/^\uFEFF/, ''))) : {}
    if (output && (!composition || !Object.keys(slots).length)) throw Error('Expected bindings and comp name')
    const alpha = alphaOptions(dir, composition, flags)
    const raw = await execute('template', dir, { template, output, slots, alpha })
    const manifest = raw
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [id, name, value, type, edit, font] = line.split('|')
        return {
          id,
          name: decodeURIComponent(name!),
          value: decodeURIComponent(value!),
          type,
          font: font ? decodeURIComponent(font) : undefined,
          editable: edit === 'yes',
        }
      })
    writeFileSync(join(dir, mode + '.json'), JSON.stringify(manifest, null, 2))
    console.log(manifest.length, 'slots and composition records')
    if (output) {
      render(output, composition!, alpha?.file ?? join(dir, 'bound.avi'), !!alpha)
      if (alpha) await encodeAlpha(alpha.file, join(dir, 'alpha.mov'))
    }
  } else if (mode === 'finish') {
    const out = 'outputs/codex/real-video-v7-ae-poc'
    const proof = readFileSync(join(dir, 'motion.txt'), 'utf8')
    const generated = readdirSync(dir).some((folder) => {
      const runFile = join(dir, folder, 'run.jsx')
      return (
        folder.startsWith('jsx-') && existsSync(runFile) && readFileSync(runFile, 'utf8').includes(jsx.trim())
      )
    })
    if (!generated) throw Error('No matching generated JSX. Rebuild the master before finishing.')
    console.log(checkMotion(jsx, proof))
    const audio = masterAudio(dir)
    run(
      '-i',
      join(dir, 'final.avi'),
      '-i',
      audio,
      '-map',
      '0:v',
      '-map',
      '1:a',
      '-vf',
      'scale=out_color_matrix=bt709,format=yuv420p',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-c:v',
      'libx264',
      '-crf',
      '15',
      '-preset',
      'fast',
      '-c:a',
      'copy',
      '-movflags',
      '+faststart',
      out + '.mp4',
    )
    const select = [65, 142, 165, 235, 272, 352, 372, 552].map((n) => 'eq(n\\,' + n + ')').join('+')
    run(
      '-i',
      out + '.mp4',
      '-vf',
      'select=' + select + ',scale=540:960,tile=4x2',
      '-frames:v',
      '1',
      out + '-sheet.png',
    )
    const audit = 'outputs/codex/.milkfish-v7'
    mkdirSync(audit, { recursive: true })
    writeFileSync(
      join(audit, 'release.json'),
      JSON.stringify({ proof, jsx: digest(jsx), mp4: digest(readFileSync(out + '.mp4')) }, null, 2),
    )
  } else
    throw Error(
      'Use health|master|render|finish|inspect|bind DIR [AEP] [JSON] [COMP] [--alpha [--hide=4,5] [--urban]]',
    )
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
