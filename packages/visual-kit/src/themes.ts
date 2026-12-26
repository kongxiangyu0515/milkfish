/**
 * Commercial-grade visual Theme Kits for short-video talking-head overlays.
 * Covers finance/insurance, AI creator/tech explainers, and general knowledge channels.
 * Designed for transparent compositing over real 9:16 / 16:9 / 1:1 footage.
 */

export type AspectRatio = "9:16" | "16:9" | "1:1";

export type VisualKitDomain = "finance-insurance" | "ai-creator" | "general-knowledge";

export type ThemeKitId =
  | "finance-obsidian-gold"
  | "editorial-porcelain-blue"
  | "magazine-warm-amber"
  | "ai-cyber-slate";

export interface SafeZoneSpec {
  /** Logical canvas dimensions matching Milkfish renderer viewBox conventions. */
  width: number;
  height: number;
  viewBox: string;
  /** Platform UI occlusion margins as ratios of canvas width/height. */
  margins: {
    topRatio: number;
    bottomRatio: number;
    leftRatio: number;
    rightRatio: number;
  };
  /** Precomputed pixel insets inside the logical canvas. */
  insetsPx: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
  /** Usable safe rectangle free of Douyin/WeChat Channels captions, status bars, and right action rails. */
  safeRect: {
    x: number;
    y: number;
    width: number;
    height: number;
    centerX: number;
    centerY: number;
    right: number;
    bottom: number;
  };
  /** Approximate vertical band where a talking-head speaker's face/chest typically sits. */
  speakerZone: {
    topY: number;
    bottomY: number;
  };
  platformNote: string;
}

function buildSafeZone(
  width: number,
  height: number,
  margins: { topRatio: number; bottomRatio: number; leftRatio: number; rightRatio: number },
  speakerBand: { topRatio: number; bottomRatio: number },
  platformNote: string,
): SafeZoneSpec {
  const top = Math.round(height * margins.topRatio);
  const bottom = Math.round(height * margins.bottomRatio);
  const left = Math.round(width * margins.leftRatio);
  const right = Math.round(width * margins.rightRatio);
  const safeWidth = width - left - right;
  const safeHeight = height - top - bottom;

  return {
    width,
    height,
    viewBox: `0 0 ${width} ${height}`,
    margins,
    insetsPx: { top, bottom, left, right },
    safeRect: {
      x: left,
      y: top,
      width: safeWidth,
      height: safeHeight,
      centerX: Math.round(left + safeWidth / 2),
      centerY: Math.round(top + safeHeight / 2),
      right: left + safeWidth,
      bottom: top + safeHeight,
    },
    speakerZone: {
      topY: Math.round(height * speakerBand.topRatio),
      bottomY: Math.round(height * speakerBand.bottomRatio),
    },
    platformNote,
  };
}

/**
 * Douyin / WeChat Channels (抖音/视频号) & standard landscape/square safe zone constants.
 * 9:16 reserves 14% top (status/tabs), 22% bottom (captions/account/CTA), 15% right (like/comment/share rail).
 */
export const SAFE_ZONES: Record<AspectRatio, SafeZoneSpec> = Object.freeze({
  "9:16": Object.freeze(buildSafeZone(
    720,
    1280,
    { topRatio: 0.14, bottomRatio: 0.22, leftRatio: 0.06, rightRatio: 0.15 },
    { topRatio: 0.2, bottomRatio: 0.56 },
    "Douyin & WeChat Channels 9:16 safe zone: avoids top tabs (14%), right engagement rail (15%), and bottom caption/CTA bar (22%).",
  )),
  "16:9": Object.freeze(buildSafeZone(
    1280,
    720,
    { topRatio: 0.08, bottomRatio: 0.11, leftRatio: 0.06, rightRatio: 0.06 },
    { topRatio: 0.16, bottomRatio: 0.72 },
    "Landscape 16:9 YouTube/Bilibili safe zone: avoids top title overlay and bottom scrubber/subtitle rail.",
  )),
  "1:1": Object.freeze(buildSafeZone(
    1000,
    1000,
    { topRatio: 0.08, bottomRatio: 0.12, leftRatio: 0.07, rightRatio: 0.07 },
    { topRatio: 0.18, bottomRatio: 0.64 },
    "Square 1:1 feed safe zone: balanced inset for Xiaohongshu / social feed cards.",
  )),
});

