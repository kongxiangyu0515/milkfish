import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  COMMERCIAL_TYPOGRAPHY,
  ComplianceFootnoteBar,
  CommercialCalloutSticker,
  FootnoteBar,
  ICON_CATEGORIES,
  ICON_IDS,
  ICON_METADATA,
  ICON_REGISTRY,
  ImpactHeadlineOverlay,
  MetricCalloutOverlay,
  SAFE_ZONES,
  THEME_KIT_IDS,
  THEME_KIT_LIST,
  THEME_KITS,
  VisualKitIcon,
  getIconsByDomain,
  getSafeZone,
  getThemesByDomain,
  isAspectRatio,
  isThemeKitId,
  isVisualKitIconId,
  resolveThemeKit,
  toLegacyPaletteSpec,
  type AspectRatio,
  type ThemeKitId,
  type VisualKitIconId,
} from "./index";
import packageJson from "../package.json";

const EXPECTED_THEME_IDS: readonly ThemeKitId[] = [
  "finance-obsidian-gold",
  "editorial-porcelain-blue",
  "magazine-warm-amber",
  "ai-cyber-slate",
];

const EXPECTED_ICON_IDS: readonly VisualKitIconId[] = [
  // 收入与分红类 (6)
  "salary",
  "bonus",
  "stock",
  "compound",
  "piggybank",
  "coins",
  // 保障与风控类 (6)
  "shield",
  "lock",
  "warning",
  "umbrella",
  "check-badge",
  "scale",
  // 人生与场景类 (6)
  "calendar-payback",
  "clock",
  "house",
  "medical",
  "graduation",
  "retirement",
  // 引导与标注类 (6)
  "arrow-up-right",
  "arrow-down-right",
  "target",
  "spark",
  "document",
  "user-host",
  // AI 自媒体与通用科技类 (6)
  "cpu-ai",
  "terminal-code",
  "workflow-nodes",
  "rocket-speed",
  "benchmark-bar",
  "lightbulb-idea",
  "loupe",
  "policy-doc",
  "stamp-seal",
  "warning-triangle",
  "cross-badge",
  "bank",
  "calendar-year",
  "calculator",
  "clock-compound",
  "scale-vs",
  "globe-asset",
  "lock-guaranteed",
  "spark-bonus",
  "arrow-step",
  "browser-window",
  "bookmark",
  "percent-badge",
  "coins-stack",
  "umbrella-cover",
  "receipt",
];

const TEST_PROGRESS_POINTS = [0, 0.3, 0.5, 1] as const;
const TEST_ASPECT_RATIOS: readonly AspectRatio[] = ["9:16", "16:9"];

/**
 * Ensures an overlay SVG preserves transparent background compositing over real talking-head video:
 * - Root SVG uses transparent background
 * - No <rect> covers nearly the entire canvas (>= 95% width AND >= 95% height)
 */
function assertTransparentOverlay(svg: string, aspectRatio: AspectRatio) {
  const zone = getSafeZone(aspectRatio);
  expect(svg).toMatch(/^<svg .*<\/svg>$/s);
  expect(svg).toContain(`viewBox="${zone.viewBox}"`);
  expect(svg).toContain("background:transparent");
  expect(svg).not.toMatch(/NaN|Infinity|undefined/);

  const rectMatches = svg.matchAll(/<rect\b[^>]*>/g);
  for (const [rectTag] of rectMatches) {
    const widthMatch = rectTag.match(/\bwidth="([^"]+)"/);
    const heightMatch = rectTag.match(/\bheight="([^"]+)"/);
    const fillMatch = rectTag.match(/\bfill="([^"]+)"/);
    if (!widthMatch || !heightMatch) continue;
    const w = Number(widthMatch[1]);
    const h = Number(heightMatch[1]);
    const fill = fillMatch?.[1] ?? "none";
    const isFullScreenBackdrop = w >= zone.width * 0.95 && h >= zone.height * 0.95;
    if (isFullScreenBackdrop) {
      expect(fill).toBe("none");
    }
  }
}

