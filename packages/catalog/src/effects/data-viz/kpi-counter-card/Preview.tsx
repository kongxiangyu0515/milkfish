import React from "react";
import { resolvePhaseProgress, easeOutCubic, easeInCubic, clamp } from "@milkfish/schema";
import { getViewport, type EffectPreviewProps } from "../../../core";
import type { Params } from "./schema";

// Standalone previews also accept manual parameters, without a director plan.
// Err on the side of silence for a denial anywhere in a promise-bearing clause.
const warning = /[风風][险險]|[损損]失|[亏虧][损損]|退保|[断斷][单單]|[并並][非不]|望而却步|不[构構]成|不代表|不等[于於]|未必|不一定|[无無]法|保不了本|免责|警惕|下跌|[负負]收益|不含|不包含|不赔|别被|误区|陷阱|尚未|未能|未实现|不回本|不能|拒赔|不适用|不是|不建议|不可能/;
const denial = /不|[没沒]|未(?![来來])|[无無](?![论論])|非(?!常)|零|[难難]|(?<![\d.])0(?:\.0+)?(?![\d.])%?/;
const promise = /保[证證]|保本|保障|[确確]定|承[诺諾]/;
const uncertain = /[预預](?:期|[计計]|估)|演示|模[拟擬]|假[设設]|[测測]算|推算|浮[动動]/;
// Remove only the separator before looking for a sign. In 3万元--5万元
// the first hyphen joins endpoints and the second one negates the upper bound.
const range = /(\d(?:[%‰]|[万亿]?(?:美元|美金|港币|港元|人民币|元)|[万亿年天岁倍期]|个月)?)[-~—–至到](?=第?[+−负負-]?\d)/g;

export function Preview({ timeMs, durationMs, timing, palette, params, aspectRatio, className }: EffectPreviewProps<Params>) {
  const { width: w, height: h, viewBox, isLandscape: wide } = getViewport(aspectRatio);
  const c = palette.tokens;
  const { enterProgress: enter, holdProgress: hold, exitProgress: exit } = resolvePhaseProgress(timeMs, durationMs, timing);
  const { label, startValue, endValue, prefix, suffix, decimals, deltaText, trend } = params;
  const progress = easeOutCubic(enter);
  const before = startValue.toFixed(decimals);
  const after = endValue.toFixed(decimals);
  const fields = [label, prefix, suffix, deltaText, prefix + after + suffix]
    .map(field => field.normalize("NFKC").replace(/\s/g, ""));
  const endpoints = fields.map(field => field.replace(range, "$1 "));
  const danger = trend !== "up" || endValue < 0 ||
    (fields.some(field => denial.test(field)) && fields.some(field => promise.test(field))) ||
    endpoints.some(field => warning.test(field) || /[-−负負]\d/.test(field));
  const calm = danger || fields.some((field, i) => field !== endpoints[i] || uncertain.test(field));
  const tone = danger ? c.danger : calm ? c.inkSecondary : c.success;
  const width = wide ? 820 : w * 0.88;
  const height = wide ? 548 : 680;
  const span = width - 104;
  const digits = Math.max(before.length, after.length);
  const fontSize = Math.min(156, span / (digits * 0.64 + (prefix.length + suffix.length)/3));
  const slot = fontSize * 0.64;
  const start = before.padStart(digits);
  const finish = after.padStart(digits);
  const stamp = easeOutCubic(clamp((enter - 0.55) / 0.45));
  const stampWidth = Math.min(span*.84, Math.max(146, 48 + deltaText.length * 31));
  const sweep = clamp((hold - .38) / .26);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} width="100%" height="100%" className={className}
      fontFamily="Arial, sans-serif" fill={c.inkPrimary} fontWeight={600}>
      <rect width={w} height={h} fill={c.bg} />
      <g opacity={1 - easeInCubic(exit)}>
        <g transform={`translate(${(w-width)/2} ${(h-height)/2 + 32*(1-progress) - 24*easeInCubic(exit)})`}>
          <rect width={width} height={height} rx={36} fill={c.surface} stroke={c.stroke} strokeWidth={2} />
          <rect x={52} y={58} width={10} height={33} rx={5} fill={c.accent} />
          <text x={80} y={86} fontSize={Math.min(34, (span-28)/Math.max(1,label.length))} fill={c.inkSecondary}>{label}</text>
          <g transform={`translate(${52 + prefix.length*fontSize/3} ${height*.55})`}
            aria-label={prefix + after + suffix} fontFamily="monospace" fontSize={fontSize} style={{ fontVariantNumeric: "tabular-nums" }}>
            <text textAnchor="end" fontSize={fontSize/3}>{prefix}</text>
            {Array.from(finish).map((digit, i) => {
              const p = calm ? 1 : easeOutCubic(clamp((enter - i*.22/digits) / .78));
              const roll = digit !== start[i] && /\d/.test(digit);
              return <g key={i} transform={`translate(${(i+.5)*slot} 0)`} textAnchor="middle">
                {roll && p < 1 && <text y={-fontSize*.72*p} opacity={1-p}>{start[i]}</text>}
                <text y={roll ? fontSize*.72*(1-p) : 0} opacity={roll ? p : 1}>{digit}</text>
              </g>;
            })}
            <text x={digits*slot} fontSize={fontSize/3}>{suffix}</text>
          </g>
          {!calm && sweep > 0 && sweep < 1 && <path d={`M${92+(span-50)*sweep} ${height*.55-fontSize}l-40 ${fontSize}`}
            stroke={c.highlight} strokeWidth={28} opacity={.22*Math.sin(Math.PI*sweep)}/>}
          {deltaText && <g fill={tone} opacity={calm ? progress : stamp}
            transform={`translate(${width/2} ${height*.78}) rotate(${calm ? 0 : -6}) scale(${calm ? 1 : 1.22-.22*stamp})`}>
            {!calm && [0,6].map(inset => <rect key={inset} x={-stampWidth/2+inset} y={-36+inset}
              width={stampWidth-2*inset} height={72-2*inset} fill="none" rx={8} stroke={tone} strokeWidth={inset ? 1.5 : 4}/>)}
            <text y={10} textAnchor="middle" fontSize={Math.min(32,(stampWidth-32)/deltaText.length)}>{deltaText}</text>
          </g>}
        </g>
      </g>
    </svg>
  );
}

export default Preview;
