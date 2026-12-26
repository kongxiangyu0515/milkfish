import React from "react";
import { VisualKitIconGlyph, type VisualKitIconId } from "./icons";
import {
  clamp,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
  estimateTextEm,
  fitFontSize,
  formatMetricNumber,
  lerp,
  resolveOverlayTimeline,
  round2,
  safeNumber,
  springProgress,
  wrapCjkText,
  type OverlayTimingInput,
} from "./math";
import {
  getSafeZone,
  isAspectRatio,
  resolveThemeKit,
  type AspectRatio,
  type ThemeKit,
  type ThemeKitId,
} from "./themes";

export type OverlayTone = "accent" | "positive" | "negative" | "caution";

export interface BaseOverlayProps extends OverlayTimingInput {
  aspectRatio?: AspectRatio;
  theme?: ThemeKit | ThemeKitId;
  /** Optional deterministic prefix for SVG <defs> IDs; defaults to React.useId() for multi-instance safety. */
  idPrefix?: string;
  className?: string;
}

function resolveToneColors(kit: ThemeKit, tone: OverlayTone): { main: string; soft: string } {
  switch (tone) {
    case "positive":
      return { main: kit.financial.positive, soft: kit.financial.positiveSoft };
    case "negative":
      return { main: kit.financial.negative, soft: kit.financial.negativeSoft };
    case "caution":
      return { main: kit.financial.caution, soft: kit.financial.cautionSoft };
    case "accent":
    default:
      return { main: kit.accent.primary, soft: kit.accent.softBg };
  }
}

function sanitizeIdPart(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "");
}

function truncateToMaxWidth(text: string, maxWidthPx: number, fontSize: number): string {
  const safeMaxPx = Math.max(fontSize * 2, safeNumber(maxWidthPx, 200));
  const maxEm = safeMaxPx / Math.max(1, safeNumber(fontSize, 14));
  if (estimateTextEm(text) <= maxEm) return text;

  const chars = Array.from(text);
  let out = "";
  const ellipsisEm = 1.04;
  for (const ch of chars) {
    if (estimateTextEm(out + ch) + ellipsisEm > maxEm) break;
    out += ch;
  }
  return out ? `${out}…` : "…";
}

// ============================================================================
// 1. ImpactHeadlineOverlay — 震惊体爆点大字（支持双描边 / 对比底块 / 杂志丝带）
// ============================================================================

export type HeadlinePlacement = "upper-safe" | "center-impact";
export type HeadlineVariant = "dual-stroke" | "contrast-plate" | "editorial-ribbon";

export interface ImpactHeadlineOverlayProps extends BaseOverlayProps {
  /** Primary punchy headline text (auto-balanced across 1-2 lines). */
  headline: string;
  /** Optional top category/hook pill above the headline. */
  eyebrow?: string;
  /** Optional crisp explanatory subtitle below the headline. */
  subheadline?: string;
  /** Optional high-contrast badge highlight (e.g. "90%的人算错了" / "实测提速3.4x"). */
  highlightBadge?: string;
  /** Optional vector icon displayed inside the eyebrow pill. */
  iconId?: VisualKitIconId;
  placement?: HeadlinePlacement;
  variant?: HeadlineVariant;
}

