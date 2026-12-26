import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PALETTE_TOKEN_KEYS, StickerSchema, TypographySchema } from "@milkfish/schema";
import { REGISTRY } from "../../index";

// Pack 21 adds 28 fancy text presets and 12 stickers for health science, emotional
// healing, parenting, legal rights, career growth, food reviews and everyday tips.
const TYPOGRAPHY = [
  ["ft12-doctor-key-point", "医生划重点蓝标字", "headline"],
  ["ft12-ingredient-avoid-cross", "成分表避雷红叉字", "headline"],
  ["ft12-symptom-self-check", "症状自查清单字", "headline"],
  ["ft12-medication-timing-note", "用药时间提醒字", "caption"],
  ["ft12-health-myth-busting", "医学谣言辟谣条", "headline"],
  ["ft12-checkup-report-callout", "体检报告解读字", "caption"],
  ["ft12-empathy-warm-glow", "心理共情暖光大字", "headline"],
  ["ft12-calm-handwriting", "情绪安抚手写体", "caption"],
  ["ft12-anxiety-reframe-note", "焦虑转念贴片字", "caption"],
  ["ft12-night-company-line", "深夜陪伴温柔字", "caption"],
  ["ft12-parent-alert-strip", "家长必看警示条", "headline"],
  ["ft12-study-note-highlight", "学霸笔记荧光框字", "headline"],
  ["ft12-child-growth-milestone", "孩子成长里程碑字", "headline"],
  ["ft12-parent-child-dialogue", "亲子对话引语字", "caption"],
  ["ft12-law-clause-quote", "法条原文引述条", "caption"],
  ["ft12-rights-evidence-list", "维权证据清单字", "headline"],
  ["ft12-contract-redline", "合同红线标注字", "headline"],
  ["ft12-claim-process-step", "索赔流程步骤字", "headline"],
  ["ft12-legal-risk-reminder", "法律风险提醒字", "headline"],
  ["ft12-career-growth-checklist", "职场成长清单字", "headline"],
  ["ft12-interview-answer-frame", "面试答题框架字", "headline"],
  ["ft12-workplace-boundary-line", "职场边界声明字", "caption"],
  ["ft12-salary-anchor-number", "谈薪锚点数字字", "headline"],
  ["ft12-shop-signature-dish", "探店必点招牌字", "headline"],
  ["ft12-per-capita-price-anchor", "人均价格锚点字", "headline"],
  ["ft12-review-red-black-board", "真实测评红黑榜字", "headline"],
  ["ft12-life-tip-steps", "生活妙招步骤字", "headline"],
  ["ft12-warm-closing-wish", "结尾暖心寄语字", "caption"],
] as const;

const STICKERS = [
  ["st12-medical-red-cross-badge", "医疗红十字科普章", "focus"],
  ["st12-avoid-warning-pin", "避雷针警示标", "pointer"],
  ["st12-warm-healing-star", "暖心治愈星标", "focus"],
  ["st12-study-note-clip", "学霸笔记回形针", "focus"],
  ["st12-gavel-authority-badge", "法槌权威徽章", "focus"],
  ["st12-evidence-keep-stamp", "证据留存印章", "focus"],
  ["st12-food-star-medal", "探店星级勋章", "focus"],
  ["st12-signature-dish-signboard", "必点招牌灯牌", "focus"],
  ["st12-ingredient-safe-shield", "成分安全绿盾", "focus"],
  ["st12-red-black-review-board", "红黑榜对比牌", "focus"],
  ["st12-tip-pouch-corner", "妙招锦囊角标", "focus"],
  ["st12-practical-save-clip", "实用收藏夹贴纸", "focus"],
] as const;

const CJK = /[\u3400-\u9fff]/;
const LATIN = /[A-Za-z]/;
const FAMILIES = ["impact", "numeric", "emotion", "evidence", "infographic", "navigation"];
const SFX = ["impact-boom", "pop", "whoosh", "ding"];
const BANNED = [/保本保息/, /稳赚不赔/, /(?<!非)保证收益/, /保本/, /无风险/, /刚性兑付/];
const typography = () => REGISTRY.assets!.typography;
const stickers = () => REGISTRY.assets!.stickers;
const englishSource = readFileSync(new URL("../../../../../apps/web/src/lib/catalog-assets-en.ts", import.meta.url), "utf8");

