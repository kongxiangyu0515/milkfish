import React from "react";
import {
  estimateTextWidth,
  FONT_BODY,
  FONT_DISPLAY,
  FONT_NUM,
  FONT_SERIF,
  sanitizePlanRows,
  tokenizeCaption,
  type DistilledOverlay,
} from "./distill";
import { easeOutBack, easeOutCubic, odometerDigits, type motion } from "./motion";

type Clock = ReturnType<typeof motion>;

export const CIRCULAR_PIP = {
  cx: 810,
  cy: 1200,
  r: 92,
  x: 718,
  y: 1108,
  w: 184,
  h: 184,
} as const;

const PAPER_INK = "#142136";
const PAPER_MUTED = "#4A5D78";
const INST_BLUE = "#1447A6";
const GOLD = "#F2C14E";
const BRIGHT_GOLD = "#FFE047";
const VOX_YELLOW = "#FFE135";
const CORAL = "#FF5C6C";
const EMERALD = "#2EE59D";

const fit = (s: string, maxW: number, maxSize: number, minSize = 26, condensed = false) => {
  const est = estimateTextWidth(s, 1, condensed);
  return Math.max(minSize, Math.min(maxSize, Math.floor(maxW / Math.max(1, est))));
};

/**
 * Deterministic commercial SVG material definitions:
 * - Warm Xuan paper gradient (#F7F3EB -> #EFE8DA) + fixed-seed feTurbulence paper grain
 * - Deep obsidian translucent dark card (#101520) + 1.5px top specular rim
 * - Commercial dual-layer elevation shadow
 * - Fixed-seed rough ink displacement filter for Vox highlighter / stamp textures
 * - Controlled metallic amber-gold numeral gradient & subtle accent glow
 */
export function Finish({ finance }: { finance: boolean }) {
  return <defs>
    <linearGradient id="mf-paper-bg" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0%" stopColor={finance ? "#F7F3EB" : "#0E1523"}/>
      <stop offset="55%" stopColor={finance ? "#F5F0E6" : "#111A2B"}/>
      <stop offset="100%" stopColor={finance ? "#EDE5D6" : "#0B111C"}/>
    </linearGradient>
    <linearGradient id="mf-obsidian" x1="0" y1="0" x2="1" y2="0.9">
      <stop offset="0%" stopColor={finance ? "#182032" : "#152338"} stopOpacity="0.91"/>
      <stop offset="55%" stopColor="#101520" stopOpacity="0.90"/>
      <stop offset="100%" stopColor={finance ? "#121A2A" : "#0D2434"} stopOpacity="0.90"/>
    </linearGradient>
    <linearGradient id="mf-obsidian-gold" x1="0" y1="0" x2="0.9" y2="1">
      <stop offset="0%" stopColor="#2B2212" stopOpacity="0.94"/>
      <stop offset="55%" stopColor="#131926" stopOpacity="0.92"/>
      <stop offset="100%" stopColor="#101520" stopOpacity="0.92"/>
    </linearGradient>
    <linearGradient id="mf-rim" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor={finance ? "#FFF3CC" : "#B8F6FF"} stopOpacity="0.88"/>
      <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.16"/>
      <stop offset="100%" stopColor={finance ? "#F2C14E" : "#38BDF8"} stopOpacity="0.65"/>
    </linearGradient>
    <linearGradient id="mf-gold-num" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFF7DC"/>
      <stop offset="48%" stopColor={finance ? "#F2C14E" : "#7DF2EB"}/>
      <stop offset="100%" stopColor={finance ? "#C88A1A" : "#2AA6C8"}/>
    </linearGradient>
    <linearGradient id="mf-bottom-scrim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#080C14" stopOpacity="0"/>
      <stop offset="45%" stopColor="#080C14" stopOpacity="0.34"/>
      <stop offset="100%" stopColor="#080C14" stopOpacity="0.64"/>
    </linearGradient>
    <linearGradient id="mf-curve-area" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor={finance ? INST_BLUE : "#38BDF8"} stopOpacity="0.24"/>
      <stop offset="100%" stopColor={finance ? INST_BLUE : "#38BDF8"} stopOpacity="0"/>
    </linearGradient>
    <linearGradient id="mf-shimmer" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0"/>
      <stop offset="50%" stopColor="#FFF7DB" stopOpacity="0.24"/>
      <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0"/>
    </linearGradient>
    <pattern id="mf-grid" width="64" height="64" patternUnits="userSpaceOnUse">
      <path d="M64 0H0V64" fill="none" stroke={finance ? "#8C7B63" : "#4E6A94"} strokeOpacity={finance ? "0.08" : "0.10"} strokeWidth="1.2"/>
    </pattern>
    <filter id="mf-paper-grain" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="2" seed="11" stitchTiles="stitch" result="noise"/>
      <feColorMatrix type="matrix" in="noise" result="mono"
        values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0.042 0"/>
      <feComposite in="mono" in2="SourceGraphic" operator="atop"/>
    </filter>
    <filter id="mf-card-elevation" x="-20%" y="-20%" width="140%" height="160%" colorInterpolationFilters="sRGB">
      <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#070B14" floodOpacity="0.24"/>
      <feDropShadow dx="0" dy="18" stdDeviation="22" floodColor="#070B14" floodOpacity="0.32"/>
    </filter>
    <filter id="mf-ink-rough" x="-6%" y="-18%" width="112%" height="136%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="warp"/>
      <feDisplacementMap in="SourceGraphic" in2="warp" scale="2.2" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="mf-accent-glow" x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
      <feDropShadow dx="0" dy="4" stdDeviation="10" floodColor={finance ? GOLD : "#38BDF8"} floodOpacity="0.34"/>
    </filter>
    <filter id="mf-caption-shadow" x="-15%" y="-25%" width="130%" height="160%" colorInterpolationFilters="sRGB">
      <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#000000" floodOpacity="0.58"/>
    </filter>
  </defs>;
}

