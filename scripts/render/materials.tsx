import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { CompiledShot } from "@milkfish/schema";
import type { TimedTranscript } from "@milkfish/director";
import type { Foreground } from "./render";
import { windows } from "./art";
import {
  estimateTextWidth as width,
  canonicalNumber,
  FONT_BODY,
  FONT_DISPLAY,
  FONT_SERIF,
  FONT_NUM,
  sanitizePlanRows,
  distillOverlayShot,
  segmentCaptionLines,
} from "./distill";
import { Finish, OdometerNumber, odometerWidth, MetaphorPillars } from "./flagship";
import {
  clamp01,
  easeOutBack,
  easeOutCubic,
  highlighterSweep,
  loupePanOffset,
  motion,
  springProgress,
  sweep,
  tableFocusProgress,
  wordBounceScale,
} from "./motion";
import {
  timedLines,
  verifyNumbers,
  negative,
  type ShotV5Directive,
  type V5CommercialPlan,
  type CaptionBeatAnnotation,
} from "./v5-contract";

const ink = "#142136",
  muted = "#4A5D78",
  blue = "#1447A6",
  gold = "#F2C14E",
  white = "#FFFDF9",
  paper = "#FAF6ED",
  line = "#DDD3C0",
  yellow = "#FFE135",
  red = "#D93025",
  coral = "#FF6B7A",
  black = "#0B0F17",
  bright = "#FFE047",
  slate = "#B8C4D8",
  klein = "#1E4BFF";
const fit = (s: string, w: number, max: number) => Math.min(max, w / Math.max(1, width(s, 1)));
type Props = { d: ShotV5Directive; shot: CompiledShot; ms: number; clock: ReturnType<typeof motion> };
export const anchors = {
  "pip-br": { x: 718, y: 1108, w: 184, h: 184 },
  "pip-tr": { x: 726, y: 316, w: 168, h: 168 },
};

export function V5Finish() {
  return (
    <>
      <Finish finance />
      <defs>
        <linearGradient id="glass" x2="0.65" y2="1">
          <stop stopColor="#182032" stopOpacity=".91" />
          <stop offset="1" stopColor="#101520" stopOpacity=".90" />
        </linearGradient>
        <linearGradient id="rim">
          <stop stopColor="#FFF3CC" stopOpacity=".85" />
          <stop offset=".6" stopColor={white} stopOpacity=".15" />
          <stop offset="1" stopColor={gold} stopOpacity=".65" />
        </linearGradient>
        <linearGradient id="toolbar" x2="0" y2="1">
          <stop stopColor={paper} />
          <stop offset="1" stopColor="#F2EDE3" />
        </linearGradient>
        <radialGradient id="focus" cx="50%" cy="38%" r="72%">
          <stop offset=".62" stopOpacity="0" />
          <stop offset="1" stopColor={black} />
        </radialGradient>
        <filter id="lift" x="-20%" y="-40%" width="140%" height="200%">
          <feDropShadow dy="18" stdDeviation="22" floodOpacity=".32" />
          <feDropShadow dy="4" stdDeviation="5" floodOpacity=".24" />
        </filter>
        {[11, 19].map((seed) => (
          <React.Fragment key={seed}>
            <filter id={"noise" + seed} x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency=".78" numOctaves="2" seed={seed} />
              <feColorMatrix type="saturate" values="0" />
            </filter>
            <pattern id={"grain" + seed} width="160" height="160" patternUnits="userSpaceOnUse">
              <rect width="160" height="160" filter={"url(#noise" + seed + ")"} />
            </pattern>
          </React.Fragment>
        ))}
        <filter id="brush" x="-10%" y="-40%" width="120%" height="180%">
          <feTurbulence baseFrequency=".045" seed="7" result="edge" />
          <feDisplacementMap in="SourceGraphic" in2="edge" scale="2.2" />
        </filter>
      </defs>
    </>
  );
}

export function ChapterProgressRail({ plan, ms, light }: { plan: V5CommercialPlan; ms: number; light: boolean }) {
  const chapters = plan.chapters,
    c = chapters.filter((a) => a.startMs <= ms).at(-1) ?? chapters[0];
  if (!c) return null;
  const w = 840 / chapters.length;
  return (
    <g transform="translate(64 246)">
      {!light && <rect x="-3" y="-2" width="840" height="8" rx="4" fill={black} opacity=".46" />}
      {chapters.map((a, i) => (
        <g key={a.id} transform={"translate(" + i * w + " 0)"}>
          <rect width={w - 6} height="4" rx="2" fill={light ? ink : white} opacity={light ? .3 : .48} />
          <rect
            width={(w - 6) * (a.endMs <= a.startMs ? Number(ms >= a.startMs) : clamp01((ms - a.startMs) / (a.endMs - a.startMs)))}
            height="4"
            rx="2"
            fill={light ? blue : "#FFD24C"}
          />
        </g>
      ))}
      <g transform={"translate(0 10) scale(" + (0.9 + 0.1 * springProgress(ms - c.startMs, 260, 24)) + ")"}>
        <rect width={84 + c.label.length * 24} height="34" rx="9" fill={ink} opacity=".84" />
        <text x="14" y="25" fontSize="22" fill={gold}>
          {String(c.index).padStart(2, "0")}
          <tspan dx="15" fill={white}>
            {c.label}
          </tspan>
        </text>
      </g>
    </g>
  );
}

