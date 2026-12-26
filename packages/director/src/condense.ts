import { isVerbatimCopy } from "./information-gain";
import { hasBound, numericView } from "./numeric-text";
import type { Beat, Direction } from "./types";

/**
 * V2.4 information-dense card builders.
 *
 * Every row / keyword is either a verbatim figure from the transcript or a
 * neutral template label. Nothing is paraphrased into a new claim, no unit is
 * changed, and a bare year is never promoted to a headline on its own.
 */

const YEARS = String.raw`(?:\d{1,2}|[一二两三四五六七八九十]{1,3})年交`;
const MONEY = String.raw`\d+(?:\.\d+)?[万亿]?(?:美元|美金|港币|港元|人民币|元)`;

/** Light 2–4 character anchor for a spoken figure that deserves no full card. */
function kpi(leadText: string, keyword: string, annotation: string, badgeText = "要点"): Direction {
  return { effectId: "keyword-callout", intent: "evidence", layoutMode: "overlay", sfxHint: "ding",
    params: { leadText, keyword, annotation, badgeText, markerSkew: -8 } };
}

/** High-density finance candidates, strongest first. */
export function financeCondensed(beat: Beat, previous?: Beat): Direction[] {
  const text = beat.text;
  const out: Direction[] = [];
  if (/[？?]/.test(text) || hasBound(text) || beat.entities.some(e => e.kind === "risk")) return out;
  const facts = beat.entities.filter(entity => entity.kind === "quantity");
  const quantities = facts.map(entity => entity.raw);
  const single = facts.length === 1 ? facts[0]!.raw : undefined;
  // Bind a single KPI to its own clause, using the entity position even if the
  // same digits occur elsewhere as a plan ID or part of a product name.
  const prefix = single ? text.slice(0, facts[0]!.sourceSpan.start - beat.sourceSpan.start)
    .split(/[，,、；;。！？!?\n]/).at(-1)!.trim() : "";

  // Cold-open positioning: "6.5% 时代非常强的一款产品".
  const era = /(\d+(?:\.\d+)?[%％])\s*时代/.exec(text)?.[1];
  const product = /[\u4e00-\u9fa5]{2,4}\d{1,2}(?![\d.%％年月日万亿])/u.exec(text)?.[0];
  if (era && /强产品|非常强|很强|没有对手|顶级/.test(text)) {
    out.push({ effectId: "hook-title-card", intent: "impact", layoutMode: "overlay", sfxHint: "impact-boom",
      params: { kicker: "产品观察", headline: era + "时代", subheadline: product ?? "", align: "center", showGuides: false } });
  }

  // Plan code statement: "两年交可以实现 225 提领".
  const plan = new RegExp("(" + YEARS + ")(?:可以)?(?:实现|做到|采用)?(\\d{3})(?:提领|提取|领取)").exec(text);
  if (plan) out.push(kpi(plan[1]!, plan[2] + "提领", "提领方案"));

  // Spoken explanation of a plan code: "555 提领，就是五年交，从第五年开始…".
  const explained = new RegExp("(\\d{3})(?:提领|提取)啊?[，,]?(?:就是|是)((?:\\d{1,2}|[一二两三四五六七八九十]{1,3})年交)[，,]?从(第.{1,3}年)(?:开始)?").exec(text);
  if (explained) {
    const rows = ["提领方案=" + explained[1], "缴费期=" + explained[2], "起领时间=" + explained[3]];
    const rate = /每年领取总保费的(\d+(?:\.\d+)?[%％])/.exec(text)?.[1];
    if (rate) rows.push("年领总保费比例=" + rate);
    out.push({ effectId: "insurance-metrics", intent: "overview", layoutMode: "pip-br", sfxHint: "ding",
      params: { heading: "提领安排", metrics: rows } });
    // Compact twin: keeps the same facts in a lighter shape for rotation fallback.
    out.push(kpi(explained[2]!, explained[1]! + "方案", explained[3]! + "起" + (rate ? " · 年领总保费" + rate : "")));
  }

  const premium = /(?:我以|以)(\d+年交)[、，,]每年(\d+(?:\.\d+)?万)[、，,]总保费(\d+(?:\.\d+)?万)/.exec(text);
  if (premium) out.push({ effectId: "insurance-metrics", intent: "overview", layoutMode: "pip-br", sfxHint: "ding",
    params: { heading: "缴费示例", metrics: ["缴费期=" + premium[1], "每年缴费=" + premium[2], "总保费=" + premium[3]] } });

  // Annual withdrawal schedule with its amount.
  const annual = new RegExp("从(第.{1,3}年)开始[，,]?(?:年年|每年)(?:都)?可以(?:提取|领取)(总保费的?)?" +
    "(\\d+(?:\\.\\d+)?[%％])[，,]?也就是(" + MONEY + ")(到终身)?").exec(text);
  if (annual) {
    out.push({ effectId: "insurance-metrics", intent: "overview", layoutMode: "pip-br", sfxHint: "ding",
      params: { heading: "提领安排", metrics: [
        "起领时间=" + annual[1],
        (annual[2] ? "年领总保费比例=" : "年提取比例=") + annual[3],
        "年领金额=" + annual[4],
        ...(annual[5] ? ["领取期限=终身"] : []),
      ] } });

  }

  // Non-guaranteed share of reversionary bonus (may inherit context).
  if (single && /[%％]$/.test(single) && /非保证(?:的?部分)?(?:的)?(?:占比?)?(?:为|是|高达)?$/.test(prefix)) {
    const subject = /归原红利(?:的?部分)?[，,]?(?:在|占)非保证/.test(text) ||
      (previous && beat.startMs - previous.endMs < 1500 && /归原红利(?:的部分)?[，,]$/.test(previous.text));
    if (subject) out.push(kpi("归原红利", single, "占非保证部分"));
  }

  // Illustrated premium assumption.
  if (single && /假设/.test(text) && /总保费(?:为|是)?$/.test(prefix)) {
    out.push(kpi("假设 · 总保费", single, new RegExp(YEARS).exec(text)?.[0] ?? "示例"));
  }

  // Market baseline / scarcity around the guaranteed rate.
  if (single && !/非保证/.test(text) && /大多数.*保证收益(?:都)?(?:是在|为|是|在)?$/.test(prefix))
    out.push(kpi("市场多数产品", "保证收益 " + single, "市场观察"));
  if (single && !/非保证/.test(text) && text.includes(single + "保证收益") && /屈指可数/.test(text))
    out.push(kpi("市场稀缺", "保证收益 " + single, "稀缺水平"));

  // Guaranteed payback speed.
  if (single && /年$/.test(single) && !/非保证/.test(text) && /保证回本期/.test(text) && /最快$/.test(prefix)) {
    out.push(kpi("保证回本期", "最快 " + single, "回本时间"));
  }

  // Peer multiple.
  const multiple = /(\d+(?:\.\d+)?到\d+(?:\.\d+)?倍)/.exec(text)?.[1];
  if (multiple && /同行|同类产品/.test(text)) out.push(kpi("对比同行", multiple, "同类产品"));

  // Remaining cash value at a spoken year.
  const remaining = /剩余的?(现金价值|价值)(?:更是)?(?:为|是|有|达到|达到了夸张的)?$/.exec(prefix);
  if (single && !/年$/.test(single) && remaining)
    out.push(kpi("剩余" + remaining[1], single, remaining[1] === "现金价值" ? "现金价值" : "价值指标"));
  if (quantities.length === 2 && /剩余|现金价值/.test(text) && !/回本/.test(text)) {
    const year = /(第?\d{1,3}年末?)/.exec(text)?.[1];
    const money = quantities.find(raw => !/年$/.test(raw));
    if (year && money && /剩余(?:的)?现金价值/.test(text) && !/万的美元/.test(text) && /元|美金|港币|人民币/.test(money)) {
      out.push({ effectId: "insurance-metrics", intent: "overview", layoutMode: "pip-br", sfxHint: "ding",
        params: { heading: "保单年度价值", metrics: ["保单年度=" + year, "剩余现金价值=" + money] } });
    }
  }

  // Insurer longevity: two spoken year counts.
  const founded = /(?:成立|创立)(\d{2,3})多年/.exec(text)?.[1];
  const operating = /(?:在港|香港)(?:经营|运营)(\d{2,3})多年/.exec(text)?.[1];
  if (founded && operating) {
    out.push({ effectId: "insurance-metrics", intent: "overview", layoutMode: "pip-br", sfxHint: "ding",
      params: { heading: "保司背景", metrics: ["成立年数=" + founded + "多年", "在港经营=" + operating + "多年"] } });
  }

  // Three benefit modules spoken as an enumeration.
  const modules = /(保证部分|保证收益|保证回报)[、，和及]?\s*(复归红利|归原红利)[、，和及]?\s*(终期红利)[，,\s]*这三个部分/.exec(text);
  if (modules) {
    out.push({ effectId: "talking-points-rail", intent: "list", layoutMode: "overlay", sfxHint: "whoosh",
      params: { heading: (product ? product + " · " : "") + "三大收益模块", points: [modules[1]!, modules[2]!, modules[3]!] } });
  }

  // Two parallel dividend mechanics ("既有…又有…").
  const compare = /既(?:有|是)(.{2,10}?)的(.{2,10}?)[，,]?又(?:有|是)(.{2,10}?)的(.{2,10}?)(?:[，。]|$)/.exec(text);
  if (compare && /分红/.test(text)) {
    const points = [compare[1]! + "：" + compare[2]!, compare[3]! + "：" + compare[4]!];
    if (points.every(point => Array.from(point).length <= 14)) {
      out.push({ effectId: "talking-points-rail", intent: "compare", layoutMode: "overlay", sfxHint: "whoosh",
        params: { heading: "分红机制对比", points } });
    }
  }

  // Remaining cash-value / guarantee share of the policy.
  if (!out.some(direction => direction.effectId === "keyword-callout")) {
    const share = /(?:将近|接近|大约)?(?:三分之一|一半)/.exec(text)?.[0];
    if (share && /收益是被保证锁定/.test(text)) out.push(kpi("保证锁定", share, "收益占比"));
  }

  // Only an immediately governing label is safe. An earlier noun in this
  // sentence, even in the same clause, may describe a different metric.
  const label = /((?:非保证|保证|预期|预计|演示)?(?:年化收益率|收益率|收益提高|收益)|年缴保费|总保费|保费|现金价值|回本期|年利率|利率|分红率|价值)\s*(?:为|是|达到了?|达|：|:|=|了)?$/.exec(prefix)?.[1];
  if (single && label && !/[年岁]$/.test(single) && !/将近|大约|接近|不足|超过|不低于|最多|至少|约|不到/.test(prefix) &&
    !out.some(direction => direction.effectId === "keyword-callout")) {
    out.push(kpi(label, single, "指标"));
  }

  // A spoken plan code anchor, when nothing richer was built.
  const codes = [...new Set(Array.from(numericView(text).matchAll(/(?<![\d.,+负−-])\d{3}(?![\d.%年月万亿元])/g),
    m => text.slice(m.index, m.index + 3)))];
  if (!out.length && codes.length >= 2 && /提领|提取|领取|方案/.test(text)) {
    out.push({ effectId: "insurance-metrics", intent: "summary", layoutMode: "pip-br", sfxHint: "ding",
      params: { heading: (product ? product + " · " : "") + "提领方案汇总", metrics: codes.slice(0, 4).map(code => "方案编号=" + code) } });
  } else if (!out.length && codes.length === 1 && /提领|提取|领取/.test(text)) {
    out.push(kpi("提领方案", codes[0]!, "原文提及", "锚点"));
  }

  return out.filter(direction => Object.values(direction.params)
    .filter((value): value is string => typeof value === "string")
    .every(value => !/[\r\n]/.test(value) && Array.from(value.trim()).length <= 32));
}