function find<T extends { id: string }>(items: T[], id: string) {
  const item = items.find(candidate => candidate.id === id);
  if (!item) throw new Error("Missing pack 21 asset " + id);
  return item;
}

describe("Pack 21 health, emotion, parenting, legal and food presets", () => {
  it("registers 28 fancy text presets and 12 stickers with the expected names", () => {
    expect(new Set(TYPOGRAPHY.map(([id]) => id)).size).toBe(28);
    expect(new Set(STICKERS.map(([id]) => id)).size).toBe(12);
    for (const [id, nameZh, group] of TYPOGRAPHY) {
      const item = find(typography(), id);
      expect(item.nameZh).toBe(nameZh);
      expect(item.group).toBe(group);
      expect(item.family).toBeTruthy();
      expect(FAMILIES).toContain(item.family);
      expect(SFX).toContain(item.sfxHint);
      expect(item.recommendedDurationMs).toBeGreaterThan(0);
      expect(item.slots.text).toBeTruthy();
      expect(item.slots.color).toBeTruthy();
      TypographySchema.parse(item);
    }
    for (const [id, nameZh, group] of STICKERS) {
      const item = find(stickers(), id);
      expect(item.nameZh).toBe(nameZh);
      expect(item.group).toBe(group);
      expect(FAMILIES).toContain(item.family);
      expect(SFX).toContain(item.sfxHint);
      expect(item.recommendedDurationMs).toBeGreaterThan(0);
      expect(item.slots.vector).toBeTruthy();
      StickerSchema.parse(item);
    }
  });

  it("keeps Chinese copy pure, palette-token only and free of promise wording", () => {
    const tokens = new Set<string>(PALETTE_TOKEN_KEYS);
    for (const item of [...typography(), ...stickers()] as Array<Record<string, any>>) {
      if (!String(item.id).startsWith("ft12-") && !String(item.id).startsWith("st12-")) continue;
      for (const key of ["nameZh", "descriptionZh", "scenario"]) {
        expect(String(item[key]), item.id + " " + key).toMatch(CJK);
        expect(String(item[key]), item.id + " " + key).not.toMatch(LATIN);
      }
      for (const tag of item.tags) {
        expect(tag).toMatch(CJK);
        expect(tag).not.toMatch(LATIN);
      }
      for (const value of Object.values(item.slots) as string[]) expect(value.trim().length).toBeGreaterThan(0);
      if (item.textStyle) {
        expect(item.sample).toMatch(CJK);
        expect(item.sample).not.toMatch(LATIN);
        expect(Array.from(item.sample).length).toBeLessThanOrEqual(18);
        for (const key of ["fill", "background", "accent"]) expect(tokens.has(item.textStyle[key]), item.id + " " + key).toBe(true);
      }
      if (item.vector) {
        for (const key of ["stroke", "highlight"]) expect(tokens.has(item.vector[key]), item.id + " " + key).toBe(true);
      }
      const copy = JSON.stringify(item);
      for (const pattern of BANNED) expect(copy, item.id).not.toMatch(pattern);
    }
  });

  it("ships a pure English dictionary entry for every new asset", () => {
    for (const [id] of TYPOGRAPHY) expect(englishSource).toContain(`"typography:${id}":`);
    for (const [id] of STICKERS) expect(englishSource).toContain(`"stickers:${id}":`);
    const between = (start: string, end: string) => englishSource.slice(englishSource.indexOf(start), englishSource.indexOf(end));
    expect(between("typography:ft12-doctor-key-point", "typography:ft2-alert-ticker")).not.toMatch(CJK);
    expect(between("stickers:st12-medical-red-cross-badge", "stickers:st2-bracket-callout")).not.toMatch(CJK);
  });
});