import { extractFinancialFacts, type DirectorStoryboard } from "@milkfish/director";
import type { BatchDomain, ComplianceAuditReport, ComplianceViolation } from "./types.js";

const QUANTITY_UNIT = String.raw`(?:%|‰|[万亿]?(?:美元|美金|港币|港元|人民币|元)|[万亿]|年|个月|天|岁|倍|分)`;

const NUMBER_CORE = String.raw`(?:[+\-负]\s*)?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?`;
// Consume ranges as one token so the connector in 3%-6% is never a minus sign.
const QUANTITY_RE = new RegExp(
  String.raw`第?(${NUMBER_CORE})(?:\s*(${QUANTITY_UNIT}))?(?:\s*(?:至|到|~|—|–|-)\s*第?(${NUMBER_CORE})(?:\s*(${QUANTITY_UNIT}))?)?`,
  "g",
);

const RETURN_YIELD_RE = /(?:IRR|收益|回报|分红|年化|利率|复利|红利|现价|现金价值)/i;
const DISCLAIMER_RE =
  /(?:非保证|不保证|并非保证|不承诺|演示|假设|模拟|仅供参考|以.{0,12}为准|风险|可能亏损|波动|回撤|不代表未来|非保證|不保證)/;

// Positive financial promise / guarantee terms that must NEVER be fabricated when absent (or negated) in source.
const UNNEGATED_PROMISE_TERMS = [
  "保证",
  "保證",
  "保本",
  "稳赚",
  "必赚",
  "承诺",
  "承諾",
  "刚性兑付",
  "刚兑",
  "无风险",
  "無風險",
  "零风险",
  "固定收益",
  "确定收益",
] as const;

const NEGATION_PREFIX_RE = /(?:非|不|并非|並非|无|無|未|不是|不会|不代表|不构成|绝不)$/;

/**
 * Pure layout / geometry / UI-index numeric parameter keys from `@milkfish/catalog` effect schemas.
 * Any numeric parameter NOT in this explicit allowlist (e.g. `value`, `endValue`, `percentage`,
 * `actual`, `reference`, `budget`, `amount`, `rate`) is audited as a viewer-facing displayed figure.
 */
const EFFECT_LAYOUT_NUMERIC_KEYS: Record<string, ReadonlySet<string>> = {
  "keyword-callout": new Set(["markerSkew"]),
  "browser-focus-window": new Set(["x", "y", "w", "h"]),
  "handset-gesture-stage": new Set(["x", "y", "scroll", "zoom"]),
  "proof-loupe": new Set(["zoom", "target"]),
  "phrase-tracker": new Set(["cueFractions"]),
  "portrait-type-sandwich": new Set(["faceBox"]),
  "iris-focus-wipe": new Set(["anchorX", "anchorY"]),
  "velocity-match-cut": new Set(["anchorY"]),
  "diagonal-ribbon-wipe": new Set(["angle"]),
  "color-block-wipe": new Set(["bandCount", "skewDeg"]),
  "device-anchor-handoff": new Set(["ax", "ay", "bx", "by"]),
  "audio-waveform-bar": new Set(["barCount"]),
  "chapter-agenda-rail": new Set(["activeIndex"]),
  "chapter-progress-bar": new Set(["activeProgressOverride"]),
  "checklist-reveal": new Set(["checkedCount"]),
  "kpi-counter-card": new Set(["decimals"]),
  "foreground-pass": new Set(["edgeTilt"]),
  "ohlc-session-replay": new Set(["focus"]),
  "sector-pullout": new Set(["focusIndex"]),
  "trend-knee-pin": new Set(["focusIndex"]),
  "withdrawal-summary-table": new Set(["highlight"]),
  "film-flash-cut": new Set(["intensity"]),
  "zoom-slide-cut": new Set(["intensity"]),
  "tier-pricing-matrix": new Set(["recommended"]),
  "agent-join-trace": new Set(["slowIndex"]),
  "code-diff-spotlight": new Set(["startLine"]),
  "model-benchmark-card": new Set(["winner"]),
};

function normalizeForNumericAudit(text: string): string {
  return text.normalize("NFKC").replace(/−/g, "-");
}

