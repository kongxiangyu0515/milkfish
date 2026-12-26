import { type ThemeKitId, toLegacyPaletteSpec } from "@milkfish/visual-kit";

export const themes: Record<string, ThemeKitId> = {
  "noir-amber": "finance-obsidian-gold",
  "wireframe-neutral": "editorial-porcelain-blue",
  "matcha-editorial": "magazine-warm-amber",
  "cyber-graphite": "ai-cyber-slate",
};

export function commercialPalette(id: string) {
  const theme = themes[id];
  return theme && toLegacyPaletteSpec(theme);
}
