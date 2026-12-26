# Milkfish 项目地图

[中文快速入门](README.md) · [English](README.en.md) · [架构](docs/ARCHITECTURE.md) · [公开协议](docs/PROTOCOL.md)

## 1. 创作者工作流

Milkfish 是渲染器无关的可视化动效分镜中间层。打开[工作台](http://localhost:3000/)后，先找动效或花字，再复制标注或加入分镜篮，接着调参与连播预览，最后导出剪映草稿或连接 AI 工具。需要从字幕开始规划时，可试用[出片向导](http://localhost:3000/wizard)。

工作流条由 `WorkflowRibbon` 提供。四个可选回调依次是 `onFocusSearch`、`onOpenDeck`、`onPreviewFirst`、`onOpenMcp`。未绑定的步骤仅展示说明。折叠状态保存在 `milkfish.workflowRibbon.collapsed.v1`，存储不可用时仍可操作。

## 2. 资产与数据源

| 注册表字段 | 内容 | 项数 |
| --- | --- | ---: |
| `assets.typography` | 花字 | 442 |
| `assets.stickers` | 贴纸 | 173 |
| `effects` | 动效 | 280 |
| `palettes` | 色板 | 70 |
| `assets.recipes` | 配方 | 47 |
| 五类合计 | 独立资产 | **1,012** |
| `templates` | 另计的场景套餐 | 15 |

[创作者手册](docs/CREATOR-EFFECTS-HANDBOOK.md)供人查阅，[分类索引](templates/effects-taxonomy.json)记录稳定编号。资产源在 `packages/catalog/src`，修改后运行 `npm run build:registry`。工作台、静态接口和 MCP 读取同一份生成结果。外部模板索引与内置套餐分开管理。

## 3. 30 秒连接 AI 工具

打开「连接 AI / MCP」向导，选择 Claude Desktop、Cursor、Orca 或其他客户端，复制或下载配置，导入后测试连接。剪映用户可直接导出草稿，无需配置 MCP。

| 入口 | 用途 |
| --- | --- |
| `/api/mcp` | 通过可流式传输的 HTTP 调用工具 |
| `npm run mcp:stdio` | 在仓库根目录启动本地标准输入输出服务 |
| `/llms.txt` | 发现静态资源 |
| `/registry.json`、`/registry.json?v=2` | 兼容旧客户端或获取含场景套餐的新版注册表 |
| `/spec/{id}.md` | 用动效标识读取单项规格 |

离线交接时可复制分镜提示词，附上四帧关键帧拼图。涉及金额、比例或区间时，逐项核对原文中的数字、单位和限定词。

## 4. 3 分钟启动与部署边界

在 Node.js 22 环境中从仓库根目录运行

```sh
npm ci && npm run build:registry && npm run dev
```

Vercel 上选择 Next.js，根目录设为 `apps/web`，允许构建访问外部工作区，构建命令为 `npm run build`。工作台和 HTTP MCP 可一起部署。本地素材、视频渲染和桌面编辑器留在本机。

`CompanionBanner` 无需参数。挂载后只请求同源的 `/api/companion/status`。仅在非 Vercel 环境且主机名为 `localhost` 或 `127.0.0.1` 时，服务端才会探测本机 3001 端口，限时 500 毫秒。未检测到 ShotCraft 时仍返回 200，页面隐藏联动入口。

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

## 6. 贡献与验证

按[贡献指南](CONTRIBUTING.md)使用 `npm run new:effect` 创建动效。预览只用色板令牌，以 `resolvePhaseProgress` 计算三阶段进度。使用 `npm run build:handbook` 同步手册和编号。运行以下检查前先暂存计划提交的文件。

```sh
npm run check:assets
npm run check:oss-hygiene
npm run typecheck
npm test
npm run build
```

卫生门禁检查当前 Git 追踪路径及其工作区文本，不清理历史提交。首次公开仓库前应另行审查拟发布的历史。浏览器验证方式见[工程协作指南](AGENTS.md)。

## 7. 许可证与参考

Milkfish 自有代码和资产按 [MIT](LICENSE) 开源。主流程无需付费或受限动效运行时。使用剪映和 After Effects 时需自行取得授权，[商业工程和素材](docs/EXTERNAL-AEP-TEMPLATES.md)保留在本地。感谢 Oil Video、Hyperframes、video-shotcraft、Nexrender 等项目。完整来源见 [NOTICE](NOTICE)、[第三方许可](THIRD_PARTY_LICENSES.md)和[许可边界](docs/V6-LICENSES.md)。
