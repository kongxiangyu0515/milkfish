import { z } from 'zod'
import { verifyNumbers, v6Calm } from '@milkfish/director'

const unsafe = /[\x00-\x1f\x7f-\x9f\u2028\u2029"<>|?*]|%[a-f\d]{2}/i
export function safePath(value: string) {
  const rest = value.replace(/^[a-z]:[\\/]/i, '')
  return (
    /^(?:[a-z]:[\\/]|\/(?![\\/]))/i.test(value) &&
    !unsafe.test(value) &&
    !rest.includes(':') &&
    !rest.split(/[\\/]/).some((p) => /[. ]$/.test(p) || p.trim() === '..')
  )
}
const file = z.string().refine(safePath)
const compName = z
  .string()
  .min(1)
  .refine((s) => !s.split(/[\\/]/).some((part) => part.trim() === '..'))
  .refine((s) => !!s.trim() && !/^\s*-|["\x00-\x1f\x7f-\x9f\u2028\u2029]|\\\s*$/.test(s))
const key = z.string().regex(/^(?:text:\d+:\d+|media:\d+|essential:\d+:\d+:\d+(?:\.\d+)*)$/)
const slot = z
  .object({
    id: key,
    layerName: z.string(),
    type: z.enum(['text', 'number', 'image']),
    defaultText: z.string(),
    maxChars: z.number().int().positive(),
  })
  .strict()
const composition = z
  .object({
    name: z.string(),
    durationSec: z.number().positive(),
    width: z.number().positive(),
    height: z.number().positive(),
    fps: z.number().positive(),
    startFrame: z.number().int(),
  })
  .strict()
const palette = z.enum(['original', 'navy', 'amber'])
const source = z.object({
  aepPath: file.refine((s) => /\.aep$/i.test(s)),
  compName,
  fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  lockLayoutAndEasing: z.literal(true),
  code: z.string().regex(/^AEP-\d+$/),
})
export const templateSchema = source
  .extend({
    id: z.string().regex(/^[a-f0-9]{24}$/),
    name: z.string(),
    previewVideoPath: file.refine((s) => /\.mp4$/i.test(s)),
    sceneTags: z.array(z.enum(['title', 'data', 'illustration'])),
    slots: z.array(slot),
    compositions: z.array(composition),
    durationSec: z.number().positive(),
    width: z.number().positive(),
    height: z.number().positive(),
    allowedBrandPalettes: z.array(palette).nonempty(),
    paletteSlot: key.optional(),
  })
  .strict()
export type Template = z.infer<typeof templateSchema>
export const externalShot = source
  .extend({
    templateId: templateSchema.shape.id,
    durationSec: z.number().positive().max(86400),
    brandPalette: palette,
    slots: z.record(key, z.string()),
  })
  .strict()
export type ExternalShot = z.infer<typeof externalShot>
export type ExternalBoard = { externalAep?: ExternalShot[] }
export const imagePath = /\.(?:png|jpe?g|webp|tiff?|psd)$/i
const financial =
  /保险|保单|收益|利率|保费|分红|保证|提领|免责声明|保額|保额|投保|理财|金融|年化|金额|[％%￥¥$€]|guarantee|insurance|disclaimer|interest rate|returns?\b|\b(?:no|not|never|without|risk|rate|premium)\b/i
export function makeShot(
  t: Template,
  slots: Record<string, string>,
  durationSec: number,
  brandPalette: string,
) {
  const { aepPath, compName, fingerprint, code, lockLayoutAndEasing } = t
  const shot = externalShot.parse({
    templateId: t.id,
    aepPath,
    compName,
    fingerprint,
    code,
    lockLayoutAndEasing,
    slots,
    durationSec,
    brandPalette,
  })
  if (!t.allowedBrandPalettes.includes(shot.brandPalette) || Object.keys(slots).length !== t.slots.length)
    throw Error('Invalid template settings')
  const regulated =
    t.slots.some((s) => v6Calm(s.defaultText) || financial.test(s.defaultText + ' ' + s.layerName)) ||
    financial.test(t.name + t.compName)
  for (const s of t.slots) {
    const value = slots[s.id]
    if (value === undefined) throw Error('Missing slot')
    if (value === s.defaultText) continue
    if (s.type === 'image') {
      if (!safePath(value) || !imagePath.test(value)) throw Error('Invalid image')
      continue
    }
    if (
      !value.trim() ||
      /[\p{Cc}\u2028\u2029]/u.test(value) ||
      value.length > s.maxChars ||
      (s.type === 'number' && !/^[+-]?\d+(\.\d+)?$/.test(value))
    )
      throw Error('Invalid text')
    if (
      v6Calm(s.defaultText) ||
      financial.test(s.defaultText + ' ' + s.layerName) ||
      financial.test(value) ||
      v6Calm(value) ||
      (regulated && /\p{N}|[一二三四五六七八九十百千万亿]/u.test(value + s.defaultText))
    ) {
      verifyNumbers(s.defaultText, value, s.id, true)
      if (value !== s.defaultText) throw Error('Protected financial content')
    }
  }
  return shot
}