type Line = ReturnType<typeof timedLines>[number];
export function KineticCaptionsV5({
  row,
  ms,
  light,
  note,
  annotation,
}: {
  row?: Line;
  ms: number;
  light: boolean;
  note: string;
  annotation?: CaptionBeatAnnotation;
}) {
  const parts = (row?.tokens ?? []).map((t) => {
    const mark = annotation?.highlights.find((h) => h.text === t.text && Math.abs(t.startMs - h.startMs) < 480);
    const start = mark?.startMs ?? t.startMs;
    const active = ms >= start - 30;
    const emphasis = t.tier !== "normal";
    const s = active && emphasis ? wordBounceScale(ms, start) : 1;
    return {
      ...t,
      active: active && emphasis,
      w: width(t.text, 44) * s,
      s,
    };
  });
  const span = parts.reduce((a, t) => a + t.w, 0);
  let cursor = -span / 2;
  return (
    <g textAnchor="middle" data-skin={light ? "editorial-stroke" : "dark-pill"}>
      {row && (
        <g transform={"translate(490 1414) scale(" + Math.min(1, 790 / span) + ")"}>
          {!light && (
            <rect
              x={-span / 2 - 24}
              y="-38"
              width={span + 48}
              height="76"
              rx="30"
              fill={black}
              fillOpacity=".76"
              stroke={white}
              strokeOpacity=".22"
            />
          )}
          {parts.map((p, i) => {
            const x = cursor + p.w / 2;
            cursor += p.w;
            const alert = p.tier === "alert";
            return (
              <g key={i} transform={"translate(" + x + " 0) scale(" + p.s + ")"}>
                {light && p.active && <rect x={-p.w / p.s * 0.43} y="6" width={p.w / p.s * 0.86} height="18" fill={yellow} />}
                <text
                  y="15"
                  fontWeight="800"
                  fontSize="44"
                  textLength={width(p.text, 44)}
                  lengthAdjust="spacingAndGlyphs"
                  stroke={light ? white : "none"}
                  strokeWidth="3"
                  paintOrder="stroke"
                  fill={light ? (alert && p.active ? red : ink) : p.active ? (alert ? coral : bright) : white}
                >
                  {p.text}
                </text>
              </g>
            );
          })}
        </g>
      )}
      <g opacity=".68" fill={light ? ink : white} filter={light ? undefined : "url(#mf-caption-shadow)"}>
        <path
          transform={"translate(" + (480 - width(note, 21) / 2 - 16) + " 1512)"}
          d="M0 3L8 0L16 3V9Q16 15 8 19Q0 15 0 9ZM4 9L7 12L12 6"
          stroke="currentColor"
          color={light ? ink : white}
          fill="none"
          strokeWidth="2"
        />
        <text x="500" y="1530" fontSize="21" fontWeight="600">
          {note}
        </text>
      </g>
    </g>
  );
}

function KineticWordBurst({ b, ms }: { b: NonNullable<CaptionBeatAnnotation["burstWord"]>; ms: number }) {
  const u = easeOutBack((ms - b.startMs) / 220, 1.8);
  return (
    <text
      opacity={clamp01((b.endMs - ms) / 600)}
      transform={"translate(490 1290) rotate(-4) scale(" + (0.8 + 0.2 * u) + ")"}
      textAnchor="middle"
      fontFamily={FONT_DISPLAY}
      fontWeight="900"
      fontSize="68"
      fill={bright}
      stroke={ink}
      strokeWidth="10"
      paintOrder="stroke"
    >
      {b.text}
    </text>
  );
}

function Surface({ dark = false, browser = false }: { dark?: boolean; browser?: boolean }) {
  return (
    <>
      <rect
        width="816"
        height="282"
        rx={dark ? 30 : 18}
        fill={dark ? "url(#glass)" : browser ? white : paper}
        stroke={dark ? "url(#rim)" : browser ? "#D9D0BF" : white}
        strokeWidth={dark ? 1.5 : 2.5}
        filter="url(#lift)"
      />
      {!browser && (
        <>
          <rect
            width="816"
            height="282"
            rx="22"
            fill={dark ? "url(#grain19)" : "url(#grain11)"}
            opacity={dark ? 0.03 : 0.042}
          />
          <rect
            x="7"
            y="7"
            width="802"
            height="268"
            rx={dark ? 24 : 12}
            stroke={dark ? white : line}
            strokeOpacity={dark ? 0.11 : 1}
            strokeWidth="1.4"
            fill="none"
          />
        </>
      )}
    </>
  );
}

