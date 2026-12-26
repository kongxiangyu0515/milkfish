// Generates the creator-facing handbook + machine-readable taxonomy from the
// rebuilt registry. Never hand-edit the two outputs: rerun `npm run build:handbook`.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { tsImport } from "tsx/esm/api";

const schema = await tsImport("@milkfish/schema", import.meta.url);
const catalogDir = fileURLToPath(new URL("../", import.meta.url));
const repoDir = fileURLToPath(new URL("../../../", import.meta.url));
const registry = JSON.parse(readFileSync(join(catalogDir, "src/generated/registry.json"), "utf8"));
const taxonomyPath = join(repoDir, "templates/effects-taxonomy.json");
const handbookPath = join(repoDir, "docs/CREATOR-EFFECTS-HANDBOOK.md");

const DOMAIN_META = {
  typography: { nameZh: "花字", prefix: "MF-TY", descriptionZh: "开场断言、数字金额、情绪标签、原文档高亮与章节导航用的文字层预设。" },
  stickers: { nameZh: "贴纸与标注", prefix: "MF-ST", descriptionZh: "指向箭头、圈画强调、四角锁定等矢量标注，用来框定画面证据。" },
  effects: { nameZh: "动效", prefix: "MF-FX", descriptionZh: "口播包装、数据图表、信息叠加与转场四类白膜动效，按三段时间轴渲染。" },
  palettes: { nameZh: "色板", prefix: "MF-PA", descriptionZh: "语义化调色板，所有花字、贴纸与动效只消费其中的 token。" },
  recipes: { nameZh: "组合配方", prefix: "MF-RC", descriptionZh: "按段落意图（hook / explain / evidence …）预设动效与叠加层的节奏配方。" },
};
const DOMAIN_ORDER = ["typography", "stickers", "effects", "palettes", "recipes"];
const FAMILY_LABELS = Object.fromEntries(schema.FANCY_FAMILIES.map(f => [f.id, f.nameZh]));
const FAMILY_ORDER = schema.FANCY_FAMILIES.map(f => f.id);
const stickerFamilyLabel = family =>
  (FAMILY_LABELS[family] ?? family).replace(/花字$/, "").replace(/贴纸$/, "") + "贴纸";
const GROUP_LABELS = Object.fromEntries(schema.TAXONOMY.map(g => [g.domain + "/" + g.id, g.nameZh]));
const CATEGORY_LABELS = Object.fromEntries(schema.CATEGORY_DEFINITIONS.map(c => [c.id, c.nameZh]));
const GROUP_WEIGHT = Object.fromEntries(schema.TAXONOMY.map(g => [g.domain + "/" + g.id, g.weight]));
const MODE_LABELS = { light: "浅色", dark: "深色", wireframe: "白膜" };
const INTENT_LABELS = {
  impact: "重击", metric: "指标", overview: "总览", analogy: "类比", hook: "开场钩子",
  explain: "讲解", evidence: "证据", summary: "总结", quote: "引用", list: "清单",
  transition: "转场", focus: "聚焦", compare: "对比",
};
const STRETCH_LABELS = { hold: "定格拉伸", scale: "等比缩放", loop: "循环播放" };

const refs = previousRefs();
assignRefs(refs);

function previousRefs() {
  const map = new Map();
  if (!existsSync(taxonomyPath)) return map;
  const previous = JSON.parse(readFileSync(taxonomyPath, "utf8"));
  for (const category of previous.categories ?? []) {
    for (const preset of category.presets ?? []) {
      if (preset?.domain && preset?.id && preset?.ref) map.set(preset.domain + "/" + preset.id, preset.ref);
    }
  }
  return map;
}

// Keep previously published reference numbers stable; append new assets in id order.
function assignRefs(map) {
  for (const domain of DOMAIN_ORDER) {
    const { prefix } = DOMAIN_META[domain];
    const ids = idsOf(domain);
    let counter = 0;
    for (const id of ids) {
      const kept = map.get(domain + "/" + id);
      const number = kept ? Number(kept.slice(prefix.length + 1)) : 0;
      if (Number.isFinite(number) && number > counter) counter = number;
    }
    for (const id of ids) {
      const key = domain + "/" + id;
      if (map.has(key)) continue;
      map.set(key, prefix + "-" + String(++counter).padStart(3, "0"));
    }
  }
}

