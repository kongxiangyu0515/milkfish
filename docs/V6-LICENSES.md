# Milkfish V6 License & Provenance Boundaries

> **Status / 状态**: Compliance source of truth for V6 development and GitHub launch · V6 开发与开源发布合规依据  
> **Baseline / 基线**: `admin/feat-motion-preset-workbench` @ `bf8737b`  
> **Scope / 适用范围**: repository code, catalog assets, render engines, optional AE/Jianying bridges, documentation and bundled media/fonts/models  
> **Rule / 总原则**: Milkfish main track only absorbs **MIT / Apache-2.0 / CC0 1.0 / SIL OFL 1.1 / MPL-2.0** assets and original clean-room implementations. Non-commercial, copyleft GPL/AGPL, closed paid runtimes and trademark/likeness violations are isolated with hard red lines.

---

## 1. Executive Summary / 摘要

**English** — Milkfish's own code and catalog assets are intended to be released under the **MIT License**. The V6 main pipeline (Chromium CDP engine + Oil-style physics + `milkfish look`) runs with **zero paid or copyleft runtime dependencies**: only Node 22, a locally installed Chromium browser and FFmpeg are invoked. Optional After Effects and Jianying bridges are isolated adapters under `packages/jianying-cua/`; they run only when a user already holds a legitimate local license for AE or Jianying/CapCut and must never decrypt protected draft formats. Third-party projects are used strictly as **license-cleared ideas and engineering parameters reimplemented in original TypeScript**; unless a future change explicitly vendors third-party code, fonts, audio or weights (with full license texts added to root `NOTICE` / `THIRD_PARTY_LICENSES.md`), no third-party source ships in this repository.

**中文** — Milkfish 自有代码与目录资产计划以 **MIT 许可证**开源。V6 主干管线（Chromium CDP 引擎 + Oil 物理手感 + `milkfish look`）**不依赖任何付费或传染性运行时**：仅调用本机 Node 22、本地安装的 Chromium 浏览器与 FFmpeg。可选 AE 与剪映桥隔离在 `packages/jianying-cua/` 适配层，仅在用户本机已持有 AE 或剪映/CapCut 合法授权时按需启用，且绝不逆向解密受保护草稿格式。第三方项目只作为**许可证清晰的思路与工程参数参考**，由 Milkfish 用原创 TypeScript 洁净室重写；除非未来变更明确打包第三方源码、字体、音频或权重并在根目录 `NOTICE` / `THIRD_PARTY_LICENSES.md` 完整随附许可证文本，否则本仓库不分发任何第三方源码。

> **Current repository status / 当前仓库状态（honest note）**  
> At baseline `bf8737b`, root `LICENSE`, `NOTICE` and `THIRD_PARTY_LICENSES.md` do **not** exist yet. They are tracked as mandatory V7.4 launch blockers. This document defines the boundary they must follow; it does not imply those files are already present.

---

## 2. Repository License & Direct Dependencies / 本仓库许可与直接依赖

### 2.1 Milkfish Original Work / 自有原创资产

| Scope / 范围 | Paths / 路径 | License / 许可证 | Notes / 说明 |
| :--- | :--- | :--- | :--- |
| Milkfish source code, schemas, planner, MCP server, web app, renderer scripts | `packages/**`, `apps/**`, `scripts/**` | **MIT** (root `LICENSE` to be added before launch / 发布前补齐根 MIT 文件) | Original implementation; retain copyright notice and permission text when redistributing. / 原创实现，再分发须保留版权与许可文本。 |
| Catalog wireframe effects, typography and stickers | `packages/catalog/src/effects/**`, `typography/**`, `stickers/**` | **MIT** | Original deterministic SVG previews; no hardcoded colors, no third-party logos or faces. / 原创确定性 SVG 预览，无硬编码色值与第三方图形。 |
| V6 palettes (`freeform-wealth-canvas`, `editorial-mark-studio`, `obsidian-kpi-pro`) | `packages/catalog/src/palettes/*.json` | **MIT** | Original semantic token palettes; IDs and copy are de-branded and bilingual. / 原创语义色板，ID 与文案去商标化且双语洁净。 |
| V6 pacing recipes & whitelist metadata | `packages/catalog/src/recipes/*.json` | **MIT** | Original recipe mappings; parameter contract is independently authored. / 原创配方映射，参数契约独立编写。 |
| Generated registry | `packages/catalog/src/generated/**` | **MIT** (generated) | Machine output from `npm run build:registry`; never hand-edit. / 由构建脚本生成，勿手改。 |
| Synthesized SFX | `packages/audio-kit/**` | **MIT** | Deterministic procedural synthesis; no sampled commercial music. / 程序合成，无商业采样音乐。 |
| Docs and reports | `docs/**` | **MIT** | Planning references remain cited, not relicensed third-party content. / 规划引用仅作溯源说明。 |