/** Cold-open question card: condensed question phrase, never the spoken sentence. */
export function questionHook(beat: Beat): Direction[] {
  if (beat.startMs >= 8000 || !/港险|分红|回本|保费|报销|全报|模型|代码|收益/.test(beat.text)) return [];
  const text = beat.text.trim();
  const stop = text.search(/[？?]/);
  if (stop < 2) return [];
  const clause = text.slice(0, stop);
  if (Array.from(clause).length > 24) return [];
  let head = clause
    .replace(/^(?:那|那么|好|所以|其实|现在|咱们|那咱们|大家|今天|我们|我)/u, "")
    .replace(/真的|到底|究竟|其实/g, "")
    .replace(/就等于|等于/g, "＝");
  if (/写代码.*模型.*快/.test(clause)) head = "代码模型速度";
  if (Array.from(head).length > 7) {
    // Condense to the question itself: drop a subject lead-in or a generic verb.
    const question = head.search(/哪|怎么|为什么|如何|多少|什么|能不能|会不会|是不是|有没有|谁|几|能|要/u);
    if (question > 0) head = head.slice(question);
    else {
      const particle = head.indexOf("的");
      if (particle > 0 && particle < head.length - 2) head = head.slice(particle + 1);
    }
  }
  head = head.trim();
  if (Array.from(head).length < 2 || Array.from(head).length > 14) return [];
  if (isVerbatimCopy(head, text)) return [];
  return [{ effectId: "hook-title-card", intent: "impact", layoutMode: "overlay", sfxHint: "impact-boom",
    params: { kicker: "开场", headline: head + "？", subheadline: "", align: "center", showGuides: false } }];
}