function collectRenderedFields(params: Record<string, unknown>, effectId: string) {
  const fields: { path: string; text: string; numeric: boolean }[] = [];
  const visit = (value: unknown, path: string) => {
    if (typeof value === "string" || typeof value === "number") {
      fields.push({ path, text: normalizeForNumericAudit(String(value)), numeric: typeof value === "number" });
    } else if (Array.isArray(value)) {
      value.forEach((item, i) => visit(item, `${path}[${i}]`));
    } else if (value && typeof value === "object") {
      for (const [key, item] of Object.entries(value)) visit(item, `${path}.${key}`);
    }
  };
  const layout = Object.hasOwn(EFFECT_LAYOUT_NUMERIC_KEYS, effectId)
    ? EFFECT_LAYOUT_NUMERIC_KEYS[effectId] : undefined;
  for (const [key, value] of Object.entries(params)) {
    if (!layout?.has(key)) visit(value, key);
  }
  return fields;
}

function endpoint(raw: string, unit = "") {
  const digits = raw.replace(/^[+负-]\s*/, "").replace(/,/g, "");
  const negative = /^[-负]/.test(raw);
  const signed = (negative ? "-" : "") + digits;
  return { digits, signed, negative, key: signed + unit };
}

const CLAUSE_BREAK = /,(?!\d{3}(?!\d))|[。;!?！？/、\n]/;

function quantities(text: string) {
  return text.split(CLAUSE_BREAK).flatMap((clause) => Array.from(clause.matchAll(QUANTITY_RE), (match) => {
    const [raw, left, leftUnit, right, rightUnit] = match;
    const points = [endpoint(left!, leftUnit ?? rightUnit)];
    if (right) points.push(endpoint(right, rightUnit ?? leftUnit));
    const prefix = clause.slice(0, match.index);
    const qualifiers: string[] = prefix.match(/并非保证|非保证|不保证|不承诺|非保證|不保證|预期|預期|预计|假设|演示|模拟/g) ?? [];
    return { raw, points, qualifiers, key: points.map((p) => p.key).join("~") };
  }));
}

// Bind a promise to its nearby figure. A guarantee for one amount cannot
// authorize a new guarantee for a different yield elsewhere in the shot.
function promises(text: string) {
  const claims: { term: string; key?: string }[] = [];
  for (const clause of text.split(CLAUSE_BREAK)) {
    for (const term of UNNEGATED_PROMISE_TERMS) {
      for (const match of clause.matchAll(new RegExp(term, "g"))) {
        const prefix = clause.slice(0, match.index).trimEnd();
        if (NEGATION_PREFIX_RE.test(prefix)) continue;
        const suffix = clause.slice(match.index! + term.length);
        const figure = quantities(suffix)[0] ?? quantities(prefix).at(-1);
        claims.push({ term, key: figure?.key });
      }
    }
  }
  return claims;
}

/**
 * Audits a directed storyboard against its source transcript for numeric & financial compliance:
 * 1. Zero fabricated numbers (including NFKC full-width digits like `９９％` and non-layout numeric params like `value: 999`).
 * 2. Per-field & per-occurrence negative sign preservation (footnote `-5%` cannot mask headline `5%`).
 * 3. Range preservation & anti-cherry-picking (prevents extracting a range endpoint like `6%` standalone alongside `3%至6%`).
 * 4. Financial qualifier retention & anti-fabricated-guarantee check (blocks injecting ungrounded `保证`/`保本`/`稳赚` in finance-insurance).
 */
