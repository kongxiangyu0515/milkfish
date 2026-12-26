import { isNumericRange, numericView, signedNumber } from "./numeric-text";
import type { DirectorShot, DirectorStoryboard } from "./types";
import type { V5CommercialPlan } from "./v5-plan";

// Fold only numeric glyphs before matching. Keep the original UTF-16 slices,
// including signs, ranges, digit grouping, units and leading zeroes.
const unit = String.raw`(?:%|‰|[万亿]?(?:美元|美金|港币|港元|人民币|元)|[万亿]|(?:保单)?年[末底初]?|个月|天|岁|倍|期)`;
const endpoint = "第?" + signedNumber + "(?:\\s*" + unit + ")?";
const atomic = new RegExp(endpoint + "(?:\\s*(?:至|到|~|—|–|-)\\s*" + endpoint + ")?", "g");
export function numericFacts(text: string) {
  return Array.from(numericView(text).matchAll(atomic), m =>
    ({ index: m.index!, text: text.slice(m.index, m.index! + m[0].length) }));
}

export const conclusion = /划重点|记住|关键在于|关键|重点|结论|总结|核心|最重要|优势|亮点|特别注意|值得关注/;
const promise = /保\s*[证證障本]|[确確]\s*定|承\s*[诺諾]/;
const denial = /(?:[并並]\s*)?(?:不|未(?![来來])|[没沒]有?|[无無](?![论論])|非(?!常)|零|很?[难難]以?|(?<![0-9０-９.．])[0０](?:[.．][0０]+)?(?![0-9０-９.．])\s*[%％]?)/;
// Only remove recognized denials when checking a candidate. For unfamiliar
// wording, err on the side of suppressing a card, never certify its polarity.
const modifier = /任何|形式|固定|[绝絕][对對]|完全|[作做]出?|提供|[给給]予|能|[会會]|一定|再|百分百|[1１][0０]{2}\s*[%％]|是|代表|[构構]成|予|法|必|承[诺諾]|的|可|[为為]|[对對]|收益|含|具有|意味[着著]|[属屬][于於]|[书書]面|[实實][际際]|[这這]一|[种種]|[类類]|[该該]|[产產]品|[「“」”]/;
export const negatedPromise = new RegExp(
  denial.source + "(?:\\s*(?:" + modifier.source + ")){0,6}\\s*(?:" + promise.source + ")" +
  "|(?:" + promise.source + ")\\s*(?:不了|不到)|保\\s*不了\\s*本"
);
export const possibleDenial = new RegExp(negatedPromise.source + "|" + denial.source + "[^。！？；，、,;!?\\n]{0,24}?(?:" + promise.source + ")");
export const warning = new RegExp(possibleDenial.source + "|[并並]非|不含|未承[诺諾]|未保[证證]|[无無]法|[断斷][单單]|退保|[亏虧][损損]|[损損]失|[风風][险險]|望而却步|免责|警惕|下跌|[负負]收益|不等[于於]|不代表|不一定|不包含|不赔|别被|误区|陷阱|尚未|未能|未实现|不回本|不能|不[构構]成|未必|拒赔|不适用|[并並]不|不是|不建议|不可能");
const projection = /[预預](?:期|[计計]|估)|演示|模[拟擬]|假[设設]|[测測]算|推算|浮[动動]/;
export function isRiskOrNegative(text: string) {
  return warning.test(text) || numericFacts(text).some(v => /^(?:第)?[-−负]|(?:至|到|~|—|–|-)\s*[-−负]/.test(numericView(v.text)));
}
// Keep positive ranges neutral. Both ranges and illustrative figures must
// suppress celebratory motion, even though they aren't losses.
export function requiresCalm(text: string) {
  return isRiskOrNegative(text) || projection.test(text) ||
    numericFacts(text).some(f => isNumericRange(f.text) || /\d.*(?:至|到|~|—|–|-)/.test(numericView(f.text)));
}

// A single intact denial cannot license an unrelated affirmative claim.
const denials = new RegExp(negatedPromise.source, "g");
export function hasDetachedPromise(source: string, value: string) {
  return promise.test(value) && isRiskOrNegative(source) && promise.test(value.replace(denials, " "));
}

// Chart series also contain objects with independently rendered labels.
function unsafeField(source: string, field: unknown): boolean {
  if (typeof field === "string") return hasDetachedPromise(source, field);
  return !!field && typeof field === "object" && Object.values(field).some(v => unsafeField(source, v));
}

export function validRows(shot: DirectorShot): string[] {
  const rows = shot.params.plans ?? shot.params.metrics ?? shot.params.rows;
  if (!Array.isArray(rows)) return [];
  return rows.filter((row): row is string => typeof row === "string" &&
    row.split("=").slice(1).some(cell => !/^[—–\s-]*$/.test(cell)));
}

