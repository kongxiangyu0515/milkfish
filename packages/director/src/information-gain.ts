import { hasDetachedPromise } from "./v5-facts";
import type { Beat, Direction } from "./types";
import { isNumericRange, numericView, signedNumber } from "./numeric-text";

export function normalize(text: string): string {
  return text.normalize("NFKC").replace(/[\s，,。；;：:！!？?"'“”‘’「」『』（）()【】\[\]《》<>〈〉·…、]/gu, "");
}

/** Match truncated or lightly decorated subtitle copies too. Leave short KPI values intact. */
export function isVerbatimCopy(field: string, spoken: string): boolean {
  const f = normalize(field), s = normalize(spoken);
  if (!f || !s || isNumericRange(field)) return false;
  if (f === s) return f.length > 4;
  if (f.replace(/[A-Za-z]+/g, "A").length < 8 || figureTokens(field).includes(field)) return false;
  const length = Math.ceil(f.length * 0.8);
  for (let i = 0; i + length <= f.length; i++)
    if (s.includes(f.slice(i, i + length))) return true;
  return false;
}

/** Reconstruct implicit units for chart series and percentage slots. */
export function displayFields(params: Record<string, unknown>): string[] {
  return Object.entries(params).flatMap(([key, value]) => {
    if (["align", "unit"].includes(key)) return [];
    if (typeof value === "string") return [value];
    if (!Array.isArray(value)) return [];
    if (key === "series") return value.map(row => row.label + "=" + row.value + params.unit);
    if (key === "shares") return value.map(share => share + "%");
    return value.filter((item): item is string => typeof item === "string");
  });
}

// Keep signs, thousands separators, precision and units. A plan identifier is
// never interchangeable with the same digits inside a price, year or percentage.
const figure = new RegExp(signedNumber + String.raw`(?:\s*(?:[%‰]|[万亿]?(?:美元|美金|港币|港元|人民币|元)|[万亿]|年末?|个月|天|岁|倍|分|毫秒|秒|ms|tokens?\/s|tok\/s|字\/秒|GB|MB))?|三分之一|三分之二|一半`, "g");

export function figureTokens(text: string): string[] {
  return Array.from(numericView(text).matchAll(figure), m => text.slice(m.index, m.index + m[0].length));
}

export function evidenceTokens(text: string): string[] {
  return figureTokens(text).filter(token => !/^\d$/.test(numericView(token)));
}

const structuredEffects = new Set(["insurance-metrics", "guaranteed-split-bar", "model-benchmark-card",
  "bar-compare-chart", "analogy-columns", "step-flow-cards", "workflow-pipeline-card", "talking-points-rail"]);

/** Score after domain validation. Zero permanently excludes a choice, including for LLM selection. */
export function informationGain(beat: Beat, direction: Direction, finance: boolean, history: ReadonlySet<string>): number {
  const { params, effectId } = direction;
  const fields = displayFields(params);
  // "保证收益" is a substring of "无保证收益". Verbatim containment
  // cannot establish the polarity of a condensed title or a table label.
  if (fields.some(field => hasDetachedPromise(beat.text, field))) return 0;
  if (!fields.length || direction.intent === "none") return 0;
  if (fields.some(field => field.length > 36 || /[\r\n]/.test(field) || isVerbatimCopy(field, beat.text))) return 0;
  if (params.keyword === beat.text || params.headline === beat.text || params.quote === beat.text) return 0;
  for (const [key, values] of Object.entries(params)) {
    if (!Array.isArray(values) || !values.every(v => typeof v === "string")) continue;
    if (values.length < 2 || values.length > 6) return 0;
    if (key !== "shares" && new Set(values.map(normalize)).size !== values.length) return 0;
    // Rows use "=" as a cell separator. Bound each individual cell.
    if (values.some(row => row.split("=").some((cell: string) => !cell.trim() || Array.from(cell).length > 14))) return 0;
    if (["points", "steps"].includes(key) && values.some(v => v.length < 4 || /在我看来|非常大的优势|接下来/.test(v))) return 0;
  }
  // The fixed benchmark and split templates have implicit units. Their exact
  // ordered slots and winner are checked against the entire source in containsFacts.
  if (effectId === "model-benchmark-card" || effectId === "guaranteed-split-bar") return 6;
  const spoken = figureTokens(beat.text), shown = fields.flatMap(figureTokens);
  const summary = direction.intent === "summary" && !spoken.length;
  if (shown.some(token => !spoken.includes(token) && !(summary && history.has(token)))) return 0;
  if (evidenceTokens(beat.text).some(token => !shown.includes(token))) return 0;
  if (finance && beat.entities.some(e => e.kind === "risk")) {
    // Only a pair of explicit policy terms can be safely tabulated here.
    if (effectId !== "insurance-metrics" || !/等待期|免赔额/.test(beat.text)) return 0;
  }
  if (effectId === "withdrawal-summary-table" || effectId === "payback-milestones" || summary) return 7;
  if (structuredEffects.has(effectId)) return 6;
  if (effectId === "hook-title-card") return shown.length ? 7 : 5;
  if (effectId !== "keyword-callout") return 0;
  if (params.badgeText === "锚点") return 2;
  if (shown.length || direction.intent === "explain") return 3;
  return 0;
}
