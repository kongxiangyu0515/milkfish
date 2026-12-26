import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { CompiledShot } from "@milkfish/schema";
import { resolveThemeKit } from "@milkfish/visual-kit";
import { windows, width, height } from "./art";
import { FONT_BODY, FONT_DISPLAY, FONT_NUM, FONT_SERIF } from "./distill";
import type { Cue } from "./highlight-captions";
import type { Foreground } from "./render";

const t = resolveThemeKit("editorial-porcelain-blue").legacyTokens;
const gold = "#F2C14E";
export const pip = { x: 636, y: 802, w: 270, h: 480 };
const ease = (x: number) => 1 - (1 - Math.max(0, Math.min(1, x))) ** 3;
const closing = 68180;

function Arrow({ x, y }: { x: number; y: number }) {
  return <path d={`M${x - 20} ${y}h40m-14 -14 14 14-14 14`} fill="none"
    stroke={t.accentAlt} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>;
}

function Panel({ shot, ms }: { shot: CompiledShot; ms: number }) {
  const p = shot.mergedParams;
  const age = ms - shot.startMs;
  const reveal = Math.min(ease(age / 360), ease((shot.endMs - ms) / 650));
  const quote = shot.effect.id === "quote-spotlight-card";
  const flow = shot.effect.id === "step-flow-cards";
  const steps = p.steps as string[];
  const heading = String(p.heading);
  const sequential = flow && heading.includes("提领");
  const key = String(p.keyword);
  const reminder = p.sourceLabel === "提领风险";
  const top = quote ? 1130 : 1102;
  return <g opacity={reveal} transform={`translate(72 ${top + 20 * (1 - reveal)})`}>
    <rect width="838" height={1310 - top} rx="28" fill="#101520" fillOpacity=".90" filter="url(#lift)"/>
    <rect x="0" y="28" width="7" height={1310 - top - 56} rx="3.5" fill={gold}/>
    {quote ? <>
      <rect width="176" height="180" rx="26" fill={t.accent}/>
      <path d="M152 0H176V180H152Z" fill={t.accent}/>
      <text x="88" textAnchor="middle" fontFamily={FONT_DISPLAY} fontSize="44" fill="#FAF7F0">
        <tspan y="77">{reminder ? "避坑" : "通俗"}</tspan>
        <tspan x="88" y="137">{reminder ? "提醒" : "理解"}</tspan>
      </text>
      <text x="503" y="109" textAnchor="middle" fontSize={reminder ? 56 : 52} fontFamily={FONT_SERIF} fill="#FAF7F0">
        {reminder ? "留意断单风险" : "像领养老金一样"}
      </text>
      <path d="M336 135H669" stroke={gold} strokeWidth="6" strokeLinecap="round"/>
    </> : flow ? <>
      <path d="M41 52h40" stroke={gold} strokeWidth="7" strokeLinecap="round"/>
      <text x="99" y="64" fill={gold} fontFamily={FONT_BODY} fontSize="34">{heading}</text>
      {steps.map((step, i) => {
        const x = (sequential ? [118, 365, 667] : [144, 419, 694])[i]!;
        return <g key={step} opacity={ease((age - 80 - i * 130) / 240)}>
          {i > 0 && (sequential ? <Arrow x={i === 1 ? 226 : 500} y={139}/> :
            <path d={`M${i === 1 ? 282 : 556} 114v53`} stroke="#334155" strokeWidth="3"/>)}
          <text x={x} y="159" textAnchor="middle" fontFamily={FONT_DISPLAY} fontSize={sequential ? 45 : 49}
            fill={i === 2 && sequential ? gold : "#FAF7F0"}>{step}</text>
        </g>;
      })}
    </> : <>
      <path d="M44 49h42" stroke={gold} strokeWidth="7" strokeLinecap="round"/>
      <text x="105" y="62" fontFamily={FONT_BODY} fontSize="32" fill="#CBD5E1" letterSpacing="2">
        {p.annotation === "永明" ? "永明 · " : ""}{p.annotation === "第一项" ? "优势之一" : String(p.badgeText)}
      </text>
      <text x="44" y="162" fontFamily={FONT_SERIF} fontSize={key.length > 7 ? 60 : 78} fill={gold}>{key}</text>
    </>}
  </g>;
}

