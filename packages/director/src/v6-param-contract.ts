import { PALETTE_TOKEN_KEYS } from "@milkfish/schema";
import { z } from "zod";
import { hasBound, numericView, signedNumber } from "./numeric-text";
import { requiresCalm, safeFragment } from "./v5-facts";

// Only compare normalized copies. Render the original characters and keep ASR
// offsets in the source string's coordinate system.
const glyphs = (text: string) => text.replace(/負/g, "负").replace(/〜/g, "~")
  .replace(/萬/g, "万").replace(/億/g, "亿").replace(/幣/g, "币").replace(/歲/g, "岁");
const fold = (text: string) => glyphs(text.normalize("NFKC")).replace(/\t/g, " ");

// Extend the V5 numeric grammar locally. Match on a length-preserving view
// when recovering a director anchor, since NFKC may expand earlier glyphs.
const currency = "(?:美元|美金|港币|港元|人民币|[欧歐]元|英[镑鎊]|日[元圆圓]|新币|新加坡元|加元|加币|澳元|澳币" +
  "|[€£¥$]|USD|HKD|CNY|RMB|EUR|GBP|JPY|SGD|CAD|AUD)";
const unitPattern = "(?:%|‰|[万亿]?(?:" + currency + "|元)|[万亿]|(?:保[单單])?年[末底初]?|[个個]月|天|岁|倍|期" +
  "|基[点點]|bps?|[个個]百分[点點])";
const prefix = "(?:(?:[+负−-]\\s*)?" + currency + "\\s*)?";
const endpoint = "第?" + prefix + signedNumber + "(?:\\s*" + unitPattern + ")?";
const pair = "\\s*(?:至|到|~|——?|–|-)\\s*" + endpoint;
const quantity = new RegExp(endpoint + "(" + pair + ")?", "gi");
export function v6NumericFacts(text: string) {
  return Array.from(glyphs(numericView(text)).matchAll(quantity), m => ({
    index: m.index!, text: text.slice(m.index!, m.index! + m[0].length), range: !!m[1],
  }));
}

const upperOrLower = new RegExp("(?:最高|最低|高[达達]|低至|[大小高低][于於]|大概|[约約]|不[止只过過]" +
  "|最多|至多|至少|[将將]近|接近|超[过過]|近|[<>]=?|[≤≥])(?:[为為]|可[达達]|[达達]|至)?\\s*" + endpoint, "i");
const trailingBound = /^\s*(?:左右|上下|以上|以下|以[内內外]|封[顶頂]|起)/;
// Preserve V5's 非常 / 未来 / 无论 exemptions and ordinary positive 不 phrases.
const denial = /非(?!常)|未(?![来來])|[无無](?![论論])|不(?![错錯仅僅止只过過])|[沒没否]/;
const caution = /缺[乏少]|[严嚴]禁|禁止|切勿|(?:勿|[别別]|莫)(?:[轻輕]信|相信|信)|取消|负(?:增[长長]|利率|回[报報])|[斷断][單单]|望而[卻却]步|[風风][險险]|[虧亏][損损]|[拒免][賠赔責责]/;
export function v6Calm(text: string) {
  const source = fold(text);
  return requiresCalm(source) || denial.test(source) || caution.test(source.replace(/\s+/g, "")) ||
    hasBound(source) || upperOrLower.test(source) ||
    v6NumericFacts(source).some(f => f.range || /^(?:第)?[负−-]/.test(f.text) ||
      trailingBound.test(source.slice(f.index + f.text.length)));
}

export class V6FactError extends Error {
  readonly code = "UNVERIFIED_FACT";
  constructor(readonly field: string) { super("Unverified V6 fact in " + field); }
}

/** Isolated facts must be complete tokens. Projections, bounds and denials
 * travel as whole sentences, even when the requested substring looks safe. */
