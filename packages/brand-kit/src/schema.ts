import { z } from "zod";
import type { LegacyPaletteTokens } from "@milkfish/visual-kit/themes";

// Check descriptors before Zod or the override merger reads any property values.
export function isDataRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== null && proto !== Object.prototype) return false;
  return Reflect.ownKeys(value).every(key => {
    if (typeof key !== "string" || key === "prototype" || Object.hasOwn(Object.prototype, key)) return false;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor?.enumerable && Object.hasOwn(descriptor, "value");
  });
}

function record<S extends z.ZodRawShape>(shape: S) {
  return z.custom<Record<string, unknown>>(isDataRecord, "只接受普通数据对象").pipe(z.object(shape).strict());
}

export const ColorSchema = z.string().length(7).regex(/^#[0-9a-fA-F]{6}$/);
const palette = record({
  bg: ColorSchema, surface: ColorSchema, surfaceAlt: ColorSchema,
  inkPrimary: ColorSchema, inkSecondary: ColorSchema, inkMuted: ColorSchema,
  accent: ColorSchema, accentAlt: ColorSchema, accentSoft: ColorSchema,
  stroke: ColorSchema, highlight: ColorSchema, danger: ColorSchema, success: ColorSchema,
} satisfies Record<keyof LegacyPaletteTokens, typeof ColorSchema>);

const label = (limit: number) => z.string().max(limit).regex(/^[^\p{Cc}\p{Cf}]*$/u).trim().min(1);
const weight = z.number().int().min(100).max(900).multipleOf(100);
const size = z.number().int().min(1).max(96);
const position = z.number().int().min(-4096).max(4096);
const extent = z.number().int().positive().max(4096);
// Logical pixels in the selected visual-kit viewBox, origin at the top left.
const box = record({ x: position, y: position, width: extent, height: extent });
const timestamp = z.string().max(24).datetime();
const footer = record({
  enabled: z.boolean(),
  text: z.string().max(240).regex(/^[^\p{Cc}\p{Cf}]*$/u).trim(),
  box,
});
export const DEFAULT_FOOTER_BOX = Object.freeze({ x: 52, y: 922, width: 548, height: 68 });

export const BrandKitSchema = record({
  id: z.string().max(64).regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/)
    .refine(id => id !== "prototype" && !Object.hasOwn(Object.prototype, id)),
  name: label(64),
  domain: z.enum(["finance-insurance", "ai-creator", "general-knowledge"]),
  palette,
  typography: record({
    title: record({ fontSizePx: size, fontWeight: weight }),
    body: record({ fontSizePx: size, fontWeight: weight }),
  }),
  watermark: record({ enabled: z.boolean(), text: label(32), box }),
  captionStyle: record({
    fontSizePx: size, fontWeight: weight, color: ColorSchema, background: ColorSchema,
    align: z.enum(["left", "center", "right"]), box,
  }),
  complianceFooter: footer.default({
    enabled: false, text: "", box: DEFAULT_FOOTER_BOX,
  }),
  safeZonePreset: z.enum(["9:16", "16:9", "1:1"]),
  outroText: label(64).or(z.literal("")).default(""),
  createdAt: timestamp,
  updatedAt: timestamp,
}).refine(kit => Date.parse(kit.updatedAt) >= Date.parse(kit.createdAt), {
  message: "更新时间不能早于创建时间", path: ["updatedAt"],
});

export type BrandKit = z.infer<typeof BrandKitSchema>;