// Summary tables may recall earlier explicit facts. Never accept a suffix of
// a signed amount, the second endpoint of a range, or a fact from a future cue.
export function verifiedTokens(board: DirectorStoryboard, shot: DirectorShot) {
  const { start, end } = shot.sourceSpan;
  if (start < 0 || end > board.transcript.source.length || board.transcript.source.slice(start, end) !== shot.text)
    throw Error("Invalid V5 sourceSpan " + shot.beatId);
  const tokens = numericFacts(shot.text).map(f => f.text);
  if (shot.effectId === "withdrawal-summary-table" || (shot.intent === "summary" && shot.effectId === "insurance-metrics")) {
    const prior = board.transcript.sentences.filter(s => s.sourceSpan.end <= end)
      .flatMap(s => numericFacts(s.text).map(f => f.text));
    for (const row of validRows(shot)) {
      for (const fact of numericFacts(row)) {
        if (!prior.includes(fact.text)) throw Error("Unverified summary token " + fact.text);
        if (!tokens.includes(fact.text)) tokens.push(fact.text);
      }
    }
  }
  return tokens;
}
export const riskNote = "风险提示，具体以合同条款为准";
export const defaultNote = (domain: string) => domain === "finance-insurance" ? "仅供参考，具体以合同条款为准" : "";
export const evidenceTitle = "原文摘录";
export const topics = [
  [/回本/, "回本分析"], [/现价|现金价值/, "现金价值"], [/对比|比较|相比|反观|汇总/, "方案对比"],
  [/提领|提取|领取/, "提领方式"], [/风险|断单|亏损|保证/, "风险提示"],
  [/条款|合同|原文/, "条款解读"], [/总结|最后|结论/, "要点回顾"],
  [/演示|收益|分红|利率/, "收益口径"], [/流程|步骤|操作/, "操作步骤"],
] as const;
export const neutralLabels = ["开场", "重点解读", "要点回顾", "要点梳理"];

// Source containment alone would incorrectly accept 保证收益 inside 非保证收益.
export function safeFragment(source: string, value: string) {
  if (!value || hasDetachedPromise(source, value)) return false;
  const tokens = numericFacts(source);
  for (let i = source.indexOf(value); i >= 0; i = source.indexOf(value, i + 1)) {
    const end = i + value.length;
    if (tokens.some(f => f.index < end && f.index + f.text.length > i &&
      (f.index < i || f.index + f.text.length > end))) continue;
    if (isRiskOrNegative(source) && /稳赚|胜出|赢家/.test(value) && !warning.test(value)) continue;
    return true;
  }
  return false;
}
function checkFragment(source: string, value: string) {
  if (!safeFragment(source, value)) throw Error("Unverified V5 fragment " + value);
}

export function auditV5FinancialFacts(board: DirectorStoryboard, plan: V5CommercialPlan = board.v5Plan!) {
  if (!plan || plan.defaultComplianceText !== defaultNote(board.domainPack)) throw Error("Invalid V5 compliance");
  for (const chapter of plan.chapters) {
    if (!neutralLabels.includes(chapter.label) && !topics.some(([re, label]) => label === chapter.label && re.test(board.transcript.source)))
      throw Error("Invalid chapter label");
  }
  const shots = board.shots.filter(s => s.effectId !== "passthrough");
  if (Object.keys(plan.shotDirectives).length !== shots.length) throw Error("Unexpected V5 directive");
  for (const shot of shots) {
    const d = plan.shotDirectives["beat-" + shot.beatId];
    if (unsafeField(shot.text, shot.params)) throw Error("Unsafe V5 promise");
    if (!d || d.shotId !== 'beat-' + shot.beatId || d.beatId !== shot.beatId || JSON.stringify(d.verifiedNumericTokens) !== JSON.stringify(verifiedTokens(board, shot)))
      throw Error("Invalid V5 numeric tokens " + shot.beatId);
    if (d.allowStamp !== (d.motifKind === 'kpi-stamp') || d.isRiskOrNegative !== isRiskOrNegative(shot.text) ||
        (requiresCalm(shot.text) && (d.allowStamp || d.rhythmTier !== "calm-risk")) ||
        (d.complianceNote !== undefined && d.complianceNote !== riskNote)) throw Error("Unsafe V5 emphasis");
    const check = (s: string) => checkFragment(shot.text, s);
    d.highlightAnchors?.forEach(a => check(a.word));
    d.keywordStickers?.forEach(k => check(k.text));
    d.tableFocusSteps?.forEach(step => { if (step.loupeLabel !== undefined) check(step.loupeLabel); });
    const card = d.evidenceCard;
    if (card) {
      if (card.windowTitle !== evidenceTitle || card.sourceTag !== (d.isRiskOrNegative ? "风险提示" : "原文口径"))
        throw Error("Unverified evidence title");
      card.excerptLines.forEach(check);
      if (card.loupeWord !== undefined) {
        check(card.loupeWord);
        if (!card.excerptLines.some(line => line.includes(card.loupeWord!))) throw Error("Invalid loupe");
      }
    }
  }
  if (plan.captionAnnotations.length !== board.transcript.sentences.length) throw Error("Invalid V5 captions");
  plan.captionAnnotations.forEach((a, i) => {
    const s = board.transcript.sentences[i]!;
    if (board.transcript.source.slice(s.sourceSpan.start, s.sourceSpan.end) !== s.text) throw Error("Invalid caption source");
    for (const h of a.highlights) checkFragment(s.text, h.text);
    if (a.burstWord) {
      checkFragment(s.text, a.burstWord.text);
      if (conclusion.exec(s.text)?.[0] !== a.burstWord.text) throw Error("Unverified burst");
    }
    if ((requiresCalm(s.text) && a.burstWord) ||
        (isRiskOrNegative(s.text) && a.highlights.some(h => h.tier !== "alert"))) throw Error("Unsafe caption");
  });
  return true;
}