function Brush({ w }: { w: number }) {
  return w > 1 ? (
    <path
      d={"M-2 -16 L" + w + " -20 l-4 26 L0 9Z"}
      fill={yellow}
      opacity=".88"
      filter="url(#brush)"
      style={{ mixBlendMode: "multiply" }}
    />
  ) : null;
}
function Loupe({ word, size, age, risk, sweep = 1 }: { word: string; size: number; age: number; risk: boolean; sweep?: number }) {
  const w = width(word, size),
    s = 1 + 0.28 * clamp01(easeOutBack(age / 260, 1.45));
  return (
    <g opacity={clamp01(age / 110)} transform={"translate(" + loupePanOffset(age) + " 0) scale(" + s + ")"}>
      <rect
        x={-w / 2 - 12}
        y={-size}
        width={w + 24}
        height={size * 1.42}
        rx="12"
        fill={white}
        stroke={risk ? red : blue}
        strokeWidth="3.5"
      />
      <g transform={"translate(" + (3 - w / 2) + " 0)"}>
        <Brush w={Math.max(0, w - 6) * sweep} />
      </g>
      <text textAnchor="middle" textLength={w} lengthAdjust="spacingAndGlyphs">
        {word}
      </text>
      <path
        d={"M" + -w / 2 + " " + (-size + 6) + "q" + w / 2 + " 9 " + w + " 0"}
        stroke={white}
        strokeWidth="5"
        strokeOpacity=".14"
        fill="none"
      />
    </g>
  );
}
function Excerpt({ d, ms, clock, shot }: Props) {
  const browser = d.motifKind === "browser-loupe",
    spec = d.evidenceCard!;
  const lines = spec.excerptLines.slice(0, 3);
  return (
    <g transform={"rotate(" + (browser ? 0 : -0.6 - 2.9 * (1 - clock.enter)) + " 408 141)"}>
      <Surface browser={browser} />
      {browser ? (
        <>
          <path d="M0 44V18Q0 0 18 0H798Q816 0 816 18V44Z" fill="url(#toolbar)" />
          {["#CBD5E1", "#E2DAC8", "#94A3B8"].map((fill, i) => (
            <circle key={fill} cx={28 + i * 24} cy="22" r="7" fill={fill} />
          ))}
          <text x="408" y="30" fontSize={fit(spec.windowTitle, 580, 22)} textAnchor="middle" fill={muted}>
            {spec.windowTitle}
          </text>
          <path d="M760 12h19v25l-10-6-9 6Z" fill={blue} />
        </>
      ) : (
        <>
          <text x="40" y="52" fontSize={fit("FIELD NOTES　/　" + spec.sourceTag, 660, 23)} fill={blue}>
            FIELD NOTES　/　{spec.sourceTag}
          </text>
          <text x="768" y="92" textAnchor="end" fontSize="84" fontFamily={FONT_SERIF} fill={gold}>
            ”
          </text>
        </>
      )}
      {lines.map((text, i) => {
        const marks = (d.highlightAnchors ?? []).filter((a) => text.includes(a.word));
        const lens = marks.find((a) => a.word === spec.loupeWord);
        const budget = browser && lens
          ? 672 / (1 + .28 * width(lens.word, 1) / Math.max(1, width(text, 1))) : 694;
        const size = fit(text, budget, lines.length > 2 ? 35 : 46), w = width(text, size);
        const x = (word: string) => width(text.slice(0, text.indexOf(word)), size);
        // Open a gap in the typeset line before magnifying the token. Neighboring
        // glyphs remain readable, even at the spring's overshoot.
        // Set the lens first, then sweep the ink on the spoken word.
        const age = lens ? ms - shot.startMs - 420 : -1;
        const active = browser && lens && age >= 0;
        const prefix = active ? text.slice(0, text.indexOf(lens.word)) : "";
        const suffix = active ? text.slice(prefix.length + lens.word.length) : "";
        const gap = active ? (width(lens.word, size) * 0.14 + 22) * easeOutCubic(age / 110) : 0;
        return (
          <g
            key={i}
            transform={"translate(48 " + (lines.length === 3 ? 108 + i * 69 : 138 + i * 78) + ")"}
            fontFamily={FONT_SERIF}
            fontSize={size}
            fontWeight="900"
          >
            {marks
              .filter((a) => !active || a !== lens)
              .map((a, j) => (
                <g
                  key={j}
                  transform={
                    "translate(" + (x(a.word) + (active && x(a.word) > x(lens.word) ? gap * 2 : 0)) + " 0)"
                  }
                >
                  <Brush w={width(a.word, size) * highlighterSweep(ms, a.startMs, a.durationMs)} />
                </g>
              ))}
            {!active ? (
              <text textLength={w} lengthAdjust="spacingAndGlyphs">
                {text}
              </text>
            ) : (
              <>
                {prefix && (
                  <text textLength={width(prefix, size)} lengthAdjust="spacingAndGlyphs">
                    {prefix}
                  </text>
                )}
                <g transform={"translate(" + (x(lens.word) + width(lens.word, size) / 2 + gap) + " 0)"}>
                  <text textAnchor="middle" opacity={1 - clamp01(age / 110)}>
                    {lens.word}
                  </text>
                  <Loupe word={lens.word} size={size} age={age} risk={d.isRiskOrNegative} sweep={highlighterSweep(ms, lens.startMs, lens.durationMs)} />
                </g>
                {suffix && (
                  <text
                    x={w - width(suffix, size) + 2 * gap + 10}
                    textLength={width(suffix, size)}
                    lengthAdjust="spacingAndGlyphs"
                  >
                    {suffix}
                  </text>
                )}
              </>
            )}
          </g>
        );
      })}
    </g>
  );
}
export const BrowserEvidenceCard = Excerpt,
  PaperExcerptCard = Excerpt;