function Page({ rows, compare, age }: { rows: string[][]; compare: boolean; age: number }) {
  return <g mask={compare ? "url(#camera)" : undefined}>
    <rect width={width} height={height} fill="url(#paper)"/>
    <path d="M74 301H138" stroke={gold} strokeWidth="8" strokeLinecap="round"/>
    <text x="158" y="315" fontFamily={FONT_BODY} fontSize="36" fill={t.accent} letterSpacing="4">永明 · 星河尊享2</text>
    <text x="70" y="452" fontFamily={FONT_SERIF} fontSize="86">{compare ? "缴费期与提领方式" : "提取方式一览"}</text>
    {compare ? <>
      <rect x="72" y="552" width="510" height="728" rx="32" fill="#FFFDF9" stroke="#DDD3C0" strokeWidth="1.8" filter="url(#lift)"/>
      <text y="647" fontSize="34" fill={t.inkSecondary}><tspan x="133">缴费期</tspan><tspan x="376">方式</tspan></text>
      <path d="M117 691h420M117 919h420" stroke="#E5DEC9" strokeWidth="2.5"/>
      {rows.slice(0, 2).map(([code, pay], i) => <g key={code} opacity={ease((age - i * 230) / 350)}>
        <text x="137" y={830 + i * 217} fontFamily={FONT_DISPLAY} fontSize="60">{pay}</text>
        <Arrow x={299} y={806 + i * 217}/>
        <text x="354" y={833 + i * 217} fontFamily={FONT_NUM} fill={t.accent} fontSize="82">{code}</text>
      </g>)}
      <text x="123" y="1212" fill={t.inkSecondary} fontSize="30">片尾可截图保存对照表</text>
      <rect x={pip.x} y={pip.y} width={pip.w} height={pip.h} fill="#FFFDF9"
        rx="34" stroke="#FFFDF9" strokeWidth="10" filter="url(#lift)"/>
    </> : <>
      <rect x="72" y="528" width="838" height="656" rx="30" fill="#FFFDF9" stroke="#DDD3C0" strokeWidth="1.8" filter="url(#lift)"/>
      <path d="M72 650V558q0-30 30-30h778q30 0 30 30v92Z" fill="#142646"/>
      <path d="M72 828H910V1006H72Z" fill="#F6F1E7"/>
      {[["方式", "缴费期", "起领时间", "每年提取"], ...rows].map((row, i) =>
        <g key={i} textAnchor="middle" opacity={i ? ease((age - 60 * i) / 200) : 1}>
          {row.map((value, j) => <text key={j} x={[175, 366, 574, 792][j]} y={i ? 763 + (i - 1) * 178 : 605}
            fontFamily={i && (j === 0 || j === 3) ? FONT_NUM : FONT_BODY}
            fill={!i ? "#FFFDF9" : j === 0 || j === 3 ? t.accent : t.inkPrimary}
            fontSize={!i ? 36 : j === 0 || j === 3 ? 66 : 48}>{value}</text>)}
        </g>)}
      <path d="M76 1254h38" stroke={gold} strokeWidth="7" strokeLinecap="round"/>
      <text x="130" y="1267" fontSize="34">按总保费计算，提取比例不代表收益率</text>
    </>}
  </g>;
}

export function Footer({ line, disclosure = true }: { line?: string; disclosure?: boolean }) {
  return <g>
    {line && <text x="491" y="1394" fontFamily={FONT_BODY} fontSize={Math.min(54, Math.floor(826 / line.length))} textAnchor="middle"
      fill="#FAF8F5" stroke="#080C14" strokeWidth="8" strokeLinejoin="round" paintOrder="stroke">{line}</text>}
    {disclosure && <g opacity="0.72">
      <rect x="242" y="1488" width="496" height="36" rx="18" fill="#0B0F17" fillOpacity=".42"/>
      <path d="M268 1497l7 3v5q0 5-7 8-7-3-7-8v-5Z" fill={gold}/>
      <text x="284" y="1513" fontFamily={FONT_BODY} fontSize="22" fontWeight="500" fill="#FAF8F5">演示数据不代表保证收益，以正式保单条款为准</text>
    </g>}
  </g>;
}

export function editorial({ cues, rows }: { cues: Cue[]; rows: string[][] }): Foreground {
  return {
    windows: { ...windows, "pip-br": pip },
    draw(shot, ms) {
      const cue = cues.find(c => c.startMs <= ms && ms < c.endMs);
      return renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" width={width} height={height}
        fontFamily={FONT_BODY} fontWeight="700" fill={t.inkPrimary}>
        <defs>
          <linearGradient id="paper" x2="0" y2="1">
            <stop stopColor="#F7F3EB"/><stop offset="1" stopColor="#EDE5D6"/>
          </linearGradient>
          <filter id="lift" x="-25%" y="-30%" width="150%" height="170%">
            <feDropShadow dx="0" dy="10" stdDeviation="13" floodColor="#070B14" floodOpacity=".22"/>
          </filter>
          <mask id="camera">
            <rect width={width} height={height} fill="white"/>
            <rect x={pip.x} y={pip.y} width={pip.w} height={pip.h} rx="34" fill="black"/>
          </mask>
        </defs>
        {ms >= closing ? <Page rows={rows} compare={false} age={ms - closing}/> :
          shot?.layoutMode === "pip-br" ? <Page rows={rows} compare age={ms - shot.startMs}/> :
          shot && <Panel shot={shot} ms={ms}/>}
        <Footer line={cue?.text}/>
      </svg>);
    },
  };
}