/**
 * Motif 8: Commercial Captions + Slim Compliance Footer.
 * - Highlighted financial digits & keywords in bright warm gold (#FFE047) scaled 1.12x.
 * - Risk/alert terms in coral (#FF7A85) scaled 1.08x.
 * - Adaptive translucent obsidian pill with soft shadow for instant mobile readability.
 * - Restrained 22px (opacity 0.72) compliance disclosure anchored safely at y=1512.
 */
export function Captions({ line, finance, lightPage = false }: {
  line?: string;
  finance: boolean;
  lightPage?: boolean;
}) {
  const tokens = line ? tokenizeCaption(line) : [];
  const totalUnits = tokens.reduce((sum, tok) => {
    const scale = tok.tier === "gold" ? 1.12 : tok.tier === "alert" ? 1.08 : 1;
    return sum + estimateTextWidth(tok.text, scale, tok.isNumeric);
  }, 0);
  const baseSize = line ? Math.max(34, Math.min(48, Math.floor(760 / Math.max(1, totalUnits)))) : 46;
  const estPillW = Math.min(844, Math.max(220, Math.round(totalUnits * baseSize + 64)));
  const pillX = Math.round(490 - estPillW / 2);

  return <g>
    {line && <g>
      <rect x={pillX} y="1370" width={estPillW} height="82" rx="18"
        fill={lightPage ? "#101520" : "#0B0F17"} fillOpacity={lightPage ? "0.86" : "0.78"}
        stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1.2"/>
      <text x="490" y="1427" textAnchor="middle" fontFamily={FONT_BODY} fontWeight="700"
        fontSize={baseSize} fill="#FAF8F5" filter="url(#mf-caption-shadow)"
        stroke="#080C14" strokeWidth="5" strokeLinejoin="round" paintOrder="stroke">
        {tokens.map((tok, i) => {
          const size = tok.tier === "gold"
            ? Math.round(baseSize * 1.12)
            : tok.tier === "alert"
              ? Math.round(baseSize * 1.08)
              : baseSize;
          const color = tok.tier === "gold" ? BRIGHT_GOLD : tok.tier === "alert" ? "#FF7A85" : "#FAF8F5";
          const family = tok.tier === "normal" ? FONT_BODY : tok.isNumeric ? FONT_NUM : FONT_DISPLAY;
          const weight = tok.tier === "normal" ? "700" : "900";
          return <tspan key={i} fontSize={size} fill={color} fontFamily={family} fontWeight={weight}>{tok.text}</tspan>;
        })}
      </text>
    </g>}
    {finance && <g opacity="0.72">
      <rect x="210" y="1488" width="560" height="38" rx="19"
        fill={lightPage ? "#142136" : "#0B0F17"} fillOpacity={lightPage ? "0.08" : "0.46"}/>
      <path d="M236 1498l7 3v5q0 5-7 8-7-3-7-8v-5Z" fill={lightPage ? INST_BLUE : GOLD}/>
      <text x="254" y="1514" fontFamily={FONT_BODY} fontWeight="500" fontSize="22"
        fill={lightPage ? PAPER_INK : "#FAF8F5"}>演示数据不代表保证收益，以正式保单条款为准</text>
    </g>}
  </g>;
}

/** Exact pixel width occupied by OdometerNumber slots so adjacent units sit tightly aligned. */
export function odometerWidth(valueStr: string, fontSize: number): number {
  let w = 0;
  for (const ch of Array.from(valueStr)) {
    if (/^\d$/.test(ch)) w += Math.round(fontSize * 0.47);
    else if (ch === "." || ch === ",") w += Math.round(fontSize * 0.24);
    else w += Math.round(fontSize * 0.36);
  }
  return w;
}

/**
 * Deterministic vertical-strip KPI Odometer (Motif 2):
 * Decelerates smoothly over 620 ms via easeOutExpo with locked decimals/signs.
 */
export function OdometerNumber({
  valueStr,
  ageMs,
  x,
  y,
  fontSize,
  fill,
  clipPrefix,
  durationMs = 620,
}: {
  valueStr: string;
  ageMs: number;
  x: number;
  y: number;
  fontSize: number;
  fill: string;
  clipPrefix: string;
  durationMs?: number;
}) {
  const slots = odometerDigits(valueStr, Math.max(0, ageMs), durationMs);
  const lineH = Math.round(fontSize * 1.12);
  let cursorX = x;
  const elements: React.ReactNode[] = [];

  slots.forEach((slot, i) => {
    const slotW = Math.round(fontSize * (slot.isDigit ? 0.47 : slot.char === "." || slot.char === "," ? 0.24 : 0.36));
    if (!slot.isDigit) {
      elements.push(
        <text key={i} x={cursorX + slotW / 2} y={y} textAnchor="middle"
          fontFamily={FONT_NUM} fontWeight="800" fontSize={fontSize} fill={fill}>
          {slot.char}
        </text>,
      );
      cursorX += slotW;
      return;
    }
    const clipId = `${clipPrefix}-d${i}`;
    const modPos = ((slot.scrollPos % 10) + 10) % 10;
    const baseDigit = Math.floor(modPos);
    const frac = modPos - baseDigit;
    const nextDigit = (baseDigit + 1) % 10;
    const topY = y - fontSize * 0.88;
    elements.push(
      <g key={i}>
        <clipPath id={clipId}>
          <rect x={cursorX - 2} y={topY} width={slotW + 4} height={lineH}/>
        </clipPath>
        <g clipPath={`url(#${clipId})`}>
          <text x={cursorX + slotW / 2} y={Number((y - frac * lineH).toFixed(2))} textAnchor="middle"
            fontFamily={FONT_NUM} fontWeight="800" fontSize={fontSize} fill={fill}>
            {baseDigit}
          </text>
          {frac > 0.002 && (
            <text x={cursorX + slotW / 2} y={Number((y + (1 - frac) * lineH).toFixed(2))} textAnchor="middle"
              fontFamily={FONT_NUM} fontWeight="800" fontSize={fontSize} fill={fill}>
              {nextDigit}
            </text>
          )}
        </g>
      </g>,
    );
    cursorX += slotW;
  });

  return <g filter="url(#mf-accent-glow)">{elements}</g>;
}