function idsOf(domain) {
  if (domain === "typography") return registry.assets.typography.map(item => item.id).sort();
  if (domain === "stickers") return registry.assets.stickers.map(item => item.id).sort();
  if (domain === "effects") return registry.effects.map(entry => entry.spec.id).sort();
  if (domain === "palettes") return registry.palettes.map(item => item.id).sort();
  return registry.assets.recipes.map(item => item.id).sort();
}

const cell = value => String(value ?? "")
  .replace(/\r?\n/g, " ")
  .replace(/\|/g, "\\|")
  .trim();
const sentence = value => {
  const trimmed = String(value ?? "").trim();
  return trimmed && !/[。；;！!？?]$/.test(trimmed) ? trimmed + "。" : trimmed;
};
const clip = (value, limit = 64) => {
  const trimmed = sentence(value);
  return trimmed.length > limit ? trimmed.slice(0, limit).replace(/[，、；]$/, "") + "…" : trimmed;
};
const TYPE_LABELS = {
  string: "文本", number: "数值", boolean: "开关", enum: "枚举", "string-list": "多行列表", "data-series": "数据序列",
};

const seconds = ms => (ms / 1000).toFixed(ms % 1000 === 0 ? 0 : 1) + " 秒";
const tagsZh = tags => (tags ?? []).filter(tag => /[\u4e00-\u9fff]/.test(tag) && !/[:|]/.test(tag)).join("、") || "—";
const tagsAll = tags => (tags ?? []).join("、");

function table(headers, rows) {
  return [
    "| " + headers.join(" | ") + " |",
    "| " + headers.map(() => "---").join(" | ") + " |",
    ...rows.map(row => "| " + row.map(cell).join(" | ") + " |"),
  ].join("\n");
}

function groupSorted(domain, items) {
  return [...items].sort((a, b) => {
    const weightA = GROUP_WEIGHT[domain + "/" + a.group] ?? 999;
    const weightB = GROUP_WEIGHT[domain + "/" + b.group] ?? 999;
    return weightA - weightB || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  });
}

const typography = groupSorted("typography", registry.assets.typography);
const stickers = groupSorted("stickers", registry.assets.stickers);
const effects = registry.effects.map(entry => entry.spec);
const palettes = [...registry.palettes].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
const recipes = groupSorted("recipes", registry.assets.recipes);
const counts = {
  typography: typography.length, stickers: stickers.length, effects: effects.length,
  palettes: palettes.length, recipes: recipes.length,
};

function presetRecord(item, domain, extra) {
  return { ref: refs.get(domain + "/" + item.id), id: item.id, domain, ...extra };
}

