import type { Beat, Direction, DomainPack, Entity, Intent, Sfx } from "./types";

export function matches(text: string, offset: number, kind: string, pattern: RegExp): Entity[] {
  return Array.from(text.matchAll(pattern), match => {
    const start = offset + match.index!;
    return { kind, raw: match[0], sourceSpan: { start, end: start + match[0].length } };
  });
}
export function byPosition(a: Entity, b: Entity) { return a.sourceSpan.start - b.sourceSpan.start; }

export function callout(beat: Beat, label: string, intent: Intent, sfxHint: Sfx | null): Direction {
  return { intent, effectId: "keyword-callout", layoutMode: "overlay", sfxHint,
    params: { leadText: label, keyword: beat.text, annotation: "原文", badgeText: label, markerSkew: -8 } };
}
export function hook(beat: Beat): Direction {
  return { intent: "impact", effectId: "hook-title-card", layoutMode: "overlay", sfxHint: "impact-boom",
    params: { headline: beat.text, kicker: "开场", subheadline: "", align: "center", showGuides: false } };
}
export function passthrough(): Direction {
  return { intent: "none", effectId: "passthrough", layoutMode: "overlay", sfxHint: null, params: {} };
}

const limits: Record<string, [number, number]> = {
  "host-evidence-dock": [1400, 9000], "bar-compare-chart": [1600, 14000],
  "hook-title-card": [1200, 4000], "keyword-callout": [1100, 9000],
  "insurance-metrics": [2000, 30000], "analogy-columns": [2000, 30000],
  "step-flow-cards": [1800, 15000], "quote-spotlight-card": [1600, 14000],
  "payback-milestones": [2000, 30000], "guaranteed-split-bar": [2000, 30000],
  "withdrawal-summary-table": [2000, 30000], "model-benchmark-card": [2000, 30000],
  "workflow-pipeline-card": [2000, 30000], "talking-points-rail": [2000, 30000],
};
export function effectWindow(effectId: string) {
  return Object.hasOwn(limits, effectId) ? limits[effectId]! : [1, Infinity] as const;
}
const fits12 = (value: string) => !!value.trim() && !/[\r\n=]/.test(value) && Array.from(value.trim()).length <= 12;

export function list(text: string, heading: string, sfxHint: Sfx | null): Direction | undefined {
  const steps = text.split(/[，、；。！？]|,(?!\d)/u).map(s => s.trim()).filter(Boolean);
  if (steps.length >= 3 && steps.length <= 4)
    return { intent: "list", effectId: "step-flow-cards", layoutMode: "full-card", sfxHint,
      params: { heading, steps, highlightActiveStep: true } };
}
export function workflowPipeline(text: string, heading: string, sfxHint: Sfx | null): Direction | undefined {
  const body = text.replace(/^[^：:]{1,12}[：:]/u, "").trim();
  const steps = body.split(/[，、；。！？]|,(?!\d)|(?:->|→|然后|接着|最后)/u).map(s => s.trim()).filter(Boolean);
  if (steps.length >= 3 && steps.length <= 5 && steps.every(fits12) && Array.from(heading).length <= 24)
    return { intent: "list", effectId: "workflow-pipeline-card", layoutMode: "pip-br", sfxHint,
      params: { heading, steps } };
}
export function talkingPoints(text: string, heading: string, sfxHint: Sfx | null): Direction | undefined {
  const body = text.replace(/^[^：:]{1,12}[：:]/u, "").trim();
  const points = body.split(/[，、；。！？]|,(?!\d)/u).map(s => s.trim()).filter(Boolean);
  if (points.length >= 2 && points.length <= 4 && points.every(fits12) && Array.from(heading).length <= 24)
    return { intent: "list", effectId: "talking-points-rail", layoutMode: "overlay", sfxHint,
      params: { heading, points } };
}
export function quote(beat: Beat, label: string): Direction {
  return { intent: "quote", effectId: "quote-spotlight-card", layoutMode: "pip-bl", sfxHint: null,
    params: { quote: beat.text, author: "讲述者", sourceLabel: label, accentBar: true } };
}
// Each slot has a fixed meaning in both renderers. Consume the entire statement:
// substring matches lose qualifiers, and matching a bag of numbers permits swaps.
export function splitShares(text: string): string[] | undefined {
  const clauses = text.trim().replace(/^收益结构(?:里|中)?[，,：:]\s*/u, "").replace(/[。.]$/, "").split(/[，,、；;]/u);
  if (clauses.length !== 3) return;
  const slots = new Map<string, string>();
  for (const clause of clauses) {
    const match = /^(保证(?:收益|部分|回报)?|归原红利|复归红利|终期红利)\s*(?:占比?|为|是|[:：])?\s*(\d{1,3}(?:\.\d{1,2})?)\s*[%％]$/u.exec(clause.trim());
    if (!match) return;
    const label = match[1]!;
    const key = label.startsWith("保证") ? "保证" : label === "终期红利" ? "终期" : "归原";
    if (slots.has(key)) return;
    slots.set(key, match[2]!);
  }
  const shares = ["保证", "归原", "终期"].map(key => slots.get(key)!);
  if (shares.reduce((sum, s) => sum + Math.round(Number(s) * 100), 0) === 10000) return shares;
}