function KpiStampCard({ d, shot, clock }: Props) {
  const raw = shot.notes ?? "";
  const token = d.verifiedNumericTokens.filter((n) => /[%％元]/.test(n)).at(-1);
  if (!token || !raw.includes(token) || d.isRiskOrNegative || negative.test(raw)) return <ObsidianGlassCard {...{ shot, clock }} />;
  const scrim = d.materialVariant === "scrim-hero";
  const era = raw.includes(token + "时代");
  const value = canonicalNumber(token).match(/^[+-]?[\d.,]+/)?.[0] ?? "";
  const unit = canonicalNumber(token).slice(value.length) + (era ? " 时代" : "");
  const size = Math.min(156, 524 / (odometerWidth(value, 100) / 100 + width(unit, 0.34)));
  const label =
    raw.includes("每年") && raw.includes("也就是" + token)
      ? "每年领取"
      : era
        ? raw.split("，")[0]!
        : raw.slice(0, raw.indexOf(token)).split("，").at(-1)!;
  const stamp = clock.stamp(320, 240);
  return (
    <g transform={"translate(" + stamp.shakeX + " " + stamp.shakeY + ")"}>
      {!scrim && <Surface dark />}
      <g filter={scrim ? "url(#mf-caption-shadow)" : undefined}>
        <text x="48" y="68" fill={white} stroke={scrim ? ink : "none"} strokeWidth="4" paintOrder="stroke" fontWeight="700" fontSize={fit(label, 506, 37)}>
          {label}
        </text>
        <OdometerNumber
          valueStr={value}
          x={44}
          y={227}
          ageMs={clock.age}
          fontSize={size}
          fill="url(#mf-gold-num)"
          clipPrefix={"wheel-" + shot.shotId}
        />
        <text x={54 + odometerWidth(value, size)} y="224" fontWeight="800" fill={gold} fontSize={size / 3}>
          {unit}
        </text>
      </g>
      {d.allowStamp && (
        <g
          opacity={stamp.opacity}
          transform={"translate(676 144) rotate(-10) scale(" + Math.min(1.28, stamp.scale) + ")"}
          fill={coral}
        >
          {scrim && <circle r="88" fill={ink} opacity=".9" />}
          {[87, 79].map((r) => (
            <circle key={r} r={r} stroke={coral} fill="none" strokeWidth={r === 87 ? 5 : 2} />
          ))}
          <path d="M-55 -27H55M-55 27H55" stroke={coral} strokeWidth="3" />
          <text y="11" fontFamily={FONT_SERIF} fontWeight="900" textAnchor="middle" fontSize="32">
            {era ? "产品观察" : "提领演示"}
          </text>
          <path d="M-9 -48L0 -57L9 -48L0 -39ZM-9 48L0 57L9 48L0 39Z" />
        </g>
      )}
      {clock.shimmer >= 0 && (
        <svg width="816" height="282">
          <rect
            x={1040 * clock.shimmer - 200}
            y="10"
            width="148"
            height="260"
            transform="skewX(-16)"
            fill="url(#mf-shimmer)"
          />
        </svg>
      )}
    </g>
  );
}

