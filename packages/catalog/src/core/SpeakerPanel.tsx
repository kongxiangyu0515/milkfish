import React from "react";
import { clamp, easeOutCubic, type PaletteSpec } from "@milkfish/schema";
import { fit, wrap } from "./type-layout";

type Content =
  | { mode: "steps"; steps: string[]; active: boolean }
  | { mode: "quote"; text: string; accent: boolean }
  | { mode: "keyword"; text: string; skew: number };

/** Portrait lower third. Reserve the top 57%, bottom 19% and the right rail for camera/UI. */
export function SpeakerPanel({ palette, enter, exit, heading, note, content }: {
  palette: PaletteSpec; enter: number; exit: number; heading: string; note?: string; content: Content;
}) {
  const t = palette.tokens;
  const progress = easeOutCubic(enter) * (1 - exit ** 2);
  const steps = content.mode === "steps";
  const quote = content.mode === "quote";
  const lines = steps ? [] : wrap(content.text, 16);
  const size = Math.min(148 / lines.length, ...lines.map(line => fit(line, 750, 100)));
  const h = steps ? 330 : lines.length > 1 ? 322 : 272;
  const sweep = easeOutCubic(clamp((enter - 0.12) / 0.78));
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="100%" height="100%"
    fontWeight={700} fill={t.inkPrimary}>
    <g transform={"translate(62 " + (1310 - h / 2 + 36 * (1 - progress)) + ")"} opacity={progress}>
      <rect width={850} height={h} rx={30} fill={t.bg} fillOpacity={0.96} />
      {(!quote || content.accent) && <path d="M44 8H240" stroke={t.accent} strokeLinecap="round"
        strokeWidth={10} strokeDasharray={196 * sweep + " 200"} />}
      {quote && <path d="M52 80H32V62Q32 42 54 38V49Q44 52 44 60H52ZM82 80H62V62Q62 42 84 38V49Q74 52 74 60H82Z" fill={t.accent} />}
      <text x={quote ? 104 : 44} y={78} fill={t.accent} fontSize={fit(heading, note ? 395 : 730, 39)}>{heading}</text>
      {note && <text x={806} y={77} textAnchor="end" fontSize={fit(note, 320, 32)} fill={t.inkSecondary}>{note}</text>}
      {steps ? content.steps.map((step, i) => {
        const stride = 780 / content.steps.length;
        const reveal = easeOutCubic(clamp(enter * (content.steps.length + 1) - i));
        const highlight = content.active && i === Math.min(content.steps.length - 1, Math.floor(enter * content.steps.length));
        const rows = wrap(step, 7);
        const font = Math.min(108 / rows.length, ...rows.map(row => fit(row, stride - 34, 55)));
        return <g key={i} transform={"translate(" + (35 + stride * (i + 0.5)) + " " + (208 + 24 * (1 - reveal)) + ")"} opacity={reveal}>
          <rect x={-stride / 2 + 8} y={-88} width={stride - 16} height={176} rx={18} fill={highlight ? t.accentSoft : t.surfaceAlt} />
          <path d="M-30 -65H30" stroke={highlight ? t.accent : t.stroke} strokeWidth={6} />
          {rows.map((row, j) => <text key={j} textAnchor="middle" dominantBaseline="central" fontSize={font}
            y={8 + (j - (rows.length - 1) / 2) * font * 1.16}>{row}</text>)}
        </g>;
      }) : <>
        {!quote && <rect transform={"skewX(" + content.skew + ")"} x={44 - (h - 40) * Math.tan(content.skew * Math.PI / 180)}
          y={h - 42} width={750 * sweep} height={8} fill={t.accent} />}
        {lines.map((line, i) => <text key={i} x={44} y={(h + 72) / 2 + (i - (lines.length - 1) / 2) * size * 1.15}
          fontSize={size} dominantBaseline="central" opacity={easeOutCubic(clamp(enter * 2 - i / lines.length))}>{line}</text>)}
      </>}
    </g>
  </svg>;
}