export function ImpactHeadlineOverlay({
  headline,
  eyebrow,
  subheadline,
  highlightBadge,
  iconId = "spark",
  placement = "upper-safe",
  variant = "dual-stroke",
  aspectRatio = "9:16",
  theme,
  idPrefix: customIdPrefix,
  progress,
  timeMs,
  durationMs,
  phaseMode = "enter-hold",
  className,
}: ImpactHeadlineOverlayProps): React.ReactElement {
  const reactId = React.useId();
  const resolvedAspectRatio: AspectRatio = isAspectRatio(aspectRatio) ? aspectRatio : "9:16";
  const kit = resolveThemeKit(theme);
  const zone = getSafeZone(resolvedAspectRatio);
  const tl = resolveOverlayTimeline({ progress, timeMs, durationMs, phaseMode });
  const safe = zone.safeRect;

  const isPortrait = resolvedAspectRatio === "9:16";
  const instanceId = sanitizeIdPart(customIdPrefix ?? reactId) || "inst";
  const prefix = `vk-headline-${sanitizeIdPart(kit.id)}-${sanitizeIdPart(variant)}-${instanceId}`;

  // Layout inside safeRect (never escapes Douyin/Channels safe area)
  const maxContentWidth = Math.min(safe.width - 28, isPortrait ? 548 : 880);
  const maxEmPerLine = isPortrait ? 9.5 : 16;
  const headlineLines = wrapCjkText(headline.trim() || "核心爆点标题", maxEmPerLine, 2);
  const longestLine = headlineLines.reduce((a, b) => (estimateTextEm(a) >= estimateTextEm(b) ? a : b), headlineLines[0] ?? "");
  const baseHeadlineSize = isPortrait ? 52 : 60;
  const headlineFontSize = fitFontSize(longestLine, maxContentWidth - 36, baseHeadlineSize, 26);
  const lineHeight = round2(headlineFontSize * 1.24);

  const subLines = subheadline?.trim() ? wrapCjkText(subheadline.trim(), isPortrait ? 19 : 30, 2) : [];
  const subFontSize = isPortrait ? 21 : 23;

  const hasEyebrow = Boolean(eyebrow?.trim());
  const hasHighlight = Boolean(highlightBadge?.trim());

  const eyebrowHeight = hasEyebrow ? 38 : 0;
  const headlineBlockHeight = headlineLines.length * lineHeight;
  const highlightHeight = hasHighlight ? 42 : 0;
  const subHeight = subLines.length > 0 ? subLines.length * (subFontSize * 1.38) + 12 : 0;

  const padY = 24;
  const plateHeight = round2(
    padY * 2 +
      eyebrowHeight +
      (hasEyebrow ? 12 : 0) +
      headlineBlockHeight +
      (hasHighlight ? 14 + highlightHeight : 0) +
      subHeight,
  );
  const estimatedHeadlineW = Math.min(
    maxContentWidth,
    Math.max(260, Math.round(estimateTextEm(longestLine) * headlineFontSize + 72)),
  );
  const plateWidth = round2(Math.min(safe.width, Math.max(estimatedHeadlineW, isPortrait ? safe.width * 0.92 : 660)));

  const plateX = round2(safe.centerX - plateWidth / 2);
  const targetPlateY =
    placement === "center-impact"
      ? round2(safe.centerY - plateHeight / 2)
      : round2(safe.y + (isPortrait ? 18 : 26));
  const clampedPlateY = round2(clamp(targetPlateY, safe.y, Math.max(safe.y, safe.bottom - plateHeight)));

  // Motion curves (pure deterministic, never negative scale)
  const popScale = round2(clamp(lerp(0.84, 1, easeOutBack(tl.enter, 1.35)), 0.72, 1.08));
  const slideY = round2(lerp(24, 0, springProgress(tl.enter, 250, 21)) + lerp(0, -14, tl.exit));
  const masterOpacity = round2(clamp(tl.visibility, 0, 1));
  const subOpacity = round2(clamp(easeOutCubic(clamp((tl.progress - 0.14) / 0.2, 0, 1)) * (1 - tl.exit), 0, 1));
  const shimmerX = round2(lerp(-plateWidth * 0.45, plateWidth * 1.25, tl.hold));

  const centerX = round2(plateX + plateWidth / 2);
  const centerY = round2(clampedPlateY + plateHeight / 2);

  let cursorY = clampedPlateY + padY;
  const eyebrowY = cursorY;
  if (hasEyebrow) cursorY += eyebrowHeight + 12;
  const headlineStartY = cursorY + headlineFontSize * 0.86;
  cursorY += headlineBlockHeight;
  const highlightY = cursorY + 14;
  if (hasHighlight) cursorY += 14 + highlightHeight;
  const subStartY = cursorY + subFontSize * 1.15;

  const eyebrowText = eyebrow?.trim() ?? "";
  const eyebrowPillW = round2(Math.min(plateWidth - 36, Math.max(132, estimateTextEm(eyebrowText) * 18 + 64)));
  const highlightText = highlightBadge?.trim() ?? "";
  const highlightPillW = round2(Math.min(plateWidth - 36, Math.max(148, estimateTextEm(highlightText) * 20 + 52)));

  const isLightPlate =
    kit.mode === "light" || (kit.mode === "hybrid" && variant === "contrast-plate");
  const subheadlineFill = isLightPlate
    ? kit.text.secondary
    : kit.mode === "hybrid"
      ? kit.text.inverse
      : kit.text.secondary;
  const eyebrowTextFill = !isLightPlate && kit.mode === "hybrid" ? kit.accent.highlight : kit.accent.primary;
  const plateFillUrl = variant === "contrast-plate" ? `url(#${prefix}-card)` : kit.headline.plateBg;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={zone.viewBox}
      fill="none"
      role="img"
      aria-label={`爆点标题: ${headline}`}
      data-overlay="impact-headline"
      data-theme={kit.id}
      data-aspect-ratio={resolvedAspectRatio}
      className={className}
      style={{ background: "transparent", width: "100%", height: "100%" }}
    >
      <defs>
        <linearGradient id={`${prefix}-text-grad`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={kit.headline.fillGradient[0]} />
          <stop offset="100%" stopColor={kit.headline.fillGradient[1]} />
        </linearGradient>
        <linearGradient id={`${prefix}-accent-grad`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={kit.accent.gradient[0]} />
          <stop offset="50%" stopColor={kit.accent.gradient[1]} />
          <stop offset="100%" stopColor={kit.accent.gradient[2]} />
        </linearGradient>
        <linearGradient id={`${prefix}-card`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={kit.surface.cardGradient[0]} stopOpacity={kit.surface.cardOpacity} />
          <stop offset="100%" stopColor={kit.surface.cardGradient[1]} stopOpacity={kit.surface.cardOpacity} />
        </linearGradient>
        <filter id={`${prefix}-shadow`} x="-15%" y="-20%" width="130%" height="145%">
          <feDropShadow
            dx={kit.shadows.svgDropShadow.dx}
            dy={kit.shadows.svgDropShadow.dy}
            stdDeviation={kit.shadows.svgDropShadow.stdDeviation}
            floodColor={kit.shadows.svgDropShadow.color}
            floodOpacity={kit.shadows.svgDropShadow.opacity}
          />
        </filter>
        <clipPath id={`${prefix}-plate-clip`}>
          <rect x={plateX} y={clampedPlateY} width={plateWidth} height={plateHeight} rx={variant === "editorial-ribbon" ? 8 : 20} />
        </clipPath>
      </defs>

      <g
        opacity={masterOpacity}
        transform={`translate(${centerX}, ${round2(centerY + slideY)}) scale(${popScale}) translate(${-centerX}, ${-centerY})`}
      >
        {/* Compact floating visual substrate (never full-screen opaque) */}
        {variant === "dual-stroke" ? (
          <g filter={`url(#${prefix}-shadow)`}>
            <rect
              x={plateX}
              y={clampedPlateY}
              width={plateWidth}
              height={plateHeight}
              rx={22}
              fill={kit.headline.plateBg}
              fillOpacity={0.78}
              stroke={kit.headline.plateBorder}
              strokeWidth={1.5}
            />
            {/* Top specular metallic rim */}
            <line
              x1={round2(plateX + 26)}
              y1={round2(clampedPlateY + 1.5)}
              x2={round2(plateX + plateWidth - 26)}
              y2={round2(clampedPlateY + 1.5)}
              stroke={kit.surface.innerHighlight}
              strokeWidth={1.5}
            />
          </g>
        ) : null}

        {variant === "contrast-plate" ? (
          <g filter={`url(#${prefix}-shadow)`}>
            <rect
              x={plateX}
              y={clampedPlateY}
              width={plateWidth}
              height={plateHeight}
              rx={20}
              fill={plateFillUrl}
              stroke={kit.surface.borderStrong}
              strokeWidth={1.8}
            />
            <rect
              x={plateX}
              y={clampedPlateY}
              width={8}
              height={plateHeight}
              rx={4}
              fill={`url(#${prefix}-accent-grad)`}
            />
          </g>
        ) : null}

        {variant === "editorial-ribbon" ? (
          <g filter={`url(#${prefix}-shadow)`}>
            <rect
              x={round2(plateX + 6)}
              y={round2(clampedPlateY + 6)}
              width={plateWidth}
              height={plateHeight}
              rx={8}
              fill={kit.accent.primary}
              fillOpacity={0.28}
            />
            <rect
              x={plateX}
              y={clampedPlateY}
              width={plateWidth}
              height={plateHeight}
              rx={8}
              fill={kit.headline.plateBg}
              stroke={kit.accent.primary}
              strokeWidth={2}
            />
          </g>
        ) : null}

        {/* Subtle deterministic specular sweep across the plate during hold */}
        <g clipPath={`url(#${prefix}-plate-clip)`} opacity={round2(0.16 * tl.visibility)}>
          <polygon
            points={`${round2(plateX + shimmerX)},${clampedPlateY} ${round2(plateX + shimmerX + 64)},${clampedPlateY} ${round2(plateX + shimmerX + 12)},${round2(clampedPlateY + plateHeight)} ${round2(plateX + shimmerX - 52)},${round2(clampedPlateY + plateHeight)}`}
            fill={kit.accent.highlight}
          />
        </g>

        {/* Top eyebrow pill */}
        {hasEyebrow ? (
          <g>
            <rect
              x={round2(centerX - eyebrowPillW / 2)}
              y={eyebrowY}
              width={eyebrowPillW}
              height={eyebrowHeight}
              rx={19}
              fill={kit.accent.softBg}
              stroke={kit.accent.primary}
              strokeWidth={1.4}
            />
            <VisualKitIconGlyph
              iconId={iconId}
              x={round2(centerX - eyebrowPillW / 2 + 12)}
              y={round2(eyebrowY + 7)}
              size={24}
              color={kit.accent.highlight}
              accentColor={kit.accent.primary}
              softFillColor={kit.accent.softBg}
              strokeWidth={2.5}
            />
            <text
              x={round2(centerX + 12)}
              y={round2(eyebrowY + 25)}
              textAnchor="middle"
              fontFamily={kit.typography.display}
              fontSize={18}
              fontWeight={kit.typography.weights.bold}
              fill={eyebrowTextFill}
              letterSpacing="0.06em"
            >
              {eyebrowText}
            </text>
          </g>
        ) : null}

        {/* Headline text with commercial dual-stroke readability */}
        {headlineLines.map((line, idx) => {
          const lineY = round2(headlineStartY + idx * lineHeight);
          const fillValue =
            variant === "contrast-plate" && kit.mode !== "dark"
              ? kit.text.primary
              : `url(#${prefix}-text-grad)`;
          return (
            <g key={`hl-${idx}`}>
              {/* Outer heavy contrast stroke */}
              {variant === "dual-stroke" ? (
                <text
                  x={centerX}
                  y={round2(lineY + 2)}
                  textAnchor="middle"
                  fontFamily={kit.typography.display}
                  fontSize={headlineFontSize}
                  fontWeight={kit.typography.weights.black}
                  fill="none"
                  stroke={kit.headline.outerStroke}
                  strokeWidth={round2(Math.max(8, headlineFontSize * 0.2))}
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  {line}
                </text>
              ) : null}
              {/* Inner metallic / crisp rim stroke + gradient fill */}
              <text
                x={centerX}
                y={lineY}
                textAnchor="middle"
                fontFamily={kit.typography.display}
                fontSize={headlineFontSize}
                fontWeight={kit.typography.weights.black}
                fill={fillValue}
                stroke={variant === "dual-stroke" ? kit.headline.innerStroke : "none"}
                strokeWidth={variant === "dual-stroke" ? round2(Math.max(2.5, headlineFontSize * 0.06)) : 0}
                strokeLinejoin="round"
                paintOrder="stroke fill"
              >
                {line}
              </text>
            </g>
          );
        })}

        {/* Highlight punch badge */}
        {hasHighlight ? (
          <g opacity={subOpacity}>
            <rect
              x={round2(centerX - highlightPillW / 2)}
              y={highlightY}
              width={highlightPillW}
              height={highlightHeight}
              rx={10}
              fill={`url(#${prefix}-accent-grad)`}
            />
            <text
              x={centerX}
              y={round2(highlightY + 28)}
              textAnchor="middle"
              fontFamily={kit.typography.display}
              fontSize={20}
              fontWeight={kit.typography.weights.black}
              fill={kit.headline.highlightText}
              letterSpacing="0.04em"
            >
              {highlightText}
            </text>
          </g>
        ) : null}

        {/* Subheadline */}
        {subLines.length > 0 ? (
          <g opacity={subOpacity}>
            {subLines.map((line, idx) => (
              <text
                key={`sub-${idx}`}
                x={centerX}
                y={round2(subStartY + idx * subFontSize * 1.38)}
                textAnchor="middle"
                fontFamily={kit.typography.body}
                fontSize={subFontSize}
                fontWeight={kit.typography.weights.medium}
                fill={subheadlineFill}
              >
                {line}
              </text>
            ))}
          </g>
        ) : null}
      </g>
    </svg>
  );
}

// ============================================================================
// 2. MetricCalloutOverlay — 高亮数字浮层（等宽粗体数字翻滚 + 来源限定词）
// ============================================================================

export type MetricPlacement = "upper-right" | "upper-left" | "center-float" | "lower-card";

export interface MetricCalloutOverlayProps extends BaseOverlayProps {
  /** Target hero metric value (e.g. 6.2 for 6.2%). */
  value: number;
  /** Starting numeric value for roll-up animation (defaults to 0). */
  startValue?: number;
  /** Optional second value for displaying a range (e.g. 3.5 ~ 6.5%). */
  rangeEndValue?: number;
  rangeSeparator?: string;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  signMode?: "auto" | "always" | "none";
  sentiment?: OverlayTone;
  /** Descriptive title for the metric (e.g. "第 20 年演示复利 IRR"). */
  label: string;
  /** Source or compliance qualifier pill (e.g. "演示数据" / "M4 Max 实测"). */
  qualifier?: string;
  /** Optional vector icon displayed next to the metric header. */
  iconId?: VisualKitIconId;
  placement?: MetricPlacement;
}

export function MetricCalloutOverlay({
  value,
  startValue = 0,
  rangeEndValue,
  rangeSeparator = " – ",
  prefix = "",
  suffix = "",
  decimals,
  signMode = "auto",
  sentiment = "accent",
  label,
  qualifier = "演示数据",
  iconId = "compound",
  placement = "lower-card",
  aspectRatio = "9:16",
  theme,
  idPrefix: customIdPrefix,
  progress,
  timeMs,
  durationMs,
  phaseMode = "enter-hold",
  className,
}: MetricCalloutOverlayProps): React.ReactElement {
  const reactId = React.useId();
  const resolvedAspectRatio: AspectRatio = isAspectRatio(aspectRatio) ? aspectRatio : "9:16";
  const kit = resolveThemeKit(theme);
  const zone = getSafeZone(resolvedAspectRatio);
  const tl = resolveOverlayTimeline({ progress, timeMs, durationMs, phaseMode });
  const safe = zone.safeRect;
  const tone = resolveToneColors(kit, sentiment);

  const isPortrait = resolvedAspectRatio === "9:16";
  const instanceId = sanitizeIdPart(customIdPrefix ?? reactId) || "inst";
  const idPrefix = `vk-metric-${sanitizeIdPart(kit.id)}-${sanitizeIdPart(sentiment)}-${instanceId}`;

  // Deterministic numeric roll-up: smoothly reaches final value by ~52% progress
  const rollT = easeOutExpo(clamp(tl.progress / 0.52, 0, 1));
  const animatedStart = lerp(safeNumber(startValue, 0), safeNumber(value, 0), rollT);
  const formattedPrimary = formatMetricNumber(animatedStart, { decimals, signMode });

  let metricDisplay = `${prefix}${formattedPrimary}${suffix}`;
  if (typeof rangeEndValue === "number" && Number.isFinite(rangeEndValue)) {
    const animatedEnd = lerp(safeNumber(startValue, 0), rangeEndValue, rollT);
    const formattedEnd = formatMetricNumber(animatedEnd, { decimals, signMode: "none" });
    metricDisplay = `${prefix}${formattedPrimary}${rangeSeparator}${formattedEnd}${suffix}`;
  }

  const cardWidth = round2(
    Math.min(
      safe.width,
      isPortrait
        ? placement === "lower-card" || placement === "center-float"
          ? safe.width * 0.94
          : safe.width * 0.84
        : 460,
    ),
  );
  const cardHeight = isPortrait ? 196 : 188;

  let cardX = safe.centerX - cardWidth / 2;
  let cardY = safe.bottom - cardHeight - 76;

  if (placement === "upper-left") {
    cardX = safe.x;
    cardY = safe.y + 18;
  } else if (placement === "upper-right") {
    cardX = safe.right - cardWidth;
    cardY = safe.y + 18;
  } else if (placement === "center-float") {
    cardX = safe.centerX - cardWidth / 2;
    cardY = safe.centerY - cardHeight / 2;
  } else {
    // lower-card: safely below speaker face, above bottom footnote & Douyin captions
    cardX = safe.centerX - cardWidth / 2;
    cardY = safe.bottom - cardHeight - (isPortrait ? 78 : 54);
  }

  cardX = round2(clamp(cardX, safe.x, Math.max(safe.x, safe.right - cardWidth)));
  cardY = round2(clamp(cardY, safe.y, Math.max(safe.y, safe.bottom - cardHeight)));

  const metricFontSize = fitFontSize(metricDisplay, cardWidth - 56, isPortrait ? 64 : 62, 30);
  const rawLabelText = label.trim() || "核心指标";
  const labelMaxWidth = Math.max(120, cardWidth - 102);
  const labelFontSize = fitFontSize(rawLabelText, labelMaxWidth, 22, 15);
  const labelText = truncateToMaxWidth(rawLabelText, labelMaxWidth, labelFontSize);
  const qualifierText = qualifier.trim();
  const qualifierWidth = round2(Math.min(cardWidth - 48, Math.max(96, estimateTextEm(qualifierText) * 14 + 30)));

  const popScale = round2(clamp(lerp(0.88, 1, easeOutBack(tl.enter, 1.3)), 0.78, 1.06));
  const slideY = round2(lerp(28, 0, springProgress(tl.enter, 240, 20)) + lerp(0, 16, tl.exit));
  const opacity = round2(clamp(tl.visibility, 0, 1));
  const cx = round2(cardX + cardWidth / 2);
  const cy = round2(cardY + cardHeight / 2);

  // Subtle decorative progress bar underneath hero number
  const barTrackWidth = round2(cardWidth - 52);
  const barFillWidth = round2(Math.max(12, barTrackWidth * clamp(rollT * 0.88 + 0.12, 0.12, 1)));

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={zone.viewBox}
      fill="none"
      role="img"
      aria-label={`${rawLabelText}: ${metricDisplay}`}
      data-overlay="metric-callout"
      data-theme={kit.id}
      data-aspect-ratio={resolvedAspectRatio}
      className={className}
      style={{ background: "transparent", width: "100%", height: "100%" }}
    >
      <defs>
        <linearGradient id={`${idPrefix}-card`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={kit.surface.cardGradient[0]} stopOpacity={kit.surface.cardOpacity} />
          <stop offset="100%" stopColor={kit.surface.cardGradient[1]} stopOpacity={kit.surface.cardOpacity} />
        </linearGradient>
        <linearGradient id={`${idPrefix}-bar`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={tone.main} />
          <stop offset="100%" stopColor={kit.accent.highlight} />
        </linearGradient>
        <filter id={`${idPrefix}-shadow`} x="-15%" y="-20%" width="130%" height="150%">
          <feDropShadow
            dx={kit.shadows.svgDropShadow.dx}
            dy={kit.shadows.svgDropShadow.dy}
            stdDeviation={kit.shadows.svgDropShadow.stdDeviation}
            floodColor={kit.shadows.svgDropShadow.color}
            floodOpacity={kit.shadows.svgDropShadow.opacity}
          />
        </filter>
      </defs>

      <g
        opacity={opacity}
        transform={`translate(${cx}, ${round2(cy + slideY)}) scale(${popScale}) translate(${-cx}, ${-cy})`}
      >
        {/* Layered translucent glassmorphic card */}
        <g filter={`url(#${idPrefix}-shadow)`}>
          <rect
            x={cardX}
            y={cardY}
            width={cardWidth}
            height={cardHeight}
            rx={22}
            fill={`url(#${idPrefix}-card)`}
            stroke={kit.surface.borderStrong}
            strokeWidth={1.6}
          />
          {/* Top specular rim highlight */}
          <line
            x1={round2(cardX + 24)}
            y1={round2(cardY + 1.5)}
            x2={round2(cardX + cardWidth - 24)}
            y2={round2(cardY + 1.5)}
            stroke={kit.surface.innerHighlight}
            strokeWidth={1.5}
          />
          {/* Accent left edge indicator */}
          <rect
            x={round2(cardX + 10)}
            y={round2(cardY + 24)}
            width={5}
            height={round2(cardHeight - 48)}
            rx={2.5}
            fill={tone.main}
          />
        </g>

        {/* Header row: icon badge + label */}
        <g>
          <rect
            x={round2(cardX + 26)}
            y={round2(cardY + 20)}
            width={38}
            height={38}
            rx={11}
            fill={tone.soft}
            stroke={tone.main}
            strokeOpacity={0.45}
            strokeWidth={1.2}
          />
          <VisualKitIconGlyph
            iconId={iconId}
            x={round2(cardX + 32)}
            y={round2(cardY + 26)}
            size={26}
            color={kit.text.primary}
            accentColor={tone.main}
            softFillColor={tone.soft}
            strokeWidth={2.4}
          />
          <text
            x={round2(cardX + 76)}
            y={round2(cardY + 46)}
            fontFamily={kit.typography.display}
            fontSize={labelFontSize}
            fontWeight={kit.typography.weights.bold}
            fill={kit.text.secondary}
          >
            {labelText}
          </text>
        </g>

        {/* Hero tabular monospace number */}
        <text
          x={round2(cardX + 26)}
          y={round2(cardY + 126)}
          fontFamily={kit.typography.numeric}
          fontSize={metricFontSize}
          fontWeight={kit.typography.weights.black}
          fill={tone.main}
          style={{ fontVariantNumeric: "tabular-nums" }}
          letterSpacing="-0.02em"
        >
          {metricDisplay}
        </text>

        {/* Subtle divider & animated accent gauge */}
        <rect
          x={round2(cardX + 26)}
          y={round2(cardY + 144)}
          width={barTrackWidth}
          height={4}
          rx={2}
          fill={kit.surface.divider}
        />
        <rect
          x={round2(cardX + 26)}
          y={round2(cardY + 144)}
          width={barFillWidth}
          height={4}
          rx={2}
          fill={`url(#${idPrefix}-bar)`}
        />

        {/* Source / compliance qualifier pill */}
        {qualifierText ? (
          <g>
            <rect
              x={round2(cardX + 26)}
              y={round2(cardY + 158)}
              width={qualifierWidth}
              height={24}
              rx={12}
              fill={kit.surface.cardAltBg}
              stroke={kit.surface.border}
              strokeWidth={1}
            />
            <circle cx={round2(cardX + 39)} cy={round2(cardY + 170)} r={3.5} fill={tone.main} />
            <text
              x={round2(cardX + 49)}
              y={round2(cardY + 175)}
              fontFamily={kit.typography.body}
              fontSize={13}
              fontWeight={kit.typography.weights.medium}
              fill={kit.text.muted}
            >
              {qualifierText}
            </text>
          </g>
        ) : null}
      </g>
    </svg>
  );
}

// ============================================================================
// 3. CommercialCalloutSticker — 可锚定坐标 (xPercent, yPercent) 商业标注
// ============================================================================

export type CalloutStyleVariant = "hand-drawn-arrow" | "pulse-ring" | "corner-frame" | "combined";
export type CalloutLabelSide = "auto" | "top-left" | "top-right" | "bottom-left" | "bottom-right";

export interface CommercialCalloutStickerProps extends BaseOverlayProps {
  /** Target horizontal coordinate in percent (0..100) of canvas width. */
  xPercent: number;
  /** Target vertical coordinate in percent (0..100) of canvas height. */
  yPercent: number;
  /** Short punchy callout label (e.g. "第7年关键回本点" / "Token 成本降 80%"). */
  label: string;
  /** Optional secondary caption inside the sticker badge. */
  sublabel?: string;
  iconId?: VisualKitIconId;
  styleVariant?: CalloutStyleVariant;
  labelSide?: CalloutLabelSide;
  /** Highlight corner-frame width in logical canvas units. */
  frameWidth?: number;
  /** Highlight corner-frame height in logical canvas units. */
  frameHeight?: number;
  tone?: OverlayTone;
}

export function CommercialCalloutSticker({
  xPercent,
  yPercent,
  label,
  sublabel,
  iconId = "target",
  styleVariant = "combined",
  labelSide = "auto",
  frameWidth = 136,
  frameHeight = 64,
  tone = "accent",
  aspectRatio = "9:16",
  theme,
  idPrefix: customIdPrefix,
  progress,
  timeMs,
  durationMs,
  phaseMode = "enter-hold",
  className,
}: CommercialCalloutStickerProps): React.ReactElement {
  const reactId = React.useId();
  const resolvedAspectRatio: AspectRatio = isAspectRatio(aspectRatio) ? aspectRatio : "9:16";
  const kit = resolveThemeKit(theme);
  const zone = getSafeZone(resolvedAspectRatio);
  const tl = resolveOverlayTimeline({ progress, timeMs, durationMs, phaseMode });
  const safe = zone.safeRect;
  const toneColors = resolveToneColors(kit, tone);

  const clampedXPercent = clamp(xPercent, 4, 96);
  const clampedYPercent = clamp(yPercent, 4, 96);
  const targetX = round2((clampedXPercent / 100) * zone.width);
  const targetY = round2((clampedYPercent / 100) * zone.height);

  // Determine badge side automatically toward safeRect center so the sticker never clips
  const resolvedSide: Exclude<CalloutLabelSide, "auto"> =
    labelSide !== "auto"
      ? labelSide
      : `${targetY > safe.centerY ? "top" : "bottom"}-${targetX > safe.centerX ? "left" : "right"}`;

  const hasSub = Boolean(sublabel?.trim());
  const labelText = label.trim() || "重点标注";
  const subText = sublabel?.trim() ?? "";

  const pillWidth = round2(
    Math.min(
      safe.width - 20,
      Math.max(168, Math.max(estimateTextEm(labelText) * 20, estimateTextEm(subText) * 14) + 74),
    ),
  );
  const pillHeight = hasSub ? 74 : 52;

  const offsetX = resolvedSide.endsWith("left") ? -(pillWidth + 46) : 46;
  const offsetY = resolvedSide.startsWith("top") ? -(pillHeight + 52) : 52;

  const pillX = round2(clamp(targetX + offsetX, safe.x, Math.max(safe.x, safe.right - pillWidth)));
  const pillY = round2(clamp(targetY + offsetY, safe.y, Math.max(safe.y, safe.bottom - pillHeight)));

  // Compute curved hand-drawn-feel quadratic Bezier from nearest pill edge to target
  const startX = round2(targetX >= pillX + pillWidth ? pillX + pillWidth : targetX <= pillX ? pillX : pillX + pillWidth / 2);
  const startY = round2(targetY >= pillY + pillHeight ? pillY + pillHeight : targetY <= pillY ? pillY : pillY + pillHeight / 2);

  // Stop slightly short of the exact dot center so arrowhead doesn't overlap the anchor core
  const dx = targetX - startX;
  const dy = targetY - startY;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const stopGap = Math.min(20, dist * 0.28);
  const endX = round2(targetX - (dx / dist) * stopGap);
  const endY = round2(targetY - (dy / dist) * stopGap);

  // Subtle organic curve control point (perpendicular bend)
  const midX = (startX + endX) / 2;
  const midY = (startY + endY) / 2;
  const bend = Math.min(34, dist * 0.22) * (resolvedSide.endsWith("left") ? -1 : 1);
  const ctrlX = round2(midX - (dy / dist) * bend);
  const ctrlY = round2(midY + (dx / dist) * bend);

  // Arrowhead tangent from control point -> end point
  const tdx = endX - ctrlX;
  const tdy = endY - ctrlY;
  const tLen = Math.max(1, Math.hypot(tdx, tdy));
  const ux = tdx / tLen;
  const uy = tdy / tLen;
  const headLen = 13;
  const headSpread = 7;
  const leftWingX = round2(endX - ux * headLen - uy * headSpread);
  const leftWingY = round2(endY - uy * headLen + ux * headSpread);
  const rightWingX = round2(endX - ux * headLen + uy * headSpread);
  const rightWingY = round2(endY - uy * headLen - ux * headSpread);

  const approxCurveLen = round2(Math.max(24, dist * 1.18));
  const arrowDrawProgress = easeOutCubic(clamp(tl.progress / 0.32, 0, 1));
  const dashOffset = round2(approxCurveLen * (1 - arrowDrawProgress));

  // Corner highlight frame geometry
  const fw = Math.max(48, safeNumber(frameWidth, 136));
  const fh = Math.max(32, safeNumber(frameHeight, 64));
  const fx = round2(clamp(targetX - fw / 2, 12, zone.width - fw - 12));
  const fy = round2(clamp(targetY - fh / 2, 12, zone.height - fh - 12));
  const cornerLen = Math.min(18, round2(Math.min(fw, fh) * 0.28));

  // Breathing pulse ring radii
  const pulseOuterR = round2(lerp(18, 34, tl.pulse));
  const pulseOuterOpacity = round2(lerp(0.65, 0.14, tl.pulse) * tl.visibility);
  const badgeScale = round2(clamp(lerp(0.84, 1, easeOutBack(tl.enter, 1.35)), 0.76, 1.06));
  const pillCx = round2(pillX + pillWidth / 2);
  const pillCy = round2(pillY + pillHeight / 2);

  const showArrow = styleVariant === "hand-drawn-arrow" || styleVariant === "combined";
  const showPulse = styleVariant === "pulse-ring" || styleVariant === "combined";
  const showFrame = styleVariant === "corner-frame" || styleVariant === "combined";

  const instanceId = sanitizeIdPart(customIdPrefix ?? reactId) || "inst";
  const idPrefix = `vk-callout-${sanitizeIdPart(kit.id)}-${sanitizeIdPart(tone)}-${instanceId}`;
  const stickerLabelMaxWidth = Math.max(96, pillWidth - 64);
  const stickerLabelFontSize = fitFontSize(labelText, stickerLabelMaxWidth, 20, 14);
  const renderedLabelText = truncateToMaxWidth(labelText, stickerLabelMaxWidth, stickerLabelFontSize);
  const stickerSubFontSize = fitFontSize(subText, stickerLabelMaxWidth, 14, 11);
  const renderedSubText = hasSub ? truncateToMaxWidth(subText, stickerLabelMaxWidth, stickerSubFontSize) : "";

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={zone.viewBox}
      fill="none"
      role="img"
      aria-label={`标注: ${labelText}`}
      data-overlay="commercial-callout-sticker"
      data-anchor-x={clampedXPercent}
      data-anchor-y={clampedYPercent}
      data-theme={kit.id}
      data-aspect-ratio={resolvedAspectRatio}
      className={className}
      style={{ background: "transparent", width: "100%", height: "100%" }}
    >
      <defs>
        <filter id={`${idPrefix}-shadow`} x="-20%" y="-25%" width="140%" height="155%">
          <feDropShadow
            dx={0}
            dy={6}
            stdDeviation={10}
            floodColor={kit.shadows.svgDropShadow.color}
            floodOpacity={kit.shadows.svgDropShadow.opacity}
          />
        </filter>
      </defs>

      <g opacity={round2(tl.visibility)}>
        {/* Highlight corner bracket frame around target region */}
        {showFrame ? (
          <g
            stroke={toneColors.main}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect
              x={fx}
              y={fy}
              width={fw}
              height={fh}
              rx={10}
              fill={toneColors.soft}
              fillOpacity={0.32}
              stroke="none"
            />
            {/* Top-left */}
            <path d={`M ${fx} ${round2(fy + cornerLen)} V ${fy} H ${round2(fx + cornerLen)}`} />
            {/* Top-right */}
            <path d={`M ${round2(fx + fw - cornerLen)} ${fy} H ${round2(fx + fw)} V ${round2(fy + cornerLen)}`} />
            {/* Bottom-left */}
            <path d={`M ${fx} ${round2(fy + fh - cornerLen)} V ${round2(fy + fh)} H ${round2(fx + cornerLen)}`} />
            {/* Bottom-right */}
            <path d={`M ${round2(fx + fw - cornerLen)} ${round2(fy + fh)} H ${round2(fx + fw)} V ${round2(fy + fh - cornerLen)}`} />
          </g>
        ) : null}

        {/* Concentric breathing pulse ring on anchor point */}
        {showPulse ? (
          <g>
            <circle
              cx={targetX}
              cy={targetY}
              r={pulseOuterR}
              fill={toneColors.soft}
              stroke={toneColors.main}
              strokeWidth={2}
              opacity={pulseOuterOpacity}
            />
            <circle
              cx={targetX}
              cy={targetY}
              r={11}
              fill="none"
              stroke={toneColors.main}
              strokeWidth={2}
              opacity={0.85}
            />
            <circle cx={targetX} cy={targetY} r={5} fill={toneColors.main} />
          </g>
        ) : null}

        {/* Dynamic curved hand-drawn-feel pointer arrow */}
        {showArrow ? (
          <g strokeLinecap="round" strokeLinejoin="round">
            {/* Soft contrast halo behind stroke so arrow stays visible over busy backgrounds */}
            <path
              d={`M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`}
              stroke={kit.headline.outerStroke}
              strokeWidth={7}
              strokeOpacity={0.45}
              strokeDasharray={approxCurveLen}
              strokeDashoffset={dashOffset}
            />
            <path
              d={`M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`}
              stroke={toneColors.main}
              strokeWidth={3.2}
              strokeDasharray={approxCurveLen}
              strokeDashoffset={dashOffset}
            />
            {arrowDrawProgress > 0.65 ? (
              <path
                d={`M ${leftWingX} ${leftWingY} L ${endX} ${endY} L ${rightWingX} ${rightWingY}`}
                stroke={toneColors.main}
                strokeWidth={3.2}
                opacity={round2(clamp((arrowDrawProgress - 0.65) / 0.35, 0, 1))}
              />
            ) : null}
          </g>
        ) : null}

        {/* Floating callout sticker pill */}
        <g
          filter={`url(#${idPrefix}-shadow)`}
          transform={`translate(${pillCx}, ${pillCy}) scale(${badgeScale}) translate(${-pillCx}, ${-pillCy})`}
        >
          <rect
            x={pillX}
            y={pillY}
            width={pillWidth}
            height={pillHeight}
            rx={14}
            fill={kit.surface.cardBg}
            stroke={toneColors.main}
            strokeWidth={1.8}
          />
          <rect
            x={round2(pillX + 10)}
            y={round2(pillY + (pillHeight - 30) / 2)}
            width={30}
            height={30}
            rx={8}
            fill={toneColors.soft}
          />
          <VisualKitIconGlyph
            iconId={iconId}
            x={round2(pillX + 14)}
            y={round2(pillY + (pillHeight - 22) / 2)}
            size={22}
            color={kit.text.primary}
            accentColor={toneColors.main}
            softFillColor={toneColors.soft}
            strokeWidth={2.5}
          />
          <text
            x={round2(pillX + 50)}
            y={round2(pillY + (hasSub ? 31 : 33))}
            fontFamily={kit.typography.display}
            fontSize={stickerLabelFontSize}
            fontWeight={kit.typography.weights.bold}
            fill={kit.text.primary}
          >
            {renderedLabelText}
          </text>
          {hasSub ? (
            <text
              x={round2(pillX + 50)}
              y={round2(pillY + 55)}
              fontFamily={kit.typography.body}
              fontSize={stickerSubFontSize}
              fontWeight={kit.typography.weights.medium}
              fill={kit.text.secondary}
            >
              {renderedSubText}
            </text>
          ) : null}
        </g>
      </g>
    </svg>
  );
}

// ============================================================================
// 4. FootnoteBar & ComplianceFootnoteBar — 通用风险/来源/提示底栏（防裁切）
// ============================================================================

export type FootnoteTone = "compliance" | "source" | "tip";
export type FootnotePosition = "bottom-safe" | "top-safe" | "bottom-left-pill";

export interface FootnoteBarProps extends BaseOverlayProps {
  /** Tone adapts tag, icon, and accent across finance, AI creator, and general domains. */
  tone?: FootnoteTone;
  /** Primary footnote copy; wraps cleanly within safe zone so it is never clipped. */
  text?: string;
  /** Short pill label before the text (defaults by tone: 风险提示 / 数据来源 / 划重点). */
  tag?: string;
  /** Optional secondary attribution (e.g. policy clause or test environment spec). */
  sourceNote?: string;
  iconId?: VisualKitIconId;
  position?: FootnotePosition;
}

const FOOTNOTE_DEFAULTS: Record<
  FootnoteTone,
  { tag: string; iconId: VisualKitIconId; text: string }
> = {
  compliance: {
    tag: "风险提示",
    iconId: "shield",
    text: "演示数据仅供参考，不代表实际收益；市场有风险，非保证部分存在波动及回撤可能。",
  },
  source: {
    tag: "测试环境",
    iconId: "benchmark-bar",
    text: "实测数据基于当前公开版本基准测试，不同硬件与提示词配置结果可能存在差异。",
  },
  tip: {
    tag: "划重点",
    iconId: "lightbulb-idea",
    text: "核心观点与工具配置已按最新实操流程整理，建议结合自身场景验证。",
  },
};

export function FootnoteBar({
  tone = "compliance",
  text,
  tag,
  sourceNote,
  iconId,
  position = "bottom-safe",
  aspectRatio = "9:16",
  theme,
  progress,
  timeMs,
  durationMs,
  phaseMode = "enter-hold",
  className,
}: FootnoteBarProps): React.ReactElement {
  const resolvedAspectRatio: AspectRatio = isAspectRatio(aspectRatio) ? aspectRatio : "9:16";
  const resolvedTone: FootnoteTone =
    typeof tone === "string" && Object.hasOwn(FOOTNOTE_DEFAULTS, tone) ? tone : "compliance";
  const kit = resolveThemeKit(theme);
  const zone = getSafeZone(resolvedAspectRatio);
  const tl = resolveOverlayTimeline({ progress, timeMs, durationMs, phaseMode });
  const safe = zone.safeRect;

  const preset = FOOTNOTE_DEFAULTS[resolvedTone];
  const resolvedTag = tag?.trim() || preset.tag;
  const resolvedIcon = iconId ?? preset.iconId;
  const bodyCopy = [text?.trim() || preset.text, sourceNote?.trim()].filter(Boolean).join(" · ");

  const accentColor =
    resolvedTone === "compliance"
      ? kit.financial.caution
      : resolvedTone === "source"
        ? kit.financial.verified
        : kit.accent.primary;
  const accentSoft =
    resolvedTone === "compliance"
      ? kit.financial.cautionSoft
      : resolvedTone === "source"
        ? kit.financial.verifiedSoft
        : kit.accent.softBg;

  const isPortrait = resolvedAspectRatio === "9:16";
  const maxBarWidth =
    position === "bottom-left-pill"
      ? round2(Math.min(safe.width * 0.88, isPortrait ? 500 : 760))
      : safe.width;

  const fontSize = isPortrait ? 14 : 15;
  const tagFontSize = isPortrait ? 13 : 14;
  const tagPillWidth = round2(Math.max(84, estimateTextEm(resolvedTag) * tagFontSize + 40));
  const textAreaWidth = Math.max(140, maxBarWidth - tagPillWidth - 36);
  const maxEmPerLine = Math.max(10, Math.floor(textAreaWidth / fontSize));
  const lines = wrapCjkText(bodyCopy, maxEmPerLine, 3);
  const lineHeight = round2(fontSize * 1.42);
  const barHeight = round2(Math.max(44, lines.length * lineHeight + 18));

  const barX =
    position === "bottom-left-pill"
      ? safe.x
      : round2(safe.centerX - maxBarWidth / 2);

  const rawBarY =
    position === "top-safe"
      ? safe.y
      : round2(safe.bottom - barHeight);
  const barY = round2(clamp(rawBarY, safe.y, Math.max(safe.y, safe.bottom - barHeight)));

  const slideY = round2(
    lerp(position === "top-safe" ? -12 : 12, 0, easeOutCubic(tl.enter)) +
      lerp(0, position === "top-safe" ? -8 : 8, tl.exit),
  );
  const opacity = round2(clamp(tl.visibility, 0, 1));
  const textStartX = round2(barX + tagPillWidth + 22);
  const firstLineY = round2(barY + (barHeight - (lines.length - 1) * lineHeight) / 2 + fontSize * 0.34);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={zone.viewBox}
      fill="none"
      role="img"
      aria-label={`${resolvedTag}: ${bodyCopy}`}
      data-overlay="footnote-bar"
      data-footnote-tone={resolvedTone}
      data-theme={kit.id}
      data-aspect-ratio={resolvedAspectRatio}
      className={className}
      style={{ background: "transparent", width: "100%", height: "100%" }}
    >
      <g opacity={opacity} transform={`translate(0, ${slideY})`}>
        {/* Restrained frosted translucent bar strictly inside safeRect */}
        <rect
          x={barX}
          y={barY}
          width={maxBarWidth}
          height={barHeight}
          rx={12}
          fill={kit.surface.footnoteBg}
          stroke={kit.surface.border}
          strokeWidth={1.2}
        />
        {/* Left subtle tone hairline */}
        <rect
          x={round2(barX + 1)}
          y={round2(barY + 8)}
          width={3.5}
          height={round2(barHeight - 16)}
          rx={1.75}
          fill={accentColor}
        />

        {/* Compact icon + tone tag pill */}
        <rect
          x={round2(barX + 12)}
          y={round2(barY + (barHeight - 26) / 2)}
          width={tagPillWidth}
          height={26}
          rx={7}
          fill={accentSoft}
        />
        <VisualKitIconGlyph
          iconId={resolvedIcon}
          x={round2(barX + 18)}
          y={round2(barY + (barHeight - 18) / 2)}
          size={18}
          color={accentColor}
          accentColor={accentColor}
          softFillColor={accentSoft}
          strokeWidth={2.5}
        />
        <text
          x={round2(barX + 41)}
          y={round2(barY + barHeight / 2 + 4.5)}
          fontFamily={kit.typography.display}
          fontSize={tagFontSize}
          fontWeight={kit.typography.weights.bold}
          fill={accentColor}
        >
          {resolvedTag}
        </text>

        {/* Wrapped multi-line readable footnote copy */}
        {lines.map((line, idx) => (
          <text
            key={`fn-${idx}`}
            x={textStartX}
            y={round2(firstLineY + idx * lineHeight)}
            fontFamily={kit.typography.body}
            fontSize={fontSize}
            fontWeight={kit.typography.weights.regular}
            fill={kit.text.footnote}
          >
            {line}
          </text>
        ))}
      </g>
    </svg>
  );
}

export type ComplianceFootnoteBarProps = Omit<FootnoteBarProps, "tone">;

/**
 * Semantic financial compliance shortcut wrapping FootnoteBar with locked tone="compliance".
 */
export function ComplianceFootnoteBar(props: ComplianceFootnoteBarProps): React.ReactElement {
  return <FootnoteBar {...props} tone="compliance" />;
}
