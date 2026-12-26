import type { Beat, Direction, DomainPack, Entity } from "./types";
import { byPosition, callout, containsFacts, medicalRows, matches, splitShares } from "./domains";
import { numericView, quantity } from "./numeric-text";
import { negatedPromise, possibleDenial } from "./v5-facts";

// Preserve the complete denial as a required fact, including any modifiers.
const qualifier = new RegExp(negatedPromise.source + "|保[证證本]|预期|预计|预估|测算|推算|浮动|演示|假设|模拟|回本|預期", "g");
const caution = /[风風][险險]|提示|不代表|不等[于於]|不[构構]成|可能|[亏虧][损損]|[损損]失|以.{0,12}为准|免责|除外|不赔|拒赔|既往症|等待期|免赔额|健康告知|不予赔付|仅供|仅作|但|[并並][非不]|未必|不一定|只有|仅在|除非|视.{0,12}而定/;

function requiresVerbatim(text: string) {
  // 非保证 can be a metric category. It must survive as a complete qualifier
  // in tables, and still suppresses emphasis in the V5 plan.
  return caution.test(text) || possibleDenial.test(text.replace(/非保[证證]/g, " "));
}

export function extractFinancialFacts(text: string, offset = 0): Entity[] {
  const quantities = matches(numericView(text), offset, "quantity", quantity);
  for (const fact of quantities)
    fact.raw = text.slice(fact.sourceSpan.start - offset, fact.sourceSpan.end - offset);
  const facts = [...quantities, ...matches(text, offset, "qualifier", qualifier)];
  for (const clause of matches(text, offset, "risk", /[^。！？!?；;\n]+[。！？!?；;]?/gu))
    if (requiresVerbatim(clause.raw)) facts.push(clause);
  return facts.sort(byPosition);
}

const fits = (field: string) => !!field.trim() && !/[=\r\n]/.test(field) && Array.from(field).length <= 12;

function metrics(beat: Beat): Direction | undefined {
  const medical = medicalRows(beat.text);
  if (medical) return { intent: "overview", effectId: "insurance-metrics", layoutMode: "pip-br", sfxHint: "ding",
    params: { heading: "保障条件", metrics: medical } };
  const values = beat.entities.filter(e => e.kind === "quantity");
  // Keep a year preceding another figure in its label, not as a standalone return.
  const key = values.filter((v, i) => {
    if (!v.raw.endsWith("年") || !values[i + 1]) return true;
    const between = beat.text.slice(v.sourceSpan.end - beat.sourceSpan.start,
      values[i + 1]!.sourceSpan.start - beat.sourceSpan.start);
    return /回本|[，、,；]/.test(between);
  });
  if (key.length < 2 || key.length > 4) return;
  let cursor = 0;
  const rows: string[] = [];
  for (const [i, value] of key.entries()) {
    const start = value.sourceSpan.start - beat.sourceSpan.start;
    const end = value.sourceSpan.end - beat.sourceSpan.start;
    const next = (key[i + 1]?.sourceSpan.start ?? beat.sourceSpan.end) - beat.sourceSpan.start;
    const middle = beat.text.slice(end, next);
    const separator = middle.search(/[，,、；。！？!?]/);
    const suffix = separator < 0 && i + 1 < key.length ? "" : middle.slice(0, separator < 0 ? undefined : separator);
    const prefix = beat.text.slice(cursor, start).replace(/^[，,、；\s]+|(?:为|是|：|:)\s*$/g, "").trim();
    let label = (prefix + suffix).trim();
    // Spoken clauses can straddle a number. Condense only unambiguous
    // constructions, otherwise preserve the sentence as a callout.
    if (value.raw.endsWith("年")) {
      if (/^(?:那到|到)?$/.test(prefix) && /^末(?:的时候)?$/.test(suffix)) label = "保单年末";
      if (/^(?:我以|以)?$/.test(prefix) && suffix === "交") label = "缴费期";
      if (prefix === "从" && suffix === "开始" && /提取|领取/.test(beat.text)) label = "起领时间";
    }
    if (/^(?:我以|那到|从|也就)|末的时候|情况下/.test(label)) return;
    if (!fits(label) || !fits(value.raw)) return;
    rows.push(label.replace(/^总计提领了$/, "累计提领") + "=" + value.raw + (label === "保单年末" ? "末" : ""));
    cursor = end + suffix.length;
  }
  // Do not silently drop a trailing qualifier or disclaimer from a condensed table.
  const tail = beat.text.slice(cursor).replace(/^[，,、；。！？!?\s]+|[。！？!?\s]+$/g, "");
  const title = /收益|回本|回报|分红|利率|年化|IRR/i.test(beat.text) ? "收益总览" : "指标总览";
  const heading = tail ? title + " · " + tail : title;
  if (Array.from(heading).length > 24 || /[\r\n]/.test(heading)) return;
  return { intent: "overview", effectId: "insurance-metrics", layoutMode: "full-card",
    params: { heading, metrics: rows }, sfxHint: "ding" };
}