### 2.2 Direct npm Dependencies (Baseline Manifest Summary) / 直接 npm 依赖摘要

Baseline manifests declare only permissive dependencies; authors must re-run a lockfile license audit before each release.

| Package / 包 | Declared License / 声明许可 | Role / 用途 | Boundary / 边界 |
| :--- | :--- | :--- | :--- |
| `next`, `react`, `react-dom` | MIT | Web workbench / `apps/web` | Permissive; retain notices. / 宽松许可，保留声明。 |
| `zod` | MIT | Schema validation | Permissive. |
| `typescript` | Apache-2.0 | Compiler & type tooling | Dev-only; retain NOTICE if redistributed. / 仅工具链。 |
| `vitest`, `tsx`, `@types/node`, `@types/react`, `@types/react-dom` | MIT | Tests & build tooling | Dev-only. |
| `playwright-core` | Apache-2.0 | Local browser verification | Dev-only; no bundled browser binary in Git. / 仅本地验证，不提交浏览器二进制。 |
| `@modelcontextprotocol/sdk` | MIT | MCP server transport | Server-side only. |
| `lucide-react` | ISC | UI icons | Permissive; retain notice. |
| `tailwindcss`, `@tailwindcss/postcss`, `postcss` | MIT | Web styling | Build-time / UI. |
| `@ffmpeg-installer/ffmpeg`, `@ffprobe-installer/ffprobe` | MIT wrapper packages | Local FFmpeg/FFprobe binary locators | The wrapped FFmpeg/FFprobe binaries are separate executables with their own license (LGPL-2.1+/GPL depending on build flags). They are invoked as external processes, not linked into Milkfish; do not redistribute binaries without verifying their corresponding license and source-offer obligations. / 包装包为 MIT，内置二进制适用其自身 LGPL/GPL 许可；仅作为独立进程调用，不直接链接，再分发二进制前须核验其许可与源码提供义务。 |

**Explicitly absent / 明确未引入**: no `remotion`, no `gsap`, no `@nexrender/*` runtime package, no `oil-video` package, no AGPL/GPL npm runtime, no commercial font or template bundle.

### 2.3 Media & Fonts / 媒体与字体

- All `.mp4`, `.mov`, `.png`, `.wav` and other media are ignored by `.gitignore` except four short synthesized SFX runtime sources under `assets/sfx/`. Never commit large rendered media, source footage, host portraits or screenshots of third-party programs. / 除四个程序合成音效外，媒体文件不入 Git；禁止提交成片、原片、主播肖像与第三方节目截图。
- Any future bundled font must be **SIL OFL 1.1** (or equivalently permissive) with its `OFL.txt` retained; commercial/paid fonts and scraped web fonts are forbidden. / 未来若打包字体仅限 OFL 1.1 并随附许可文本；禁止商业字体与抓取字体。
- Any future bundled Foley/music must be **CC0 1.0** or original synthesized by Milkfish. / 未来拟音与音乐仅限 CC0 1.0 或自有程序合成。

---

## 3. V6 Reference & Admission Matrix / V6 借鉴与准入边界表

### 3.1 Green List — Permitted for Idea Absorption / Engineering Parameters / 绿灯：可商用借鉴

Allowed mode: study algorithms, engineering parameters, protocol shapes and API designs, then write **original Milkfish TypeScript**. Direct vendoring of source is allowed only after retaining full copyright/license text in root `NOTICE` / `THIRD_PARTY_LICENSES.md` and confirming compatibility.

