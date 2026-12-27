import { ASSETS, assetTermRank, searchTerms, type Asset } from "./asset-search";
import type { StoryboardSpec } from "@milkfish/schema";
import type { Scene } from "./asset-taxonomy";
import type { StyleElementId } from "./asset-styles";
import type { Lang } from "./i18n";
import { tCat } from "./messages-catalog";

export const lineExamples = [
  "听起来很香，但背后藏着 3 个隐形坑",
  "对比三家方案，差距超过 40%",
  "只要三步，就能理清思路",
];

// Specific cues outrank incidental numbers, e.g. "three hidden pitfalls".
const rules = [
  {
    intent: "warning", cue: /避雷|踩雷|坑|警告|警示|风险|当心|小心|千万别|陷阱|注意|警惕|\b(catch|traps?|pitfalls?|warn\w*|risks?|beware|watch out|red flags?)\b/,
    prefer: [/高能预警|避坑核对/, /警报条|风险提醒/, /预警红牌|警示三角|避坑/],
    reason: "在语气转折时亮出警示，把容易忽略的细节标出来。",
  },
  {
    intent: "compare", cue: /对比|比较|相比|差距|相差|差了|比.{1,12}[高低贵快慢便宜]|\b(compar\w*|versus|vs|gap|difference|faster|cheaper|more than)\b/,
    prefer: [/多组柱状对比|方案定价对比|性能横向对比|响应速度对比|耗时与成本/, /实测耗时对比|参数对照|差距|前后对照/, /正反对比|红黑榜对比/],
    reason: "把两边的数据并排摆放，用醒目的数字和标记突出差距。",
  },
  {
    intent: "steps", cue: /步骤|拆解|流程|第[一二三\d]|[一二三四五几\d]步|首先|接下来|\b(steps?|first|second|how to|break it down|checklist)\b/,
    prefer: [/步骤逻辑|实操步骤/, /要点编号|生活妙招步骤|流程步骤|步骤快捷键/, /一二三步骤|清单勾选/],
    reason: "按讲解顺序逐项展开，用编号提示观众跟到哪一步。",
  },
  {
    intent: "outro", cue: /关注|点赞|点个赞|订阅|评论|收藏|再见|下期|下集|结尾|转发|三连|\b(subscribe|follow|comment|share|see you|hit like|save this|bookmark|next (?:episode|video))\b/,
    prefer: [/结尾订阅/, /评论区链接|收尾大字|结尾留白/, /实用收藏夹|打卡完成|下指箭头/],
    reason: "结尾留出行动提示，用贴纸指向观众下一步要做的事。",
  },
  {
    intent: "reaction", cue: /吐槽|离谱|笑死|无语|哈哈|崩溃|绝了|太扯|震惊|\b(lol|haha|ridiculous|kidding|seriously|unbelievable|hilarious|wow)\b/,
    prefer: [/弹幕吐槽|对话气泡/, /弹幕刷屏吐槽|综艺吐槽|现场笑声/, /弹幕气泡|吃瓜看戏|惊叹强调/],
    reason: "把吐槽做成弹幕，配合气泡接住语气停顿。",
  },
  {
    intent: "hook", cue: /你知道|想过|开场|揭秘|为什么|有没有|开头|猜猜|\b(did you know|ever wonder\w*|why|imagine|guess|what if)\b/,
    prefer: [/开场爆点|倒计时脉冲开场/, /趣味发问|提问大字|档案揭秘/, /惊叹问号|反转闪电/],
    reason: "用醒目的大字抛出悬念，再用贴纸把视线拉回问题。",
  },
  {
    intent: "quote", cue: /金句|记住|划重点|关键是|核心是|名言|\b(quote|remember|takeaway|keep in mind)\b/,
    prefer: [/金句聚焦|经典金句|名人金句/, /留白引语|金句手写|深度思考引述/, /双笔圈选|划重点红星|聚光方框/],
    reason: "让核心句单独停留一拍，圈出最值得记住的词。",
  },
  {
    intent: "data", cue: /数据|趋势|图表|增长|下降|占比|统计|[0-9%]|\b(data|chart|trend|growth|numbers?|percent|rose|fell|statistics)\b/,
    prefer: [/核心数字滚动|折线拐点|多组柱状|面积图区间/, /计数弹跳|指标参数|实测数字/, /计算器速算|速度表盘|星级实测/],
    reason: "让数据随口播出现，再用数字标记引导观众看重点。",
  },
] as const;

type Intent = typeof rules[number]["intent"];
type Row<D extends Asset["domain"]> = Extract<Asset, { domain: D }>;
type Options = Partial<Pick<StoryboardSpec, "aspectRatio" | "targetTool">> & {
  styleDna?: StyleElementId | "";
  strict?: boolean;
  isLast?: boolean;
};

// Explicit audience calls to action outrank incidental warning/step wording in multi-line scripts.
const strictOutroCta = /点个?收藏|先收藏|收藏(?:起来|备用|一下)?|点赞|点个赞|一键三连|三连|订阅|评论区|下期|下集|关注我|点个?关注|转发给|\b(subscribe|hit like|save this|bookmark|comment below|leave a comment|follow me|follow for|see you|next (?:episode|video))\b/;