export function isAspectRatio(value: string): value is AspectRatio {
  return typeof value === "string" && Object.hasOwn(SAFE_ZONES, value);
}

export function getSafeZone(aspectRatio: AspectRatio = "9:16"): SafeZoneSpec {
  return isAspectRatio(aspectRatio) ? SAFE_ZONES[aspectRatio] : SAFE_ZONES["9:16"];
}

export interface ThemeTypography {
  /** Chinese headline / editorial display sans stack. */
  display: string;
  /** Clean Chinese body & caption sans stack. */
  body: string;
  /** Bold tabular monospace / DIN-style numeric stack for IRR, KPIs, and benchmarks. */
  numeric: string;
  weights: {
    regular: number;
    medium: number;
    bold: number;
    black: number;
  };
}

export const COMMERCIAL_TYPOGRAPHY: ThemeTypography = Object.freeze({
  display:
    '"PingFang SC", "HarmonyOS Sans SC", "Source Han Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, sans-serif',
  body:
    '"PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei", -apple-system, sans-serif',
  numeric:
    '"DIN Alternate", "Bahnschrift", "JetBrains Mono", "SF Mono", "Roboto Mono", ui-monospace, monospace',
  weights: Object.freeze({
    regular: 400,
    medium: 600,
    bold: 700,
    black: 900,
  }),
});

export interface LegacyPaletteTokens {
  bg: string;
  surface: string;
  surfaceAlt: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  accent: string;
  accentAlt: string;
  accentSoft: string;
  stroke: string;
  highlight: string;
  danger: string;
  success: string;
}

export interface ThemeKit {
  id: ThemeKitId;
  name: string;
  nameZh: string;
  tagline: string;
  taglineZh: string;
  mode: "dark" | "light" | "hybrid";
  domains: readonly VisualKitDomain[];
  useCases: readonly string[];
  /** Canvas ambient backdrop tokens (only for standalone preview backdrops, never painted full-screen by transparent overlays). */
  backdrop: {
    gradientCss: string;
    gradientStops: readonly [string, string, string];
  };
  /** Glassmorphic / layered card surfaces designed to float cleanly over live talking-head footage. */
  surface: {
    cardBg: string;
    cardGradient: readonly [string, string];
    cardOpacity: number;
    cardAltBg: string;
    contrastLayerBg: string;
    contrastLayerGradient: readonly [string, string];
    scrimBg: string;
    footnoteBg: string;
    border: string;
    borderStrong: string;
    innerHighlight: string;
    divider: string;
    blurPx: number;
  };
  text: {
    primary: string;
    secondary: string;
    muted: string;
    inverse: string;
    onAccent: string;
    footnote: string;
  };
  accent: {
    primary: string;
    secondary: string;
    highlight: string;
    softBg: string;
    gradient: readonly [string, string, string];
    glowColor: string;
  };
  /** Calibrated semantic colors for financial gains/drawdowns, risk warnings, and AI benchmarks. */
  financial: {
    positive: string;
    positiveSoft: string;
    negative: string;
    negativeSoft: string;
    caution: string;
    cautionSoft: string;
    verified: string;
    verifiedSoft: string;
  };
  /** Styling tokens tuned for viral hook headlines with crisp readability over busy real video frames. */
  headline: {
    fill: string;
    fillGradient: readonly [string, string];
    outerStroke: string;
    innerStroke: string;
    plateBg: string;
    plateBorder: string;
    highlightFill: string;
    highlightText: string;
  };
  shadows: {
    cardCss: string;
    elevatedCss: string;
    glowCss: string;
    svgDropShadow: {
      dx: number;
      dy: number;
      stdDeviation: number;
      color: string;
      opacity: number;
    };
    svgGlow: {
      stdDeviation: number;
      color: string;
      opacity: number;
    };
  };
  typography: ThemeTypography;
  safeZones: Record<AspectRatio, SafeZoneSpec>;
  /** 13-hex compatibility mapping for existing @milkfish/schema PaletteSpec consumers. */
  legacyTokens: LegacyPaletteTokens;
}