| Project / Asset | License / 许可证 | What Milkfish Absorbs / 吸收内容 | Obligations & Limits / 义务与边界 |
| :--- | :--- | :--- | :--- |
| `oil-oil/oil-video` — Free core & 3 styles (`0bbe562`) | **MIT** | Physical feel parameters (`handPull`, `springOnce(0.045)`, `crispStop`, `tug`, grab camera with `zoomDip: 0`), 240 Hz cursor drag concept, `handClock`, ASCII `rhythmScore` grammar, `look` 16 visual-accident checks, `dom-check`, `policy` levels, 8-grid / text-size / sound QA sheets. | Clean-room rewrite in `v6-physics`, `v6-cdp-engine`, `v6-look-qa.ts`; keep MIT notice if any source snippet is copied. Never absorb any paid Pro assets. / 洁净室重写；若复制片段须保留 MIT 声明；严禁吸收 Pro 资产。 |
| `whaleyxbt/claude-motion` | **MIT** | Quantified motion rules: `cubic-bezier(0.16, 1, 0.3, 1)` entrance, accelerated exits, ≥ 1 s phrase dwell, frame-0 non-black rule. | Original constants re-expressed in V6 physics and directors; retain notice on copy. |
| `Remocn/remocn` | **MIT** | "10 anti-AI-plastic prohibitions" aesthetic checklist (no neon title glow, no gradient-text abuse, single accent color, no simultaneous multi-panel pop, no fake dashboards). | Aesthetic methodology only; do not copy brand assets or demo media. |
| `inlife/nexrender` | **MIT** | Standard `nexrender-job.json` Job schema (`template`, `assets` footage/data, `actions.postrender` encode/copy). | Export bridge emits job JSON only; do not bundle Nexrender runtime or AE binaries. Retain MIT notice if schema text copied. / 仅导出 Job JSON，不打包运行时与 AE 二进制。 |
| `midrender/revideo` | **Apache-2.0** | Declarative deterministic video rendering architecture concepts. | Patent grant applies; if source copied, retain Apache-2.0 text, copyright notices and NOTICE, and mark modified files. / 若复制源码须附 Apache-2.0 文本、NOTICE 与修改声明。 |
| `LottieFiles/dotlottie-web` | **MIT** | Future V7.2 Slots / parameter replacement concept for lightweight AE Bodymovin JSON. | Only when integrated; keep MIT notice. No paid Lottie assets copied. |
| `airbnb/lottie-web` | **MIT** | Lottie player reference architecture. | Keep license text if vendored. |
| `renezander030/capcut-cli` | **MIT** | Principle of plaintext draft automation and "detect version only, do not reverse-decrypt" for Jianying/CapCut. | JSON/draft generation only; no decryption of protected formats; keep MIT notice on copy. |
| `heygen-com/hyperframes` | **Apache-2.0** | Pure HTML/CSS/JS deterministic timeline + headless Chrome frame capture + FFmpeg; `backdrop-filter` and CSS 3D techniques; Finance Explainer motion language reference. | Do not copy their 450 motion blocks or brand assets directly; if any code is reused retain Apache-2.0 + NOTICE and mark changes. / 不直接复制动效块与品牌资产；复用代码须附许可。 |
| `Vincentwei1021/video-shotcraft` | **Apache-2.0** (own code & specs) | Q2 layout-level CSS `zoom` 4× crisp rasterization fix; S5 AAC priming 2048 samples ≈ 42.67 ms compensation; Q11 mobile minimum type sizes (56 px / 32 px at 1080 short edge). | Engineering method implemented independently; do not import third-party proprietary assets or media. Retain notice if source reused. / 不引入其专有素材。 |
| `GuanYixuan/pyJianYingDraft` | **Apache-2.0** | Plaintext Jianying draft data model and workflow reference. | Independent TypeScript bridge; if code translated/copied, retain Apache-2.0, copyright notices and NOTICE. Never touch encrypted draft reverse engineering. / 独立 TypeScript 实现；保留许可与 NOTICE。 |
| `google-ai-edge/mediapipe` | **Apache-2.0** | V7.1 real-time Selfie Segmentation preview for "text behind person". | Future integration only; Apache-2.0 notice + model card license check before bundling model files. / 仅 V7.1 准入，打包模型前核验模型卡许可。 |
| CC0 1.0 Foley / music assets | **CC0 1.0** | Optional sound beds if ever bundled. | Keep provenance record; no attribution required but archive source URL. / 保留来源记录。 |
| SIL OFL 1.1 fonts | **SIL OFL 1.1** | Optional open fonts. | Retain font copyright + `OFL.txt`; do not sell fonts by themselves; renamed if reserved font name modified. / 保留字体版权与 OFL 文本。 |
| MPL-2.0 assets | **MPL-2.0** | Allowed only at file-level isolation when unavoidable. | Modified MPL files must remain MPL-2.0 with source available; do not mix into core files. Prefer MIT/Apache alternatives. / 仅文件级隔离，修改文件须以 MPL-2.0 公开。 |