/** Motif 2: Kinetic KPI Roll-up + Heavy Stamp Drop (Obsidian Overlay, zero face block). */
export function KpiStampCard({
  data,
  clock,
  finance,
  shotKey,
}: {
  data: Extract<DistilledOverlay, { kind: "kpi-stamp" }>;
  clock: Clock;
  finance: boolean;
  shotKey: string;
}) {
  const accent = finance ? GOLD : "#38BDF8";
  const stamp = clock.stamp(340, 240);
  const hl = clock.highlighter(120, 360);
  const numSize = data.numberStr.length >= 4 ? 114 : 136;
  const numWidth = odometerWidth(data.numberStr, numSize);
  const unitSize = fit(data.unitStr, Math.max(180, 520 - numWidth), 50, 34);
  const stampColor = data.isRisk ? CORAL : finance ? "#FF5C6C" : "#38BDF8";
  const clipCard = `kpi-clip-${shotKey}`;

  return <g opacity={clock.opacity}>
    <rect x="0" y="920" width="1080" height="1000" fill="url(#mf-bottom-scrim)"/>
    <g transform={clock.transform(1148, stamp.shakeX, stamp.shakeY + clock.breathY)}>
      <g transform="translate(64 1004)">
        <clipPath id={clipCard}><rect width="852" height="282" rx="28"/></clipPath>
        <rect width="852" height="282" rx="28" fill="url(#mf-obsidian)" filter="url(#mf-card-elevation)"/>
        <path d="M1.5 28Q1.5 1.5 28 1.5H824Q850.5 1.5 850.5 28" fill="none" stroke="url(#mf-rim)" strokeWidth="2"/>
        <rect x="0" y="32" width="7" height="218" rx="3.5" fill={accent} opacity={0.82 + 0.18 * clock.light}/>
        {clock.shimmer >= 0 && (
          <g clipPath={`url(#${clipCard})`}>
            <polygon
              points={`${-140 + clock.shimmer * 1120},0 ${-10 + clock.shimmer * 1120},0 ${-90 + clock.shimmer * 1120},282 ${-220 + clock.shimmer * 1120},282`}
              fill="url(#mf-shimmer)"/>
          </g>
        )}
        <text x="44" y="52" fontFamily={FONT_BODY} fontWeight="700" fontSize="26" letterSpacing="3" fill={accent}>
          {data.kicker}
        </text>
        <OdometerNumber
          valueStr={data.numberStr}
          ageMs={clock.age}
          x={42}
          y={192}
          fontSize={numSize}
          fill="url(#mf-gold-num)"
          clipPrefix={`odo-${shotKey}`}
        />
        <text x={Math.round(48 + numWidth)} y="188" fontFamily={FONT_DISPLAY} fontWeight="900"
          fontSize={unitSize} fill="#FAF7F0" opacity={clock.item(1)}>
          {data.unitStr}
        </text>
        <rect x="44" y="216" width={Math.round(280 * hl)} height="3" rx="1.5" fill={accent} opacity="0.72"/>
        <text x="44" y="254" fontFamily={FONT_BODY} fontWeight="600" fontSize="28" fill="#CBD5E1" opacity={clock.item(1)}>
          {data.label}
        </text>
        {/* Angled double-bordered Stamp Drop */}
        <g opacity={stamp.opacity} transform={`translate(690 92) rotate(-6) scale(${stamp.scale})`}>
          <rect x="-112" y="-34" width="224" height="68" rx="10" fill={stampColor} fillOpacity="0.16"
            stroke={stampColor} strokeWidth="3.5" filter="url(#mf-ink-rough)"/>
          <rect x="-104" y="-26" width="208" height="52" rx="6" fill="none"
            stroke={stampColor} strokeWidth="1.4" strokeDasharray="6 4" strokeOpacity="0.85"/>
          <text x="0" y="10" textAnchor="middle" fontFamily={FONT_DISPLAY} fontWeight="900"
            fontSize={fit(data.stamp, 186, 30, 24)} fill={stampColor}>
            {data.stamp}
          </text>
        </g>
      </g>
    </g>
  </g>;
}

/** Motif 1 (Dark Obsidian): Deep obsidian card + specular rim + highlighter bar. */
export function ObsidianHighlightCard({
  data,
  clock,
  finance,
  shotKey,
}: {
  data: Extract<DistilledOverlay, { kind: "obsidian-highlight" }>;
  clock: Clock;
  finance: boolean;
  shotKey: string;
}) {
  const isCoral = data.tone === "coral";
  const accent = isCoral ? CORAL : finance ? GOLD : "#38BDF8";
  const hl = clock.highlighter(130, 360);
  const headlineSize = fit(data.headline, 744, 48, 32);
  const hlIdx = data.highlightWord ? data.headline.indexOf(data.highlightWord) : -1;
  const before = hlIdx >= 0 ? data.headline.slice(0, hlIdx) : data.headline;
  const target = hlIdx >= 0 ? data.highlightWord : "";
  const after = hlIdx >= 0 ? data.headline.slice(hlIdx + target.length) : "";
  const hlStartX = 46 + estimateTextWidth(before, headlineSize);
  const hlW = Math.max(24, estimateTextWidth(target || data.headline.slice(0, 4), headlineSize) + 12);
  const clipId = `ob-hl-${shotKey}`;

  return <g opacity={clock.opacity} transform={clock.transform(1150, 0, clock.breathY)}>
    <g transform="translate(64 1034)">
      <rect width="852" height="232" rx="26" fill="url(#mf-obsidian)" filter="url(#mf-card-elevation)"/>
      <path d="M1.5 26Q1.5 1.5 26 1.5H826Q850.5 1.5 850.5 26" fill="none" stroke="url(#mf-rim)" strokeWidth="1.8"/>
      <rect x="0" y="34" width="7" height="164" rx="3.5" fill={accent} opacity={0.84 + 0.16 * clock.light}/>
      <rect x="44" y="28" width={Math.max(120, Math.round(estimateTextWidth(data.kicker, 24) + 32))} height="40" rx="12"
        fill={accent} fillOpacity="0.18" stroke={accent} strokeOpacity="0.45" strokeWidth="1.2"/>
      <text x="60" y="56" fontFamily={FONT_BODY} fontWeight="700" fontSize="24" fill={accent}>{data.kicker}</text>
      {data.subLabel && (
        <text x="808" y="56" textAnchor="end" fontFamily={FONT_BODY} fontWeight="500" fontSize="24" fill="#94A3B8">
          {data.subLabel}
        </text>
      )}
      {target && (
        <g>
          <clipPath id={clipId}>
            <rect x={Math.round(hlStartX - 6)} y="96" width={Math.round(hlW * hl)} height="64"/>
          </clipPath>
          <g clipPath={`url(#${clipId})`} filter="url(#mf-ink-rough)">
            <polygon
              points={`${Math.round(hlStartX - 4)},106 ${Math.round(hlStartX + hlW - 2)},102 ${Math.round(hlStartX + hlW - 6)},152 ${Math.round(hlStartX - 8)},156`}
              fill={accent} fillOpacity="0.28"/>
          </g>
        </g>
      )}
      <text x="46" y="144" fontFamily={FONT_DISPLAY} fontWeight="900" fontSize={headlineSize} fill="#FAF7F0">
        {hlIdx >= 0 ? <>
          <tspan>{before}</tspan>
          <tspan fill={isCoral ? "#FF8E99" : BRIGHT_GOLD}>{target}</tspan>
          <tspan>{after}</tspan>
        </> : data.headline}
      </text>
      <path d="M46 184H806" stroke="#FFFFFF" strokeOpacity="0.10" strokeWidth="1.5"/>
      <rect x="46" y="183" width={Math.round(760 * hl)} height="3" rx="1.5" fill={accent} opacity="0.72"/>
    </g>
  </g>;
}