export const THEME_KITS: Record<ThemeKitId, ThemeKit> = {
  "finance-obsidian-gold": {
    id: "finance-obsidian-gold",
    name: "Finance Obsidian Gold",
    nameZh: "金融黑金·高净值港险风",
    tagline: "Private-banking translucent obsidian glass paired with liquid amber-gold metrics.",
    taglineZh: "深曜石半透明卡面 + 琥珀金数字高亮 + 柔和金边微光，适配港险、储蓄分红与高净值财富科普。",
    mode: "dark",
    domains: ["finance-insurance", "general-knowledge"],
    useCases: [
      "香港储蓄分红险 / IRR 复利拆解",
      "高净值家庭资产配置与信托科普",
      "宏观利率、黄金与跨境理财深度口播",
    ],
    backdrop: {
      gradientCss: "linear-gradient(155deg, #0D111A 0%, #151B27 52%, #090C13 100%)",
      gradientStops: ["#0D111A", "#151B27", "#090C13"],
    },
    surface: {
      cardBg: "rgba(12, 16, 24, 0.86)",
      cardGradient: ["#192030", "#0C1018"],
      cardOpacity: 0.9,
      cardAltBg: "rgba(28, 35, 50, 0.82)",
      contrastLayerBg: "rgba(232, 184, 92, 0.14)",
      contrastLayerGradient: ["#2B2314", "#18140C"],
      scrimBg: "rgba(7, 10, 16, 0.72)",
      footnoteBg: "rgba(10, 13, 20, 0.82)",
      border: "rgba(232, 184, 92, 0.36)",
      borderStrong: "rgba(245, 208, 122, 0.72)",
      innerHighlight: "rgba(255, 242, 204, 0.24)",
      divider: "rgba(232, 184, 92, 0.22)",
      blurPx: 14,
    },
    text: {
      primary: "#FAF6EE",
      secondary: "#DDD4C3",
      muted: "#A39988",
      inverse: "#14100A",
      onAccent: "#181207",
      footnote: "#C8C0B2",
    },
    accent: {
      primary: "#E8B85C",
      secondary: "#F5D07A",
      highlight: "#FFF0C2",
      softBg: "rgba(232, 184, 92, 0.16)",
      gradient: ["#FFF0C2", "#E8B85C", "#B88428"],
      glowColor: "#E8B85C",
    },
    financial: {
      positive: "#34D399",
      positiveSoft: "rgba(52, 211, 153, 0.16)",
      negative: "#FB7185",
      negativeSoft: "rgba(251, 113, 133, 0.16)",
      caution: "#FBBF24",
      cautionSoft: "rgba(251, 191, 36, 0.18)",
      verified: "#38BDF8",
      verifiedSoft: "rgba(56, 189, 248, 0.16)",
    },
    headline: {
      fill: "#FFF8E8",
      fillGradient: ["#FFFFFF", "#F6D98E"],
      outerStroke: "#090C12",
      innerStroke: "#8C621B",
      plateBg: "rgba(11, 14, 21, 0.82)",
      plateBorder: "rgba(232, 184, 92, 0.56)",
      highlightFill: "#E8B85C",
      highlightText: "#161108",
    },
    shadows: {
      cardCss: "0 18px 40px rgba(0, 0, 0, 0.46), 0 4px 12px rgba(0, 0, 0, 0.3)",
      elevatedCss: "0 24px 52px rgba(0, 0, 0, 0.56), 0 0 28px rgba(232, 184, 92, 0.18)",
      glowCss: "0 0 24px rgba(232, 184, 92, 0.34)",
      svgDropShadow: { dx: 0, dy: 10, stdDeviation: 14, color: "#05070B", opacity: 0.55 },
      svgGlow: { stdDeviation: 6, color: "#E8B85C", opacity: 0.34 },
    },
    typography: COMMERCIAL_TYPOGRAPHY,
    safeZones: SAFE_ZONES,
    legacyTokens: {
      bg: "#0C1018",
      surface: "#161D2B",
      surfaceAlt: "#222B3E",
      inkPrimary: "#FAF6EE",
      inkSecondary: "#DDD4C3",
      inkMuted: "#A39988",
      accent: "#E8B85C",
      accentAlt: "#F5D07A",
      accentSoft: "#2E2514",
      stroke: "#8F733E",
      highlight: "#FFF0C2",
      danger: "#FB7185",
      success: "#34D399",
    },
  },

  "editorial-porcelain-blue": {
    id: "editorial-porcelain-blue",
    name: "Editorial Porcelain Blue",
    nameZh: "专业白蓝·财新/研报科普风",
    tagline: "Crisp porcelain translucent cards with institutional deep ocean blue and clean data dividers.",
    taglineZh: "洁净瓷白半透明卡面 + 深海蓝主色 + 清晰数据分割线，适配研报拆解、理性金融与专业评测。",
    mode: "light",
    domains: ["finance-insurance", "ai-creator", "general-knowledge"],
    useCases: [
      "财新 / 券商研报级宏观与行业数据解读",
      "保单条款对比、理性险种测评与避坑指南",
      "AI 论文精读、模型评测榜单与商业分析",
    ],
    backdrop: {
      gradientCss: "linear-gradient(160deg, #F5F8FC 0%, #E7EFFA 55%, #DCE6F4 100%)",
      gradientStops: ["#F5F8FC", "#E7EFFA", "#DCE6F4"],
    },
    surface: {
      cardBg: "rgba(250, 252, 255, 0.92)",
      cardGradient: ["#FFFFFF", "#EEF4FC"],
      cardOpacity: 0.94,
      cardAltBg: "rgba(232, 240, 251, 0.88)",
      contrastLayerBg: "rgba(20, 71, 166, 0.94)",
      contrastLayerGradient: ["#1853BD", "#0E347A"],
      scrimBg: "rgba(15, 29, 51, 0.66)",
      footnoteBg: "rgba(247, 250, 255, 0.9)",
      border: "rgba(20, 71, 166, 0.2)",
      borderStrong: "rgba(20, 71, 166, 0.56)",
      innerHighlight: "rgba(255, 255, 255, 0.9)",
      divider: "#CBD8EA",
      blurPx: 12,
    },
    text: {
      primary: "#0F1D33",
      secondary: "#3A4E6C",
      muted: "#647896",
      inverse: "#FFFFFF",
      onAccent: "#FFFFFF",
      footnote: "#334663",
    },
    accent: {
      primary: "#1447A6",
      secondary: "#2563EB",
      highlight: "#3B82F6",
      softBg: "rgba(20, 71, 166, 0.1)",
      gradient: ["#2563EB", "#1447A6", "#0D3073"],
      glowColor: "#2563EB",
    },
    financial: {
      positive: "#0E8F64",
      positiveSoft: "rgba(14, 143, 100, 0.12)",
      negative: "#D92D20",
      negativeSoft: "rgba(217, 45, 32, 0.11)",
      caution: "#C26A09",
      cautionSoft: "rgba(194, 106, 9, 0.12)",
      verified: "#1447A6",
      verifiedSoft: "rgba(20, 71, 166, 0.11)",
    },
    headline: {
      fill: "#0F1D33",
      fillGradient: ["#122A54", "#1447A6"],
      outerStroke: "#FFFFFF",
      innerStroke: "#D9E6FA",
      plateBg: "rgba(252, 253, 255, 0.94)",
      plateBorder: "rgba(20, 71, 166, 0.34)",
      highlightFill: "#1447A6",
      highlightText: "#FFFFFF",
    },
    shadows: {
      cardCss: "0 14px 34px rgba(15, 35, 66, 0.16), 0 2px 8px rgba(15, 35, 66, 0.08)",
      elevatedCss: "0 20px 44px rgba(15, 35, 66, 0.22), 0 4px 12px rgba(20, 71, 166, 0.12)",
      glowCss: "0 0 20px rgba(37, 99, 235, 0.22)",
      svgDropShadow: { dx: 0, dy: 8, stdDeviation: 12, color: "#0F2342", opacity: 0.22 },
      svgGlow: { stdDeviation: 5, color: "#2563EB", opacity: 0.2 },
    },
    typography: COMMERCIAL_TYPOGRAPHY,
    safeZones: SAFE_ZONES,
    legacyTokens: {
      bg: "#F4F8FD",
      surface: "#FFFFFF",
      surfaceAlt: "#E8F0FB",
      inkPrimary: "#0F1D33",
      inkSecondary: "#3A4E6C",
      inkMuted: "#647896",
      accent: "#1447A6",
      accentAlt: "#2563EB",
      accentSoft: "#DCE8FA",
      stroke: "#9CB4D6",
      highlight: "#3B82F6",
      danger: "#D92D20",
      success: "#0E8F64",
    },
  },

  "magazine-warm-amber": {
    id: "magazine-warm-amber",
    name: "Magazine Warm Amber",
    nameZh: "杂志暖金·亲和力口播风",
    tagline: "Dual-layer warm parchment & espresso charcoal cards accented with caramel vermilion.",
    taglineZh: "暖米白/深炭双层卡面 + 焦糖橙/朱红重点标注 + 强可读性，适配家庭理财、生活方式与泛知识口播。",
    mode: "hybrid",
    domains: ["general-knowledge", "finance-insurance", "ai-creator"],
    useCases: [
      "家庭理财规划、教育金/养老金亲和力口播",
      "AI 工具效率教程、职场干货与书评知识号",
      "人物故事叙事、商业案例与生活消费决策",
    ],
    backdrop: {
      gradientCss: "linear-gradient(155deg, #FBF6EE 0%, #EFE2D0 55%, #241C17 100%)",
      gradientStops: ["#FBF6EE", "#EFE2D0", "#241C17"],
    },
    surface: {
      cardBg: "rgba(253, 248, 240, 0.93)",
      cardGradient: ["#FFFDF9", "#F5EADC"],
      cardOpacity: 0.94,
      cardAltBg: "rgba(243, 231, 215, 0.9)",
      contrastLayerBg: "rgba(35, 26, 21, 0.92)",
      contrastLayerGradient: ["#33261F", "#1E1612"],
      scrimBg: "rgba(28, 21, 16, 0.72)",
      footnoteBg: "rgba(34, 26, 21, 0.86)",
      border: "rgba(138, 96, 64, 0.26)",
      borderStrong: "rgba(217, 93, 36, 0.62)",
      innerHighlight: "rgba(255, 252, 246, 0.85)",
      divider: "rgba(138, 96, 64, 0.22)",
      blurPx: 12,
    },
    text: {
      primary: "#231A15",
      secondary: "#5B4A3E",
      muted: "#877364",
      inverse: "#FFF8EE",
      onAccent: "#FFFDF9",
      footnote: "#F3E8DA",
    },
    accent: {
      primary: "#D95D24",
      secondary: "#E03E2D",
      highlight: "#F2994A",
      softBg: "rgba(217, 93, 36, 0.13)",
      gradient: ["#F2994A", "#D95D24", "#C83726"],
      glowColor: "#E05A2B",
    },
    financial: {
      positive: "#1A875F",
      positiveSoft: "rgba(26, 135, 95, 0.13)",
      negative: "#D6362A",
      negativeSoft: "rgba(214, 54, 42, 0.13)",
      caution: "#C96A14",
      cautionSoft: "rgba(201, 106, 20, 0.15)",
      verified: "#B45309",
      verifiedSoft: "rgba(180, 83, 9, 0.13)",
    },
    headline: {
      fill: "#FFF9F0",
      fillGradient: ["#FFFFFF", "#FFE6C7"],
      outerStroke: "#241913",
      innerStroke: "#7A3415",
      plateBg: "rgba(35, 26, 21, 0.88)",
      plateBorder: "rgba(242, 153, 74, 0.62)",
      highlightFill: "#D95D24",
      highlightText: "#FFFDF9",
    },
    shadows: {
      cardCss: "0 16px 36px rgba(34, 22, 14, 0.22), 0 3px 10px rgba(34, 22, 14, 0.12)",
      elevatedCss: "0 22px 48px rgba(34, 22, 14, 0.3), 0 4px 16px rgba(217, 93, 36, 0.18)",
      glowCss: "0 0 22px rgba(217, 93, 36, 0.28)",
      svgDropShadow: { dx: 0, dy: 9, stdDeviation: 12, color: "#1E140D", opacity: 0.32 },
      svgGlow: { stdDeviation: 5, color: "#E05A2B", opacity: 0.26 },
    },
    typography: COMMERCIAL_TYPOGRAPHY,
    safeZones: SAFE_ZONES,
    legacyTokens: {
      bg: "#FAF4EA",
      surface: "#FFFDF9",
      surfaceAlt: "#F2E6D6",
      inkPrimary: "#231A15",
      inkSecondary: "#5B4A3E",
      inkMuted: "#877364",
      accent: "#D95D24",
      accentAlt: "#E03E2D",
      accentSoft: "#FBE3D3",
      stroke: "#B3937A",
      highlight: "#F2994A",
      danger: "#D6362A",
      success: "#1A875F",
    },
  },

  "ai-cyber-slate": {
    id: "ai-cyber-slate",
    name: "AI Cyber Slate",
    nameZh: "极客青蓝·AI 自媒体科技风",
    tagline: "Deep slate-graphite glass paired with electric cyan-blue signals and high-density telemetry cues.",
    taglineZh: "深岩灰半透明卡面 + 电光青蓝高亮 + 极客数据标尺，适配 AI 大模型测评、Agent 工作流与硬核科技口播。",
    mode: "dark",
    domains: ["ai-creator", "general-knowledge"],
    useCases: [
      "AI 大模型实测、Coding Agent 与 MCP 工作流演示",
      "开源项目快讯、算力/吞吐量 Benchmark 跑分对比",
      "科技数码评测、效率工具链与极客技术拆解",
    ],
    backdrop: {
      gradientCss: "linear-gradient(155deg, #0B111C 0%, #111A2B 50%, #080D16 100%)",
      gradientStops: ["#0B111C", "#111A2B", "#080D16"],
    },
    surface: {
      cardBg: "rgba(13, 19, 31, 0.87)",
      cardGradient: ["#18243A", "#0C121F"],
      cardOpacity: 0.91,
      cardAltBg: "rgba(24, 36, 58, 0.84)",
      contrastLayerBg: "rgba(56, 189, 248, 0.14)",
      contrastLayerGradient: ["#122A44", "#0C192B"],
      scrimBg: "rgba(6, 10, 18, 0.74)",
      footnoteBg: "rgba(10, 16, 27, 0.84)",
      border: "rgba(56, 189, 248, 0.34)",
      borderStrong: "rgba(56, 189, 248, 0.74)",
      innerHighlight: "rgba(186, 230, 253, 0.24)",
      divider: "rgba(56, 189, 248, 0.22)",
      blurPx: 14,
    },
    text: {
      primary: "#F1F6FF",
      secondary: "#C6D5EB",
      muted: "#8BA1BF",
      inverse: "#08101C",
      onAccent: "#06131F",
      footnote: "#B5C8E0",
    },
    accent: {
      primary: "#38BDF8",
      secondary: "#6366F1",
      highlight: "#7DD3FC",
      softBg: "rgba(56, 189, 248, 0.16)",
      gradient: ["#7DD3FC", "#38BDF8", "#6366F1"],
      glowColor: "#38BDF8",
    },
    financial: {
      positive: "#34D399",
      positiveSoft: "rgba(52, 211, 153, 0.16)",
      negative: "#FB7185",
      negativeSoft: "rgba(251, 113, 133, 0.16)",
      caution: "#FBBF24",
      cautionSoft: "rgba(251, 191, 36, 0.16)",
      verified: "#38BDF8",
      verifiedSoft: "rgba(56, 189, 248, 0.18)",
    },
    headline: {
      fill: "#F4F9FF",
      fillGradient: ["#FFFFFF", "#BAE6FD"],
      outerStroke: "#060B14",
      innerStroke: "#0F4C75",
      plateBg: "rgba(10, 16, 27, 0.84)",
      plateBorder: "rgba(56, 189, 248, 0.56)",
      highlightFill: "#38BDF8",
      highlightText: "#06131F",
    },
    shadows: {
      cardCss: "0 18px 40px rgba(2, 6, 14, 0.5), 0 4px 12px rgba(2, 6, 14, 0.34)",
      elevatedCss: "0 24px 52px rgba(2, 6, 14, 0.6), 0 0 28px rgba(56, 189, 248, 0.2)",
      glowCss: "0 0 24px rgba(56, 189, 248, 0.36)",
      svgDropShadow: { dx: 0, dy: 10, stdDeviation: 14, color: "#030712", opacity: 0.58 },
      svgGlow: { stdDeviation: 6, color: "#38BDF8", opacity: 0.34 },
    },
    typography: COMMERCIAL_TYPOGRAPHY,
    safeZones: SAFE_ZONES,
    legacyTokens: {
      bg: "#0B111C",
      surface: "#141F32",
      surfaceAlt: "#1D2C46",
      inkPrimary: "#F1F6FF",
      inkSecondary: "#C6D5EB",
      inkMuted: "#8BA1BF",
      accent: "#38BDF8",
      accentAlt: "#6366F1",
      accentSoft: "#122B44",
      stroke: "#3B628A",
      highlight: "#7DD3FC",
      danger: "#FB7185",
      success: "#34D399",
    },
  },
};