const alternatives: Record<Intent, [Scene, RegExp]> = {
  warning: ["alert-evidence", /误区翻面|注意警示|避雷针/],
  compare: ["compare-breakdown", /左右双栏|对比胜出|优劣箭标/],
  steps: ["compare-breakdown", /要点逐条|步骤数字|进度徽章/],
  outro: ["outro-chapter", /片尾一句话|三点总结|片尾订阅|关注引导/],
  reaction: ["emotion-sticker", /弹幕刷屏|吐槽气泡|人物对话/],
  hook: ["hook-3s", /问号弹跳|灵魂提问|灵魂拷问/],
  quote: ["quote-highlight", /居中引语|金句强调|对话引用/],
  data: ["data-finance", /四宫格指标|涨跌双色|时间刻度/],
};

// Keep the original name matches first. Only supplement short pools, once at startup.
function pool<T extends Asset>(rows: T[], intent: Intent, prefer: RegExp) {
  const preferred = rows.filter(row => prefer.test(row.nameZh));
  const [scene, extra] = alternatives[intent];
  const candidates = new Set(preferred);
  for (const test of [(row: T) => extra.test(row.nameZh), (row: T) => row.scenes.includes(scene)]) {
    for (const row of rows) {
      if (candidates.size >= 3) break;
      if (test(row)) candidates.add(row);
    }
  }
  return [...candidates];
}

const effects = ASSETS.filter(row => row.domain === "effects");
const typography = ASSETS.filter(row => row.domain === "typography");
const stickers = ASSETS.filter(row => row.domain === "stickers");
const pools = rules.map(rule => ({
  ...rule,
  effects: pool(effects, rule.intent, rule.prefer[0]),
  typography: pool(typography, rule.intent, rule.prefer[1]),
  stickers: pool(stickers, rule.intent, rule.prefer[2]),
}));
const outroRule = pools.find(rule => rule.intent === "outro")!;
const fallback = pools.find(rule => rule.intent === "quote")!;

export function supportsBoard(row: Row<"effects">, { aspectRatio, targetTool }: Options) {
  return (!aspectRatio || row.item.supportedAspectRatios.includes(aspectRatio)) &&
    (!targetTool || !!row.effect.adapters[targetTool]);
}

export function matchScriptLineCandidates(input: string, lang: Lang, options: Options = {}) {
  const line = input.trim().normalize("NFKC").toLowerCase();
  if (!line) return null;
  // In a script, closing CTAs outrank incidental warning/step wording, and
  // incidental timing ("first 3 seconds") should not displace questions or CTAs.
  const matched =
    options.strict && ((options.isLast && outroRule.cue.test(line)) || strictOutroCta.test(line))
      ? outroRule
      : pools.find(rule => {
          if (options.strict && rule.intent === "steps") {
            return /步骤|拆解|流程|第[一二三\d]步|[一二三四五几\d]\s*步|首先|\b(steps?|how to|break it down)\b|^(first|second|checklist)\b/.test(line);
          }
          return rule.cue.test(line);
        });
  const rule = matched ?? fallback;
  const words = Array.from(line.matchAll(/(?=(\p{Script=Han}{2}))|[a-z]{3,}/gu), m => m[1] ?? m[0]);
  const terms = new Set(searchTerms(words.slice(0, 32).join(" ")).filter(term => !/^(the|and|for|are|you|with|this|that)$/.test(term)));
  function rank<T extends Asset>(rows: T[], prefer: RegExp, library: T[]) {
    const { styleDna } = options;
    const [scene, extra] = alternatives[rule.intent];
    let limit = rows.length;
    if (styleDna) {
      const styled = library.filter(row => row.styleDna === styleDna);
      // Keep rotation inside the lock. Only borrow generic rows if the compatible pool is short.
      const candidates = new Set(styled);
      if (styled.length < 3) {
        for (const row of rows) candidates.add(row);
        for (const row of library) {
          if (candidates.size >= 3) break;
          candidates.add(row);
        }
      }
      limit = Math.max(3, styled.filter(row => prefer.test(row.nameZh)).length);
      rows = [...candidates];
    }
    return rows.map(row => {
      const preferred = prefer.test(row.nameZh);
      let weight = preferred ? 1 : 0;
      if (styleDna) {
        // The 32-term cap keeps lexical scores below each priority tier.
        if (row.styleDna === styleDna) weight += 1000;
        if (preferred) weight += 400;
        else if (row.scenes.includes(scene)) weight += 200;
        if (extra.test(row.nameZh)) weight += 10;
      }
      // Without a lock, secondary candidates retain their original order and zero score.
      if (preferred || styleDna) {
        for (const term of terms) weight += Math.max(0, 5 - assetTermRank(row, term, false));
      }
      return { row, weight };
    }).sort((a, b) => b.weight - a.weight).slice(0, limit).map(entry => entry.row);
  }
  return {
    intent: rule.intent, reason: tCat(rule.reason, lang), matchedByRule: !!matched,
    effects: rank(rule.effects.filter(row => supportsBoard(row, options)), rule.prefer[0],
      options.styleDna ? effects.filter(row => supportsBoard(row, options)) : effects),
    typography: rank(rule.typography, rule.prefer[1], typography),
    stickers: rank(rule.stickers, rule.prefer[2], stickers),
  };
}

export function matchScriptLine(input: string, lang: Lang, options: Options = {}) {
  const match = matchScriptLineCandidates(input, lang, options);
  if (!match) return null;
  const { intent, reason, effects, typography, stickers } = match;
  return { intent, reason, assets: [effects[0]!, typography[0]!, stickers[0]!] };
}