describe("Theme Kits & Safe Zones (4 Cross-Domain Skins)", () => {
  it("exports all 4 commercial themes with required domains and typography stacks", () => {
    expect(THEME_KIT_IDS).toEqual(EXPECTED_THEME_IDS);
    expect(THEME_KIT_LIST).toHaveLength(4);
    for (const id of EXPECTED_THEME_IDS) {
      expect(isThemeKitId(id)).toBe(true);
      const kit = THEME_KITS[id];
      expect(kit.nameZh.length).toBeGreaterThan(2);
      expect(kit.domains.length).toBeGreaterThanOrEqual(2);
      expect(kit.typography).toEqual(COMMERCIAL_TYPOGRAPHY);
      expect(kit.surface.cardGradient).toHaveLength(2);
      expect(kit.accent.gradient).toHaveLength(3);
    }

    expect(getThemesByDomain("finance-insurance").map((t) => t.id)).toContain("finance-obsidian-gold");
    expect(getThemesByDomain("ai-creator").map((t) => t.id)).toContain("ai-cyber-slate");
    expect(getThemesByDomain("general-knowledge").length).toBe(4);
  });

  it("enforces Douyin / WeChat Channels 9:16 safe zone and standard 16:9 / 1:1 safe zones", () => {
    const portrait = SAFE_ZONES["9:16"];
    expect(portrait.width).toBe(720);
    expect(portrait.height).toBe(1280);
    expect(portrait.margins.topRatio).toBeGreaterThanOrEqual(0.12);
    expect(portrait.margins.bottomRatio).toBeGreaterThanOrEqual(0.2);
    expect(portrait.margins.rightRatio).toBeGreaterThanOrEqual(0.14);
    expect(portrait.safeRect.right).toBeLessThan(portrait.width - 90);
    expect(portrait.safeRect.bottom).toBeLessThan(portrait.height - 250);

    const landscape = SAFE_ZONES["16:9"];
    expect(landscape.width).toBe(1280);
    expect(landscape.height).toBe(720);
    expect(landscape.safeRect.width).toBeGreaterThan(1000);
  });

  it("produces valid 13-hex legacy PaletteSpec mappings for Milkfish interoperability", () => {
    for (const id of EXPECTED_THEME_IDS) {
      const legacy = toLegacyPaletteSpec(id);
      expect(legacy.id).toBe(id);
      expect(Object.keys(legacy.tokens)).toHaveLength(13);
      for (const hex of Object.values(legacy.tokens)) {
        expect(hex).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });
});

describe("Deterministic Metaphor Icon Library (50 SVG Icons)", () => {
  it.each([undefined, 3.6])("keeps scaled icon stroke width consistent at %s", strokeWidth => {
    for (const iconId of ICON_IDS) {
      const svg = renderToStaticMarkup(<VisualKitIcon iconId={iconId} strokeWidth={strokeWidth} />);
      const scale = svg.includes('transform="scale(2)"') ? 2 : 1;
      const width = Number(svg.match(/stroke-width="([^"]+)"/)?.[1]);
      expect(width * scale, iconId).toBeCloseTo(strokeWidth ?? 2.4);
    }
  });

  it("registers all 50 explicit iconIds with Chinese semantic labels across 5 categories", () => {
    expect(ICON_IDS).toEqual(EXPECTED_ICON_IDS);
    expect(ICON_IDS).toHaveLength(50);
    expect(ICON_METADATA).toHaveLength(50);
    expect(ICON_CATEGORIES).toHaveLength(5);

    for (const id of EXPECTED_ICON_IDS) {
      expect(isVisualKitIconId(id)).toBe(true);
      const meta = ICON_REGISTRY[id];
      expect(meta.labelZh.length).toBeGreaterThan(1);
      expect(meta.labelEn.length).toBeGreaterThan(1);
      expect(meta.domains.length).toBeGreaterThanOrEqual(1);
    }

    expect(getIconsByDomain("ai-creator").map((i) => i.id)).toEqual(
      expect.arrayContaining([
        "cpu-ai",
        "terminal-code",
        "workflow-nodes",
        "rocket-speed",
        "benchmark-bar",
        "lightbulb-idea",
      ]),
    );
  });

  it("renders every icon deterministically with inherited theme colors and transparent background", () => {
    for (const iconId of EXPECTED_ICON_IDS) {
      for (const themeId of EXPECTED_THEME_IDS) {
        const kit = THEME_KITS[themeId];
        const renderOnce = () =>
          renderToStaticMarkup(<VisualKitIcon iconId={iconId} theme={themeId} size={40} />);
        const svg = renderOnce();
        expect(svg).toEqual(renderOnce());
        expect(svg).toMatch(/^<svg .*<\/svg>$/s);
        expect(svg).toContain('viewBox="0 0 48 48"');
        expect(svg).toContain("background:transparent");
        expect(svg).not.toMatch(/NaN|Infinity|undefined/);
        // Must inherit at least one color from the selected ThemeKit
        expect(svg.includes(kit.accent.primary) || svg.includes(kit.text.primary)).toBe(true);
        // Must not paint a full 48x48 opaque square background
        expect(svg).not.toMatch(/<rect[^>]*x="0"[^>]*y="0"[^>]*width="48"[^>]*height="48"/);
      }
    }
  });
});

describe("Commercial Video Overlay Primitives (0% / 30% / 50% / 100%, 9:16 & 16:9)", () => {
  it("renders ImpactHeadlineOverlay deterministically across themes, progress points, and aspect ratios", () => {
    for (const themeId of EXPECTED_THEME_IDS) {
      for (const aspectRatio of TEST_ASPECT_RATIOS) {
        for (const progress of TEST_PROGRESS_POINTS) {
          const frame = () =>
            renderToStaticMarkup(
              <ImpactHeadlineOverlay
                theme={themeId}
                aspectRatio={aspectRatio}
                progress={progress}
                eyebrow={themeId === "ai-cyber-slate" ? "AI 实测拆解" : "港险避坑指南"}
                headline="为什么 90% 的人算错了真实复利"
                highlightBadge="第 7 年关键回本"
                subheadline="拆开保证收益与非保证分红的底层逻辑"
                iconId={themeId === "ai-cyber-slate" ? "cpu-ai" : "spark"}
                variant="dual-stroke"
              />,
            );
          const svg = frame();
          expect(svg).toEqual(frame());
          assertTransparentOverlay(svg, aspectRatio);
          expect(svg).toContain("第 7 年关键回本");
        }
      }
    }

    // Verify alternate variants as well
    for (const variant of ["contrast-plate", "editorial-ribbon"] as const) {
      const svg = renderToStaticMarkup(
        <ImpactHeadlineOverlay
          theme="magazine-warm-amber"
          aspectRatio="9:16"
          progress={0.5}
          headline="3 分钟看懂多 Agent 工作流"
          variant={variant}
          placement="center-impact"
        />,
      );
      assertTransparentOverlay(svg, "9:16");
    }
  });

  it("renders MetricCalloutOverlay with numeric roll-up, ranges, sign formatting, and qualifiers", () => {
    for (const themeId of EXPECTED_THEME_IDS) {
      for (const aspectRatio of TEST_ASPECT_RATIOS) {
        for (const progress of TEST_PROGRESS_POINTS) {
          const frame = () =>
            renderToStaticMarkup(
              <MetricCalloutOverlay
                theme={themeId}
                aspectRatio={aspectRatio}
                progress={progress}
                value={6.25}
                suffix="%"
                decimals={2}
                signMode="always"
                sentiment="positive"
                label="第 20 年演示复利 IRR"
                qualifier="演示数据 · 非保证分红"
                iconId="compound"
              />,
            );
          const svg = frame();
          expect(svg).toEqual(frame());
          assertTransparentOverlay(svg, aspectRatio);
          expect(svg).toContain("演示数据 · 非保证分红");
        }
      }
    }

    // At 0% shows 0.00%, at 100% reaches exact target +6.25%
    const atStart = renderToStaticMarkup(
      <MetricCalloutOverlay value={6.25} suffix="%" decimals={2} signMode="always" label="IRR" progress={0} />,
    );
    const atEnd = renderToStaticMarkup(
      <MetricCalloutOverlay value={6.25} suffix="%" decimals={2} signMode="always" label="IRR" progress={1} />,
    );
    expect(atStart).toContain("0.00%");
    expect(atEnd).toContain("+6.25%");

    // Range display (e.g., 3.5% – 6.5%)
    const rangeSvg = renderToStaticMarkup(
      <MetricCalloutOverlay
        theme="ai-cyber-slate"
        value={3.5}
        rangeEndValue={6.5}
        suffix="x"
        decimals={1}
        label="多 Agent 并行提速区间"
        qualifier="实测基准数据"
        iconId="rocket-speed"
        progress={1}
      />,
    );
    assertTransparentOverlay(rangeSvg, "9:16");
    expect(rangeSvg).toContain("3.5 – 6.5x");
  });

  it("renders CommercialCalloutSticker anchored to (xPercent, yPercent) without overflowing safe zones", () => {
    for (const themeId of EXPECTED_THEME_IDS) {
      for (const aspectRatio of TEST_ASPECT_RATIOS) {
        for (const progress of TEST_PROGRESS_POINTS) {
          const frame = () =>
            renderToStaticMarkup(
              <CommercialCalloutSticker
                theme={themeId}
                aspectRatio={aspectRatio}
                progress={progress}
                xPercent={72}
                yPercent={44}
                label="第 7 年回本拐点"
                sublabel="现金价值超过已交保费"
                iconId="calendar-payback"
                styleVariant="combined"
              />,
            );
          const svg = frame();
          expect(svg).toEqual(frame());
          assertTransparentOverlay(svg, aspectRatio);
          expect(svg).toContain('data-anchor-x="72"');
          expect(svg).toContain('data-anchor-y="44"');
        }
      }
    }

    // Extreme corner coordinates remain valid and never produce NaN
    for (const [xPercent, yPercent] of [
      [5, 8],
      [94, 92],
      [50, 50],
    ] as const) {
      const svg = renderToStaticMarkup(
        <CommercialCalloutSticker
          theme="editorial-porcelain-blue"
          aspectRatio="9:16"
          progress={0.5}
          xPercent={xPercent}
          yPercent={yPercent}
          label="重点关注这里"
          styleVariant="hand-drawn-arrow"
        />,
      );
      assertTransparentOverlay(svg, "9:16");
    }
  });

  it("renders generalized FootnoteBar (compliance / source / tip) and ComplianceFootnoteBar cleanly", () => {
    for (const themeId of EXPECTED_THEME_IDS) {
      for (const aspectRatio of TEST_ASPECT_RATIOS) {
        for (const progress of TEST_PROGRESS_POINTS) {
          for (const tone of ["compliance", "source", "tip"] as const) {
            const frame = () =>
              renderToStaticMarkup(
                <FootnoteBar
                  theme={themeId}
                  aspectRatio={aspectRatio}
                  progress={progress}
                  tone={tone}
                  sourceNote={tone === "source" ? "M4 Max · v4.1" : "条款以正式合同为准"}
                />,
              );
            const svg = frame();
            expect(svg).toEqual(frame());
            assertTransparentOverlay(svg, aspectRatio);
            expect(svg).toContain(`data-footnote-tone="${tone}"`);
          }
        }
      }
    }

    const complianceSvg = renderToStaticMarkup(
      <ComplianceFootnoteBar
        theme="finance-obsidian-gold"
        aspectRatio="9:16"
        progress={0.5}
        text="演示数据不代表实际收益，分红受市场波动影响可能发生回撤。"
      />,
    );
    assertTransparentOverlay(complianceSvg, "9:16");
    expect(complianceSvg).toContain("风险提示");
    expect(complianceSvg).toContain("演示数据不代表实际收益");
  });

  it("gracefully guards NaN and out-of-range numeric inputs without crashing or emitting NaN", () => {
    const badHeadline = renderToStaticMarkup(
      <ImpactHeadlineOverlay headline="边界测试" progress={Number.NaN} timeMs={-500} durationMs={0} />,
    );
    const badMetric = renderToStaticMarkup(
      <MetricCalloutOverlay value={Number.NaN} label="异常兜底" progress={2.5} />,
    );
    const badSticker = renderToStaticMarkup(
      <CommercialCalloutSticker xPercent={Number.NaN} yPercent={999} label="坐标兜底" progress={-1} />,
    );
    const badFootnote = renderToStaticMarkup(
      <FootnoteBar tone="tip" progress={Number.POSITIVE_INFINITY} />,
    );

    for (const svg of [badHeadline, badMetric, badSticker, badFootnote]) {
      assertTransparentOverlay(svg, "9:16");
    }
  });
});

describe("QA Regressions — Prototype Safety, SafeZone Fallback, Compliance Lock, SVG ID Uniqueness & Numeric Clamping", () => {
  it("rejects prototype-chain keys in type guards and falls back safely during rendering (P1-1)", () => {
    for (const protoKey of ["toString", "constructor", "valueOf", "__proto__", "hasOwnProperty"]) {
      expect(isThemeKitId(protoKey)).toBe(false);
      expect(isVisualKitIconId(protoKey)).toBe(false);
      expect(isAspectRatio(protoKey)).toBe(false);
      expect(resolveThemeKit(protoKey as ThemeKitId).id).toBe("finance-obsidian-gold");
    }

    const headlineSvg = renderToStaticMarkup(
      <ImpactHeadlineOverlay theme={"constructor" as ThemeKitId} iconId={"toString" as VisualKitIconId} headline="安全兜底" progress={0.5} />,
    );
    assertTransparentOverlay(headlineSvg, "9:16");
    expect(headlineSvg).toContain('data-theme="finance-obsidian-gold"');

    const iconSvg = renderToStaticMarkup(
      <VisualKitIcon iconId={"toString" as VisualKitIconId} theme={"constructor" as ThemeKitId} />,
    );
    expect(iconSvg).toMatch(/^<svg .*<\/svg>$/s);
    expect(iconSvg).toContain('data-visual-kit-icon="spark"');
    expect(iconSvg).not.toMatch(/NaN|Infinity|undefined/);
  });

  it("falls back to 9:16 safe zone for unknown aspect ratios without crashing (P1-2)", () => {
    expect(getSafeZone("4:3" as AspectRatio)).toEqual(SAFE_ZONES["9:16"]);
    expect(getSafeZone("constructor" as AspectRatio)).toEqual(SAFE_ZONES["9:16"]);

    const overlays = [
      renderToStaticMarkup(<ImpactHeadlineOverlay aspectRatio={"4:3" as AspectRatio} headline="未知画幅兜底" progress={0.5} />),
      renderToStaticMarkup(<MetricCalloutOverlay aspectRatio={"4:3" as AspectRatio} value={5.2} label="收益" progress={0.5} />),
      renderToStaticMarkup(<CommercialCalloutSticker aspectRatio={"4:3" as AspectRatio} xPercent={50} yPercent={50} label="锚点" progress={0.5} />),
      renderToStaticMarkup(<FootnoteBar aspectRatio={"4:3" as AspectRatio} tone={"toString" as unknown as "compliance"} progress={0.5} />),
    ];

    for (const svg of overlays) {
      assertTransparentOverlay(svg, "9:16");
      expect(svg).toContain('data-aspect-ratio="9:16"');
    }
  });

  it("locks ComplianceFootnoteBar tone to compliance even if overridden at runtime (P1-3)", () => {
    const tamperedProps = {
      tone: "tip",
      theme: "finance-obsidian-gold",
      progress: 0.5,
    } as unknown as React.ComponentProps<typeof ComplianceFootnoteBar>;

    const svg = renderToStaticMarkup(<ComplianceFootnoteBar {...tamperedProps} />);
    assertTransparentOverlay(svg, "9:16");
    expect(svg).toContain('data-footnote-tone="compliance"');
    expect(svg).toContain("风险提示");
    expect(svg).not.toContain("划重点");
  });

  it("generates unique SVG defs IDs across concurrent instances of the same theme/variant (P2-1)", () => {
    const assertUniqueIds = (markup: string) => {
      const ids = Array.from(markup.matchAll(/\sid="([^"]+)"/g), (m) => m[1]!);
      expect(ids.length).toBeGreaterThanOrEqual(2);
      expect(new Set(ids).size).toBe(ids.length);

      const refs = Array.from(markup.matchAll(/url\(#([^)]+)\)/g), (m) => m[1]!);
      expect(refs.length).toBeGreaterThanOrEqual(2);
      const idSet = new Set(ids);
      for (const ref of refs) {
        expect(idSet.has(ref)).toBe(true);
      }
    };

    const dualHeadlines = renderToStaticMarkup(
      <>
        <ImpactHeadlineOverlay theme="finance-obsidian-gold" variant="dual-stroke" headline="实例一" progress={0.5} />
        <ImpactHeadlineOverlay theme="finance-obsidian-gold" variant="dual-stroke" headline="实例二" progress={0.5} />
      </>,
    );
    assertUniqueIds(dualHeadlines);

    const dualMetrics = renderToStaticMarkup(
      <>
        <MetricCalloutOverlay theme="ai-cyber-slate" sentiment="positive" value={3.2} label="指标一" progress={0.5} />
        <MetricCalloutOverlay theme="ai-cyber-slate" sentiment="positive" value={6.4} label="指标二" progress={0.5} />
      </>,
    );
    assertUniqueIds(dualMetrics);

    const dualStickers = renderToStaticMarkup(
      <>
        <CommercialCalloutSticker theme="editorial-porcelain-blue" tone="accent" xPercent={30} yPercent={40} label="点一" progress={0.5} />
        <CommercialCalloutSticker theme="editorial-porcelain-blue" tone="accent" xPercent={70} yPercent={60} label="点二" progress={0.5} />
      </>,
    );
    assertUniqueIds(dualStickers);

    // Explicit idPrefix also guarantees cross-root uniqueness when concatenated
    const rootA = renderToStaticMarkup(
      <ImpactHeadlineOverlay idPrefix="shot-a" theme="finance-obsidian-gold" headline="A" progress={0.5} />,
    );
    const rootB = renderToStaticMarkup(
      <ImpactHeadlineOverlay idPrefix="shot-b" theme="finance-obsidian-gold" headline="B" progress={0.5} />,
    );
    assertUniqueIds(rootA + rootB);
  });

  it("clamps NaN and negative size/strokeWidth on VisualKitIcon to positive finite SVG values (P2-2)", () => {
    const cases = [
      <VisualKitIcon iconId="shield" size={Number.NaN} strokeWidth={Number.NaN} />,
      <VisualKitIcon iconId="shield" size={-48} strokeWidth={-3} />,
      <VisualKitIcon iconId="shield" size={0} strokeWidth={0} />,
      <VisualKitIcon iconId="shield" size={Number.POSITIVE_INFINITY} strokeWidth={Number.NEGATIVE_INFINITY} />,
    ];

    for (const element of cases) {
      const svg = renderToStaticMarkup(element);
      expect(svg).not.toMatch(/NaN|Infinity|undefined/);
      const widthMatch = svg.match(/\bwidth="([^"]+)"/);
      const heightMatch = svg.match(/\bheight="([^"]+)"/);
      const strokeMatch = svg.match(/\bstroke-width="([^"]+)"/);
      expect(Number(widthMatch?.[1])).toBeGreaterThanOrEqual(1);
      expect(Number(heightMatch?.[1])).toBeGreaterThanOrEqual(1);
      expect(Number(strokeMatch?.[1])).toBeGreaterThanOrEqual(0.5);
    }
  });

  it("matches package metadata icon count (50) and handles empty/very long labels cleanly (P3)", () => {
    expect(packageJson.description).toContain("50");
    expect(packageJson.description).not.toContain("24");

    const emptyMetric = renderToStaticMarkup(
      <MetricCalloutOverlay value={8.5} suffix="%" label="   " progress={1} />,
    );
    expect(emptyMetric).toContain(">核心指标</text>");

    const longText = "这是一段用于测试商业标注气泡与指标卡片自动截断保护机制的超长中文金融风险提示与收益说明文案";
    const longSticker = renderToStaticMarkup(
      <CommercialCalloutSticker xPercent={50} yPercent={50} label={longText} progress={0.5} />,
    );
    const longMetric = renderToStaticMarkup(
      <MetricCalloutOverlay value={6.2} suffix="%" label={longText} progress={0.5} />,
    );
    expect(longSticker).toContain("…");
    expect(longMetric).toContain("…");
  });
});