/** Condensed candidates for the general-knowledge pack. */
export function generalCondensed(beat: Beat): Direction[] {
  const text = beat.text;
  const out: Direction[] = [];
  const causal = /因为(.{2,14}?)[，,]?(?:所以|因此|于是)(.{2,14}?)[。！!]?$/.exec(text);
  if (causal) {
    out.push({ effectId: "keyword-callout", intent: "explain", layoutMode: "overlay", sfxHint: null,
      params: { leadText: "因为", keyword: causal[1], annotation: "所以 · " + causal[2],
        badgeText: "因果", markerSkew: -8 } });
  }
  return out;
}

/** Condensed candidates for the AI / tech-review pack. */
export function aiCondensed(beat: Beat): Direction[] {
  const names = beat.entities.filter(entity => entity.kind === "model").map(entity => entity.raw);
  const numbers = beat.entities.filter(entity => entity.kind === "benchmark").map(entity => entity.raw);
  const extras = beat.entities.filter(entity => entity.kind !== "model" && entity.kind !== "benchmark" &&
    entity.kind !== "step" && entity.kind !== "risk").map(entity => entity.raw);
  const out: Direction[] = [];
  if (!numbers.length) {
    // No figures: a spoken tool / model name still earns a light anchor, never a paragraph.
    const tools = beat.entities.filter(entity => entity.kind === "tool" && /[A-Za-z]/.test(entity.raw))
      .map(entity => entity.raw).filter(raw => /^[A-Za-z][A-Za-z0-9 .+#-]*$/.test(raw));
    if (!tools.length) return out;
    const extrasText = [...new Set([...extras, ...beat.entities.filter(e => e.kind === "tool").map(e => e.raw)])]
      .filter(raw => raw !== tools[0] && !raw.includes(tools[0]!));
    const annotation = extrasText.slice(0, 3).join(" · ") || "工具演示";
    out.push({ effectId: "keyword-callout", intent: "focus", layoutMode: "overlay",
      sfxHint: beat.text.includes("演示") ? null : "pop",
      params: { leadText: beat.text.includes("演示") ? "演示" : "工具", keyword: tools[0]!, annotation,
        badgeText: "锚点", markerSkew: -8 } });
    return out;
  }
  const comparison = names.length >= 2 && numbers.length > 0;
  const keyword = comparison ? names.slice(0, 2).join(" vs ") : names[0] ?? numbers[0]!;
  const detail = comparison ? numbers : [...numbers.slice(names.length ? 0 : 1), ...extras];
  const annotation = detail.length ? detail.slice(0, 3).join(" · ") : "参数对比";
  const intent = comparison || numbers.length >= 2 ? "compare" : "evidence";
  out.push({ effectId: "keyword-callout", intent, layoutMode: comparison ? "split" : "overlay",
    sfxHint: beat.text.includes("演示") ? null : "pop",
    params: { leadText: comparison ? "参数对比" : beat.text.includes("演示") ? "演示" : "工具",
      keyword, annotation, badgeText: "要点", markerSkew: -8 } });
  return out;
}