export function auditStoryboardCompliance(
  board: DirectorStoryboard,
  domain: BatchDomain = (board.domainPack as BatchDomain) || "finance-insurance",
): ComplianceAuditReport {
  const violations: ComplianceViolation[] = [];
  const warnings: string[] = [];

  let checkedShots = 0;
  let totalRenderedNumericTokens = 0;

  for (const shot of board.shots) {
    if (shot.effectId === "passthrough") continue;
    checkedShots += 1;

    const renderedFields = collectRenderedFields(shot.params, shot.effectId);
    const sourceText = shot.text;
    const normalizedSource = normalizeForNumericAudit(sourceText);
    const source = quantities(normalizedSource);
    const sourcePoints = source.flatMap((q) => q.points);
    const sourceKeys = new Set(source.map((q) => q.key));
    const renderedKeys = new Set<string>();
    const flag = (code: ComplianceViolation["code"], value: string, message: string) => {
      violations.push({
        beatId: shot.beatId,
        effectId: shot.effectId,
        code,
        messageZh: `镜头 ${shot.beatId}（${shot.effectId}）${message}「${value}」。`,
        sourceSnippet: sourceText,
        offendingValue: value,
      });
    };

    // V2.4 callouts put the metric label above a bare value. Only bind an exact
    // source label to one quantity, never to other fields or compound claims.
    const lead = shot.effectId === "keyword-callout" && typeof shot.params.leadText === "string"
      ? normalizeForNumericAudit(shot.params.leadText).trim() : "";
    for (const field of renderedFields) {
      const values = quantities(field.text);
      const labeled = field.path === "keyword" && values.length === 1 && values[0]!.raw === field.text.trim()
        && lead && !quantities(lead).length && !CLAUSE_BREAK.test(lead)
        && ["", "为", "是"].some(link => normalizedSource.includes(lead + link + field.text.trim()));
      for (const quantity of labeled ? quantities(lead + " " + field.text) : values) {
        totalRenderedNumericTokens += quantity.points.length;
        renderedKeys.add(quantity.key);
        if (sourceKeys.has(quantity.key)) {
          if (domain === "finance-insurance") {
            const matches = source.filter((q) => q.key === quantity.key);
            if (!matches.some((q) => q.qualifiers.every((term) => quantity.qualifiers.includes(term)))) {
              flag("missing-qualifier", quantity.raw, "字段 " + field.path + " 缺少对应数值的限定语");
            }
          }
          continue;
        }
        const label = `字段 ${field.path} `;
        for (const point of quantity.points) {
          const candidates = sourcePoints.filter((p) => p.digits === point.digits);
          if (candidates.length && !point.negative && candidates.every((p) => p.negative)) {
            flag("dropped-negative-sign", quantity.raw, label + "丢失原文负号");
          } else if (!candidates.some((p) => field.numeric ? p.signed === point.signed : p.key === point.key)) {
            flag("fabricated-number", quantity.raw, label + "出现原稿不存在的数值、符号或单位");
          }
        }
        // A numeric chart parameter may have a separate unit. It still cannot
        // promote a range endpoint to a standalone claim.
        const point = quantity.points[0]!;
        const standalone = source.some((q) => q.points.length === 1 &&
          (field.numeric ? q.points[0]!.signed === point.signed : q.key === point.key));
        if (quantity.points.length > 1 || (!standalone && source.some((q) =>
          q.points.length > 1 && q.points.some((p) => p.digits === point.digits)))) {
          flag("truncated-range", quantity.raw, label + "拆分或改写原稿区间");
        }
      }
    }
    for (const q of source) {
      if (q.points.length > 1 && !renderedKeys.has(q.key)) {
        flag("truncated-range", q.raw, "未完整保留原稿区间");
      }
    }

    if (domain === "finance-insurance") {
      for (const fact of extractFinancialFacts(normalizedSource)) {
        if (fact.kind === "quantity" && quantities(fact.raw).some((q) => !renderedKeys.has(q.key))) {
          flag("missing-source-quantity", fact.raw, "遗漏原稿数值");
        } else if (fact.kind === "qualifier" && !renderedFields.some((field) => field.text.includes(fact.raw))) {
          flag("missing-qualifier", fact.raw, "遗漏原稿限定语");
        }
      }

      const sourcePromises = promises(normalizedSource);
      for (const field of renderedFields) {
        for (const claim of promises(field.text)) {
          if (!sourcePromises.some((p) => p.term === claim.term && p.key === claim.key)) {
            flag("fabricated-qualifier", claim.term, `字段 ${field.path} 擅自添加或改变承诺`);
          }
        }
      }
    }
  }

  const fullSource = normalizeForNumericAudit(board.transcript.source);
  const disclaimerRecommended = domain === "finance-insurance" && RETURN_YIELD_RE.test(fullSource);
  const hasSourceDisclaimer = DISCLAIMER_RE.test(fullSource);

  if (disclaimerRecommended && !hasSourceDisclaimer) {
    warnings.push("口播文稿涉及收益/分红/IRR 指标但未检测到“非保证/演示/风险提示”表述，建议成片叠加金融合规提示栏。");
  }

  const passed = violations.length === 0;
  const summaryZh = passed
    ? `合规审计通过：检查 ${checkedShots} 个动效镜头、${totalRenderedNumericTokens} 处数字，零编造、负号与区间完整保留。`
    : `合规审计未通过：发现 ${violations.length} 项违规（${violations.map((v) => v.code).join("、")}）。`;

  return {
    passed,
    domain,
    checkedShots,
    totalRenderedNumericTokens,
    violations,
    warnings,
    disclaimerRecommended,
    hasSourceDisclaimer,
    summaryZh,
  };
}