/** Motif 1 / Motif 6 (Warm Xuan Paper Clipping + Vox #FFE135 Multiply Highlighter + Optional Risk Loupe). */
export function PaperHighlighterCard({
  data,
  clock,
  shotKey,
}: {
  data: Extract<DistilledOverlay, { kind: "paper-quote" }>;
  clock: Clock;
  shotKey: string;
}) {
  const hl1 = clock.highlighter(120, 360);
  const hl2 = clock.highlighter(300, 320);
  const fontSize = fit(data.serifLine, 736, 44, 30);
  const idx1 = data.highlightWord ? data.serifLine.indexOf(data.highlightWord) : -1;
  const idx2 = data.secondHighlight ? data.serifLine.indexOf(data.secondHighlight) : -1;
  const markerColor = data.isRisk ? CORAL : VOX_YELLOW;
  const markerOpacity = data.isRisk ? 0.30 : 0.88;

  const renderMark = (idx: number, word: string, progress: number, idSuffix: string) => {
    if (idx < 0 || !word) return null;
    const x0 = 48 + estimateTextWidth(data.serifLine.slice(0, idx), fontSize, false, true);
    const w = estimateTextWidth(word, fontSize, false, true) + 6;
    const clipId = `vox-hl-${shotKey}-${idSuffix}`;
    return <g key={idSuffix}>
      <clipPath id={clipId}>
        <rect x={Math.round(x0 - 4)} y="98" width={Math.round(w * progress)} height="60"/>
      </clipPath>
      <g clipPath={`url(#${clipId})`} filter="url(#mf-ink-rough)">
        <polygon
          points={`${Math.round(x0 - 2)},106 ${Math.round(x0 + w - 2)},102 ${Math.round(x0 + w - 5)},150 ${Math.round(x0 - 5)},154`}
          fill={markerColor} fillOpacity={markerOpacity}
          style={data.isRisk ? undefined : { mixBlendMode: "multiply" }}/>
      </g>
    </g>;
  };

  return <g opacity={clock.opacity} transform={clock.transform(1140, 0, clock.breathY)}>
    <g transform="translate(64 1014) rotate(-0.5 426 126)">
      <rect width="852" height="252" rx="18" fill="#FAF6ED" stroke="#FFFFFF" strokeWidth="3" filter="url(#mf-card-elevation)"/>
      <rect width="852" height="252" rx="18" fill="#FAF6ED" filter="url(#mf-paper-grain)" opacity="0.85"/>
      <path d="M44 74H808M44 166H808" stroke="#E2DAC8" strokeWidth="1.4"/>
      <rect x="44" y="24" width="8" height="34" rx="4" fill={data.isRisk ? CORAL : INST_BLUE}/>
      <text x="64" y="50" fontFamily={FONT_BODY} fontWeight="700" fontSize="24" letterSpacing="2"
        fill={data.isRisk ? CORAL : INST_BLUE}>
        {data.kicker}
      </text>
      <text x="808" y="50" textAnchor="end" fontFamily={FONT_NUM} fontWeight="700" fontSize="24" fill="#8B7E68">
        {data.isRisk ? "RISK NOTICE" : "POLICY INSIGHT"}
      </text>
      {renderMark(idx1, data.highlightWord, hl1, "1")}
      {data.secondHighlight && renderMark(idx2, data.secondHighlight, hl2, "2")}
      <text x="48" y="142" fontFamily={FONT_SERIF} fontWeight="900" fontSize={fontSize} fill={PAPER_INK}>
        {data.serifLine}
      </text>
      <text x="48" y="212" fontFamily={FONT_BODY} fontWeight="600" fontSize="26" fill={PAPER_MUTED}>
        {data.subNote}
      </text>
    </g>
  </g>;
}

