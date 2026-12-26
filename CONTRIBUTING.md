# Contributing · 贡献指南

感谢你参与 Milkfish。本仓库是 **MIT 许可**的开源项目，欢迎通过 Issue 与 Pull Request 贡献特效、配色、模板、文档或缺陷修复。

Thanks for contributing to Milkfish. This repository is MIT-licensed; issues and pull requests for effects, palettes, templates, docs, and bug fixes are all welcome.

## 本地开发快速上手 · Local setup

需要 Node.js 22+（`package.json` 声明 `>=22.0.0`，仓库 CI 在 Node 22 运行）与 npm。在仓库根目录执行一次安装：

```sh
npm ci
npm run build:registry
npm run dev
```

打开 `http://localhost:3000`（资产工作台）或 `http://localhost:3000/wizard`（三步出片向导）。

Requires Node.js 22+ (`>=22.0.0` in `package.json`) and npm. Install once, then start the workbench at `http://localhost:3000` or the wizard at `http://localhost:3000/wizard`.

## 测试门禁 · Test gates

提交 PR 前，请在仓库根目录依次通过以下门禁。全部退出码为 0 才可合入：

```sh
npm run check:assets   # 生成并校验注册表 + 目录门禁 + catalog/planner 测试
npm run typecheck      # 全部工作区 + scripts/render 类型检查
npm test               # Node 脚本测试 + 全仓 Vitest
npm run build          # 生产构建（Next.js App Router）
```

All four gates must exit 0 before merge. Run `npm run verify:browser` for an additional desktop/mobile E2E check when you have a local browser and `MILKFISH_BUILD_DIR` set up.

## 添加特效 · Add an effect

```sh
npm run new:effect -- --category overlays --id title-slide --name "Title Slide" --name-zh "标题滑入"
```

选择唯一的小写短横线 ID，分类取 `talking-head` / `data-viz` / `transitions` / `overlays` 之一。命令在 `packages/catalog/src/effects/<category>/<id>/` 生成五个文件（`spec.json`、`schema.ts`、`Preview.tsx`、`adapters.json`、`index.ts`），已有目录不会被覆盖。

三条硬性规则（违反会被 CI 拦截）：

1. `Preview.tsx` **只能**使用 `palette.tokens` 中的语义色，禁止任何字面量十六进制色值；动作必须是 `timeMs` 的纯函数（使用 `resolvePhaseProgress(timeMs, durationMs, timing)`），禁止 `Math.random`、时钟、定时器或 CSS 动画。
2. `enterMs + holdMs + exitMs === defaultDurationMs`，并填写 `minDurationMs`、`maxDurationMs`、`fps` 与 `stretchMode`。
3. 每种画幅在 0% / 30% / 50% / 70% / 100% 各渲染两次，SVG 输出必须逐像素一致。

## 添加配色 · Add a palette

复制 `packages/catalog/src/palettes/wireframe-neutral.json` 到 `packages/catalog/src/palettes/<id>.json`。`tokens` 仅包含 13 个键，色值为六位十六进制：

```text
bg surface surfaceAlt inkPrimary inkSecondary inkMuted
accent accentAlt accentSoft stroke highlight danger success
```

`npm run lint:catalog` 会按 WCAG 2.1 检查 `inkPrimary` 对 `bg` 与 `surface` 的对比度（未舍入结果须 ≥ 4.5:1，建议 ≥ 10:1）。请人工核对三种文字色在三种底色（含 `surfaceAlt`）上的表现。

## 添加分镜模板 · Add a storyboard template

1. 复制 `packages/catalog/src/templates/ai-creator-breakdown.json` 到 `packages/catalog/src/templates/<id>.json`，文件名与 `id` 保持一致。
2. `recommendedPaletteId` 指向已有配色；`shots` 至少包含一个引用已有 `effectId` 的镜头；可选填双语 `note`、合法范围内的 `durationMs` 与 `params` 覆盖值。
3. `npm run lint:catalog` 会展开模板并逐镜头校验引用、画幅、时长与 `paramsSchema`。

## PR 规范 · Pull request rules

- **单仓仅改文档/资产/代码其一，尽量小而聚焦**；大改动请先开 Issue 讨论。
- 提交信息清晰说明「改了什么、为什么」。新增资产须通过 `npm run check:assets` 与 `npm run typecheck`。
- 提交 PR 时附上关键帧联络图、配色对比或分镜预览，便于审阅。
- 禁止手改 `packages/catalog/src/generated/**`（由 `npm run build:registry` 生成）；禁止在 Web 与 MCP 服务中硬编码特效 ID。
- 涉及第三方代码、字体、音频或模型权重时，必须先读 [`docs/V6-LICENSES.md`](docs/V6-LICENSES.md)，并在同一 PR 中更新根目录 `NOTICE` 与 `THIRD_PARTY_LICENSES.md`。
- 不得提交 `.mp4` / `.mov` / `.png` / `.wav` 等媒体（`assets/sfx/` 四个合成音效除外）；文档展示图仅允许在 `docs/media/*.webp` 存放轻量化 WebP（单张建议 ≤ 150 KB、总计 ≤ 500 KB，与 `scripts/check-oss-hygiene.mjs` 规则保持一致，不要放开 `.gitignore` 的全局 `*.png` 忽略）。不得引入 GPL/AGPL/PolyForm/付费运行时依赖。

感谢贡献。Thanks for contributing!
