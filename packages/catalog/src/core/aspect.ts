import type { AspectRatio } from "@milkfish/schema";

const sizes = { "16:9": [1280, 720], "9:16": [720, 1280], "1:1": [1000, 1000] } as const;

export function getViewport(aspectRatio: AspectRatio) {
  const [width, height]: readonly [number, number] = sizes[aspectRatio];
  return {
    aspectRatio, width, height, viewBox: `0 0 ${width} ${height}`,
    isPortrait: height > width, isSquare: height === width, isLandscape: width > height,
    safePaddingX: Math.round(width * 0.06), safePaddingY: Math.round(height * 0.06),
  };
}

export type ViewportMetrics = ReturnType<typeof getViewport>;
