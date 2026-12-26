import type { Correction, Segment } from "./types.js";

export interface GlossaryRule { id: string; pattern: RegExp; replacement: string }

const numericMark = /[\p{N}\p{Sc}+＋±−－–—%％‰~～.．-]/u;
const unit = /[百千万亿年元圆角分倍点]|美元|美金|港元|港币|人民币|欧元|日元|英镑|USD|HKD|CNY/iu;
const numeric = new RegExp([numericMark.source, unit.source, "[,，。]"].join("|"), "iu");

function planCode(value: "225" | "567"): GlossaryRule {
  const digits = value.split("").join("[ \\t]+");
  // A comma delimits plans unless it separates digits, as in 1,225 or 225,000.
  const after = [numericMark.source, unit.source, "[,，]\\s*\\p{N}"].join("|");
  const before = [numericMark.source, unit.source, "\\p{N}\\s*[,，]"].join("|");
  const labeled = "(?<=(?:方案|计划|提取|领取|缴费|编号)[ \\t]*)" + digits +
    "(?!\\s*(?:" + after + "))";
  const asName = "(?<!(?:" + before + ")\\s*)" + digits + "(?=[ \\t]*(?:方案|计划|提取法|领取法))";
  return { id: "plan-" + value, pattern: new RegExp(labeled + "|" + asName, "giu"), replacement: value };
}

export const glossaries = {
  "finance-insurance": [
    { id: "reversion", pattern: /归元红利|规原红利/gu, replacement: "归原红利" },
    { id: "sun-life", pattern: /永名/gu, replacement: "永明" },
    { id: "irr", pattern: /爱阿阿|\bI[ \t]+R[ \t]+R\b/giu, replacement: "IRR" },
    { id: "cash-value", pattern: /保单现价(?:价值)?|现价价值/gu, replacement: "现金价值" },
    planCode("225"), planCode("567"),
  ],
  "ai-creator": [
    { id: "codex", pattern: /科德克斯|\bcode[ \t]+x\b/giu, replacement: "Codex" },
    { id: "claude", pattern: /克劳德/gu, replacement: "Claude" },
    { id: "remotion", pattern: /瑞莫申/gu, replacement: "Remotion" },
    { id: "gemini", pattern: /吉米尼/gu, replacement: "Gemini" },
    { id: "mcp", pattern: /\bM[ \t]+C[ \t]+P\b/giu, replacement: "MCP" },
  ],
} satisfies Record<string, GlossaryRule[]>;
export type Domain = keyof typeof glossaries;

export function applyGlossary(input: readonly Segment[], domain?: Domain, extra: readonly GlossaryRule[] = []) {
  const rules = [...(domain ? glossaries[domain] : []), ...extra];
  const corrections: Correction[] = [];
  const segments = input.map(segment => {
    let text = segment.text;
    for (const rule of rules) {
      const { id, pattern, replacement } = rule;
      text = text.replace(pattern, before => {
        if (!before || before === replacement) return before;
        // Even custom dictionaries cannot rewrite financial literals or their units.
        if (extra.includes(rule) && (numeric.test(before) || numeric.test(replacement))) return before;
        corrections.push({ before, after: replacement, startMs: segment.startMs, rule: id });
        return replacement;
      });
    }
    return { ...segment, text };
  });
  return { segments, corrections };
}