export const THEME_KIT_IDS = Object.keys(THEME_KITS) as readonly ThemeKitId[];
export const THEME_KIT_LIST: readonly ThemeKit[] = THEME_KIT_IDS.map((id) => THEME_KITS[id]);

export function isThemeKitId(value: string): value is ThemeKitId {
  return typeof value === "string" && Object.hasOwn(THEME_KITS, value);
}

export function resolveThemeKit(theme?: ThemeKit | ThemeKitId): ThemeKit {
  if (!theme) return THEME_KITS["finance-obsidian-gold"];
  if (typeof theme === "string") {
    return isThemeKitId(theme) ? THEME_KITS[theme] : THEME_KITS["finance-obsidian-gold"];
  }
  return theme;
}

export function getThemesByDomain(domain: VisualKitDomain): readonly ThemeKit[] {
  return THEME_KIT_LIST.filter((theme) => theme.domains.includes(domain));
}

/**
 * Converts a commercial ThemeKit into a legacy @milkfish/schema-compatible PaletteSpec shape.
 */
export function toLegacyPaletteSpec(theme: ThemeKit | ThemeKitId) {
  const kit = resolveThemeKit(theme);
  return {
    id: kit.id,
    name: kit.name,
    nameZh: kit.nameZh,
    description: kit.tagline,
    descriptionZh: kit.taglineZh,
    mode: kit.mode === "dark" ? ("dark" as const) : ("light" as const),
    tags: [...kit.domains],
    tokens: { ...kit.legacyTokens },
  };
}
