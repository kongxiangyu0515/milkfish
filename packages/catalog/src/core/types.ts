import type { z } from "zod";
import type React from "react";
import type { TimingModel, PaletteSpec, AspectRatio, EffectSpec, TargetToolId, AdapterRecipe } from "@milkfish/schema";

export interface EffectPreviewProps<TParams = Record<string, unknown>> {
  timeMs: number;
  durationMs: number;
  timing: TimingModel;
  aspectRatio: AspectRatio;
  palette: PaletteSpec;
  params: TParams;
  /** Optional language for labels drawn by the preview itself. */
  locale?: "zh" | "en";
  className?: string;
  transparentBg?: boolean;
  /** Fraction of the portrait stage reserved for the graphic in a composite. */
  contentHeight?: number;
}

export interface EffectModule<TParams = Record<string, unknown>> {
  spec: EffectSpec;
  adapters: Record<TargetToolId, AdapterRecipe>;
  paramsSchema: z.ZodType<TParams>;
  defaultParams: TParams;
  Preview: React.ComponentType<EffectPreviewProps<TParams>>;
}