function analogy(beat: Beat): Direction | undefined {
  const icons: Record<string, string> = { 工资: "wallet", 薪水: "wallet", 底薪: "wallet",
    年终奖: "gift", 奖金: "gift", 股票: "chart-line", 存款: "bank", 利息: "coins" };
  const columns: string[] = [], iconIds: string[] = [];
  for (const part of beat.text.split(/[，,、；;。！？!?]/u)) {
    const m = /^(.+?)(?:就像|相当于|好比|像是|像)(.*?(工资|月薪|薪水|底薪|年终奖|奖金|股票|存款|利息))(.*)$/.exec(part.trim());
    if (!part.trim()) continue;
    if (!m) return; // A free-standing clause may qualify the comparison.
    const fields = [m[1]!, m[2]!, m[4]!.trim() || "仅作比喻"];
    if (!fields.every(fits)) return;
    columns.push(fields.join("="));
    iconIds.push(icons[m[3]!] ?? "wallet");
  }
  if (!columns.length || columns.length > 4) return;
  const iconId = iconIds[0]!;
  if (columns.length === 1) {
    const [concept, comparison, detail] = columns[0]!.split("=");
    columns.splice(0, 1, "原概念=" + concept + "=原文", "类比=" + comparison + "=" + detail);
    iconIds.unshift("book");
  }
  return { intent: "analogy", effectId: "analogy-columns", params: { heading: "概念拆解", columns },
    iconId, iconIds, layoutMode: "full-card", sfxHint: "pop" };
}

function guaranteedSplit(beat: Beat): Direction | undefined {
  if (beat.entities.some(e => e.kind === "risk")) return;
  const shares = splitShares(beat.text);
  if (!shares) return;
  return {
    intent: "overview",
    effectId: "guaranteed-split-bar",
    layoutMode: "pip-br",
    sfxHint: "whoosh",
    params: { heading: "保证与非保证收益结构", shares },
  };
}

