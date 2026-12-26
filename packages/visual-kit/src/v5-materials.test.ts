import { expect, it } from "vitest";
import { buildRoughCirclePath, buildRoughHighlightPath, buildRoughStampRectPath, buildRoughUnderlinePath,
  V5_MATERIAL_TOKENS as materials, V5_MOTION_PROFILES as timing, V5_SAFE_ZONE_1080X1920 as safe,
  V5_TYPE_SCALE as type } from "./index";

it("uses deterministic brush samples regardless of scrub order", () => {
  for (const draw of [
    (seed: number) => buildRoughHighlightPath(20,40,192,32,seed),
    (seed: number) => buildRoughUnderlinePath(20,40,192,seed),
    (seed: number) => buildRoughCirclePath(40,40,30,18,seed),
    (seed: number) => buildRoughStampRectPath(20,40,192,32,seed),
  ]) {
    const first = draw(13);
    expect(first).toMatch(/^M[-.0-9 MLQZ]+$/);
    expect(draw(23)).not.toEqual(first);
    expect(draw(13)).toEqual(first);
  }
  expect(buildRoughUnderlinePath(0,0,160).match(/Q/g)).toHaveLength(2);
  expect(buildRoughStampRectPath(0,0,0,0)).toMatch(/^M(?!.*NaN).*Z$/);
});

it("shares the paper identity, double shadows and protected calm timing", () => {
  expect(materials["warm-xuan-paper"]).toBe(materials["paper-excerpt"]);
  for (const m of Object.values(materials)) {
    expect(m.shadows).toHaveLength(2);
    expect(m.topEdge.colors.length).toBe(m.topEdge.opacity.length);
  }
  expect(materials["browser-evidence"].loupe.scale).toBe(1.28);
  expect(Object.keys(timing)).toHaveLength(5);
  expect(timing["calm-risk"]).not.toHaveProperty("shakeFrames");
  expect(timing["calm-risk"].easing).toBe("easeOutCubic");
  expect(timing["editorial-paper"].brushLeadMs).toBe(35);
  expect(timing["crisp-sticker"].preRollMs).toBe(-60);
  expect(timing["punch-kpi"].shakeFrames).toBe(4);
});

it("reserves a clear portrait rail, face, caption, disclosure and action strip", () => {
  const blocks = [safe.top, safe.rail, safe.face, safe.overlay, safe.caption, safe.compliance, safe.bottom];
  for (const [i,b] of blocks.entries()) {
    if (i) expect(b.y).toBeGreaterThanOrEqual(blocks[i-1]!.y + blocks[i-1]!.h);
    if (i && i < blocks.length-1) expect(b.x+b.w).toBeLessThanOrEqual(safe.right.x);
  }
  expect(safe.bottom.y + safe.bottom.h).toBe(1920);
  expect(type.kpi.unitRatio).toBe(3);
  expect(type.caption.maxChars).toBe(13);
  expect(type.table.rightRatio).toBeGreaterThanOrEqual(1.2);
});