function sameRows(actual: unknown, expected: unknown) {
  return Array.isArray(actual) && Array.isArray(expected) && actual.length === expected.length &&
    expected.every((row, i) => row === actual[i]);
}

export function medicalRows(text: string) {
  const pair = /^(?:先找合同里的)?等待期(\d+天)[，,、](?:再看)?免赔额(\d+(?:万)?元)[。]?$/.exec(text);
  return pair && ["等待期=" + pair[1], "免赔额=" + pair[2]];
}

export function containsFacts(beat: Beat, candidate: Direction) {
  if (candidate.effectId === "bar-compare-chart") {
    const { series, unit } = candidate.params;
    if (!Array.isArray(series) || typeof unit !== "string") return false;
    const rows = series.map(row => row.label + ":" + row.value + unit);
    return beat.text.replace(/[。！]$/, "").split(/[，、；]/).map(s => s.trim().replace(/[：=]/, ":")).join("|") === rows.join("|");
  }
  if (candidate.effectId === "guaranteed-split-bar")
    return !beat.entities.some(e => e.kind === "risk") && sameRows(candidate.params.shares, splitShares(beat.text));
  if (candidate.effectId === "model-benchmark-card") {
    const parsed = modelBenchmark(beat, null)?.params;
    return !!parsed && parsed.winner === candidate.params.winner && sameRows(candidate.params.models, parsed.models);
  }
  // This narrow grammar permits only the two explicit medical terms, no disclaimer.
  if (candidate.effectId === "insurance-metrics") {
    const rows = medicalRows(beat.text);
    if (rows) return sameRows(candidate.params.metrics, rows);
  }
  // Compare rendered strings, not keys or JSON escape sequences.
  const fields = Object.values(candidate.params).flat().filter((v): v is string => typeof v === "string");
  return beat.entities.every(e => fields.some(text => text.includes(e.raw)));
}

// Only accept rows whose complete units and conclusion fit the fixed card.
// A metric lead, recommendation or implicit first row is not an overall win.
const modelValue = String.raw`(\d{1,9}(?:\.\d{1,2})?)\s*`;
const modelRow = new RegExp([
  String.raw`^([A-Za-z0-9\u4e00-\u9fa5][A-Za-z0-9\u4e00-\u9fa5._\- ]{0,11}?)`,
  String.raw`(?:速度|吞吐)[为是：:]?\s*${modelValue}(?:tokens?|tok)\/s`,
  String.raw`(?:价格|成本|定价)[为是：:]?\s*${modelValue}元\s*(?:\/|每)\s*百万\s*tokens?`,
  String.raw`准确率[为是：:]?\s*${modelValue}[%％]\s*(?:[，,]?\s*((?:综合|最终|实测)?胜出))?$`,
].join(String.raw`\s*[，,]?\s*`), "iu");

function modelBenchmark(beat: Beat, sfxHint: Sfx | null): Direction | undefined {
  const segments = beat.text.trim().replace(/^(?:实测)?(?:两款|三款|四款)?模型(?:对比)?[：:]/u, "").replace(/[。.]$/, "")
    .split(/[；;\n]|[，,](?=\s*[A-Za-z0-9\u4e00-\u9fa5._\- ]{1,12}(?:速度|吞吐))/u);
  if (segments.length < 2 || segments.length > 4) return;
  const models: string[] = [];
  const names = new Set<string>();
  let winner: number | undefined;
  for (const seg of segments) {
    const row = modelRow.exec(seg.trim());
    if (!row || Number(row[4]) > 100) return;
    const name = row[1]!.trim();
    if (names.has(name.toLowerCase())) return;
    names.add(name.toLowerCase());
    models.push([name, row[2], row[3], row[4]].join("="));
    if (row[5]) {
      if (winner) return;
      winner = models.length;
    }
  }
  if (!winner) return;
  const heading = beat.text.startsWith("实测") ? "模型实测对比" : "模型指标对比";
  return { intent: "compare", effectId: "model-benchmark-card", layoutMode: "pip-br", sfxHint,
    params: { heading, models, winner } };
}