export function ObsidianGlassCard({ shot, clock }: Pick<Props, "shot" | "clock">) {
  const params = shot.mergedParams;
  const notes = shot.notes ?? "";
  const metrics = ((params.metrics ?? []) as string[]).map(r => r.split("=")).filter(r => r[0] && r[1]).slice(0, 3);
  const keyword = String(params.keyword ?? "");
  const annotation = String(params.annotation ?? "");
  if (!negative.test(notes) && metrics.length && shot.effect.id === "insurance-metrics") {
    const heading = String(params.heading ?? "");
    verifyNumbers([heading, ...metrics.flat()].join(" "), notes);
    const column = 744 / metrics.length;
    return (
      <g fontWeight="800">
        <Surface dark />
        <text x="50" y="75" fill={white} fontSize={fit(heading, 712, 43)}>{heading}</text>
        <path d="M48 105H768" stroke={slate} strokeOpacity=".42" />
        {metrics.map(([name, value], i) => (
          <g key={i} transform={"translate(" + (36 + (i + .5) * column) + " 0)"} textAnchor="middle" opacity={clock.item(i)}>
            <text y="158" fill={slate} fontSize={fit(name!, column - 24, 29)}>{name}</text>
            <text y="232" fill={gold} fontSize={fit(value!, column - 24, 56)}>{value}</text>
          </g>
        ))}
      </g>
    );
  }
  const structured = !negative.test(notes) && keyword && annotation && annotation !== notes && shot.effect.id === "keyword-callout";
  const [lead, ...body] = structured ? [[keyword, params.leadText].filter(Boolean).join("  ·  "), annotation] : segmentCaptionLines(notes, 14);
  if (structured) verifyNumbers([lead, ...body].join(" "), notes);
  return (
    <g>
      <Surface dark />
      <rect x="42" y="44" width="7" height="50" rx="3" fill={gold} />
      <text x="68" y="88" fill={gold} fontSize={fit(lead ?? "", 696, 57)} fontWeight="900">
        {lead}
      </text>
      {body.slice(0, 3).map((t, i) => (
        <text
          key={i}
          x="48"
          y={structured ? 208 : 151 + i * 50}
          opacity={clock.item(i + 1)}
          fill={white}
          fontSize={fit(t, 712, structured ? 46 : 38)}
          fontWeight="600"
        >
          {t}
        </text>
      ))}
    </g>
  );
}

function ContrastCard({ d, shot, clock, ms, transcript }: Props & { transcript: TimedTranscript }) {
  // A pair of plan IDs is a neutral comparison. Neither side is a winner.
  const codes = ((shot.mergedParams.metrics ?? []) as string[])
    .filter(row => row.startsWith("方案编号=")).map(row => row.slice("方案编号=".length));
  if (codes.length === 2 && !d.isRiskOrNegative) {
    verifyNumbers(codes.join(" "), shot.notes ?? "");
    const pivot = Math.max(shot.startMs + 360, d.pivotMs ?? shot.startMs);
    return (
      <g textAnchor="middle" fontWeight="800">
        {codes.map((code, i) => (
          <g key={i} transform={"translate(" + i * 426 + " 0)"}
            opacity={i ? 0.32 + 0.68 * clamp01(springProgress(ms - pivot)) : 1}>
            <rect width="390" height="282" rx="25" fill={ink} stroke={slate} strokeWidth="2" />
            <text x="195" y="86" fontSize="36" fill={slate}>方案编号</text>
            <text x="195" y="208" fontSize={fit(code, 300, 100)} fill={gold}>{code}</text>
          </g>
        ))}
        <circle cx="408" cy="141" r="44" fill={paper} />
        <text x="408" y="153" fontSize="33" fill={ink}>VS</text>
      </g>
    );
  }
  const left = transcript.sentences
    .filter((c) => c.endMs <= shot.startMs && /很多产品.*望而却步/.test(c.text))
    .at(-1);
  const right = shot.notes?.match(/但是(.+?)啊?，却能(.+?)[。！]/);
  if (!left || !right) return <ObsidianGlassCard {...{ shot, clock }} />;
  const age = ms - (d.pivotMs ?? shot.startMs),
    p = clamp01(springProgress(age, 240, 24));
  return (
    <g textAnchor="middle" fontWeight="800">
      {[
        [left.text.match(/很多产品/)![0], "望而却步"],
        [right[1]!, right[2]!.replace(/^非常轻松地实现$/, "轻松实现")],
      ].map(([name, result], i) => (
        <g key={i} transform={"translate(" + i * 426 + " 0)"} filter="url(#lift)">
          <rect width="390" height="282" rx="25" fill={i ? "#1B1B21" : "#26364A"} />
          {i === 1 && (
            <rect
              width="390"
              height="282"
              rx="25"
              fill="url(#mf-obsidian-gold)"
              stroke={gold}
              strokeWidth="3"
              opacity={p}
            />
          )}
          {!!i && sweep(age) >= 0 && (
            <rect x={sweep(age) * 264} y="5" height="272" width="126" fill="url(#mf-shimmer)" rx="23" />
          )}
          <g opacity={i ? 0.38 + 0.62 * p : 1 - 0.38 * p} fill={i ? gold : slate}>
            <circle cx="195" cy="60" r="28" stroke={i ? gold : slate} strokeWidth="3" fill="none" />
            <path
              d={i ? "M181 60L191 70L211 48" : "M180 60H210"}
              stroke={i ? gold : slate}
              strokeWidth="6"
              fill="none"
              strokeLinecap="round"
            />
            <text x="195" y="147" fontSize={fit(name!, 306, 36)}>
              {name}
            </text>
            <text x="195" y="220" fontSize={fit(result!, 310, i ? 48 : 36)} fill={i ? gold : white}>
              {result}
            </text>
          </g>
        </g>
      ))}
      <g transform={"translate(408 141) scale(" + (0.86 + 0.14 * p) + ")"}>
        <circle r="44" fill={paper} />
        <text y="12" fontFamily={FONT_NUM} fontSize="33" fill={ink}>
          VS
        </text>
      </g>
    </g>
  );
}