/** Motif 3: Dual-Column Pain vs Flagship Contrast Card (left dim cool-slate vs right lit gold + VS medallion). */
export function ContrastCard({
  data,
  clock,
  finance,
  shotKey,
}: {
  data: Extract<DistilledOverlay, { kind: "contrast" }>;
  clock: Clock;
  finance: boolean;
  shotKey: string;
}) {
  const pivotMs = Math.max(260, (clock.enterMs + clock.holdMs) * data.pivotRatio);
  const p2 = clock.age <= pivotMs ? 0 : easeOutCubic((clock.age - pivotMs) / 300);
  const vsScale = clock.age <= pivotMs ? 0 : easeOutBack((clock.age - pivotMs) / 240, 1.65);
  const leftTextOpacity = Number((1 - 0.30 * p2).toFixed(3));
  const leftScale = Number((1 - 0.03 * p2).toFixed(4));
  const rightX = Number((444 + 42 * (1 - p2)).toFixed(2));
  const accent = finance ? GOLD : "#38BDF8";
  const rightClip = `ct-right-${shotKey}`;

  return <g opacity={clock.opacity} transform={clock.transform(1148, 0, clock.breathY)}>
    <g transform="translate(64 1002)">
      {/* Left column: solid dark obsidian surface (never bleeds bright video), dimmed content hierarchy */}
      <g transform={`translate(204 142) scale(${leftScale}) translate(-204 -142)`}>
        <rect width="408" height="284" rx="24" fill="#131926" fillOpacity="0.93"
          stroke="#323F56" strokeWidth="1.8" filter="url(#mf-card-elevation)"/>
        <rect width="408" height="284" rx="24" fill="#090D16" fillOpacity={Number((0.20 * p2).toFixed(3))}/>
        <g opacity={leftTextOpacity}>
          <rect x="26" y="24" width="218" height="42" rx="14" fill={CORAL} fillOpacity="0.20"/>
          <text x="46" y="53" fontFamily={FONT_BODY} fontWeight="700" fontSize="24" fill={CORAL}>✕  {data.leftTag}</text>
          <text x="28" y="156" fontFamily={FONT_DISPLAY} fontWeight="900"
            fontSize={fit(data.leftHeadline, 344, 38, 26)} fill="#C2CDDF">
            {data.leftHeadline}
          </text>
          <path d="M28 198H376" stroke="#FFFFFF" strokeOpacity="0.12" strokeWidth="1.5"/>
          <text x="28" y="244" fontFamily={FONT_BODY} fontWeight="600" fontSize="26" fill="#94A3B8">
            {data.leftSub}
          </text>
        </g>
      </g>
      {/* Right column: lit obsidian-gold winner */}
      <g opacity={Math.max(0.05, p2)} transform={`translate(${rightX} 0)`}>
        <clipPath id={rightClip}><rect width="408" height="284" rx="24"/></clipPath>
        <rect width="408" height="284" rx="24" fill="url(#mf-obsidian-gold)"
          stroke={accent} strokeWidth="2.8" filter="url(#mf-card-elevation)"/>
        <path d="M2 24Q2 2 24 2H384Q406 2 406 24" fill="none" stroke="url(#mf-rim)" strokeWidth="2"/>
        {clock.shimmer >= 0 && (
          <g clipPath={`url(#${rightClip})`}>
            <polygon
              points={`${-90 + clock.shimmer * 560},0 ${10 + clock.shimmer * 560},0 ${-70 + clock.shimmer * 560},284 ${-170 + clock.shimmer * 560},284`}
              fill="url(#mf-shimmer)"/>
          </g>
        )}
        <rect x="26" y="24" width="194" height="42" rx="14" fill={EMERALD} fillOpacity="0.18"/>
        <text x="46" y="53" fontFamily={FONT_BODY} fontWeight="700" fontSize="24" fill={EMERALD}>✓  {data.rightTag}</text>
        <text x="28" y="158" fontFamily={FONT_DISPLAY} fontWeight="900"
          fontSize={fit(data.rightHeadline, 352, 52, 34)} fill="#FFF8E3">
          {data.rightHeadline}
        </text>
        <path d="M28 198H376" stroke={accent} strokeOpacity="0.35" strokeWidth="1.5"/>
        <text x="28" y="244" fontFamily={FONT_BODY} fontWeight="700" fontSize="28" fill={accent}>
          {data.rightSub}
        </text>
      </g>
      {/* Center VS medallion */}
      <g transform={`translate(426 142) scale(${vsScale})`}>
        <circle r="30" fill="#0D121D" stroke={accent} strokeWidth="3.2" filter="url(#mf-card-elevation)"/>
        <text x="0" y="10" textAnchor="middle" fontFamily={FONT_NUM} fontWeight="800" fontSize="28" fill={accent}>VS</text>
      </g>
    </g>
  </g>;
}

function PillarIcon({ kind, color }: { kind: "wallet" | "gift" | "chart" | "shield" | "spark"; color: string }) {
  if (kind === "shield") {
    return <path d="M0 -18l15 6v10q0 12-15 19-15-7-15-19v-10ZM-7 -1l5 5L8 -6" fill="none" stroke={color} strokeWidth="3.2" strokeLinejoin="round"/>;
  }
  if (kind === "gift") {
    return <g fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <rect x="-15" y="-6" width="30" height="22" rx="4"/>
      <path d="M-18 -6h36M0 -6v22M0 -6c-4-9-14-9-11-2s11 2 11 2c0 0 8 5 11-2s-7-7-11 2"/>
    </g>;
  }
  if (kind === "chart") {
    return <path d="M-17 -15V17H17M-12 8l6-9 7 5 14-18M7 -14h8v8" fill="none" stroke={color} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/>;
  }
  if (kind === "wallet") {
    return <g fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round">
      <rect x="-17" y="-12" width="34" height="24" rx="5"/>
      <path d="M6 -3h11v6H6zM-14 -12L6 -18L9 -12M-12 6h7"/>
    </g>;
  }
  return <path d="M0 -18l4 13 13 4-13 4-4 13-4-13-13-4 13-4Z" fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round"/>;
}

