import React from "react";
import { resolvePhaseProgress } from "@milkfish/schema";
import { type EffectPreviewProps } from "../../../core";
import { RevealCards } from "../../../core/RevealCards";
import { paramsSchema, type Params } from "./schema";

export function Preview({ locale, timeMs, durationMs, timing, aspectRatio, palette, params, transparentBg, contentHeight, className }: EffectPreviewProps<Params>) {
  const phase = resolvePhaseProgress(timeMs, durationMs, timing);
  const input = paramsSchema.safeParse(params);
  if (!input.success) return <svg><text fill={palette.tokens.inkSecondary} y="50%">{locale === "en" ? "Invalid input" : "参数无效"}</text></svg>;
  return <RevealCards transparentBg={transparentBg} contentHeight={contentHeight} aspectRatio={aspectRatio} palette={palette} className={className} phase={phase}
    heading={input.data.heading} rows={input.data.metrics} />;
}
