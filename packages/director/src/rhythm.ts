import { aiCondensed, financeCondensed, generalCondensed, questionHook } from "./condense";
import { numericFacts, isRiskOrNegative } from "./v5-facts";
import { figureTokens, informationGain } from "./information-gain";
import { hasBound, numericView } from "./numeric-text";
import type { Beat, Direction, DirectorShot, DomainPack } from "./types";

export function scene(beat: Beat): Pick<DirectorShot, "mediaSlot"> {
  const query = beat.text.match(/医院|家庭|写字楼|代码终端|命令行|办公室|机房|工厂|银行|保单|养老金|香港|股票|合同|录屏/)?.[0];
  return query ? { mediaSlot: { query, preferredDurationMs: Math.min(3200, beat.endMs - beat.startMs) } } : {};
}

// Only chart parallel, explicitly labelled figures with identical units and lossless number spelling.
function chart(text: string): Direction | undefined {
  const parts = text.replace(/[。！]$/, "").split(/[，、；]/);
  if (parts.length < 2 || parts.length > 6) return;
  const series = [];
  let unit = "";
  for (const part of parts) {
    const m = /^([^:：=，\d+\-−]{1,12})[:：=](\d+(?:\.\d+)?)(%|％|分|秒|ms|元|万元|美元|倍|GB|tokens\/s)$/.exec(part.trim());
    if (!m || !m[1]!.trim() || String(Number(m[2])) !== m[2] || (unit && unit !== m[3])) return;
    unit = m[3]!;
    series.push({ label: m[1]!, value: Number(m[2]) });
  }
  return { intent: "compare", effectId: "bar-compare-chart", layoutMode: "full-card", sfxHint: "whoosh",
    params: { title: "数据对比", series, unit, highlightMax: false } };
}

export interface PlanRecord {
  payTerm?: string;
  startYear?: string;
  annualRate?: string;
  duration?: string;
}
export interface PlanMemory {
  plans: Map<string, PlanRecord>;
  activeCode?: string;
  activeAge?: number;
}
export type Plans = PlanMemory;

export function createPlanMemory(): PlanMemory {
  return { plans: new Map() };
}

const fits12 = (s: string) => !!s.trim() && !/[\r\n=]/.test(s) && Array.from(s).length <= 12;

// A plan number is an identifier, never a shorthand from which we infer terms.
function remember(memory: PlanMemory, text: string) {
  const { plans } = memory;
  if (isRiskOrNegative(text)) {
    memory.activeCode = undefined;
    return;
  }
  const facts = numericFacts(text);
  const intact = (m: RegExpExecArray) => facts.some(f =>
    f.index === m.index + m[0].length - m[1]!.length && f.text === m[1]);
  const groups = [...numericView(text).matchAll(/(?<![\d.,+负−-])\d{3}(?:[、和或/]\d{3})*(?![\d.%年月万亿美港元岁天倍人])/g)];
  let matchedSingleCode: string | undefined;
  let sawAnyPlanCode = false;
  for (const group of groups) {
    if (!facts.some(f => f.index === group.index && f.text.length === 3)) continue;
    const before = text.slice(0, group.index);
    const after = text.slice(group.index! + group[0].length);
    if (!/(?:提领|提取|领取|方案|方式)[是为：:\s]*$/.test(before) &&
        !/^(?:等等?|这几种)?(?:提领|提取|领取|方案|方式)/.test(after)) continue;
    sawAnyPlanCode = true;
    const payTerm = before.match(/(?<![第\d０-９.,．~～至到−-])((?:\d{1,2}|[一二两三四五六七八九十]{1,3})年交)(?:可以实现|实现|可以|采用)?$/)?.[1]
      ?? after.match(/^(?:提领|提取|领取)啊?[，,]?(?:就是|是)((?:\d{1,2}|[一二两三四五六七八九十]{1,3})年交)/)?.[1];
    const codes = text.slice(group.index, group.index + group[0].length).split(/[、和或/]/);
    for (const code of codes) {
      const existing = plans.get(code) ?? {};
      if (payTerm && codes.length === 1) existing.payTerm = payTerm;
      plans.set(code, existing);
    }
    if (groups.length === 1 && codes.length === 1) matchedSingleCode = codes[0]!;
  }
  const continuing = !sawAnyPlanCode && memory.activeCode && (memory.activeAge ?? 0) < 2 &&
    /^(?:每年|年年|从第|领取|提取)/.test(text.trim());
  const targetCode = matchedSingleCode ?? (continuing ? memory.activeCode : undefined);
  if (targetCode && plans.has(targetCode)) {
    const entry = plans.get(targetCode)!;
    const startMatch = /从(第?(?:\d{1,2}|[一二三四五六七八九十]{1,3})年)开始/.exec(text);
    if (startMatch) entry.startYear = startMatch[1]! + "起";
    const rateMatch = /(?:每年|年年)(?:都可以|可以)?(?:领取|提取|提领)(?:总保费的?)?(\d+(?:\.\d+)?[%％]|\d+(?:\.\d+)?[万亿]?(?:美元|美金|港币|港元|人民币|元))/.exec(text);
    if (rateMatch && intact(rateMatch)) {
      const hasTotalPremium = /总保费/.test(rateMatch[0]);
      const rawRate = rateMatch[1]!;
      entry.annualRate = hasTotalPremium && /[%％]$/.test(rawRate) ? "总保费" + rawRate : rawRate;
    }
    const durMatch = /(?:到|提取|领取)(终身|\d{1,3}年)/.exec(text);
    if (durMatch && (durMatch[1] === '终身' || intact(durMatch))) entry.duration = durMatch[1]!;
    if (matchedSingleCode) {
      memory.activeCode = entry.annualRate ? undefined : matchedSingleCode;
      memory.activeAge = 0;
    } else if (!entry.annualRate && (memory.activeAge ?? 0) + 1 < 2) {
      memory.activeAge = (memory.activeAge ?? 0) + 1;
    } else {
      memory.activeCode = undefined;
      memory.activeAge = 0;
    }
  } else {
    memory.activeCode = undefined;
    memory.activeAge = 0;
  }
}

