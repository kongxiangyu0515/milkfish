import { z } from "zod";
import { id, localized, text } from "./common";

export const PALETTE_TOKEN_KEYS = [
  "bg", "surface", "surfaceAlt", "inkPrimary", "inkSecondary", "inkMuted",
  "accent", "accentAlt", "accentSoft", "stroke", "highlight", "danger", "success",
] as const;

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
export const PaletteTokensSchema = z.object(Object.fromEntries(
  PALETTE_TOKEN_KEYS.map(key => [key, hex])
) as Record<typeof PALETTE_TOKEN_KEYS[number], typeof hex>).strict();

export const PaletteSpecSchema = z.object({
  id, ...localized, mode: z.enum(["light", "dark", "wireframe"]),
  tags: z.array(text), tokens: PaletteTokensSchema,
}).strict();

export type PaletteTokens = z.infer<typeof PaletteTokensSchema>;
export type PaletteSpec = z.infer<typeof PaletteSpecSchema>;