/** Motif 7: Staggered Metaphor Pillars (Obsidian Overlay, presenter stays full-screen). */
export function MetaphorPillars({
  focusIndex,
  data,
  clock,
  finance,
}: {
  focusIndex?: number;
  data: Extract<DistilledOverlay, { kind: "pillars" }>;
  clock: Clock;
  finance: boolean;
}) {
  const count = Math.max(1, Math.min(3, data.items.length));
  const gap = 20;
  const colW = Math.floor((852 - gap * (count - 1)) / count);
  const colors = finance ? [EMERALD, GOLD, "#38BDF8"] : ["#38BDF8", "#A78BFA", EMERALD];
  const activeIdx = focusIndex ?? Math.min(count - 1, Math.floor(Math.max(0, clock.age) / Math.max(700, (clock.enterMs + clock.holdMs) / count)));

  return <g opacity={clock.opacity} transform={clock.transform(1120)}>
    <g transform="translate(64 934)">
      <rect x="0" y="0" width="8" height="32" rx="4" fill={finance ? GOLD : "#38BDF8"}/>
      <text x="20" y="26" fontFamily={FONT_BODY} fontWeight="700" fontSize="28" fill="#FAF7F0" filter="url(#mf-caption-shadow)">
        {data.kicker}
      </text>
      {data.items.slice(0, 3).map((item, i) => {
        const x = i * (colW + gap);
        const s = clock.itemSpring(i);
        const active = i === activeIdx;
        const c = colors[i % colors.length]!;
        const liftY = active ? -10 : 0;
        return <g key={i} opacity={clock.item(i)} transform={`translate(${x} ${52 + liftY + 34 * (1 - s)})`}>
          <rect width={colW} height="304" rx="22" fill="url(#mf-obsidian)"
            stroke={active ? c : "#FFFFFF"} strokeOpacity={active ? 0.85 : 0.14}
            strokeWidth={active ? 2.6 : 1.4} filter="url(#mf-card-elevation)"/>
          <rect x={colW / 2 - 34} y="24" width="68" height="68" rx="18" fill={c} fillOpacity="0.16"/>
          <g transform={`translate(${colW / 2} 58)`}><PillarIcon kind={item.icon} color={c}/></g>
          <text x={colW / 2} y="132" textAnchor="middle" fontFamily={FONT_BODY} fontWeight="600"
            fontSize={fit(item.subtitle, colW - 32, 24, 20)} fill="#B8C4D8">
            {item.subtitle}
          </text>
          <text x={colW / 2} y="196" textAnchor="middle" fontFamily={FONT_DISPLAY} fontWeight="900"
            fontSize={fit(item.title, colW - 28, 38, 26)} fill="#FAF7F0">
            {item.title}
          </text>
          <rect x="22" y="232" width={colW - 44} height="44" rx="22" fill={c} fillOpacity="0.18"/>
          <text x={colW / 2} y="262" textAnchor="middle" fontFamily={FONT_BODY} fontWeight="700"
            fontSize={fit(item.badge, colW - 60, 24, 20)} fill={c}>
            {item.badge}
          </text>
        </g>;
      })}
    </g>
  </g>;
}

/**
 * Motif 5: Zero-Empty-Row Plan Table on Warm Xuan Paper + Circular PiP.
 * Strictly strips "— — —" placeholder rows (demoting code-only mentions to a clean footnote)
 * and removes redundant "重点方案" copy-paste boxes.
 */
export function PlanTable({
  plans,
  highlight,
  heading,
  clock,
  shotKey = "plan",
}: {
  plans: string[][];
  highlight: number;
  heading: string;
  clock: Clock;
  shotKey?: string;
}) {
  const { validRows, skippedCodes, headers, highlightIndex } = sanitizePlanRows(plans, highlight);
  if (validRows.length === 0) {
    return <g fill={PAPER_INK}>
      <text x="64" y="380" fontFamily={FONT_DISPLAY} fontWeight="900" fontSize={fit(heading, 840, 62, 42)}>
        {heading}
      </text>
      <g transform="translate(64 446)" opacity={clock.item(0)}>
        <rect width="612" height="148" rx="22" fill="#FFFDF9" stroke="#DDD3C0" strokeWidth="1.8" filter="url(#mf-card-elevation)"/>
        <rect x="0" y="28" width="8" height="92" rx="4" fill={GOLD}/>
        <text x="32" y="64" fontFamily={FONT_BODY} fontWeight="700" fontSize="28" fill={PAPER_MUTED}>
          {skippedCodes.length > 0 ? "原文提及方案代号（未展开明细）" : "暂无可对比的结构化明细"}
        </text>
        {skippedCodes.length > 0 && (
          <text x="32" y="114" fontFamily={FONT_NUM} fontWeight="800" fontSize="42" fill={INST_BLUE}>
            {skippedCodes.join(" · ")}
          </text>
        )}
      </g>
      <text x="70" y="640" fontFamily={FONT_BODY} fontWeight="600" fontSize="26" fill={PAPER_MUTED}>
        按总保费口径计算 · 提取比例不代表实际收益率
      </text>
    </g>;
  }
  const colCount = Math.max(1, headers.length);
  const rowH = validRows.length <= 3 ? 124 : 96;
  const headerH = 74;
  const cardH = headerH + validRows.length * rowH + 26;
  const colCenters = colCount === 3
    ? [180, 444, 698]
    : colCount === 2
      ? [230, 622]
      : [130, 340, 560, 744];
  const colSpan = colCount === 3 ? 236 : 186;
  const tableBottom = 424 + cardH;

  return <g fill={PAPER_INK}>
    <text x="64" y="380" fontFamily={FONT_DISPLAY} fontWeight="900" fontSize={fit(heading, 840, 62, 42)}>
      {heading}
    </text>
    <g transform="translate(64 424)">
      <rect width="852" height={cardH} rx="26" fill="#FFFDF9" stroke="#DDD3C0" strokeWidth="1.8" filter="url(#mf-card-elevation)"/>
      <path d={`M0 ${headerH}V26Q0 0 26 0H826Q852 0 852 26V${headerH}Z`} fill="#142646"/>
      {headers.map((hText, j) => (
        <text key={j} x={colCenters[j]} y="47" textAnchor="middle" fontFamily={FONT_BODY} fontWeight="700"
          fontSize="26" letterSpacing="1.5" fill="#F8F4EC" opacity="0.92">
          {hText}
        </text>
      ))}
      {validRows.map((row, i) => {
        const active = i === highlightIndex;
        const y = headerH + 12 + i * rowH;
        const slideX = Number((-28 * (1 - clock.itemSpring(i))).toFixed(2));
        const rowClip = `row-shimmer-${shotKey}-${i}`;
        return <g key={i} opacity={clock.item(i)} transform={`translate(${12 + slideX} ${y})`}>
          {active ? (
            <g>
              <clipPath id={rowClip}><rect width="828" height={rowH - 12} rx="18"/></clipPath>
              <rect width="828" height={rowH - 12} rx="18" fill="url(#mf-obsidian-gold)"
                stroke={GOLD} strokeWidth="2.6"/>
              <rect x="0" y="16" width="8" height={rowH - 44} rx="4" fill={GOLD}/>
              {clock.shimmer >= 0 && (
                <g clipPath={`url(#${rowClip})`}>
                  <polygon
                    points={`${-140 + clock.shimmer * 1100},0 ${-10 + clock.shimmer * 1100},0 ${-80 + clock.shimmer * 1100},${rowH - 12} ${-210 + clock.shimmer * 1100},${rowH - 12}`}
                    fill="url(#mf-shimmer)"/>
                </g>
              )}
            </g>
          ) : (
            <rect width="828" height={rowH - 12} rx="16" fill={i % 2 ? "#F6F1E7" : "#FFFDF9"}
              stroke="#EAE2D3" strokeWidth="1.2"/>
          )}
          {row.map((cell, j) => {
            const isNum = /\d/.test(cell);
            const size = fit(cell, colSpan, j === 0 ? 44 : 38, 26, isNum);
            return <text key={j} x={(colCenters[j] ?? 180) - 12} y={(rowH - 12) / 2 + 13} textAnchor="middle"
              fontFamily={isNum ? FONT_NUM : FONT_BODY} fontWeight={active || j === 0 ? "800" : "700"}
              fontSize={size} fill={active ? (j === row.length - 1 ? BRIGHT_GOLD : "#FFFDF9") : (j === 0 ? INST_BLUE : PAPER_INK)}>
              {cell}
            </text>;
          })}
        </g>;
      })}
    </g>
    {/* Clean left-side footnotes clear of bottom-right Circular PiP */}
    <g transform={`translate(64 ${Math.min(1124, tableBottom + 36)})`} opacity={clock.item(2)}>
      {skippedCodes.length > 0 && (
        <g>
          <rect width="612" height="64" rx="18" fill="#FFFDF9" stroke="#DDD3C0" strokeWidth="1.5"/>
          <rect x="16" y="16" width="8" height="32" rx="4" fill={GOLD}/>
          <text x="38" y="42" fontFamily={FONT_BODY} fontWeight="700" fontSize="26" fill={PAPER_MUTED}>
            其他提及方案代号：
            <tspan fontFamily={FONT_NUM} fontSize="30" fill={INST_BLUE}>{skippedCodes.join(" · ")}</tspan>
          </text>
        </g>
      )}
      <text x="6" y={skippedCodes.length > 0 ? 106 : 34} fontFamily={FONT_BODY} fontWeight="600" fontSize="26" fill={PAPER_MUTED}>
        按总保费口径计算 · 提取比例不代表实际收益率
      </text>
    </g>
  </g>;
}