const categories = [];
for (const family of FAMILY_ORDER) {
  const presets = typography.filter(item => item.family === family);
  if (!presets.length) continue;
  categories.push({
    id: "typography-" + family, domain: "typography", groupKey: family, order: FAMILY_ORDER.indexOf(family) + 1,
    nameZh: FAMILY_LABELS[family] ?? family, descriptionZh: schema.fancyFamily(family)?.descriptionZh ?? "",
    presets: presets.map(item => presetRecord(item, "typography", {
      nameZh: item.nameZh, group: item.group, family: item.family, sceneZh: item.scenario,
      tags: item.tags, recommendedMs: item.recommendedDurationMs, sfx: item.sfxHint, slots: item.slots,
      fontRole: item.fontRole, sample: item.sample,
    })),
  });
}
for (const family of FAMILY_ORDER) {
  const presets = stickers.filter(item => item.family === family);
  if (!presets.length) continue;
  categories.push({
    id: "stickers-" + family, domain: "stickers", groupKey: family, order: FAMILY_ORDER.indexOf(family) + 1,
    nameZh: stickerFamilyLabel(family), descriptionZh: schema.fancyFamily(family)?.descriptionZh ?? "",
    presets: presets.map(item => presetRecord(item, "stickers", {
      nameZh: item.nameZh, group: item.group, family: item.family, sceneZh: item.scenario,
      tags: item.tags, recommendedMs: item.recommendedDurationMs, sfx: item.sfxHint, slots: item.slots,
      shape: item.vector.shape,
    })),
  });
}
for (const category of schema.CATEGORY_DEFINITIONS) {
  const presets = effects.filter(spec => spec.category === category.id);
  if (!presets.length) continue;
  categories.push({
    id: "effects-" + category.id, domain: "effects", groupKey: category.id,
    order: schema.CATEGORY_DEFINITIONS.findIndex(c => c.id === category.id) + 1,
    nameZh: category.nameZh, descriptionZh: category.descriptionZh,
    presets: presets.map(spec => presetRecord(spec, "effects", {
      nameZh: spec.nameZh, category: spec.category, group: schema.effectGroup(spec) ?? "",
      sceneZh: tagsZh(spec.tags), tags: spec.tags,
      recommendedMs: spec.timing.defaultDurationMs,
      timing: {
        enterMs: spec.timing.enterMs, holdMs: spec.timing.holdMs, exitMs: spec.timing.exitMs,
        stretchMode: spec.timing.stretchMode, fps: spec.timing.fps,
      },
      slots: Object.fromEntries(spec.paramFields.map(field => [
        field.key, (field.labelZh ?? field.label) + "（" + (TYPE_LABELS[field.type] ?? field.type) + "）",
      ])),
    })),
  });
}
const modeOrder = ["light", "dark", "wireframe"];
const paletteGroups = [...modeOrder, ...[...new Set(palettes.map(p => p.mode))].filter(mode => !modeOrder.includes(mode))]
  .map(mode => ({ mode, presets: palettes.filter(p => p.mode === mode) }))
  .filter(group => group.presets.length);
for (const group of paletteGroups) {
  categories.push({
    id: "palettes-" + group.mode, domain: "palettes", groupKey: group.mode,
    order: modeOrder.indexOf(group.mode) + 1,
    nameZh: (MODE_LABELS[group.mode] ?? group.mode) + "色板",
    descriptionZh: schema.TAXONOMY.find(g => g.domain === "palettes" && g.id === group.mode)?.descriptionZh ?? "",
    presets: group.presets.map(item => presetRecord(item, "palettes", {
      nameZh: item.nameZh, mode: item.mode, tags: item.tags,
      sceneZh: item.descriptionZh, tokens: Object.keys(item.tokens).length,
    })),
  });
}
for (const group of [...new Set(recipes.map(item => item.group))]) {
  const presets = recipes.filter(item => item.group === group);
  categories.push({
    id: "recipes-" + group, domain: "recipes", groupKey: group, order: 1,
    nameZh: GROUP_LABELS["recipes/" + group] ?? group,
    descriptionZh: schema.TAXONOMY.find(g => g.domain === "recipes" && g.id === group)?.descriptionZh ?? "",
    presets: presets.map(item => presetRecord(item, "recipes", {
      nameZh: item.nameZh, group: item.group, sceneZh: tagsZh(item.tags), overviewZh: item.descriptionZh, tags: item.tags,
      beats: item.rules.map(rule => (INTENT_LABELS[rule.intent] ?? rule.intent) + " → " + rule.binding.effectId
        + (rule.binding.overlay?.stickerId ? " + " + rule.binding.overlay.stickerId : "")
        + (rule.binding.overlay?.typographyId ? " + " + rule.binding.overlay.typographyId : "")),
    })),
  });
}

