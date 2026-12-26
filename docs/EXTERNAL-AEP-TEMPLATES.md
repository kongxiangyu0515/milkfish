# 外部商业 AE 模板接入规范（`milkfish-templates`）

> 本文件为纯中文说明，英文版见 [EXTERNAL-AEP-TEMPLATES.en.md](EXTERNAL-AEP-TEMPLATES.en.md)。

## 1. 定位与硬红线

Milkfish 的成片是一条**人机协作的单向流水线**：

1. Milkfish 分镜中间层产出**通用分镜单**；
2. 剪映轨道负责**口播粗剪、字幕、基础转场与花字**；
3. 自有**商业 `.aep` 透明轨**负责高级动效——由 V7 AE 引擎扫描槽位（`inspect`）、替换中文与图片（`bind`）、按时间戳渲染透明片段（`render`）后插轨。

为守住开源与商业的边界，必须遵守三条铁律：

- **代码与重资产彻底分离**：商业 `.aep`、预览视频、商业字体、音效、贴图全部存放在本机独立目录（如 `milkfish-templates`），**绝不提交进 Git 仓库**。代码库只保存轻量的 `templates.json` 模板索引 Schema、极简开源示例与接入文档。
- **商业模板防魔改**：外部商业 `.aep` 只允许替换文字、数字、图片、对齐时长和切换固定品牌色板；**严禁让 AI 自由修改排版留白、缓动曲线与视觉结构**。
- **纯净双语**：文档与界面严格纯中文 / 纯英文分离，绝不中英混排。

## 2. 本地素材目录组织

所有重资产统一放在本机 `milkfish-templates`（目录名可自行调整，但需与 `templates.json` 中 `templatesRoot` 占位说明一致）：

```
milkfish-templates\
├── finance\
│   ├── data-compare-cards\
│   │   ├── data-compare-cards.aep        # 商业工程（绝不入库）
│   │   └── preview.mp4                   # 3 秒真实预览（绝不入库）
│   └── core-metric-emphasis\
│       ├── core-metric-emphasis.aep
│       └── preview.mp4
├── news\
│   └── doc-news-highlight\
│       ├── doc-news-highlight.aep
│       └── preview.mp4
├── fonts\                                 # 商业/授权字体（绝不入库）
└── sfx\                                   # 音效与 BGM（绝不入库）
```

对应关系：代码库里的 `templates/templates.example.json` 中每条模板的 `aepRelativePath` 与 `previewVideoRelativePath`，都是**相对 `templatesRoot` 的路径**，只写相对路径、不写 `D:` 盘符。

## 3. 准备一套可入库的商业 `.aep`

接入前逐项自查：

1. **零付费插件**：工程必须能在目标 AE 版本（本机基准 AE 2021 / 18.4.1）零插件打开；
2. **中文可替换**：所有文本层使用项目 CJK 字体（思源黑体等），避免缺字豆腐块；
3. **槽位可枚举**：文本层、表达式控件与占位素材能被 `inspect` 逐一识别；
4. **授权清晰**：持有该模板的合法商用授权，并在 `license` 字段如实记录。

把工程、预览视频、字体与音效放入上表目录后，即可进入「一键入库」。

## 4. 为什么严禁魔改排版与缓动

商业 `.aep` 的价值恰恰在于其**经过调校的排版、留白与缓动曲线**。一旦让 AI「顺手优化」，会出现三类问题：

1. **审美崩坏**：微调留白、字号或缓动后，模板失去原有高级感与节奏；
2. **结构错乱**：改动关键帧或表达式会导致槽位绑定失效、透明轨错位；
3. **授权违约**：多数模板授权禁止对结构进行再创作与转售。

因此模板索引把约束固化为 `constraints`：

- `lockLayout: true` —— 排版与留白锁定；
- `lockEasing: true` —— 缓动曲线锁定；
- `allowOnlySlotAndPaletteEdits: true` —— 只允许替换槽位内容与切换固定品牌色板。

校验脚本 `scripts/check-oss-hygiene.mjs` 会强制这些字段为 `true`，任何被改成 `false` 的条目都会被拒绝。

## 5. 模板索引 `templates.json` 结构

Schema 定义在 `schemas/templates.schema.json`（JSON Schema Draft 2020-12），三条极简开源示例在 `templates/templates.example.json`。

- 顶层：`schemaVersion`、`templatesRoot`（外部本地素材根目录占位说明）、`templates[]`；
- 单条：`id`、`code`（如 `MF-AEP-001`）、`name`（支持 `zh`/`en`）、`aepRelativePath`、`compName`、`previewVideoRelativePath`、`sceneTags`、`durationSec`、`aspectRatio`、`slots[]`、`allowedBrandPalettes[]`、`constraints`、`license`；
- `slots[]`：`id`、`layerName`、`type`（`text`/`number`/`image`）、`label`、`maxChars`、`required`。

## 6. 一键入库

1. 把新模板的 `.aep` 与预览视频放进 `milkfish-templates` 对应子目录；
2. 在 `templates/templates.example.json` 的 `templates[]` 追加一条索引（相对路径、中文名、槽位、固定色板、`constraints` 三项全 `true`）；
3. 运行校验：

```sh
npm run check:oss-hygiene
```

脚本会校验两件事：`git ls-files` 中不存在任何重资产（`.aep/.aet/.mp4/.mov/.wav/.ttf/.otf` 等），且 `templates.example.json` 严格通过 `schemas/templates.schema.json` 的结构与约束校验（含 `lockLayout`/`lockEasing` 与路径穿越防护）。

## 7. 导出剪映混合双轨草稿

- **剪映轨（口播粗剪 + 字幕 + 基础转场花字）**：由 `packages/jianying-cua` 的 `exportJianyingBundle` 输出剪映 5.9 / CapCut 明文草稿（只检测版本，绝不逆向解密）；
- **自有商业 `.aep` 透明轨**：由 `scripts/render/v7-ae-engine` 的 `inspect → bind → render` 管线，按时间戳渲染透明片段（`--alpha` 输出透明 `.mov`），再插回剪映时间轴。

最终成片 = 剪映底轨 + `.aep` 透明动效轨，二者在时间戳上对齐，保证口播、字幕与高级动效逐帧同步。

## 8. 合规与许可

- 商业 `.aep` 的授权范围以模板平台（VideoHive / Envato / Mixkit 等）条款为准，`license` 字段如实记录；
- 商用 CJK 字体需单独确认字体授权（思源黑体 OFL 免费商用，方正/汉仪需授权）；
- 代码库只保存索引与文档，任何媒体重资产一旦被提交，`npm run check:oss-hygiene` 会直接失败拦截。