### 3.2 Yellow List — Reference Only or Strict Isolation / 黄灯：仅参考思路或严格隔离

| Project / Asset | License / Restriction | Risk / 风险 | V6 Rule / 执行铁律 |
| :--- | :--- | :--- | :--- |
| **Remotion** | Custom commercial license (companies > 3 people/employees generally require paid license; resale restricted) | Commercial runtime restriction. | **Do not add `remotion` as dependency or base runtime.** Existing `exportStoryboardRemotionTsx` only emits target source text for interoperability; user installs and licenses target tool themselves. Do not copy Remotion source. / 不作为底座依赖；现有导出器仅产出目标代码字符串，用户自行安装并承担目标工具许可。 |
| **GSAP** | Standard license / paid Club plugins / competitor-use restrictions | Paid plugins and license restrictions. | **Do not add `gsap` dependency or copy plugin code.** Existing `exportStoryboardGsapTimeline` emits plain target strings only; V6 engine uses pure TypeScript math driving CSS/DOM. / 不引入依赖、不抄插件源码。 |
| **OpenChatCut / Concat / pireel / Qsnh cut-video** | **AGPL-3.0** | Strong network copyleft, incompatible with MIT main track. | Read public docs for ideas only; **never copy code, snippets, assets or derived files**. / 仅可读公开文档参考思路，严禁复制代码与派生文件。 |
| **`rembg` default weights (`bria-rmbg` / RMBG-2.0)** | Code MIT; default BRIA RMBG weights are **non-commercial** | Non-commercial model weights taint commercial output. | Do not download, bundle or call BRIA RMBG weights. If V7.1 adds local matting, hard-whitelist only `u2net` / `birefnet-portrait` / MediaPipe Selfie Segmentation and record weight license. / 严禁使用默认 BRIA 权重；仅白名单商用安全权重。 |
| **Oil Video Pro** | Paid closed-source personal license (≈ ¥99) | Closed personal license, not open-source. | Never copy Pro templates, scripts, assets or API; only MIT Free core is admitted. / 严禁复制 Pro 模板、脚本与素材。 |
| Commercial SaaS template contracts (Plainly / Creatomate) | Proprietary SaaS terms | No public source license. | Use only public protocol *ideas* (locked master + 6 typed controls + scope + modifications) reimplemented originally; never copy their templates, code or brand assets. / 仅借鉴公开协议思路，原创实现，不复制模板、代码与品牌资产。 |

### 3.3 Red List — Absolutely Forbidden / 红灯：绝对禁止

| Item / 对象 | Legal Nature / 法务性质 | Hard Prohibition / 绝对红线 |
| :--- | :--- | :--- |
| **`Vincentwei1021/video-talkcraft`** | **PolyForm Noncommercial 1.0.0** | Copy **zero** lines of code, card templates, scripts, assets or fonts. Only independently implement publicly known *methodology*: layout rotation gate, `demoteAt` yielding, 3×4 / 8-grid contact-sheet review. No mention or derived naming in bundled assets. / 严禁复制任何代码、模板与脚本；仅独立原创实现公开方法论。 |
| **`etro`**, **`RobustVideoMatting`** | **GPL-3.0** | Do not copy, link, vendor or launch as subprocess dependency of shipped runtime. / 严禁复制、链接或作为运行时子进程依赖。 |
| Any **AGPL-3.0 / GPL-3.0** code or model | Strong copyleft | Zero admission into repository or default pipeline. / 零准入。 |
| Third-party content brands — **紫荆理财 / 紫荆保险规划 / 特别分子 Mark / 深蓝保** names, logos, avatars, host portraits, original video screenshots | Trademark, copyright, portrait/likeness rights | Never use as palette/master IDs, display copy, built-in logos, avatars, sample faces or fixtures. All masters are de-branded (`freeform-wealth-canvas`, `editorial-mark-studio`, `obsidian-kpi-pro`). / 严禁作为母版 ID、文案、Logo、头像、示例人脸或固件素材。 |
| **Jianying 6.0+ encrypted draft decryption** | Reverse-engineering grey zone / EULA violation | Forbidden. Jianying bridge only detects version and handles plaintext drafts (5.9.x / CapCut); no key extraction, no protocol cracking. / 只检测版本、不逆向解密。 |
| Commercial / paid fonts, scraped web fonts, commercial music, purchased `.aep` templates redistributed in repo | Copyright / license violation | Never commit or bundle. If a user supplies their own licensed `.aep` or local font, it stays on their machine and is never redistributed. / 严禁入库与再分发。 |
| Non-commercial model weights (BRIA RMBG-2.0, etc.) | Non-commercial restriction | Never download, bundle, mirror or default to them. / 严禁下载、打包或设为默认。 |

