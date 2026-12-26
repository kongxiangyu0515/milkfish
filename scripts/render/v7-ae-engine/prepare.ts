import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import ts from 'typescript'
import { withPage } from '../v6-cdp-engine/cdp-client'
import { cache } from '../v6-cdp-engine/media'

// Use the V6 source matte only. All layout, animation and compositing live in AE.
async function main() {
  const dir = process.argv[2]!
  mkdirSync(dir, { recursive: true })
  const src = readFileSync(new URL('../v6-cdp-engine/portrait.ts', import.meta.url), 'utf8')
  const js = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  await withPage(async (page) => {
    await page.evaluate('window.exports={};' + js)
    for (let i = 0; i < 600; i++) {
      const id = String(i).padStart(3, '0')
      const png = readFileSync(cache + '/' + id + '.png').toString('base64')
      const data = await page.evaluate<string>(`(async()=>{
        const image=new Image()
        image.src='data:image/png;base64,${png}'
        await image.decode()
        return exports.portrait(image).toDataURL().split(',')[1]
      })()`)
      writeFileSync(dir + '/person' + id + '.png', Buffer.from(data, 'base64'))
    }
  })
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