const generatedAt = registry.generatedAt;
const refOrder = preset => Number(String(preset.ref).split("-").pop()) || 0;
for (const category of categories) category.presets.sort((a, b) => refOrder(a) - refOrder(b));
const sections = new Map();
for (const domain of DOMAIN_ORDER) {
  categories.filter(category => category.domain === domain).forEach((category, index) => sections.set(category.id, index + 1));
  const total = categories.filter(category => category.domain === domain)
    .reduce((sum, category) => sum + category.presets.length, 0);
  if (total !== counts[domain]) throw new Error(`Handbook coverage mismatch for ${domain}: ${total} of ${counts[domain]}`);
}
const seenRefs = new Set();
for (const category of categories) for (const preset of category.presets) {
  if (!preset.ref) throw new Error("Missing reference id for " + preset.domain + "/" + preset.id);
  if (seenRefs.has(preset.ref)) throw new Error("Duplicate reference id " + preset.ref);
  seenRefs.add(preset.ref);
}
const taxonomy = {
  schemaVersion: "2.0",
  titleZh: "花字 · 贴纸 · 动效 · 色板 · 配方 全量创作索引",
  titleEn: "Fancy Text, Sticker, Motion, Palette & Recipe Taxonomy",
  generatedAt,
  noteZh: "由 packages/catalog/scripts/build-handbook.mjs 从 packages/catalog/src/generated/registry.json 自动生成，请勿手工编辑。ref 为写稿引用编号，domain 为资产领域，family 对标 @milkfish/schema 的 FANCY_FAMILIES 六类，recommendedMs 为推荐停留时长（花字/贴纸取 recommendedDurationMs，动效取 timing.defaultDurationMs），slots 为参数槽位白名单。",
  source: "packages/catalog/src/generated/registry.json",
  counts,
  domains: DOMAIN_ORDER.map(id => ({ id, nameZh: DOMAIN_META[id].nameZh, refPrefix: DOMAIN_META[id].prefix, descriptionZh: DOMAIN_META[id].descriptionZh })),
  categories,
};
writeFileSync(taxonomyPath, JSON.stringify(taxonomy, null, 2) + "\n");

