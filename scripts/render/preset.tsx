import {commercialForeground} from "./materials";
import type {V5CommercialPlan} from "./v5-contract";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { CompiledShot } from "@milkfish/schema";
import { resolveThemeKit } from "@milkfish/visual-kit";
import type { TimedTranscript } from "@milkfish/director";
import type { Foreground } from "./render";
import { width, height, windows } from "./art";
import {
  distillOverlayShot,
  estimateTextWidth,
  FONT_BODY,
  FONT_DISPLAY,
  FONT_NUM,
  segmentCaptionLines,
} from "./distill";
import {
  Captions,
  CIRCULAR_PIP,
  CircularPipFrame,
  ContrastCard,
  Finish,
  KpiStampCard,
  MetaphorPillars,
  Milestones,
  ObsidianHighlightCard,
  PaperHighlighterCard,
  PlanTable,
} from "./flagship";
import { cameraInterval, DEFAULT_PRE_ROLL_MS, motion, punchIntervals } from "./motion";

export type Preset = "finance-porcelain-v2" | "ai-cyber-v2";

// Blueprint G3: Only high-density data charts/tables switch to full-canvas Warm Xuan Paper + Circular PiP.
// Talking-head overlays (host-evidence-dock, keyword-callout, quote-spotlight-card, hook-title-card, analogy-columns)
// keep the live human presenter full-screen 80%+ of the time.
const pages = new Set([
  "insurance-metrics",
  "bar-compare-chart",
  "payback-milestones",
  "guaranteed-split-bar",
  "withdrawal-summary-table",
  "model-benchmark-card",
  "workflow-pipeline-card",
]);

export const presetLayout = (id: string) => (pages.has(id) ? ("pip-br" as const) : ("overlay" as const));

const fitFont = (text: string, max: number, span: number, min = 26) => {
  const est = estimateTextWidth(text, 1);
  return Math.max(min, Math.min(max, Math.floor(span / Math.max(1, est))));
};

