import React from "react";
import { clamp, easeOutCubic, easeOutBack, FONT_MAP, type PaletteSpec, type AspectRatio, type ResolvedOverlay } from "@milkfish/schema";

// Fixed design space shared by the library and the sequence overlay.
export function OverlayArt({ overlay, palette, sample = false, sampleOverride, ariaLabel, locale = "zh", transparentBg = false, timeMs, durationMs, aspectRatio = "16:9" }: {
  overlay: ResolvedOverlay; palette: PaletteSpec; sample?: boolean; sampleOverride?: string; ariaLabel?: string; locale?: "zh" | "en"; transparentBg?: boolean; timeMs?: number; durationMs?: number; aspectRatio?: AspectRatio;
}) {
  const { typography, sticker, text } = overlay;
  const t = palette.tokens;
  const v = sticker?.vector;
  const s = typography?.textStyle;
  const label = text ?? sampleOverride ?? (transparentBg ? "" : locale === "en" ? "Highlight" : typography?.sample) ?? "";
  const length = Array.from(label).length;
  const height = sample || aspectRatio === "16:9" ? 360 : aspectRatio === "1:1" ? 640 : 640 * 16 / 9;
  const enter = timeMs === undefined ? 1 : easeOutCubic(clamp(timeMs / (s?.enter === "pop" ? 150 : 280)));
  const exit = durationMs && timeMs !== undefined ? clamp(1 - (durationMs - timeMs) / 200) : 0;
  const beside = !sample && overlay.anchor === "beside-right" && aspectRatio !== "9:16";
  const x = beside ? 489 : 320;
  const y = sample ? 180 : beside ? height * 0.54 : height * (transparentBg ? 0.88 : 0.94) - 60;
  const lift = (s?.enter === "rise" ? 38 * (1 - enter) : 0) + (s?.exit === "drop" ? 25 * exit : 0);
  const enterScale = s?.enter === "pop" ? 0.5 + 0.5 * enter
    : s?.enter === "bounce" ? 0.3 + 0.7 * easeOutBack(enter)
    : s?.enter === "stamp" ? 1.6 - 0.6 * easeOutBack(enter)
    : 1;
  const exitScale = s?.exit === "stamp" ? 1 + 0.4 * exit : 1;
  const scale = (beside ? 0.41 : 1) * enterScale * exitScale;
  const shake = s?.enter === "shake" && timeMs !== undefined ? Math.sin(timeMs / 24) * 7 * (1 - enter) : 0;
  const rotate = s?.enter === "stamp" ? (1 - enter) * -8 : s?.exit === "stamp" ? exit * 4 : 0;
  const visible = s?.enter === "type" ? Array.from(label).slice(0, Math.round(enter * length)).join("") : label;
  const fontSize = Math.min(s?.fontSize ?? 52, 430 / Math.max(1, length) - (s?.tracking ?? 0));
  const plate = s && !["outline", "highlight", "stamp", "alert"].includes(s.decoration);
  return <svg width="100%" height="100%" viewBox={"0 0 640 " + height} role="img" aria-label={ariaLabel ?? [label, sticker && (locale === "en" ? sticker.id : sticker.nameZh)].filter(Boolean).join(" · ")}>
    {sample && !transparentBg && <rect width="640" height="360" fill={t.bg} />}
    {v && <g transform={`translate(${sample ? "320 180" : "506 " + Math.max(110, height * 0.22)}) scale(${sample ? 1 : 0.53}) rotate(${v.rotation}) scale(${v.scale})`}
      stroke={t[v.stroke]} strokeWidth={v.thickness} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {v.shape === "arrow" ? <>
        <path d="M-109 42 Q-43 -65 104 -30 L58 -70 M104 -30 L58 9" />
        <path d="M-105 70 Q-68 19 -38 14" stroke={t[v.highlight]} strokeWidth={v.thickness / 2} />
      </> : v.shape === "ring" ? <>
        <ellipse rx="115" ry="65" />
        <path d="M-96 14 C-83 -76 79 -59 104 -14" stroke={t[v.highlight]} strokeWidth={v.thickness / 2} />
      </> : v.shape === "frame" ? <>
        <rect x="-115" y="-66" width="230" height="132" rx="10" />
        <path d="M-115 -66 L-64 -66 M64 -66 L115 -66 M115 66 L64 66 M-64 66 L-115 66" stroke={t[v.highlight]} strokeWidth={v.thickness} />
      </> : v.shape === "flag" ? <>
        <path d="M-108 -70 V72" stroke={t[v.highlight]} strokeWidth={v.thickness} />
        <path d="M-102 -68 L76 -26 L-88 14 Z" />
      </> : <>
        <path d="M-110 -28 V-68 H-70 M70 -68 H110 V-28 M110 28 V68 H70 M-70 68 H-110 V28" />
        <path d="M-15 0 H15 M0 -15 V15" stroke={t[v.highlight]} />
      </>}
    </g>}
    {s && typography && label && <g opacity={enter * (1 - exit)} transform={"translate(" + (x + shake) + " " + (y + lift) + ") rotate(" + rotate + ") scale(" + scale + ")"}>
      {plate && s.decoration !== "torn" && s.decoration !== "bubble" && <rect x="-277" y="-56" width="554" height="112" rx="12" fill={t[s.background]} />}
      {s.decoration === "torn" && <path d="M-277 -56 H277 V16 L263 34 L277 44 H-277 Z" fill={t[s.background]} />}
      {s.decoration === "bubble" && <>
        <rect x="-277" y="-56" width="554" height="112" rx="22" fill={t[s.background]} />
        <path d="M-40 56 L-14 84 L14 56 Z" fill={t[s.background]} />
      </>}
      {s.decoration === "stamp" && <>
        <rect x="-277" y="-56" width="554" height="112" rx="10" fill="none" stroke={t[s.accent]} strokeWidth="5" />
        <rect x="-264" y="-43" width="528" height="86" rx="6" fill="none" stroke={t[s.accent]} strokeWidth="2" />
      </>}
      {s.decoration === "alert" && <>
        <rect x="-320" y="-72" width="640" height="144" fill={t[s.background]} />
        <rect x="-320" y="-72" width="640" height="9" fill={t[s.accent]} />
        <rect x="-320" y="63" width="640" height="9" fill={t[s.accent]} />
      </>}
      {s.decoration === "highlight" && <rect x="-272" y="-40" width="544" height="80" rx="8" fill={t[s.accent]} fillOpacity="0.34" />}
      {s.decoration === "stripe" && <path d="M-256 -37 H-238 L-248 37 H-266Z" fill={t[s.accent]} />}
      {s.decoration === "underline" && <path d="M-181 37 L181 34" stroke={t[s.accent]} strokeWidth="8" />}
      {s.decoration === "quote" && <text x="-260" y="18" fontSize="82" fill={t[s.accent]}>“</text>}
      {s.decoration === "circle" && <ellipse rx="272" ry="58" fill="none" stroke={t[s.accent]} strokeWidth="6" strokeLinecap="round" strokeDasharray="none" />}
      {s.decoration === "strike" && <path d="M-240 44 H240" stroke={t[s.accent]} strokeWidth="7" />}
      {s.decoration === "tag" && <path d="M277 -56 L277 -8 L247 -56 Z" fill={t[s.accent]} />}
      {s.decoration === "duotone" && <path d="M-277 -56 H277 V16 L-277 -28 Z" fill={t[s.accent]} fillOpacity="0.28" />}
      <text textAnchor="middle" dominantBaseline="central"
        fill={s.decoration === "outline" ? t[s.background] : t[s.fill]}
        stroke={s.decoration === "outline" ? t[s.fill] : "none"} strokeWidth={s.decoration === "outline" ? 3 : 0}
        fontWeight={s.weight} fontFamily={FONT_MAP.remotion[typography.fontRole]} letterSpacing={s.tracking}
        fontSize={fontSize}>{visible}</text>
    </g>}
  </svg>;
}