---

## 4. Isolation Architecture / 许可证隔离架构

```mermaid
flowchart TB
  subgraph CORE["MIT Core · Zero paid / zero copyleft runtime"]
    A["@milkfish/schema · catalog · director · audio-kit · brand-kit"]
    B["apps/web · mcp-server"]
    C["scripts/render/v6-physics · v6-cdp-engine · v6-look-qa"]
    D["System tools invoked as processes<br/>Node 22 · local Chromium · FFmpeg"]
    A --> B
    A --> C --> D
  end

  subgraph ADAPTERS["Optional Adapters · User-licensed host apps only"]
    E["packages/jianying-cua<br/>exportNexrenderJob (JSON only)"]
    F["packages/jianying-cua<br/>exportJianyingBundle (plaintext drafts only)"]
    G["User's local AE + licensed .aep master"]
    H["User's local Jianying 5.9 / CapCut"]
    E --> G
    F --> H
  end

  subgraph IDEAS["License-cleared ideas · Clean-room original code only"]
    I["MIT: oil-video Free · claude-motion · remocn · nexrender<br/>dotlottie-web · lottie-web · capcut-cli"]
    J["Apache-2.0: hyperframes · video-shotcraft · pyJianYingDraft<br/>revideo · mediapipe"]
    K["CC0 1.0 audio · SIL OFL 1.1 fonts · MPL-2.0 file-isolated"]
  end

  subgraph BLOCKED["Hard red lines · Never enter repo or pipeline"]
    X["PolyForm Noncommercial: video-talkcraft"]
    Y["GPL-3.0 / AGPL-3.0: etro · RVM · OpenChatCut · Concat · pireel"]
    Z["Non-commercial weights: BRIA RMBG-2.0 · Oil Pro closed assets<br/>Third-party trademarks / logos / portraits · encrypted draft cracking"]
  end

  IDEAS -.->|"original TypeScript rewrite"| CORE
  CORE --> ADAPTERS
  BLOCKED -. "blocked by CI & review" .-> CORE
```

### 4.1 Mandatory Separation Rules / 强制隔离规则

1. **Core must not import adapter packages.** `scripts/render/**`, `packages/schema/**`, `packages/director/**`, `packages/audio-kit/**`, `packages/catalog/**` never import `packages/jianying-cua/**` or any AE/Jianying runtime.
2. **Adapters emit data, not dependencies.** Nexrender/Jianying exports are pure JSON/draft data; no `@nexrender/*` package, no AE scripting host, no Jianying plugin is installed by Milkfish.
3. **No vendored third-party source without notice.** If a future PR includes any MIT/Apache-2.0/OFL/CC0 source or asset, it must add the exact provenance and license text to root `NOTICE` / `THIRD_PARTY_LICENSES.md` in the same PR.
4. **Generated code strings are interoperability, not bundled runtime.** Exporters producing Remotion TSX / GSAP JS / AE JSX / CSS timeline are output text for user-owned tools; they must not import restricted packages into the Milkfish repo.
5. **De-branding is enforced in catalog assets.** V6 palette/recipe JSON and tests reject third-party content brand names, and no logo/face/image is embedded.

---

## 5. Asset Admission Checklist for Contributors / 贡献者资产准入清单

Before adding any palette, recipe, effect, SFX, font, template, model or bridge code:

- [ ] **Original or green-list only**: work is original clean-room code, or covered by MIT / Apache-2.0 / CC0 1.0 / SIL OFL 1.1 / MPL-2.0 with full license text archived.
- [ ] **No red-line source**: searched diff contains no PolyForm Noncommercial, GPL, AGPL, Oil Pro closed code, or non-commercial model weights.
- [ ] **No new paid runtime**: `package.json` / lockfile adds no Remotion, GSAP paid package, Nexrender runtime or commercial SDK.
- [ ] **Trademark & likeness clean**: IDs, names, descriptions, fixtures and previews contain no third-party brand names, logos, avatars, host faces or program screenshots; Chinese copy is pure Chinese, English copy is pure English.
- [ ] **No media bloat**: no `.mp4`/`.mov`/large `.png`/`.wav` committed; only original procedural assets or tiny sythesized SFX remain.
- [ ] **Font/audio provenance**: OFL font includes `OFL.txt`; CC0 audio records source URL; synthesized SFX documented as original.
- [ ] **Attribution updated**: if any third-party code/asset is directly reused, root `NOTICE` / `THIRD_PARTY_LICENSES.md` is updated in the same PR with copyright line, license name, source URL and modification notice.
- [ ] **Catalog gates pass**: `npm run check:assets`, `npm run typecheck`, `npx vitest run packages/catalog` all exit 0.

