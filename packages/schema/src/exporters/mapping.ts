import type { CompiledShot } from "../storyboard";
import type { FontRoleSchema } from "../assets";
import type { z } from "zod";

// Suggested families, never a dependency on an installed or licensed font.
export const FONT_MAP = {
  jianying: { display: "思源黑体 Heavy", editorial: "思源宋体", sans: "思源黑体" },
  fcpxml: { display: "PingFang SC Semibold", editorial: "Songti SC", sans: "PingFang SC" },
  remotion: { display: "Noto Sans SC, sans-serif", editorial: "Noto Serif SC, serif", sans: "system-ui, sans-serif" },
  ae: { display: "SourceHanSansSC-Heavy", editorial: "SourceHanSerifSC-Regular", sans: "SourceHanSansSC-Regular" },
} satisfies Record<string, Record<z.infer<typeof FontRoleSchema>, string>>;

export function mapOverlay(shot: CompiledShot, target: keyof typeof FONT_MAP) {
  if (!shot.overlay && !shot.sfxHint && !shot.layoutMode) return undefined;
  const { typography, sticker, text } = shot.overlay ?? {};
  const style = typography?.textStyle;
  const tokens = shot.palette.tokens;
  const vector = sticker?.vector;
  return {
    sfxHint: shot.sfxHint, layoutMode: shot.layoutMode,
    ...(typography && style && {
      text, anchor: shot.overlay?.anchor, typographyId: typography.id, fontRole: typography.fontRole,
      family: FONT_MAP[target][typography.fontRole],
      style: { ...style, fill: tokens[style.fill], background: tokens[style.background], accent: tokens[style.accent] },
    }),
    ...(vector && { stickerId: sticker.id, vector: { ...vector, stroke: tokens[vector.stroke], highlight: tokens[vector.highlight] } }),
  };
}
