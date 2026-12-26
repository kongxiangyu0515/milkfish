import { StoryboardTemplateSchema, type StoryboardTemplate } from "@milkfish/schema";
import type { Lang } from "./i18n";

type Vertical = StoryboardTemplate["vertical"];
const labelsZh: Record<Vertical, string> = {
  finance: "财经",
  "product-comparison": "对比",
  "screen-demo": "录屏",
  "ai-creator": "AI 创作",
  general: "通用",
};

const labelsEn: Record<Vertical, string> = {
  finance: "Finance",
  "product-comparison": "Specs",
  "screen-demo": "Screen Demo",
  "ai-creator": "AI Creator",
  general: "General",
};

export const TEMPLATE_VERTICALS = [
  { value: "" as const, label: "全部", labelEn: "All" },
  ...StoryboardTemplateSchema.shape.vertical.options.map((value) => ({
    value,
    label: labelsZh[value],
    labelEn: labelsEn[value],
  })),
];

export function templateVerticalLabel(
  value: Vertical | "",
  lang: Lang = "zh",
): string {
  const item = TEMPLATE_VERTICALS.find((v) => v.value === value);
  if (!item) return "";
  return lang === "en" ? item.labelEn : item.label;
}

export function filterTemplates(
  templates: readonly StoryboardTemplate[],
  { vertical, query = "" }: { vertical?: Vertical | ""; query?: string } = {},
) {
  const terms = query.normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean);
  return templates.filter(t => {
    if (vertical && t.vertical !== vertical) return false;
    if (!terms.length) return true;
    const text = [
      t.id, t.name, t.nameZh, t.description, t.descriptionZh,
      t.recommendedAspectRatio, ...t.shots.map(shot => shot.effectId),
    ].join(" ").normalize("NFKC").toLowerCase();
    return terms.every(term => text.includes(term));
  });
}
