import React from "react";
import { clamp, easeOutCubic, type resolvePhaseProgress, type PaletteSpec, type AspectRatio } from "@milkfish/schema";

function MetaphorIcon({ label }: { label: string }) {
  if (/工资|薪/.test(label)) return <path d="M-22 -10 H22 V18 H-22 Z M-9 -10 V-18 H9 V-10 M-22 1 H22 M0 -2 V6" />;
  if (/奖金|年终奖|红包/.test(label)) return <path d="M-20 -8 H20 V18 H-20 Z M0 18 V-8 C-30 -26 -5 -28 0 -8 C5 -28 30 -26 0 -8 M-20 0 H20" />;
  if (/股|行情|基金/.test(label)) return <path d="M-22 -18 V18 H22 M-16 8 L-4 -6 L6 1 L21 -17" />;
  return <><circle cx="-9" r="13" /><circle cx="9" r="13" /></>;
}

export function RevealCards({ aspectRatio, palette, phase, heading, rows, transparentBg, contentHeight = 1, className }: {
  aspectRatio: AspectRatio; palette: PaletteSpec; phase: ReturnType<typeof resolvePhaseProgress>;
  heading: string; rows: string[]; transparentBg?: boolean; contentHeight?: number; className?: string;
}) {
  const wide = aspectRatio === "16:9";
  const w = wide ? 1600 : 900, stage = aspectRatio === "9:16" ? 1600 : 900;
  const h = stage * contentHeight;
  const t = palette.tokens;
  const visible = easeOutCubic(phase.enterProgress) * (1 - phase.exitProgress ** 2);
  const stride = wide ? w * 0.9 / rows.length : h * 0.76 / rows.length;
  const width = wide ? stride - 20 : w * 0.88;
  const height = wide ? 545 : stride - 14;
  const fit = (value: string, max: number, span: number) => Math.min(max, span / Array.from(value).length);
  return <svg xmlns="http://www.w3.org/2000/svg" className={className} width="100%" height="100%"
    viewBox={"0 0 " + w + " " + stage} fill={t.inkPrimary} fontFamily="system-ui, sans-serif">
    {!transparentBg && <rect width={w} height={stage} fill={t.bg} />}
    <g opacity={visible} transform={"translate(0 " + 20 * (1 - visible) + ")"}>
      {transparentBg && <rect x={w * 0.06} y={h * 0.07 - 14} width={w * 0.88} height={82} rx={14} fill={t.surface} />}
      <rect x={w * 0.06} y={h * 0.07} width={9} height={52} fill={t.accent} />
      <text x={w * 0.06 + 26} y={h * 0.07 + 44} fontSize={fit(heading, 52, w * 0.82)} fontWeight={800}>{heading}</text>
      {rows.map((row, index) => {
        const [label = "", value = "", risk] = row.split("=").map(s => s.trim());
        const longRisk = risk && Array.from(risk).length > 12;
        const lines = longRisk ? [Array.from(risk).slice(0, 12).join(""), Array.from(risk).slice(12).join("")] : [risk];
        // The four-row portrait overlay has only ~126 units per row.
        const riskScale = Math.min(1, height * 0.49 / (longRisk ? 76 : 52));
        const reveal = easeOutCubic(clamp((phase.holdProgress - index * 0.6 / rows.length) / 0.15));
        const x = wide ? w * 0.05 + 10 + stride * index : w * 0.06;
        const y = (wide ? 206 : h * 0.18 + stride * index) + 32 * (1 - reveal);
        const cx = wide ? width / 2 : width * 0.67;
        const span = width * (wide ? 0.9 : 0.55);
        return <g key={index} opacity={reveal} transform={"translate(" + x + " " + y + ")"} textAnchor="middle">
          <rect width={width} height={height} rx={25} fill={t.surface} stroke={t.stroke} strokeWidth={2} />
          <g transform={"translate(" + (wide ? cx : width * 0.2) + " " + height * (wide ? 0.18 : 0.33) + ")"}>
            {risk ? <g fill="none" stroke={t.accent} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round">
              <MetaphorIcon label={value} /></g> :
              transparentBg ? <circle r={12} fill={t.accent} /> : <text y={12} fontWeight={700} fontSize={36} fill={t.accent}>0{index + 1}</text>}
          </g>
          <text x={wide ? cx : width * 0.2} y={height * (wide ? 0.39 : 0.78)}
            fontSize={fit(label, 38, width * (wide ? 0.88 : 0.35))} fill={t.inkSecondary}>{label}</text>
          <text x={cx} y={height * (wide ? 0.62 : risk ? 0.4 : 0.6)}
            fontWeight={850} fontSize={fit(value, wide ? 78 : risk ? Math.min(57, height * 0.36) : 57, span)}>{value}</text>
          {risk && <g transform={"translate(" + cx + " " + height * 0.71 + ") scale(1 " + riskScale + ")"}>
            <rect x={-span / 2} y={longRisk ? -38 : -26} width={span} height={longRisk ? 76 : 50} rx={25} fill={t.accentSoft} />
            {lines.map((line, i) => line && <text key={i} y={longRisk ? i * 31 - 6 : 10}
              fontSize={fit(line, longRisk ? 26 : 29, span * 0.89)}>{line}</text>)}
          </g>}
        </g>;
      })}
    </g>
  </svg>;
}