---

## 6. Provenance Map for V6 Line C Deliverables / V6 线 C 产物溯源映射

| Deliverable / 产物 | Location / 路径 | Origin / 来源 | License / 许可 |
| :--- | :--- | :--- | :--- |
| Palette `freeform-wealth-canvas` | `packages/catalog/src/palettes/freeform-wealth-canvas.json` | Original clean-room palette (warm white board, deep ink, blue/gold accents) | MIT |
| Palette `editorial-mark-studio` | `packages/catalog/src/palettes/editorial-mark-studio.json` | Original clean-room palette (paper `#F7F4EC`, deep ink, Klein blue, amber highlight) | MIT |
| Palette `obsidian-kpi-pro` | `packages/catalog/src/palettes/obsidian-kpi-pro.json` | Original clean-room palette (obsidian dark, champagne gold, coral warning) | MIT |
| Recipe `freeform-wealth-canvas` | `packages/catalog/src/recipes/freeform-wealth-canvas.json` | Original recipe + Plainly/Creatomate-style whitelist metadata; binds existing catalog effects only | MIT |
| Recipe `editorial-mark-studio` | `packages/catalog/src/recipes/editorial-mark-studio.json` | Original recipe + whitelist metadata; binds existing catalog effects only | MIT |
| Recipe `obsidian-kpi-pro` | `packages/catalog/src/recipes/obsidian-kpi-pro.json` | Original recipe + whitelist metadata; binds existing catalog effects only | MIT |
| V6 catalog contract tests | `packages/catalog/src/__tests__/v6-master-assets.test.ts` | Original test suite (13 tokens, WCAG AA, bilingual purity, whitelist tags, brand blocklist, planner fallback safety) | MIT |
| V6 architecture handbook | `docs/V6-ARCHITECTURE.md` | Original synthesis of authoritative V6 master plan; cites public project methodologies | MIT |
| V6 license boundary handbook | `docs/V6-LICENSES.md` | Original compliance synthesis; upstream license statuses to be re-verified before vendoring | MIT |

**No third-party code, template, font, audio or model weight is bundled by these deliverables.** / 上述交付不打包任何第三方源码、模板、字体、音频或模型权重。

---

## 7. Pre-Launch Compliance Blockers (V7.4) / 开源发布前必须补齐项

The following are required before making the repository public or publishing packages to npm:

1. Add root **`LICENSE`** with the MIT license text and copyright holder.
2. Add root **`NOTICE`** and **`THIRD_PARTY_LICENSES.md`** listing every MIT / Apache-2.0 / CC0 / OFL / MPL-2.0 reference or asset actually reused, with source URL, commit/version, copyright line and modification note.
3. Run a full lockfile license scan and archive the result; remove any transitive dependency that pulls in GPL/AGPL/commercial restricted code into the distributed web bundle.
4. Re-verify upstream `LICENSE` files at pinned commits for every green-list project before copying any code; this document reflects the master-plan audit date 2026-12-24.
5. Remove private local paths, personal drive paths, research screenshots of third-party programs and any real-footage references from tracked docs; confirm `git ls-files` contains no `.mp4`/large `.png` media.
6. Confirm public web pages, README and sample fixtures contain no third-party trademarks, logos, avatars or host likenesses; V6 masters remain the three de-branded IDs.
7. Keep the template-export wording accurate: Remotion/GSAP AE/剪映 outputs are interoperability strings only, with no bundled restricted runtime.

---

## 8. License Change Control / 许可变更控制

- Any proposed change to this boundary table requires explicit maintainer review and a linked QA Gate record under `docs/qa/`.
- If an upstream project changes its license, immediately open an issue, mark the reference as **pending**, and stop copying any new code from it until re-cleared.
- When in doubt, prefer **original implementation + permissive reference only**; a feature is never worth contaminating the MIT main track with copyleft, non-commercial or trademark liability.
