import { execute } from './engine'
import { metadata } from './gallery'
import { imagePath, makeShot, templateSchema, type ExternalShot, type Template } from './gallery-contract'
import { footageFile, projectFile } from './inputs'

// Re-inspect the actual project before allowing edits, even with a valid library index.
export async function galleryBindings(template: Template, shot: ExternalShot, work: string) {
  const source = projectFile(template.aepPath)
  const inspected = metadata(await execute('template', work, { template: source, gallery: true }))
  const t = templateSchema.parse({ ...template, ...inspected })
  if (t.compName !== shot.compName) throw Error('Composition changed')
  makeShot(t, shot.slots, shot.durationSec, shot.brandPalette)
  const slots: Record<string, object> = {}
  for (const slot of t.slots) {
    const value = shot.slots[slot.id]!
    if (value === slot.defaultText) continue
    if (slot.type === 'image') {
      const file = footageFile(value)
      if (!imagePath.test(file)) throw Error('Invalid image')
      slots[slot.id] = { kind: 'footage', file }
    } else slots[slot.id] = { kind: 'text', text: value }
  }
  if (t.paletteSlot && shot.brandPalette !== 'original')
    slots[t.paletteSlot] = { kind: 'text', text: shot.brandPalette === 'navy' ? '1' : '2' }
  return { source, slots, t }
}