/**
 * Motif 4: Payback Growth Curve (stroke-dashoffset pathLength=1000) + AXA 3:1 Hero KPI + Milestone Bubble Pop.
 * Zero fabricated data: uses ONLY verified metrics from params; labels curve clearly as trend guide.
 */
export function Milestones({
  rows,
  heading,
  clock,
  shotKey = "ms",
}: {
  rows: string[];
  heading: string;
  clock: Clock;
  shotKey?: string;
}) {
  const curve = clock.curve(180, 1100);
  const parsed = rows.slice(0, 2).map(row => {
    const [label = "", rawVal = ""] = row.split("=").map(s => s.trim());
    const m = rawVal.match(/^(-?\d+(?:[.,]\d+)?)(.*)$/);
    return {
      label,
      rawVal,
      num: m?.[1] ?? "",
      unit: m?.[2]?.trim() ?? rawVal,
    };
  });
  const yearLabel = parsed[0]?.rawVal ?? "";
  const valueLabel = parsed[1]?.rawVal ?? "";

  // Payback intersection sits at normalized t ~ 0.58 along the curve: (572, 780) in absolute coords.
  const milestonePop = curve.progress < 0.52 ? 0 : easeOutBack((curve.progress - 0.52) / 0.24, 1.55);
  const pulsePhase = clock.light;
  const areaClip = `curve-area-clip-${shotKey}`;
  const curvePath = "M 118 986 C 248 972, 396 916, 572 780 C 676 700, 760 650, 848 614";
  const areaPath = `${curvePath} L 848 1002 L 118 1002 Z`;

  // Deterministic polyline interpolation for the leading spark head along the curve.
  const pts: Array<[number, number]> = [
    [118, 986], [220, 964], [336, 922], [456, 856], [572, 780], [708, 688], [848, 614],
  ];
  const segF = curve.progress * (pts.length - 1);
  const segI = Math.min(pts.length - 2, Math.floor(segF));
  const segT = segF - segI;
  const sparkX = Number((pts[segI]![0] + (pts[segI + 1]![0] - pts[segI]![0]) * segT).toFixed(1));
  const sparkY = Number((pts[segI]![1] + (pts[segI + 1]![1] - pts[segI]![1]) * segT).toFixed(1));

  return <g fill={PAPER_INK}>
    <text x="64" y="376" fontFamily={FONT_DISPLAY} fontWeight="900" fontSize={fit(heading, 840, 62, 42)}>
      {heading}
    </text>
    {/* AXA 3:1 Hero KPI Pair */}
    {parsed.map((item, i) => {
      const cardX = 64 + i * 438;
      const accentColor = i === 1 ? "#C98A1A" : INST_BLUE;
      return <g key={i} opacity={clock.item(i)} transform={`translate(${cardX} 404)`}>
        <rect width="414" height="148" rx="22" fill="#FFFDF9" stroke={i === 1 ? GOLD : "#DDD3C0"}
          strokeWidth={i === 1 ? 2.4 : 1.6} filter="url(#mf-card-elevation)"/>
        <rect x="0" y="28" width="7" height="92" rx="3.5" fill={accentColor}/>
        <text x="28" y="44" fontFamily={FONT_BODY} fontWeight="700" fontSize="26" fill={PAPER_MUTED}>{item.label}</text>
        {item.num ? (
          <g>
            <OdometerNumber
              valueStr={item.num}
              ageMs={Math.max(0, clock.age - i * 110)}
              x={26}
              y={124}
              fontSize={86}
              fill={accentColor}
              clipPrefix={`ms-odo-${shotKey}-${i}`}
              durationMs={600}
            />
            <text x={Math.round(32 + odometerWidth(item.num, 86))} y="120"
              fontFamily={FONT_DISPLAY} fontWeight="900" fontSize={fit(item.unit, 210, 34, 26)} fill={PAPER_INK}>
              {item.unit}
            </text>
          </g>
        ) : (
          <text x="28" y="118" fontFamily={FONT_DISPLAY} fontWeight="900"
            fontSize={fit(item.rawVal, 356, 52, 32)} fill={accentColor}>
            {item.rawVal}
          </text>
        )}
      </g>;
    })}

    {/* Animated Compound Growth Curve Stage */}
    <g opacity={clock.item(0)}>
      <rect x="64" y="576" width="852" height="476" rx="26" fill="#FFFDF9" stroke="#DDD3C0"
        strokeWidth="1.8" filter="url(#mf-card-elevation)"/>
      {[660, 740, 820, 900, 986].map((gy, idx) => (
        <path key={idx} d={`M104 ${gy}H876`} stroke="#94A3B8" strokeOpacity="0.18" strokeWidth="1.5" strokeDasharray="6 6"/>
      ))}
      {/* Horizontal Payback Reference Line */}
      <path d="M104 780H876" stroke="#C98A1A" strokeOpacity="0.55" strokeWidth="2.2" strokeDasharray="10 7"/>
      <rect x="628" y="790" width="246" height="36" rx="10" fill="#FDF3DC"/>
      <text x="751" y="815" textAnchor="middle" fontFamily={FONT_BODY} fontWeight="700" fontSize="22" fill="#A16207">
        现价回本基准（趋势示意）
      </text>

      {/* Synced Area Fill + PathLength=1000 Stroke Growth */}
      <clipPath id={areaClip}>
        <rect x="118" y="590" width={Math.round(734 * curve.areaRatio)} height="420"/>
      </clipPath>
      <path d={areaPath} fill="url(#mf-curve-area)" clipPath={`url(#${areaClip})`}/>
      <path d={curvePath} fill="none" stroke={INST_BLUE} strokeWidth="7" strokeLinecap="round"
        pathLength={1000} strokeDasharray="1000" strokeDashoffset={curve.dashOffset}/>

      {/* Leading Spark */}
      {curve.progress > 0.02 && curve.progress < 0.99 && (
        <g transform={`translate(${sparkX} ${sparkY})`}>
          <circle r="14" fill={GOLD} opacity="0.34"/>
          <circle r="7" fill={INST_BLUE} stroke="#FFFDF9" strokeWidth="2.5"/>
        </g>
      )}

      {/* Payback Milestone Node + Floating Obsidian Bubble */}
      <g transform={`translate(572 780) scale(${milestonePop})`}>
        <circle r={16 + pulsePhase * 14} fill={GOLD} opacity={Number((0.42 * (1 - pulsePhase)).toFixed(3))}/>
        <circle r="12" fill={GOLD} stroke={INST_BLUE} strokeWidth="4"/>
        <g transform="translate(-128 -124)">
          <rect width="256" height="94" rx="18" fill="#101520" stroke={GOLD} strokeWidth="2.2" filter="url(#mf-card-elevation)"/>
          <polygon points="116,94 140,94 128,108" fill="#101520"/>
          <text x="128" y="34" textAnchor="middle" fontFamily={FONT_BODY} fontWeight="600" fontSize="24" fill="#CBD5E1">
            {yearLabel || "回本节点"}
          </text>
          <text x="128" y="76" textAnchor="middle" fontFamily={FONT_DISPLAY} fontWeight="900"
            fontSize={fit(valueLabel || "回本", 224, 34, 26)} fill={BRIGHT_GOLD}>
            {parsed[1]?.num ? <>
              <tspan fontFamily={FONT_NUM} fontWeight="800" fontSize="44">{parsed[1].num}</tspan>
              <tspan dx="3" fontSize="28">{parsed[1].unit}</tspan>
            </> : (valueLabel || "首次回本")}
          </text>
        </g>
      </g>
    </g>

    {/* Left-side methodological note cleanly separated from bottom-right Circular PiP */}
    <g transform="translate(64 1144)" opacity={clock.item(2)}>
      <rect x="0" y="0" width="8" height="72" rx="4" fill={GOLD}/>
      <text x="26" y="30" fontFamily={FONT_BODY} fontWeight="700" fontSize="28" fill={PAPER_INK}>
        首次实现现价回本
      </text>
      <text x="26" y="68" fontFamily={FONT_BODY} fontWeight="500" fontSize="24" fill={PAPER_MUTED}>
        图示仅表征增长趋势 · 节点数据源自原文演示口径
      </text>
    </g>
  </g>;
}

/** Xiaolin-style Circular Avatar PiP border & soft shadow frame. */
export function CircularPipFrame({ finance, opacity }: { finance: boolean; opacity: number }) {
  return <g opacity={opacity}>
    <circle cx={CIRCULAR_PIP.cx} cy={CIRCULAR_PIP.cy} r={CIRCULAR_PIP.r}
      fill="none" stroke={finance ? "#FFFDF9" : "#38BDF8"} strokeWidth="7" filter="url(#mf-card-elevation)"/>
    <circle cx={CIRCULAR_PIP.cx} cy={CIRCULAR_PIP.cy} r={CIRCULAR_PIP.r + 4}
      fill="none" stroke={finance ? GOLD : "#7DF2EB"} strokeWidth="2" strokeOpacity="0.82"/>
  </g>;
}