function buildWithdrawalSummary(plans: Map<string, PlanRecord>): Direction {
  const entries = [...plans.entries()].slice(-4);
  const detailedCount = entries.filter(([, p]) => Boolean(p.startYear || p.annualRate)).length;
  if (detailedCount >= 2) {
    const rows: string[] = [];
    for (const [code, p] of entries) {
      const col1 = p.payTerm && fits12(code + "·" + p.payTerm) ? code + "·" + p.payTerm : code;
      const col2 = p.startYear && fits12(p.startYear) ? p.startYear : "—";
      const col3 = p.annualRate && fits12(p.annualRate) ? p.annualRate : "—";
      const col4 = p.duration && fits12(p.duration) ? p.duration : "—";
      if (col2 === "—" && col3 === "—" && col4 === "—") continue;
      rows.push([col1, col2, col3, col4].join("="));
    }
    return {
      intent: "summary",
      effectId: "withdrawal-summary-table",
      layoutMode: "pip-br",
      sfxHint: "ding",
      params: { heading: "提领方案汇总", plans: rows, highlight: 1 },
    };
  }
  return {
    intent: "summary",
    effectId: "insurance-metrics",
    layoutMode: "full-card",
    sfxHint: "ding",
    params: {
      heading: "提领方式 · 原文编号",
      metrics: entries.map(([code, p]) => (p.payTerm ? "提领方案 · " + p.payTerm : "提领方案") + "=" + code),
    },
  };
}

const numericToken = /[+−-]?\d+(?:[.,]\d+)*[%％]?/g;

function spokenPillars(text: string): Direction | undefined {
  // Match concise 2–4 pillar enumerations in spoken finance/knowledge commentary without inventing words or dropping numbers.
  const verifyNumbers = (heading: string, points: string[]) => {
    const rendered: string[] = [heading, ...points].join(" ").match(numericToken) ?? [];
    const sourceNums: string[] = text.match(numericToken) ?? [];
    return sourceNums.every(n => rendered.includes(n));
  };
  const triple = /(?:不管是?从|在)([^，、；。]{2,10}?)(?:还是|、)([^，、；。]{2,10}?)(?:[，,]?(?:以及|和|、))([^，、；。]{2,12}?)(?:方面|这三个部分|这几个方面|等)/.exec(text);
  if (triple) {
    const points = [triple[1]!, triple[2]!, triple[3]!].map(s => s.replace(/^说/, "").trim());
    const heading = "核心优势要点";
    if (points.every(fits12) && verifyNumbers(heading, points)) {
      return { intent: "list", effectId: "talking-points-rail", layoutMode: "overlay", sfxHint: "whoosh",
        params: { heading, points } };
    }
  }
  const notOnly = /不仅是?([^，。]{2,10})[，,]而且([^，。]{2,10})[，,]还能([^，。]{2,10})/.exec(text);
  if (notOnly) {
    const points = [notOnly[1]!, notOnly[2]!, notOnly[3]!].map(s => s.trim());
    const heading = "核心亮点";
    if (points.every(fits12) && verifyNumbers(heading, points)) {
      return { intent: "list", effectId: "talking-points-rail", layoutMode: "overlay", sfxHint: "whoosh",
        params: { heading, points } };
    }
  }
  return undefined;
}

export function enrich(beat: Beat, pack: DomainPack, plans: Plans, previous?: Beat) {
  const { text } = beat;
  const finance = pack.id === "finance-insurance";
  const raw: Direction[] = [];
  const history = new Set([...plans.plans].flatMap(([code, terms]) => [code, ...Object.values(terms)].flatMap(figureTokens)));
  if (finance) {
    const unsafe = /望而却步|未实现|没实现|未达到|没达到|未曾|未能|未必|未保证|并非|无法|不支持|不能|不是|不适用|不再|取消|不可能|未回本|没有实现|尚未|没能|不代表|不保证|不等于|不回本|不可|并不|没(?:有)?回本|不一定|预计.*回本|未达/.test(text) ||
      hasBound(text);
    if (unsafe) { plans.activeCode = undefined; return []; }
    const summary = /总结|汇总|几种.{0,4}方式|对比/.test(text) && /方式|提领|提取|领取|方案/.test(text) &&
      plans.plans.size >= 2 && !/\d/.test(numericView(text));
    if (summary) raw.push(buildWithdrawalSummary(plans.plans));
    if (!beat.entities.some(e => e.kind === "risk") && !/[?？]/.test(text))
      remember(plans, text);
    else plans.activeCode = undefined;
    const pillars = spokenPillars(text);
    if (pillars) raw.push(pillars);
    raw.push(...financeCondensed(beat, previous));
  }
  const bars = chart(text);
  if (bars) raw.push(bars);
  raw.push(...questionHook(beat));
  if (pack.id === "general-knowledge") raw.push(...generalCondensed(beat));
  if (pack.id === "ai-creator") raw.push(...aiCondensed(beat));
  if (!finance || !/[？?]/.test(text)) raw.push(...pack.select(beat));
  // Keep only validated directions, densest first. The scheduler handles rotation.
  const scored = raw.filter(d => pack.validate(beat, d)).map((direction, order) => ({ direction, order, score: informationGain(beat, direction, finance, history) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order);
  return scored.map(({ direction, score }) => ({ direction, score }));
}
