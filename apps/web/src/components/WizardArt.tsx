import { useI18n } from "../lib/i18n";
import React from "react";
import { getEffectModule, OverlayArt } from "@milkfish/catalog";
import type { CompiledShot, StoryboardSpec } from "@milkfish/schema";
import { VisualKitIconGlyph, type VisualKitIconId } from "@milkfish/visual-kit";
import { commercialPalette, themes } from "../lib/wizard-themes";

type Ratio = StoryboardSpec["aspectRatio"];
export function canvasSize(ratio: Ratio) {
  return { width: ratio === "16:9" ? 1920 : 1080, height: ratio === "9:16" ? 1920 : 1080 };
}

export function cameraWindows(ratio: Ratio) {
  const { width, height } = canvasSize(ratio);
  const w = Math.round(width * .12) * 2, h = Math.round(height * .12) * 2;
  const y = Math.round(height * .28) * 2;
  return {
    "pip-bl": { x: 64, y, w, h },
    "pip-br": { x: width - w - 160, y, w, h },
    split: { x: width / 2, y: height / 4, w: width / 2, h: height / 2 },
  };
}

export function WizardArt({ shot, ratio, timeMs, icon }: {
  shot: CompiledShot; ratio: Ratio; timeMs: number; icon?: VisualKitIconId;
}) {
  const { width, height } = canvasSize(ratio);
  const { effect, mergedParams, durationMs, overlay, layoutMode: mode = "overlay" } = shot;
  const { Preview } = getEffectModule(effect.id)!;
  const theme = themes[shot.palette.id];
  const palette = commercialPalette(shot.palette.id) || shot.palette;
  const pip = mode === "pip-br" || mode === "pip-bl";
  const window = pip || mode === "split" ? cameraWindows(ratio)[mode] : undefined;
  const scale = pip ? .55 : mode === "split" ? .5 : mode === "overlay" && ratio !== "9:16" ? .46 : 1;
  const x = mode === "split" ? 0 : (1 - scale) * width / 2;
  const y = pip ? 0 : mode === "overlay" ? (1 - scale) * height : (1 - scale) * height / 2;
  return <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height}
    viewBox={`0 0 ${width} ${height}`} data-theme={theme} fontFamily="Microsoft YaHei, sans-serif">
    {mode !== "overlay" && <path fill={palette.tokens.bg} fillRule="evenodd"
      d={`M0 0H${width}V${height}H0Z` + (window ?
        `M${window.x} ${window.y}h${window.w}v${window.h}h-${window.w}Z` : "")} />}
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <Preview transparentBg={mode === "overlay"} timeMs={timeMs} durationMs={durationMs}
        timing={effect.timing} aspectRatio={ratio} palette={palette} params={mergedParams} />
      {overlay && <OverlayArt transparentBg timeMs={timeMs} durationMs={durationMs}
        aspectRatio={ratio} overlay={overlay} palette={palette} />}
    </g>
    {icon && <g fill="none" transform="translate(60 190)">
      <rect width="124" height="124" rx="32" fill={palette.tokens.surface} />
      <VisualKitIconGlyph iconId={icon} theme={theme} x={14} y={14} size={96}/>
    </g>}
  </svg>;
}

export function TestPresenter({ ratio, frame }: { ratio: Ratio; frame: number }) {
  const { tr, lang, local, nameOf } = useI18n();
  const { width, height } = canvasSize(ratio);
  const i = frame % 12;
  return <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height}
    viewBox={`0 0 ${width} ${height}`} aria-hidden>
    <rect width={width} height={height} fill="#18334a"/>
    <g transform={`translate(${(width - height * 9 / 16) / 2} 0) scale(${height / 1920})`}>
      <circle cx={540} cy={770} r={480} fill="#26586a"/>
      <path fill="#5797a1" d="M60 1920V1250Q80 940 540 945Q1000 940 1020 1250V1920Z"/>
      <path fill="#f8eedb" d="M370 960L540 1270L710 960Z"/>
      <rect x={455} y={790} width={170} height={230} rx={65} fill="#d98967"/>
      <ellipse cx={540} cy={651} rx={226} ry={265} fill="#ffcb99"/>
      <path fill="#112532" d="M302 675Q198 278 537 330Q840 304 776 658L680 489Q548 598 350 562Z"/>
      {[450,630].map(x => <ellipse key={x} cx={x} cy={645} rx={17} ry={i === 8 ? 3 : 23} fill="#142839"/>)}
      <ellipse cx={540} cy={782} rx={53} ry={6 + 18 * Math.sin(i * Math.PI / 3) ** 2} fill="#9d4745"/>
      <text x={540} y={174} textAnchor="middle" fill="#fff" fontSize={42}>{tr("测试人像 · 无口播")}</text>
    </g>
  </svg>;
}
