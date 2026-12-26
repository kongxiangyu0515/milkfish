import { z } from "zod";
import type { CompiledStoryboard } from "../storyboard";
export * from "./mapping";
import { exportStoryboardSrtMarkers } from "./srt";
export * from "./srt";
import { exportStoryboardRemotionTsx } from "./remotion";
export * from "./remotion";
import { exportStoryboardJianyingPlan } from "./jianying";
export * from "./jianying";
import { exportStoryboardCssTimeline } from "./css";
export * from "./css";
import { exportStoryboardGsapTimeline } from "./gsap";
export * from "./gsap";
import { exportStoryboardAfterEffectsJsx } from "./after-effects";
export * from "./after-effects";
import { exportStoryboardFcpxml } from "./fcpxml";
export * from "./fcpxml";

export const STORYBOARD_EXPORT_FORMATS = [
  "srt", "remotion-tsx", "jianying-json", "css-timeline", "gsap-js", "after-effects-jsx", "fcpxml",
] as const;
export const StoryboardExportFormatSchema = z.enum(STORYBOARD_EXPORT_FORMATS);
export type StoryboardExportFormat = z.infer<typeof StoryboardExportFormatSchema>;

const exporters = {
  srt: { extension: ".srt", mimeType: "application/x-subrip", render: exportStoryboardSrtMarkers },
  "remotion-tsx": { extension: ".tsx", mimeType: "text/typescript", render: exportStoryboardRemotionTsx },
  "jianying-json": {
    extension: ".json", mimeType: "application/json",
    render: compiled => JSON.stringify(exportStoryboardJianyingPlan(compiled), null, 2),
  },
  "css-timeline": { extension: ".css", mimeType: "text/css", render: exportStoryboardCssTimeline },
  "gsap-js": { extension: ".js", mimeType: "text/javascript", render: exportStoryboardGsapTimeline },
  "after-effects-jsx": { extension: ".jsx", mimeType: "text/javascript", render: exportStoryboardAfterEffectsJsx },
  fcpxml: { extension: ".fcpxml", mimeType: "application/xml", render: exportStoryboardFcpxml },
} satisfies Record<StoryboardExportFormat, {
  extension: string; mimeType: string; render: (compiled: CompiledStoryboard) => string;
}>;

export function exportStoryboardByFormat(compiled: CompiledStoryboard, format: StoryboardExportFormat) {
  const { extension, mimeType, render } = exporters[StoryboardExportFormatSchema.parse(format)];
  // Each public renderer validates the single-track timeline before producing content.
  return { format, extension, mimeType, content: render(compiled) };
}