const lines = [];
lines.push("# 创作者花字 · 贴纸 · 动效 · 色板 · 配方 全量速查手册", "");
lines.push("> 本手册由 `packages/catalog/scripts/build-handbook.mjs` 从 `packages/catalog/src/generated/registry.json` 自动生成，请勿手工编辑；资产变更后重跑 `npm run build:registry && npm run build:handbook`。");
lines.push(`> 注册表构建日期：${generatedAt.slice(0, 10)}。配套机读索引：\`templates/effects-taxonomy.json\`（含完整时间戳与全部 ${DOMAIN_ORDER.reduce((sum, domain) => sum + counts[domain], 0)} 条结构化记录）。`);
lines.push(`> 全量资产：花字 **${counts.typography}** 个、贴纸 **${counts.stickers}** 个、动效 **${counts.effects}** 个、色板 **${counts.palettes}** 套、组合配方 **${counts.recipes}** 套。`, "");
lines.push("## 0. 怎么用这份手册", "");
lines.push("- 每条预设都有**写稿引用编号**：`MF-TY-###` 花字、`MF-ST-###` 贴纸、`MF-FX-###` 动效、`MF-PA-###` 色板、`MF-RC-###` 组合配方。");
lines.push("- 引用写法：`【花字 MF-TY-001 爆裂震撼章】「重磅独家发布」`、`[用: 套索方框]`、`[色板: MF-PA-004]`；编号与中文名任选其一即可，另附 `id` 便于直接调用 API / MCP。");
lines.push("- **大类**按写稿意图划分：震撼金句、数字金额对比、情绪标签贴纸、原文档高亮、数据结构流程、章节转场导航；动效另按口播包装 / 数据图表 / 转场 / 信息叠加分区。");
lines.push("- **推荐停留**是画面停留建议值；动效的`定格拉伸`只延长停留段，`等比缩放`按比例同步伸缩，`循环播放`在停留段循环。");
lines.push("- **拟音**（`impact-boom` 重击 / `pop` 轻弹 / `whoosh` 呼啸 / `ding` 提示）由下游剪辑器绑定音效素材，花字贴纸的拟音为默认建议值。");
lines.push("- 所有花字与贴纸只消费调色板 token（`bg`、`surface`、`surfaceAlt`、`inkPrimary`、`inkSecondary`、`inkMuted`、`accent`、`accentAlt`、`accentSoft`、`stroke`、`highlight`、`danger`、`success`），禁止写死十六进制色值。", "");
lines.push("## 1. 全量资产总览", "");
const overviewRows = DOMAIN_ORDER.map(domain => [
  DOMAIN_META[domain].nameZh, DOMAIN_META[domain].prefix, String(counts[domain]), DOMAIN_META[domain].descriptionZh,
]);
lines.push(table(["领域", "编号前缀", "数量", "说明"], overviewRows), "");
lines.push("### 分节目录", "");
const domainSectionIndex = { typography: 2, stickers: 3, effects: 4, palettes: 5, recipes: 6 };
for (const domain of DOMAIN_ORDER) {
  const entries = categories.filter(category => category.domain === domain).map(category =>
    `${domainSectionIndex[domain]}.${sections.get(category.id)} ${category.nameZh}（${category.presets.length} 个）`);
  lines.push(`- **${DOMAIN_META[domain].nameZh}** ${DOMAIN_META[domain].prefix}：${entries.join(" · ")}`);
}
lines.push("");
lines.push("## 2. 花字（Typography）", "");
lines.push(`共 ${counts.typography} 个，按六大写稿方向分组。`, "");
for (const category of categories.filter(item => item.domain === "typography")) {
  lines.push(`### 2.${sections.get(category.id)} ${category.nameZh}（${category.presets.length} 个）`, "");
  if (category.descriptionZh) lines.push(`> ${sentence(category.descriptionZh)}`, "");
  lines.push(table(
    ["编号", "名称", "视觉形态", "适用场景", "推荐停留", "拟音", "标签", "id"],
    category.presets.map(preset => {
      const item = typography.find(t => t.id === preset.id);
      return [preset.ref, preset.nameZh, item.descriptionZh, preset.sceneZh, seconds(preset.recommendedMs), preset.sfx, tagsAll(preset.tags), preset.id];
    }),
  ), "");
}
lines.push("## 3. 贴纸与标注（Stickers）", "");
lines.push(`共 ${counts.stickers} 个，按六大写稿方向分组。`, "");
for (const category of categories.filter(item => item.domain === "stickers")) {
  lines.push(`### 3.${sections.get(category.id)} ${category.nameZh}（${category.presets.length} 个）`, "");
  if (category.descriptionZh) lines.push(`> ${sentence(category.descriptionZh)}`, "");
  lines.push(table(
    ["编号", "名称", "矢量形态", "适用场景", "推荐停留", "拟音", "标签", "id"],
    category.presets.map(preset => {
      const item = stickers.find(t => t.id === preset.id);
      return [preset.ref, preset.nameZh, item.descriptionZh + "（" + preset.shape + "）", preset.sceneZh, seconds(preset.recommendedMs), preset.sfx, tagsAll(preset.tags), preset.id];
    }),
  ), "");
}
lines.push("## 4. 动效（Motion Effects）", "");
lines.push(`共 ${counts.effects} 个，按动效类别分区；全部为白膜确定性渲染，任意时间戳拖回一致。`, "");
for (const category of categories.filter(item => item.domain === "effects")) {
  lines.push(`### 4.${sections.get(category.id)} ${category.nameZh}（${category.presets.length} 个）`, "");
  if (category.descriptionZh) lines.push(`> ${sentence(category.descriptionZh)}`, "");
  lines.push(table(
    ["编号", "名称", "画面要点", "适用场景", "节奏（入/停/出）", "拉伸", "参数槽位", "标签", "id"],
    category.presets.map(preset => {
      const spec = effects.find(item => item.id === preset.id);
      const timing = preset.timing;
      return [preset.ref, preset.nameZh, spec.summaryZh, preset.sceneZh,
        `${timing.enterMs}/${timing.holdMs}/${timing.exitMs}ms · ${seconds(preset.recommendedMs)}`,
        STRETCH_LABELS[timing.stretchMode] ?? timing.stretchMode,
        Object.entries(preset.slots).map(([key, value]) => key + "：" + value).join("；"),
        tagsAll(preset.tags), preset.id];
    }),
  ), "");
}
lines.push("## 5. 色板（Palettes）", "");
lines.push(`共 ${counts.palettes} 套，全部通过 inkPrimary 对 bg / surface 的 4.5:1 对比度校验。`, "");
for (const category of categories.filter(item => item.domain === "palettes")) {
  lines.push(`### 5.${sections.get(category.id)} ${category.nameZh}（${category.presets.length} 套）`, "");
  lines.push(table(
    ["编号", "名称", "模式", "说明", "标签", "id"],
    category.presets.map(preset => [preset.ref, preset.nameZh, MODE_LABELS[preset.mode] ?? preset.mode, preset.sceneZh, tagsAll(preset.tags), preset.id]),
  ), "");
}
lines.push("## 6. 组合配方（Recipes）", "");
lines.push(`共 ${counts.recipes} 套，把段落意图直接映射到动效与叠加层，写稿时按段落调用即可。`, "");
for (const category of categories.filter(item => item.domain === "recipes")) {
  lines.push(`### 6.${sections.get(category.id)} ${category.nameZh}（${category.presets.length} 套）`, "");
  lines.push(table(
    ["编号", "名称", "适用场景", "说明", "节奏序列", "标签", "id"],
    category.presets.map(preset => [preset.ref, preset.nameZh, preset.sceneZh, clip(preset.overviewZh), preset.beats.join("；"), tagsZh(preset.tags), preset.id]),
  ), "");
}
lines.push("## 7. 写稿引用规范（速查）", "");
lines.push("1. 优先写编号：编号全局唯一，跨模型、跨工具都能反查到 `registry.json` 的同一条资产；名称式引用请附带编号避免同名歧义。");
lines.push("2. 花字文字槽位建议 **≤18 字**，巨字与标题类 ≤12 字；数字类务必填 `number` 槽位，并让 `tags` 带「数字」以便语义检索。");
lines.push("3. 停留时长按下表推荐值；需要拉长时使用预设的拉伸模式，不要手工改 `enterMs` / `exitMs`。");
lines.push("4. 动效参数只允许写预定义的参数槽位（见各行动效的「参数槽位」列），越界参数会被 `checkParamKeys` 拒绝。");
lines.push("5. 所有画幅（16:9 / 9:16 / 1:1）均可用；竖屏时花字下沉到安全区，贴纸缩放到右上或指向区域。");
lines.push("6. 配色只允许白名单 token，禁止写死十六进制色值；需要换色请直接切换 `MF-PA-###` 色板。", "");
lines.push("## 8. 验收口径", "");
lines.push("- 五项门禁：`npm run check:assets`、`npm run typecheck`、`npm run check:oss-hygiene`、`npx vitest run packages/catalog apps/web`、`npm run build`。");
lines.push("- 白膜确定性：任意时间戳（0% / 30% / 50% / 70% / 100%）渲染一致，无 `Math.random`、无 `Date.now`、无 CSS `@keyframes`。");
lines.push("- 零硬编码颜色：花字与贴纸只用 `palette.tokens`；动效预览只用 token 或 `none`。");
lines.push("- 零重资产：无视频、音频、字体、图片入库，唯一例外是仓库既有的四条合成音效提示。");
lines.push("- 双语纯净：`name` / `summary` / `useCases` / `aiDescription` 纯英文，`nameZh` / `summaryZh` / `descriptionZh` 纯中文。");
writeFileSync(handbookPath, lines.join("\n") + "\n");

const total = DOMAIN_ORDER.reduce((sum, domain) => sum + counts[domain], 0);
console.log(`Handbook regenerated: ${counts.typography} typography, ${counts.stickers} stickers, ${counts.effects} effects, ${counts.palettes} palettes, ${counts.recipes} recipes (${total} entries, ${categories.length} categories).`);