export const aiCreator: DomainPack = {
  id: "ai-creator", nameZh: "AI 自媒体与科技测评", paletteId: "tech-obsidian", defaultSfx: "pop", minSpacingMs: 5000,
  extract(text, offset) {
    return [
      ...matches(text, offset, "model", /(?:GPT|Claude|Gemini|DeepSeek|Qwen|Llama|Kimi|通义千问|豆包|文心一言)(?:[- ]?(?:R|V|o)?\d+(?:\.\d+)*[a-z]?)?(?:[- ]?(?:Pro|Flash|Sonnet|Opus|Max))?/gi),
      ...matches(text, offset, "benchmark", /[¥￥$]?[+\-−]?\d+(?:\.\d+)?\s*(?:tokens?\/s|tok\/s|字\/秒|倍|分|毫秒|秒|ms|s|美元|元|%|％|GB|MB)|[¥￥$]\d+(?:\.\d+)?/gi),
      ...matches(text, offset, "tool", /VS Code|Cursor|Python|JavaScript|代码|插件|终端|命令行|API|工具/gi),
      ...matches(text, offset, "demo", /演示|实测|录屏|点击|打开|运行/g),
      ...matches(text, offset, "step", /第[一二三四五12345]步|首先|然后|接着|最后/g),
    ].sort(byPosition);
  },
  select(beat) {
    const has = (kind: string) => beat.entities.some(e => e.kind === kind);
    if (has("step") || /流程|管线|工作流|步骤|依次/.test(beat.text)) {
      const pipeline = workflowPipeline(beat.text, /工作流|管线/.test(beat.text) ? "工作流步骤" : "操作步骤", this.defaultSfx);
      if (pipeline) return [pipeline, ...(list(beat.text, "操作步骤", this.defaultSfx) ? [list(beat.text, "操作步骤", this.defaultSfx)!] : [])];
      const flow = list(beat.text, "操作步骤", this.defaultSfx);
      if (flow) return [flow];
    }
    const bench = modelBenchmark(beat, this.defaultSfx);
    if (bench) return [bench, { ...callout(beat, "参数对比", "compare", this.defaultSfx), layoutMode: "split" }];
    if (/跑分|速度|价格|对比|相比|更快|更慢|vs|比.{1,12}快/i.test(beat.text) || has("benchmark"))
      return [{ ...callout(beat, "参数对比", "compare", this.defaultSfx), layoutMode: "split" }];
    if (has("demo")) return [{ ...callout(beat, "演示", "focus", null), layoutMode: "pip-br" }];
    if (has("model") || has("tool")) return [callout(beat, "工具", "explain", this.defaultSfx)];
    return [];
  },
  validate: containsFacts,
};

export const generalKnowledge: DomainPack = {
  id: "general-knowledge", nameZh: "通用知识与商业科普", paletteId: "editorial-cream", defaultSfx: "ding", minSpacingMs: 5000,
  extract(text, offset) {
    return [
      ...matches(text, offset, "timeline", /\d{4}年|起初|后来|如今|当年|随后/g),
      ...matches(text, offset, "point", /第[一二三四1234]|首先|其次|最后/g),
      ...matches(text, offset, "reason", /因为|所以|因此|导致|原因|相比|反之|相反|对比/g),
      ...matches(text, offset, "summary", /总之|总结|记住|归根结底|一句话/g),
      ...matches(text, offset, "value", /[+\-−]?\d+(?:\.\d+)?[%％]?/g),
    ].sort(byPosition);
  },
  select(beat) {
    const has = (kind: string) => beat.entities.some(e => e.kind === kind);
    if (has("summary")) return [callout(beat, "总结", "summary", this.defaultSfx)];
    if (has("timeline")) {
      return [list(beat.text, "时间线", this.defaultSfx) ?? callout(beat, "时间线", "explain", this.defaultSfx)];
    }
    if (has("point") || /要点|核心|关键|三点|三个|两个/.test(beat.text)) {
      const rail = talkingPoints(beat.text, "核心要点", this.defaultSfx);
      if (rail) return [rail, ...(list(beat.text, "要点", this.defaultSfx) ? [list(beat.text, "要点", this.defaultSfx)!] : [])];
      return [list(beat.text, "要点", this.defaultSfx) ?? callout(beat, "要点", "explain", this.defaultSfx)];
    }
    if (has("reason")) return [callout(beat, "逻辑拆解", /相比|对比|相反/.test(beat.text) ? "compare" : "explain", null)];
    if (/[“「]|金句|有句话/.test(beat.text)) return [quote(beat, "引言")];
    return [];
  },
  validate: containsFacts,
};