export function KeywordStickerCluster({ d, clock }: Props) {
  const items = d.keywordStickers ?? [];
  return (
    <g textAnchor="middle" fontWeight="900">
      {items.map(({ text, style, atMs }, i) => {
        const u = easeOutBack((clock.age - atMs) / 220, 1.8),
          w = items.length === 1 ? 362 : 232;
        return (
          <g
            key={i}
            transform={
              "translate(" +
              (408 + 264 * (i - (items.length - 1) / 2)) +
              " 164) rotate(" +
              (i % 2 ? 4 : -4) +
              ") scale(" +
              u +
              ")"
            }
          >
            <rect
              x={-w / 2}
              y="-57"
              width={w}
              height="114"
              fill={style === "klein-block" ? klein : gold}
              rx={style === "klein-block" ? 12 : 57}
              filter="url(#lift)"
            />
            <text y="21" fontSize={fit(text, w - 45, 66)} fill={style === "klein-block" ? white : ink}>
              {text}
            </text>
            {style === "rough-ring" && (
              <ellipse rx={w / 2 + 5} ry="64" fill="none" stroke={coral} strokeWidth="6" filter="url(#brush)" />
            )}
          </g>
        );
      })}
    </g>
  );
}

function PlanTable({ shot, d, ms, clock }: Props) {
  const { headers, validRows, skippedCodes } = sanitizePlanRows(
    ((shot.mergedParams.plans ?? []) as string[]).map((s) => s.split("=")),
    1,
  );
  const schedule = (d.tableFocusSteps ?? []).map(step => ({
    ...step,
    rowIndex: Math.max(0, Math.min(validRows.length - 1, Math.trunc(step.rowIndex) || 0)),
  })),
    age = ms - shot.startMs;
  const step = schedule.filter((s) => s.atMs <= age).at(-1);
  const pos = tableFocusProgress(age, schedule, validRows.length);
  const h = Math.min(156, 448 / Math.max(1, validRows.length)),
    w = 820 / Math.max(1, headers.length);
  const bottom = 594 + validRows.length * h;
  const beam = sweep(age - (step?.atMs ?? 0) - 150);
  return (
    <g transform={clock.transform(780)} fontWeight="700">
      <text x="80" y="391" fontSize="68">
        提领方案汇总
      </text>
      <text x="82" y="460" fontSize="32" fill={muted}>
        缴费期与开始提领时间对照
      </text>
      <g transform="translate(80 508)" textAnchor="middle">
        <rect width="820" height={h * validRows.length + 82} rx="24" fill={white} stroke={line} strokeWidth="2" />
        {headers.map((t, j) => (
          <text key={j} x={w * (j + 0.5)} y="52" fontSize="29" fill={muted}>
            {t}
          </text>
        ))}
        {!!validRows.length && (
          <g transform={"translate(0 " + (82 + h * pos) + ")"}>
            <rect width="820" height={h} rx="21" fill={ink} />
            <rect width="8" height={h - 36} y="18" rx="4" fill={gold} />
            {beam >= 0 && <rect x={beam * 684} width="136" height={h} fill="url(#mf-shimmer)" />}
          </g>
        )}
        {validRows.map((r, i) => (
          <g key={i} opacity={clock.item(i)}>
            {r.map((t, j) => {
              const size = fit(t, (w - 12) / 1.28 - 28, 34),
                focus = Math.abs(pos - i) < 0.5;
              const lens = step?.rowIndex === i && step.colIndex === j && age > step.atMs + 300;
              return (
                <g
                  key={j}
                  transform={"translate(" + w * (j + 0.5) + " " + (82 + h * (i + 0.5) + size / 3) + ")"}
                  fontSize={size}
                  fill={focus ? white : ink}
                >
                  <text>{t}</text>
                  {lens && (
                    <g fill={ink}>
                      <Loupe word={t} size={size} age={age - step.atMs - 300} risk={d.isRiskOrNegative} />
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        ))}
      </g>
      {skippedCodes.length > 0 && (
        <g transform={"translate(84 " + (bottom + 74) + ")"}>
          <text fontSize="28" fill={muted}>
            口播另提及
          </text>
          <text y="72" fontFamily={FONT_NUM} fontSize={fit(skippedCodes.join("   /   "), 550, 55)} fill={blue}>
            {skippedCodes.join("   /   ")}
          </text>
          <text y="132" fontSize="26" fill={muted}>
            本段未展开提领细节
          </text>
        </g>
      )}
      <text x="82" y="1260" fontSize="24" fill={muted}>
        资料来源　/　讲者口播整理
      </text>
    </g>
  );
}

function Milestones({ shot, clock }: Props) {
  const data = ((shot.mergedParams.metrics ?? []) as string[]).map((s) => s.split("=")).filter((r) => r[1]);
  const curve = clock.curve(220, 1250);
  const points = data.filter(([k]) => /年度|年末/.test(k!));
  const heading = String(shot.mergedParams.heading ?? "");
  const notes = shot.notes ?? "";
  const cash = data.find(([k,v]) => k === "现价回本" && notes.includes("剩余现金价值" + v))?.[1];
  const conclusion = notes.includes("首次实现现价回本") ? "首次实现现价回本" : heading;
  const path = "M94 982 Q472 967 854 720";
  return (
    <g transform={clock.transform(790)} fontWeight="800">
      <text x="80" y="396" fontSize={fit(heading, 612, 66)}>
        {heading}
      </text>
      <text x="82" y="465" fill={muted} fontSize="29">
        趋势示意　/　口播演示值
      </text>
      {data.slice(0, 2).map(([k, v], i) => (
        <g key={i} transform={"translate(" + (82 + i * 420) + " 566)"} opacity={clock.item(i)}>
          <text fill={muted} fontSize={fit(k!, 376, 31)}>
            {k === "现价回本" && shot.notes?.includes("剩余现金价值" + v) ? "剩余现金价值" : k}
          </text>
          <text y="105" fontSize={fit(v!, 380, 78)} fill={blue}>
            {v}
          </text>
        </g>
      ))}
      <clipPath id="growth">
        <rect x="94" y="694" width={760 * curve.areaRatio} height="308" />
      </clipPath>
      <path d={path + "V1000H94Z"} fill="url(#mf-curve-area)" clipPath="url(#growth)" />
      <path
        d={path}
        fill="none"
        stroke={blue}
        strokeWidth="8"
        pathLength="1000"
        strokeDasharray="1000"
        strokeDashoffset={curve.dashOffset}
      />
      {cash && points.length === 1 && (
        <g>
          <path d="M94 720H854" stroke="#AC9E85" strokeDasharray="10 9" strokeWidth="2.5" />
          <text x="96" y="760" fill={muted} fontSize="26">现价回本基准</text>
        </g>
      )}
      {points.map(([, v], i) => {
        const u = (i + 1) / points.length;
        const label = cash && points.length === 1 ? v + " · " + cash : v!;
        const pill = Math.min(760 / points.length - 8, width(label, 32) + 42);
        return (
          <g
            key={i}
            transform={"translate(" + (94 + 756 * u + 4 * u * u) + " " + (982 - 30 * u - 232 * u * u) + ")"}
            opacity={clamp01((curve.progress - u + 0.16) / 0.16)}
          >
            <circle r={26 + 8 * clock.light} fill={blue} opacity=".14" />
            <circle r="13" fill={gold} stroke={ink} strokeWidth="4" />
            <rect x={-pill} y="28" width={pill} height="54" rx="27" fill={white} stroke={line} strokeWidth="2" />
            <text x={-pill/2} y="66" textAnchor="middle" fontSize={fit(label, pill - 36, 32)} fill={blue}>
              {label}
            </text>
          </g>
        );
      })}
      <rect x="78" y="1060" width="824" height="194" rx="26" fill={ink} />
      <text x="118" y="1149" fontSize={fit(conclusion, 740, 52)} fill={gold}>{conclusion}</text>
      <text x="118" y="1214" fontSize="28" fill={white}>按原口播演示口径整理</text>
    </g>
  );
}

function DataPage(props: Props) {
  const { d, clock } = props;
  const { x, y, w } = anchors[d.pipAnchor!],
    cx = x + w / 2,
    cy = y + w / 2,
    r = w / 2 - 2;
  return (
    <g opacity={clock.opacity}>
      <mask id="pip">
        <rect width="1080" height="1920" fill="white" />
        <circle cx={cx} cy={cy} r={r} fill="black" opacity={clock.camera} />
      </mask>
      <g mask="url(#pip)">
        <rect width="1080" height="1920" fill="url(#mf-paper-bg)" />
        <rect width="1080" height="1920" fill="url(#grain11)" opacity=".05" />
      </g>
      {d.motifKind === "spotlight-table" ? <PlanTable {...props} /> : <Milestones {...props} />}
      <g transform={"translate(" + cx + " " + cy + ")"} fill="none" opacity={clock.camera}>
        <circle r={r} stroke={white} strokeWidth="6" />
        <circle r={r + 5} stroke={gold} strokeWidth="3" />
        <circle r={r + 9 + clock.light * 12} stroke={blue} strokeWidth="2" opacity={0.4 * (1 - clock.light)} />
      </g>
    </g>
  );
}

function Layer({ transcript, ...p }: Props & { transcript: TimedTranscript }) {
  const { d, clock, shot } = p;
  if (pageAnchor(shot, d)) return <DataPage {...p} />;
  if (d.motifKind === "metaphor-pillars") {
    const data = distillOverlayShot(shot, transcript);
    if (data.kind === "pillars")
      return (
        <g transform="translate(64 162) scale(.87)">
          <MetaphorPillars
            data={data}
            clock={clock}
            finance
            focusIndex={d.tableFocusSteps?.filter((step) => step.atMs <= p.ms - shot.startMs).at(-1)?.rowIndex}
          />
        </g>
      );
  }
  return (
    <g opacity={clock.opacity}>
      {d.materialVariant === "scrim-hero" && (
        <rect y="980" width="1080" height="940" fill="url(#mf-bottom-scrim)" />
      )}
      <g transform={clock.transform(1161, 0, Math.min(clock.breathY, 8 - clock.y))}>
        <g transform="translate(82 1020)">
          {d.evidenceCard ? (
            <Excerpt {...p} />
          ) : d.motifKind === "keyword-stickers" ? (
            <KeywordStickerCluster {...p} />
          ) : d.motifKind === "kpi-stamp" ? (
            <KpiStampCard {...p} />
          ) : d.motifKind === "contrast-vs" ? (
            <ContrastCard {...p} transcript={transcript} />
          ) : (
            <ObsidianGlassCard {...p} />
          )}
        </g>
      </g>
    </g>
  );
}

// Other renderers may support PiP for more motifs. Only cut a window for
// pages this renderer can populate, including when reading older plans.
function pageAnchor(shot: CompiledShot, d?: ShotV5Directive) {
  return d?.motifKind === "growth-milestones" || (d?.motifKind === "spotlight-table" && Array.isArray(shot.mergedParams.plans))
    ? d.pipAnchor : undefined;
}

export function commercialForeground(t: TimedTranscript, plan: V5CommercialPlan): Foreground {
  const cues = t.sentences.map((c) => ({
    ...c,
    lines: timedLines(c),
    annotation: plan.captionAnnotations.find((a) => a.sentenceStartMs === c.startMs),
  }));
  const drawLayers = (shots: readonly CompiledShot[], ms: number) => {
    const cue = cues.find((c) => ms >= c.startMs && ms < c.endMs);
    const row = cue?.lines.filter((l) => ms >= l.startMs).at(-1);
    const burst = cue?.annotation?.burstWord;
    const layers = shots.flatMap((shot) => {
      const d = plan.shotDirectives[shot.shotId];
      return d ? [{ shot, d, ms, clock: motion(shot, ms, d) }] : [];
    });
    const light = layers.some((p) => pageAnchor(p.shot, p.d) && p.clock.opacity > 0.53);
    const beat = plan.cameraBeats.find((b) => ms >= b.startMs && ms < b.endMs);
    return renderToStaticMarkup(
      <svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" fontFamily={FONT_BODY} fill={ink}>
        <V5Finish />
        {beat && (
          <rect
            width="1080"
            height="1920"
            fill="url(#focus)"
            opacity={(layers.some(p => p.d.materialVariant === "scrim-hero") ? Math.min(.12, beat.vignetteOpacity) : beat.vignetteOpacity) * clamp01(Math.min((ms - beat.startMs) / 380, (beat.endMs - ms) / 680))}
          />
        )}
        {layers.map((p) => (
          <Layer key={p.shot.shotId} {...p} transcript={t} />
        ))}
        <ChapterProgressRail {...{ plan, ms, light }} />
        {burst && !shots.length && !negative.test(cue!.text) && ms >= burst.startMs && ms < burst.endMs && (
          <KineticWordBurst b={burst} ms={ms} />
        )}
        <KineticCaptionsV5
          {...{ row, ms, light }}
          annotation={cue?.annotation}
          note={layers.at(-1)?.d.complianceNote ?? plan.defaultComplianceText}
        />
      </svg>,
    );
  };
  return {
    windows: { ...windows, "pip-br": anchors["pip-br"], "pip-bl": anchors["pip-tr"] },
    pipFit: true,
    pipCrop: { x: 110, y: 200, w: 860, h: 860 },
    preRollMs: 90,
    cameraInterval: (s) => ({
      startMs: s.startMs + 90,
      endMs: s.endMs - motion(s, s.startMs, plan.shotDirectives[s.shotId]).exitMs,
    }),
    cameraMode: (s) => {
      const anchor = pageAnchor(s, plan.shotDirectives[s.shotId]);
      return anchor === "pip-tr" ? "pip-bl" : anchor ? "pip-br" : "overlay";
    },
    punchShots: () => plan.cameraBeats.map((b) => ({ ...b, scale: b.scaleTo })),
    drawLayers,
    draw: (s, ms) => drawLayers(s ? [s] : [], ms),
  };
}