function paybackMilestones(beat: Beat): Direction | undefined {
  if (!/回本|保本/.test(beat.text) || /退保|亏损|预期收益|非保证/.test(beat.text)) return;
  if (beat.entities.some(e => e.kind === "risk")) return;
  // Spoken cash-value payback sentence, e.g. "16年末的时候，剩余现金价值41万美元，首次实现现价回本。"
  const view = numericView(beat.text);
  const yearMatch = /第?\d{1,3}年末?/.exec(view);
  const amountMatch = /(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?\s*[万亿]?(?:美元|美金|港币|港元|人民币|元)/.exec(view);
  const quantities = beat.entities.filter(e => e.kind === "quantity");
  if (yearMatch && amountMatch && quantities.length === 2 && /现金价值|现价|年末[，, ]*\d+(?:\.\d+)?万?美元回本/.test(view)) {
    const year = beat.text.slice(yearMatch.index, yearMatch.index + yearMatch[0].length);
    const amount = beat.text.slice(amountMatch.index, amountMatch.index + amountMatch[0].length);
    const label2 = /现价回本/.test(beat.text) ? "现价回本" : /保证回本/.test(beat.text) ? "保证回本" : "回本现价";
    if (fits(year) && fits(amount) && fits(label2)) {
      return {
        intent: "overview",
        effectId: "payback-milestones",
        layoutMode: "pip-br",
        sfxHint: "ding",
        params: {
          heading: /现价回本/.test(beat.text) ? "现价回本节点" : "回本时间轴",
          metrics: ["保单年度=" + year, label2 + "=" + amount],
        },
      };
    }
  }
  const base = metrics(beat);
  if (!base) return;
  const rows = base.params.metrics as string[];
  return {
    intent: "overview",
    effectId: "payback-milestones",
    layoutMode: "pip-br",
    sfxHint: "ding",
    params: { heading: "回本时间轴", metrics: rows },
  };
}

function explicitWithdrawalTable(beat: Beat): Direction | undefined {
  if (beat.entities.some(e => e.kind === "risk")) return;
  const clauses = beat.text.replace(/^[^：:]{1,14}[：:]/u, "").split(/[；;。\n]|(?=[，,]\s*\d{3}\s*(?:方案|提领|提取))/u)
    .map(s => s.replace(/^[，,\s]+/, "").trim()).filter(Boolean);
  if (clauses.length < 2 || clauses.length > 4) return;
  const plans: string[] = [];
  let highlight = 1;
  for (const [i, clause] of clauses.entries()) {
    const code = /^(\d{3})(?:方案|提领|提取)?/.exec(clause)?.[1];
    const start = /(第?(?:\d{1,2}|[一二三四五六七八九十]{1,3})年起?)/.exec(clause)?.[1];
    const annual = /(?:每年|年提取?)(?:可领|领取|提取)?(\d+(?:\.\d+)?(?:[%％]|[万亿]?(?:美元|美金|港币|港元|人民币|元)))/.exec(clause)?.[1];
    const term = /(?:提取|领取|期限|领)(\d{1,3}年|终身)|(终身)/.exec(clause);
    const duration = term?.[1] ?? term?.[2];
    if (!code || !start || !annual || !duration) return;
    if (![code, start, annual, duration].every(fits)) return;
    plans.push([code, start, annual, duration].join("="));
    if (/推荐|热门|主打|首选/.test(clause)) highlight = i + 1;
  }
  return {
    intent: "summary",
    effectId: "withdrawal-summary-table",
    layoutMode: "pip-br",
    sfxHint: "ding",
    params: { heading: "提领方案汇总", plans, highlight },
  };
}

export const financeInsurance: DomainPack = {
  id: "finance-insurance", nameZh: "金融保险口播", paletteId: "studio-sage", defaultSfx: "ding", minSpacingMs: 5000,
  extract: extractFinancialFacts,
  select(beat) {
    // Ambiguous splits must stay verbatim even when the generic metrics table would fit.
    if (/保证/.test(beat.text) && /(?:归原|复归|终期)红利/.test(beat.text) && /[%％]/.test(beat.text)) {
      const split = guaranteedSplit(beat);
      const original = callout(beat, "收益说明", "evidence", this.defaultSfx);
      return split ? [split, original] : [original];
    }
    const visual = analogy(beat) ?? explicitWithdrawalTable(beat) ??
      paybackMilestones(beat) ?? metrics(beat);
    const candidates = visual ? [visual] : [];
    if (visual || beat.entities.length || /分红|条款|退保|现金价值|就像|相当于|好比/.test(beat.text))
      candidates.push(callout(beat, requiresVerbatim(beat.text) ? "注意" : "原文要点", "evidence", this.defaultSfx));
    return candidates;
  },
  // If a table cannot reproduce the warning, use the original sentence instead.
  validate: containsFacts,
};
