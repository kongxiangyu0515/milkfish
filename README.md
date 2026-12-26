# Milkfish · 可视化动效分镜中间层

![License: MIT](https://img.shields.io/badge/License-MIT-blue)
![Node.js: 22+](https://img.shields.io/badge/Node.js-22%2B-43853d)
![Catalog: 1,012 Assets](https://img.shields.io/badge/Catalog-1%2C012%20Assets-006d77)
![Protocol: MCP + llms.txt](https://img.shields.io/badge/Protocol-MCP%20%2B%20llms.txt-6554c0)

[英文版](README.en.md) · [创作者效果手册](docs/CREATOR-EFFECTS-HANDBOOK.md) · [项目地图](PROJECT_CONTEXT.md)

Milkfish 把口播稿里的剪辑意图变成可预览、可复用的分镜，让创作者与 AI 共用一份规格，不绑定渲染器。

![Milkfish 桌面端可视化动效分镜工作台主视图，包含 1,012 项资产、三级分类导航与分镜篮](docs/media/workbench-hero.webp)

*桌面端工作台：1,012 项动效、花字、贴纸、调色板与配方同屏检索，按创作场景与三级风格筛选并即时预览。*

## 1. 快速预览

打开[本地工作台](http://localhost:3000/?lang=zh)（启动见第 4 节），试着为一句“今年增长了 12%”配画面。

1. 搜索“增长”，选一个能突出数字的动效或花字。
2. 把引用标注复制到文稿，或把动效加入分镜篮。
3. 填入数字，拖动时间轴检查入场、停留和退场，再连播整段。
4. 导出剪映草稿，或把分镜提示词交给 AI 工具。

也可以在「口播稿配效」中贴入整篇口播稿（3–12 句），让智能标注自动分镜、为过渡句留白，或在分镜篮中导入、导出 `.milkfish.json` 工程单。

![整篇口播稿智能分镜标注面板，自动匹配动效花字与贴纸，并为过渡句保留真人留白](docs/media/script-annotator.webp)

*整篇口播智能标注：一键拆解口播节奏、自动配齐动效 / 花字 / 贴纸与音效，过渡句主动留白避免满屏堆砌。*

![分镜连播预览弹窗与时间轴音效提示视图](docs/media/sequence-player.webp)

*确定性分镜连播：按帧拖动校验入场、停留与退场，同步核对花字叠层与音效标提示。*

```mermaid
flowchart LR
    script["口播成稿 / 创作者"] --> layer["Milkfish 动效分镜中间层（1,012 资产 · 整篇智能标注 · 确定性预览）"]
    layer --> draft["剪映混合草稿"]
    layer --> ai["AI MCP (Claude · Cursor · Orca)"]
    layer --> files["Remotion · AE · FCPXML · .milkfish.json"]
```

## 2. 资产目录

| 类别 | 数量 | 示例用途 |
| --- | ---: | --- |
| 花字 | 442 | 突出标题和关键词 |
| 贴纸 | 173 | 指向按钮或圈出细节 |
| 动效 | 280 | 展示趋势、对比与步骤 |
| 色板 | 70 | 统一整段配色 |
| 配方 | 47 | 安排镜头节奏 |
| 合计 | **1,012** | |

另有 **15 套场景套餐**，可直接用作分镜起点。套餐复用上述资产，单独计数。

## 3. 30 秒连接 AI 工具

打开「连接 AI / MCP」向导，选择工具，复制或下载配置，按提示导入后运行连接测试。

- **Claude Desktop、Cursor、Orca** 可按向导选择客户端支持的连接方式。远程服务地址为工作台域名加 `/api/mcp`，本地标准输入输出服务在仓库根目录运行 `npm run mcp:stdio`。
- **剪映** 可直接使用草稿或照着标注剪辑。其他不支持 MCP 的工具可直接粘贴分镜提示词，附上四帧关键帧图。
- 连接后试问“请找两个适合展示增长率的动效，列出编号和建议时长，保留原数字与单位。”

![三步连接 AI 与 MCP 向导弹窗，展示本机绿灯体检状态与零配置快捷入口](docs/media/mcp-wizard.webp)

*3 步接入向导：内置本机连接绿灯体检与工具专属配置，一键复制或下载即可连通 AI 助手。*

## 4. 3 分钟本地运行与 Vercel 部署

准备 Node.js 22 和 npm，在仓库根目录执行

```sh
npm ci && npm run build:registry && npm run dev
```

访问 [工作台](http://localhost:3000/) 或 [AI 索引](http://localhost:3000/llms.txt)。在 Vercel 导入仓库，选择 Next.js，根目录设为 `apps/web`，允许构建访问根目录外的工作区，使用 `npm run build` 后点击部署。工作台与 `/api/mcp` 同站提供。

本地视频渲染按需准备 Chromium 和 FFmpeg。若另行启动 ShotCraft（端口 3001），在本机打开工作台即可看到实拍入口。公网部署不会探测该服务。

## 5. 13 个工作区

| 路径 | 职责 |
| --- | --- |
| `apps/web` | 工作台、出片向导与公开接口 |
| `packages/schema` | 数据契约、三阶段计时、分镜编译与导出 |
| `packages/catalog` | 资产源文件、注册表生成器与校验工具 |
| `packages/mcp-server` | 基于注册表的 HTTP 与标准输入输出服务 |
| `packages/planner` | 写稿标注解析与数字核对 |
| `packages/director` | 字幕对时、镜头规划与补画面提示 |
| `packages/visual-kit` | 主题、图标与透明图层 |
| `packages/brand-kit` | 品牌配色、对比度与安全区检查 |
| `packages/audio-kit` | 程序化音效与混音 |
| `packages/media-memory` | 本地素材索引与检索 |
| `packages/asr-bridge` | 本地语音识别适配 |
| `packages/jianying-cua` | 剪映草稿、操作计划与可选合成任务 |
| `packages/batch-cli` | 环境检查、批量处理与断点续跑 |

## 6. 贡献动效

先看[贡献指南](CONTRIBUTING.md)。例如，新建一个标题动效可运行

```sh
npm run new:effect -- --category overlays --id title-glide --name "Title Glide" --name-zh "标题滑入"
```

预览颜色只取自语义色板，逐帧画面由输入参数和时间决定。暂存待提交文件后运行

```sh
npm run check:assets
npm run check:oss-hygiene
npm run typecheck
npm test
npm run build
```

## 7. 许可与致谢

自有代码和资产采用 [MIT 许可证](LICENSE)。主流程无需付费或受限动效运行时。可选的剪映与 After Effects 适配需自行取得合法授权。[外部工程、预览视频与字体](docs/EXTERNAL-AEP-TEMPLATES.md)保留在本地。

感谢 [Oil Video](https://github.com/oil-oil/oil-video) · [Hyperframes](https://github.com/heygen-com/hyperframes) · [video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) · [Nexrender](https://github.com/inlife/nexrender) 等项目提供设计与工程思路。Milkfish 用 TypeScript 独立实现相关逻辑。完整致谢及依赖许可见 [声明](NOTICE)、[第三方许可](THIRD_PARTY_LICENSES.md)与[许可边界](docs/V6-LICENSES.md)。