export function presetForeground(preset: Preset, transcript: TimedTranscript, plan?: V5CommercialPlan): Foreground {
  if(plan) return commercialForeground(transcript,plan);
  const finance = preset === "finance-porcelain-v2";
  const t = resolveThemeKit(finance ? "editorial-porcelain-blue" : "ai-cyber-slate").legacyTokens;
  const gold = finance ? "#F2C14E" : t.accentAlt;
  const headerTag = finance ? "保 单 研 报 解 读" : "AI  /  实 测 数 据";
  const pageInk = finance ? "#142136" : "#F8FAFC";
  const pageMuted = finance ? "#4A5D78" : "#94A3B8";
  const cardSurface = finance ? "#FFFDF9" : "#141D2E";
  const cardBorder = finance ? "#DDD3C0" : "#27354F";

  function pageBackdrop(kickerY = 290, cameraOpacity = 1) {
    return <g>
      <g mask="url(#camera)">
        <rect width={width} height={height} fill="url(#mf-paper-bg)"/>
        {finance && <rect width={width} height={height} fill="url(#mf-paper-bg)" filter="url(#mf-paper-grain)" opacity="0.9"/>}
        <rect width={width} height={height} fill="url(#mf-grid)"/>
        <path d={`M64 ${kickerY - 11}h42`} stroke={gold} strokeWidth="7" strokeLinecap="round"/>
        <text x="120" y={kickerY} fontFamily={FONT_BODY} fontWeight="700" fontSize="30" letterSpacing="3" fill={finance ? "#1447A6" : "#38BDF8"}>
          {headerTag}
        </text>
      </g>
      <CircularPipFrame finance={finance} opacity={cameraOpacity}/>
    </g>;
  }

  function renderCommercialTemplate(shot: CompiledShot, ms: number) {
    const id = shot.effect.id;
    const p = shot.mergedParams;
    const clock = motion(shot, ms);
    const progress = clock.item(0);
    const heading = String(p.heading ?? "核心指标");
    const stagger = clock.item;

    if (id === "payback-milestones") {
      return <Milestones heading={heading} rows={p.metrics as string[]} clock={clock} shotKey={shot.shotId}/>;
    }

    if (id === "guaranteed-split-bar") {
      const shares = (p.shares as string[] | undefined) ?? ["0", "0", "0"];
      const labels = [
        { name: "保证收益", badge: "保证", color: finance ? "#1447A6" : "#38BDF8" },
        { name: "归原红利", badge: "非保证", color: "#C98A1A" },
        { name: "终期红利", badge: "非保证", color: pageMuted },
      ];
      const barW = 788;
      return <g opacity={progress}>
        <text x="64" y="382" fontFamily={FONT_DISPLAY} fontWeight="900" fontSize={fitFont(heading, 58, 820, 42)} fill={pageInk}>
          {heading}
        </text>
        <rect x="64" y="424" width="852" height="160" rx="26" fill={cardSurface} stroke={cardBorder} strokeWidth="1.8" filter="url(#mf-card-elevation)"/>
        <text x="96" y="468" fontFamily={FONT_BODY} fontWeight="700" fontSize="26" fill={pageMuted}>收益构成比例（合计 100%）</text>
        <rect x="96" y="492" width={barW} height="62" rx="14" fill={finance ? "#ECE5D7" : "#1E293B"}/>
        {shares.slice(0, 3).map((share, i) => {
          const startPct = shares.slice(0, i).reduce((sum, s) => sum + Number(s), 0);
          const segW = Math.max(0, (barW * Number(share)) / 100 * progress);
          return <rect key={i} x={96 + (barW * startPct) / 100} y="492" width={segW} height="62" rx={i === 0 || i === 2 ? 10 : 0}
            fill={labels[i]!.color}/>;
        })}
        {shares.slice(0, 3).map((share, i) => {
          const y = 620 + i * 168;
          const meta = labels[i]!;
          return <g key={i} opacity={stagger(i)} transform={`translate(64 ${y})`}>
            <rect width="612" height="146" rx="22" fill={cardSurface} stroke={i === 0 ? meta.color : cardBorder} strokeWidth={i === 0 ? 2.4 : 1.6}
              filter="url(#mf-card-elevation)"/>
            <rect x="22" y="24" width="10" height="98" rx="5" fill={meta.color}/>
            <text x="52" y="66" fontFamily={FONT_DISPLAY} fontWeight="900" fontSize="34" fill={pageInk}>{meta.name}</text>
            <rect x="52" y="84" width="104" height="38" rx="12" fill={finance ? "#F2ECE0" : "#1E293B"}/>
            <text x="104" y="111" textAnchor="middle" fontFamily={FONT_BODY} fontWeight="700" fontSize="24" fill={pageMuted}>{meta.badge}</text>
            <text x="580" y="96" textAnchor="end" fontFamily={FONT_NUM} fontWeight="800"
              fontSize={fitFont(`${share}%`, 64, 210, 42)} fill={meta.color}>{share}%</text>
          </g>;
        })}
      </g>;
    }

    if (id === "withdrawal-summary-table") {
      const plans = ((p.plans as string[] | undefined) ?? []).map(r => r.split("=").map(s => s.trim()));
      return <PlanTable plans={plans} heading={heading} highlight={Number(p.highlight)} clock={clock} shotKey={shot.shotId}/>;
    }

    if (id === "model-benchmark-card") {
      const models = ((p.models as string[] | undefined) ?? []).map(r => r.split("=").map(s => s.trim()));
      const winner = Number(p.winner);
      const cols = [242, 204, 204, 202];
      const colX = [0, 242, 446, 650];
      const headers = ["模型", "速度 tok/s", "元/百万 token", "准确率 %"];
      const rowH = models.length <= 3 ? 86 : 72;
      const tableH = 68 + models.length * rowH + 16;
      const top = models[winner - 1] ?? [];
      return <g opacity={progress}>
        <text x="64" y="376" fontFamily={FONT_DISPLAY} fontWeight="900" fontSize={fitFont(heading, 56, 820, 42)} fill={pageInk}>
          {heading}
        </text>
        <g transform="translate(64 408)">
          <rect width="852" height={tableH} rx="26" fill={cardSurface} stroke={cardBorder} strokeWidth="1.8" filter="url(#mf-card-elevation)"/>
          <path d="M0 68V26Q0 0 26 0H826Q852 0 852 26V68Z" fill={finance ? "#142646" : "#0F2942"}/>
          {headers.map((hText, j) => (
            <text key={j} x={colX[j]! + cols[j]! / 2} y="44" textAnchor="middle" fontFamily={FONT_BODY} fontWeight="700" fontSize="26" fill="#F8FAFC">
              {hText}
            </text>
          ))}
          {models.slice(0, 4).map((row, i) => {
            const active = i + 1 === winner;
            const y = 74 + i * rowH;
            return <g key={i} opacity={stagger(i)} transform={`translate(10 ${y})`}>
              <rect width="832" height={rowH - 8} rx="14"
                fill={active ? "url(#mf-obsidian-gold)" : i % 2 ? (finance ? "#F6F1E7" : "#182338") : cardSurface}
                stroke={active ? gold : "none"} strokeWidth={active ? 2.4 : 0}/>
              {row.slice(0, 4).map((cell, j) => (
                <text key={j} x={colX[j]! - 10 + cols[j]! / 2} y={(rowH - 8) / 2 + 12} textAnchor="middle"
                  fontFamily={/\d/.test(cell) ? FONT_NUM : FONT_BODY} fontWeight="800"
                  fontSize={fitFont(cell, 34, cols[j]! - 18, 26)}
                  fill={active ? (j === 0 ? gold : "#FFFDF9") : pageInk}>{cell}</text>
              ))}
            </g>;
          })}
        </g>
        <g transform="translate(64 850)">
          <rect width="612" height="360" rx="26" fill={cardSurface} stroke={cardBorder} strokeWidth="1.8" filter="url(#mf-card-elevation)"/>
          <rect x="28" y="28" width="136" height="44" rx="14" fill={finance ? "#1447A6" : "#38BDF8"}/>
          <text x="96" y="59" textAnchor="middle" fontFamily={FONT_BODY} fontWeight="700" fontSize="26" fill="#FFFFFF">胜出模型</text>
          <text x="28" y="138" fontFamily={FONT_DISPLAY} fontWeight="900" fontSize={fitFont(top[0] ?? "模型", 48, 556, 36)}
            fill={finance ? "#1447A6" : "#38BDF8"}>{top[0] ?? "模型"}</text>
          <path d="M28 166H584" stroke={cardBorder} strokeWidth="2"/>
          <text x="28" y="226" fontFamily={FONT_BODY} fontWeight="600" fontSize="28" fill={pageMuted}>吞吐速度</text>
          <text x="584" y="226" textAnchor="end" fontFamily={FONT_NUM} fontWeight="800" fontSize="42" fill={pageInk}>{top[1] ?? "—"} tok/s</text>
          <text x="28" y="298" fontFamily={FONT_BODY} fontWeight="600" fontSize="28" fill={pageMuted}>任务准确率</text>
          <text x="584" y="298" textAnchor="end" fontFamily={FONT_NUM} fontWeight="800" fontSize="46" fill={gold}>{top[3] ?? "—"}%</text>
        </g>
      </g>;
    }

    if (id === "workflow-pipeline-card") {
      const steps = (p.steps as string[] | undefined) ?? [];
      const rowH = steps.length <= 3 ? 150 : steps.length === 4 ? 120 : 98;
      const gap = steps.length <= 4 ? 26 : 18;
      const activeIdx = Math.min(steps.length - 1, Math.floor(Math.max(0, clock.age) / Math.max(250, (shot.durationMs * 0.7) / Math.max(1, steps.length))));
      return <g opacity={progress}>
        <text x="64" y="382" fontFamily={FONT_DISPLAY} fontWeight="900" fontSize={fitFont(heading, 56, 820, 42)} fill={pageInk}>
          {heading}
        </text>
        {steps.slice(0, 5).map((step, i) => {
          const y = 432 + i * (rowH + gap);
          const active = i === activeIdx;
          return <g key={i} opacity={stagger(i)} transform={`translate(64 ${y})`}>
            {i > 0 && <path d={`M306 ${-gap + 4}v${gap - 8}m-9 -10 9 10 9 -10`} fill="none" stroke={gold} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>}
            <rect width="612" height={rowH} rx="22" fill={active ? "url(#mf-obsidian-gold)" : cardSurface}
              stroke={active ? gold : cardBorder} strokeWidth={active ? 2.4 : 1.6} filter="url(#mf-card-elevation)"/>
            <text x="42" y={rowH / 2 + 13} fontFamily={FONT_NUM} fontWeight="800" fontSize="38" fill={active ? gold : (finance ? "#1447A6" : "#38BDF8")}>
              0{i + 1}
            </text>
            <text x="116" y={rowH / 2 + 12} fontFamily={FONT_DISPLAY} fontWeight="900" fontSize={fitFont(step, 36, 464, 26)}
              fill={active ? "#FFFDF9" : pageInk}>{step}</text>
          </g>;
        })}
      </g>;
    }

    return null;
  }

  function renderOverlay(shot: CompiledShot, ms: number) {
    const clock = motion(shot, ms);
    const distilled = distillOverlayShot(shot, transcript);
    if (distilled.kind === "skip") return null;
    if (distilled.kind === "kpi-stamp") {
      return <KpiStampCard data={distilled} clock={clock} finance={finance} shotKey={shot.shotId}/>;
    }
    if (distilled.kind === "contrast") {
      return <ContrastCard data={distilled} clock={clock} finance={finance} shotKey={shot.shotId}/>;
    }
    if (distilled.kind === "paper-quote") {
      return <PaperHighlighterCard data={distilled} clock={clock} shotKey={shot.shotId}/>;
    }
    if (distilled.kind === "pillars") {
      return <MetaphorPillars data={distilled} clock={clock} finance={finance}/>;
    }
    return <ObsidianHighlightCard data={distilled} clock={clock} finance={finance} shotKey={shot.shotId}/>;
  }

  function panel(shot: CompiledShot, ms: number) {
    const commercial = renderCommercialTemplate(shot, ms);
    if (commercial) return commercial;
    const id = shot.effect.id;
    const p = shot.mergedParams;
    const clock = motion(shot, ms);
    if (!pages.has(id)) {
      return renderOverlay(shot, ms);
    }
    const series = p.series as { label: string; value: number }[] | undefined;
    const rows = (p.metrics ?? p.columns ?? p.steps) as string[] | undefined;
    const heading = String(p.heading ?? p.sourceLabel ?? p.kicker ?? p.leadText ?? (series ? "数据对比" : "核心数据"));
    return <g>
      <text x="64" y="382" fontFamily={FONT_DISPLAY} fontWeight="900" fontSize={fitFont(heading, 60, 820, 42)} fill={pageInk}>
        {heading}
      </text>
      {rows?.map((row, i) => {
        const [label = "", ...parts] = row.split("=");
        const value = parts.join(" · ");
        const y = 444 + i * 168;
        return <g key={i} opacity={clock.item(i)} transform={`translate(64 ${y})`}>
          <rect width="612" height="142" rx="22" fill={cardSurface} stroke={cardBorder} strokeWidth="1.6" filter="url(#mf-card-elevation)"/>
          <rect x="0" y="24" width="7" height="94" rx="3.5" fill={i === 0 ? gold : (finance ? "#1447A6" : "#38BDF8")}/>
          <text x="32" y="54" fontFamily={FONT_BODY} fontWeight="700" fontSize={fitFont(label, 30, 540, 26)} fill={pageMuted}>{label}</text>
          {value && <text x="32" y="114" fontFamily={/\d/.test(value) ? FONT_NUM : FONT_DISPLAY} fontWeight="800"
            fontSize={fitFont(value, 54, 540, 32)} fill={finance ? "#1447A6" : gold}>{value}</text>}
        </g>;
      })}
      {series?.map(({ label, value }, i) => {
        const maxAbs = Math.max(1, ...series.map(s => Math.abs(s.value)));
        const barW = Math.round(520 * clock.item(i) * (Math.abs(value) / maxAbs));
        return <g key={i} transform={`translate(64 ${464 + i * 144})`} opacity={clock.item(i)}>
          <rect width="612" height="118" rx="22" fill={cardSurface} stroke={cardBorder} strokeWidth="1.6" filter="url(#mf-card-elevation)"/>
          <text x="30" y="48" fontFamily={FONT_BODY} fontWeight="700" fontSize="30" fill={pageInk}>{label}</text>
          <text x="582" y="48" textAnchor="end" fontFamily={FONT_NUM} fontWeight="800" fontSize="38" fill={finance ? "#1447A6" : gold}>
            {value}{String(p.unit ?? "")}
          </text>
          <rect x="30" y="72" width="552" height="20" rx="10" fill={finance ? "#ECE5D7" : "#1E293B"}/>
          <rect x="30" y="72" width={barW} height="20" rx="10" fill={i === 0 ? (finance ? "#1447A6" : "#38BDF8") : gold}/>
        </g>;
      })}
    </g>;
  }

  const drawLayers = (activeShots: readonly CompiledShot[], ms: number) => {
    const layers = activeShots.map(shot => ({
      shot,
      clock: motion(shot, ms),
      isPage: pages.has(shot.effect.id),
    }));
    const pageCamera = layers.reduce(
      (max, item) => (item.isPage ? Math.max(max, item.clock.camera) : max),
      0,
    );
    const hasLightPage = finance && layers.some(item => item.isPage && item.clock.opacity > 0.25);
    const cue = transcript.sentences.find(c => c.startMs <= ms && ms < c.endMs);
    const lines = cue ? segmentCaptionLines(cue.text, 13) : [];
    let line: string | undefined;
    if (cue && lines.length) {
      const totalChars = Math.max(1, lines.reduce((sum, l) => sum + Array.from(l).length, 0));
      const cueDur = Math.max(1, cue.endMs - cue.startMs);
      let acc = 0;
      for (let i = 0; i < lines.length; i++) {
        acc += Array.from(lines[i]!).length;
        const boundaryMs = cue.words.length >= acc
          ? (cue.words[acc - 1]?.endMs ?? cue.startMs + (cueDur * acc) / totalChars)
          : cue.startMs + (cueDur * acc) / totalChars;
        if (ms < boundaryMs || i === lines.length - 1) {
          line = lines[i];
          break;
        }
      }
    }
    return renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" width={width} height={height}
      fontFamily={FONT_BODY} fontWeight="700" fill={pageInk}>
      <Finish finance={finance}/>
      <defs>
        <mask id="camera">
          <rect width={width} height={height} fill="white"/>
          <circle cx={CIRCULAR_PIP.cx} cy={CIRCULAR_PIP.cy} r={CIRCULAR_PIP.r} fill="black" opacity={pageCamera}/>
        </mask>
      </defs>
      {layers.map(({ shot, clock, isPage }) => (
        <g key={shot.shotId}>
          {isPage ? (
            <g opacity={clock.opacity}>
              {pageBackdrop(290, clock.camera)}
              <g transform={clock.transform(780)}>{panel(shot, ms)}</g>
            </g>
          ) : panel(shot, ms)}
        </g>
      ))}
      <Captions line={line} finance={finance} lightPage={hasLightPage}/>
    </svg>);
  };

  return {
    preRollMs: DEFAULT_PRE_ROLL_MS,
    cameraInterval,
    pipCrop: { x: 110, y: 200, w: 860, h: 860 },
    punchShots: shots => punchIntervals(shots, s => !pages.has(s.effect.id)),
    windows: {
      ...windows,
      "pip-br": { x: CIRCULAR_PIP.x, y: CIRCULAR_PIP.y, w: CIRCULAR_PIP.w, h: CIRCULAR_PIP.h },
    },
    drawLayers,
    draw(shot, ms) {
      return drawLayers(shot ? [shot] : [], ms);
    },
  };
}