export function verifyNumbers(source: string, value: string | number, field = "text", requireWhole = false) {
  const raw = fold(source);
  const candidate = fold(String(value));
  if (!candidate.trim() || /[\p{Cf}\p{Cc}]/u.test(raw) || /[\p{Cf}\p{Cc}]/u.test(candidate) ||
      (typeof value === "string" && value.includes("\t") && !source.includes(value)) ||
      (typeof value === "number" && !Number.isFinite(value))) throw new V6FactError(field);
  if (raw === candidate) return true;
  if (requireWhole || v6Calm(raw) || !safeFragment(raw, candidate)) throw new V6FactError(field);
  const facts = v6NumericFacts(raw);
  // Check the actual occurrence. A second, bare "12" elsewhere must not
  // authorize truncating "收益12欧元" into "收益12".
  for (let i = raw.indexOf(candidate); i >= 0; i = raw.indexOf(candidate, i + 1)) {
    const end = i + candidate.length;
    if (facts.some(f => f.index < end && f.index + f.text.length > i &&
        (f.index < i || f.index + f.text.length > end))) continue;
    if (typeof value !== "number" || facts.some(f => f.index === i && f.text === candidate)) return true;
  }
  throw new V6FactError(field);
}

const scope = z.enum(["shot", "scene", "global"]);
const unit = z.number().finite().min(0).max(1);
const point = z.tuple([unit, unit]);
const token = z.enum(PALETTE_TOKEN_KEYS);
const choice = z.string().regex(/^[a-z][a-z-]{0,31}$/);
const bounded = z.number().finite().int().positive().max(500);
const keys = {
  text: ["headline", "caption", "numberLabel"],
  slider: ["number"],
  enum: ["variant"],
  colorToken: ["accentToken"],
  checkbox: ["showBadge"],
  point: ["focusPoint"],
} as const;

// Positive key lists prevent a template author from aliasing arbitrary AE
// properties as controls. No free-form property paths in patches.
export const V6TemplateParamSpecSchema = z.discriminatedUnion("control", [
  z.object({ scope, control: z.literal("text"), key: z.enum(keys.text), maxChars: bounded }).strict(),
  z.object({ scope, control: z.literal("slider"), key: z.enum(keys.slider),
    min: z.number().finite(), max: z.number().finite(), step: z.number().positive().finite() }).strict(),
  z.object({ scope, control: z.literal("enum"), key: z.enum(keys.enum), options: z.array(choice).nonempty() }).strict(),
  z.object({ scope, control: z.literal("colorToken"), key: z.enum(keys.colorToken) }).strict(),
  z.object({ scope, control: z.literal("checkbox"), key: z.enum(keys.checkbox) }).strict(),
  z.object({ scope, control: z.literal("point"), key: z.enum(keys.point) }).strict(),
]).refine(s => s.control !== "slider" || s.min <= s.max, "Reversed range");
export type V6TemplateParamSpec = z.infer<typeof V6TemplateParamSpecSchema>;
export type V6Modifications = Partial<{
  headline: string; caption: string; numberLabel: string; number: number;
  variant: string; accentToken: z.infer<typeof token>; showBadge: boolean; focusPoint: [number, number];
}>;

export function applyV6Modifications(specs: readonly V6TemplateParamSpec[], scopeName: V6TemplateParamSpec["scope"],
  modifications: V6Modifications, source: string): V6Modifications {
  scope.parse(scopeName);
  const fields = new Map<string, V6TemplateParamSpec>();
  for (const spec of specs) {
    const s = V6TemplateParamSpecSchema.parse(spec);
    if (s.scope !== scopeName) continue;
    if (fields.has(s.key)) throw Error("Duplicate control " + s.key);
    fields.set(s.key, s);
  }
  const result: V6Modifications = {};
  for (const [key, value] of Object.entries(modifications)) {
    const s = fields.get(key);
    if (!s) throw Error("Locked V6 parameter " + key);
    switch (s.control) {
      case "text": {
        const text = z.string().min(1).max(s.maxChars).parse(value);
        verifyNumbers(source, text, key);
        result[s.key] = text;
        break;
      }
      case "slider": {
        const n = z.number().finite().min(s.min).max(s.max).parse(value);
        const steps = (n - s.min) / s.step;
        if (!Number.isFinite(steps) || Math.abs(steps - Math.round(steps)) > 1e-8) throw Error("Invalid step");
        verifyNumbers(source, n, key);
        result.number = n;
        break;
      }
      case "enum": result.variant = z.enum(s.options).parse(value); break;
      case "colorToken": result.accentToken = token.parse(value); break;
      case "checkbox": result.showBadge = z.boolean().parse(value); break;
      case "point": result.focusPoint = point.parse(value); break;
    }
  }
  return result;
}
