# Milkfish V6 Architecture

> **Status / 状态**: V6 architecture handbook for contributors · V6 面向开源贡献者的架构手册  
> **Baseline / 基线**: `admin/feat-motion-preset-workbench` @ `bf8737b` (V2.5: 58 wireframe presets, 16 palettes, 15 templates, 3 recipes)  
> **Source of truth / 权威输入**: `v6-master-architecture-plan.md` (Antigravity, 2026-12-24)  
> **License / 许可**: Milkfish original code and assets are released under MIT; see [V6-LICENSES.md](./V6-LICENSES.md).

---

## 1. Executive Summary / 摘要

**English** — Milkfish V6 is a **hybrid motion production system** built on one **System of Record** and two interchangeable execution tracks. The default main track is 100% open-source and zero-license-cost: it renders deterministic HTML/CSS 3D frames through headless Chromium CDP (`window.renderAt(t)`), drives motion with Oil-style physical feel curves, enforces financial fact integrity in `@milkfish/director`, and gates every delivery with the `milkfish look` automatic visual QA loop. The optional pro track plugs into a local After Effects installation through a standard Nexrender job (`exportNexrenderJob`) or exports plaintext Jianying 5.9 / CapCut drafts (`exportJianyingBundle`) without reverse-engineering encrypted formats. The main MP4 pipeline never depends on AE, Jianying, Remotion, GSAP, or any paid runtime.

**中文** — Milkfish V6 是「**单一事实源 + 双轨可插拔执行层**」的混合动效生产系统。默认主干路线完全开源、零软件授权费：用无头 Chromium CDP 逐帧渲染确定性 HTML/CSS 3D（`window.renderAt(t)`），用 Oil 风格物理手感曲线驱动动作，用 `@milkfish/director` 守住金融事实与版式轮换门禁，并用 `milkfish look` 自动视觉 QA 闭环做交付前硬拦截。可选专业增强路线通过标准 Nexrender Job（`exportNexrenderJob`）驱动本机 After Effects 渲染 `.aep` 母版，或通过明文草稿桥（`exportJianyingBundle`）交付剪映 5.9 / CapCut；主 MP4 管线绝不依赖 AE、剪映、Remotion、GSAP 或任何付费运行时。

### 1.1 Design Principles / 设计原则

| Principle / 原则 | English | 中文 |
| :--- | :--- | :--- |
| Single source of truth | One director IR, one fact gate, one param contract, one audio master bus. | 同一套导演中间表示、零编造闸门、参数契约与音频母带总线。 |
| Deterministic by construction | Every frame is a pure function of `timeMs`. No wall clock, no randomness, no CSS `@keyframes`. | 每一帧都是 `timeMs` 的纯函数，禁止墙上时钟、随机数与 CSS 关键帧。 |
| Open by default | Only Node 22 + Chromium + FFmpeg are required; everything runs offline and free. | 仅依赖 Node 22、Chromium 与 FFmpeg，可完全离线免费运行。 |
| Pluggable, never load-bearing | AE and Jianying bridges are optional adapters that consume the same director IR. | AE 与剪映桥只是可插拔适配器，消费同一导演 IR，不承担主链路。 |
| No dirty copy, no trademarks | Master IDs and display copy are de-branded and bilingual; third-party logos, faces and brand names are never bundled. | 母版 ID 与文案去商标化且双语洁净，不内置第三方 Logo、人脸与品牌名。 |
| Facts over flair | Financial numbers, risk sentences and disclaimers are verified before rendering; risk beats stay calm. | 金融数字、风险句与免责声明先校验后渲染；风险台词保持克制。 |

---

## 2. Hybrid Architecture / 混合架构

### 2.1 Mermaid Overview

```mermaid
flowchart TB
  subgraph SOR["System of Record · 事实源与导演层"]
    IN["Footage · Audio · SRT"] --> ASR["@milkfish/asr-bridge<br/>word-level timing"]
    ASR --> DIR["@milkfish/director<br/>V6 rhythm + layout gate"]
    FACT["Fact Gate<br/>verifyNumbers · calm-risk"] -.-> DIR
    PARAM["Param Contract<br/>6 control types · scope · modifications"] -.-> DIR
    DIR --> IR["Storyboard IR"]
    BRAND["@milkfish/brand-kit<br/>safe area · WCAG · footer"] -.-> IR
    CAT["@milkfish/catalog<br/>58 effects · 19 palettes<br/>15 templates · 6 recipes"] -.-> IR
    WEB["apps/web + MCP<br/>/llms.txt · /registry.json · /api/mcp"] -.-> CAT
  end

  IR --> MAIN{"Execution Track<br/>执行轨"}
  IR --> PRO{"Optional Pro Track<br/>可选增强"}

  subgraph MAINTRACK["Main Track · Open-source zero-cost default 主干开源路线"]
    PHYS["v6-physics<br/>handPull · springOnce · crispStop · tug<br/>cursor drag · grab camera · handClock"]
    TPL["3 V6 masters<br/>freeform-wealth-canvas<br/>editorial-mark-studio<br/>obsidian-kpi-pro"]
    CDP["v6-cdp-engine<br/>Node 22 CDP · renderAt(t)<br/>Page.captureScreenshot → FFmpeg<br/>CSS zoom 4× · AAC +42.67 ms compensation"]
    AUDIO["@milkfish/audio-kit<br/>12 synthesized SFX · -14 LUFS master"]
    LOOK["v6-look-qa.ts<br/>milkfish look · 3 QA sheets + JSON<br/>blocking / advisory policy"]
    PHYS --> CDP
    TPL --> CDP
    AUDIO --> CDP
    CDP --> LOOK
    LOOK -->|"blocking = 0"| OUT1["MP4 1080×1920 · 30 fps"]
  end

  subgraph PROTRACK["Optional Pro Bridges · Only when host app is licensed 按需外挂"]
    NEX["exportNexrenderJob<br/>nexrender-job.json<br/>local AE aerender"]
    JY["exportJianyingBundle<br/>plaintext Jianying 5.9 / CapCut draft<br/>version detect only · no decryption"]
  end

  PRO --> NEX --> OUT2["AE-rendered MP4 / .aep master"]
  PRO --> JY --> OUT3["Editable NLE timeline"]
```

### 2.2 Two Tracks, One Contract / 双轨共用同一契约

| Dimension / 维度 | Main Track · 主干路线（默认） | Pro Bridge Track · 增强路线（可选） |
| :--- | :--- | :--- |
| Runtime prerequisites | Node 22, Edge/Chrome, FFmpeg | Licensor-installed After Effects and/or Jianying 5.9.x / CapCut |
| Target share | ~90% of daily production | ~10% complex particles, purchased `.aep` masters, manual NLE polish |
| Engine | `scripts/render/v6-physics/` + `scripts/render/v6-cdp-engine/` + `scripts/render/v6-look-qa.ts` | `packages/jianying-cua/` Nexrender & Jianying export bridges |
| Input | Same `@milkfish/director` plan, fact gate and whitelist params | Same plan and whitelist params serialized into job assets or draft fields |
| Dependency direction | Main pipeline must not import AE/Jianying/Nexrender runtime | Bridges may be removed without breaking main rendering |

---

## 3. Four-Layer Composition / 四层合成架构

V6 keeps the five moats from V2.5 intact and adds an execution-grade render stack on top of them.

```mermaid
flowchart LR
  L1["Layer 1 · Protocol & Math<br/>@milkfish/schema"] --> L2["Layer 2 · Catalog & Director<br/>@milkfish/catalog · @milkfish/director"]
  L2 --> L3["Layer 3 · Render & QA<br/>v6-physics · v6-cdp-engine · v6-look-qa"]
  L3 --> L4["Layer 4 · Delivery & Bridges<br/>milkfish look · Nexrender · Jianying"]
  L2 --> AI["AI Protocol Surface<br/>MCP · llms.txt · registry.json · spec"]
```

| Layer / 层 | Components / 组件 | Responsibility / 职责 |
| :--- | :--- | :--- |
| **Layer 1 — Protocol & Math** | `@milkfish/schema`, `@milkfish/audio-kit`, `@milkfish/asr-bridge` | Zero-UI schemas, timing math, storyboard compiler, deterministic audio synthesis and word-level alignment. / 零界面 Schema、时间数学、分镜编译器、确定性音频合成与词级对齐。 |
| **Layer 2 — System of Record** | `@milkfish/director`, `@milkfish/catalog`, `@milkfish/brand-kit`, `@milkfish/planner` | Financial fact gate, layout-rotation gate, ASCII rhythm score, de-branded palettes & recipes, brand safe areas. / 金融事实闸门、版式轮换门禁、节奏谱、去商标化色板与配方、品牌安全区。 |
| **Layer 3 — Render & QA** | `scripts/render/v6-physics/`, `scripts/render/v6-cdp-engine/`, `scripts/render/v6-look-qa.ts` | Physical easing, cursor/camera interaction, Chromium CDP capture, AAC primed audio mux, automated visual audit. / 物理手感曲线、光标与相机交互、Chromium CDP 逐帧捕获、AAC 补偿混音、自动视觉审计。 |
| **Layer 4 — Delivery & Bridges** | MP4 master, `milkfish look` reports, Nexrender job export, Jianying bundle export, web/MCP surfaces | Deliver verifiable masters to creators and machine-readable specs to agents; export to AE/Jianying when requested. / 向创作者交付可审片母带、向智能体提供机器可读规范，并按需导出 AE 与剪映工程。 |

### 3.1 Core Moat Modules Retained / 保留的五大护城河

1. **`@milkfish/director`** — multi-domain offline planning, zero-fabrication number audit (`v5-facts`), verbatim risk/negative sentence preservation (`calm-risk`), keyword-anchored beats (`beatAnchorText` + `triggerOffsetMs`), plus V6 `rhythmScore`, `demoteAtMs` and layout-rotation gate.
2. **`@milkfish/asr-bridge`** — offline-first word-level alignment with local recognizer discovery (FunASR / faster-whisper / whisper.cpp / VAD degradation) and finance glossary protection.
3. **`@milkfish/audio-kit`** — 12 procedurally synthesized 48 kHz SFX, safe FFmpeg filter graphs, `-14 LUFS / -1.5 dBTP / LRA 11` master, 12 dB BGM sidechain ducking and automatic excitement-SFX suppression on risk beats. V6 final audio always passes through this single bus to avoid double `loudnorm` drift.
4. **`@milkfish/brand-kit`** — brand packs, finance disclaimer footer, WCAG 2.1 primary-text contrast and 9:16 safe-area audit.
5. **`apps/web` + `@milkfish/mcp-server`** — bilingual workbench, `/wizard`, streamable HTTP `/api/mcp`, stdio MCP, `/llms.txt`, `/registry.json`, `/spec/[id]`.

### 3.2 V6 De-Branded Masters & Catalog Pairing / V6 去商标化母版与目录配对

All three V6 master palettes ship with full 13 semantic tokens, WCAG 4.5:1 primary-ink contrast and a same-ID pacing recipe. They are pure clean-room assets: no third-party trademarks, logos, portraits or copied template code.

| Master ID / 母版 ID | Palette mode | Intent / 定位 | Transition whitelist / 允许转场 | Transition blacklist / 禁用转场 |
| :--- | :--- | :--- | :--- | :--- |
| `freeform-wealth-canvas` | light (`#FAF7F0`, `#FFFFFF`) | Infinite dotted warm-white board, deep ink + professional blue/gold, policy clause breakdown / 无边点阵暖白板、条款拆解 | hand-pull camera drag, paper tear flip, stamp slam / 手势抓取转镜、撕纸翻页、印章落版 | `slidePush`, `irisReveal`, fade-only / 机械推滑、光圈转场、纯淡入淡出 |
| `editorial-mark-studio` | light (`#F7F4EC`, `#FFFDF7`) | Warm paper evidence gallery, deep ink + Klein blue + amber highlighter, 3D evidence windows & macro explainers / 暖宣纸证据画廊、三维证据窗与宏观解读 | evidence-window tilt, anchor handoff, stamp slam / 证据窗倾转、锚点交接、印章落版 | `slidePush`, `irisReveal`, fade-only |
| `obsidian-kpi-pro` | dark (`#0B0D12`, `#12161F`) | Obsidian data wall, champagne gold + coral warning, metallic display type & frosted dual-pane KPI / 曜石黑金数据大屏、磨砂双栏 | 3D card flip, odometer roll, stamp slam / 三维翻转、数字滚轮、微震落章 | `slidePush`, `irisReveal`, fade-only |

**Catalog files / 目录落点**

- Palettes: `packages/catalog/src/palettes/{freeform-wealth-canvas,editorial-mark-studio,obsidian-kpi-pro}.json`
- Pacing recipes & contract metadata: `packages/catalog/src/recipes/{freeform-wealth-canvas,editorial-mark-studio,obsidian-kpi-pro}.json`
- Contract tests: `packages/catalog/src/__tests__/v6-master-assets.test.ts`
- Generated registry: `packages/catalog/src/generated/*` (always regenerate with `npm run build:registry`; never hand-edit)

Each recipe records its Plainly/Creatomate-style whitelist contract in structured tags (`contract:plainly-creatomate-whitelist`, `controls:...`, `scope:...`, `modifications:patch`, `allow-transitions:...`, `deny-transitions:...`, `scenario:...`) and pure-Chinese whitelist/blacklist prose. V6 recipes only reuse intents already covered by `evidence-first`, so the planner fallback path remains additive and deterministic.

### 3.3 Anti-AI-Plastic Visual Rules / 反 AI 塑料感视觉规则

- Entrance curve: `cubic-bezier(0.16, 1, 0.3, 1)` (`aeExpoOut`); exit accelerates to about half the entrance duration.
- Minimum reading hold ≥ 1.0 s after an accent; frame 0 is never black.
- At most one primary accent color per film; no neon glow behind titles, no gradient-text spam.
- No multi-panel pop-in on the same frame; never fake a dashboard with invented metrics.
- Depth is real: darkened soft-focus background, CSS 3D `perspective(...) rotateY(...)`, `backdrop-filter: blur(...)`, and layout-level `zoom` for crisp scaled text.
- Forbidden transitions in V6 masters: `slidePush`, `irisReveal`, cross-fade-only page swaps, and any linear constant-speed slide.

---

## 4. Deterministic Chromium CDP Render Protocol / 确定性 Chromium CDP 渲染协议

### 4.1 Frame Lifecycle

```mermaid
sequenceDiagram
  participant R as Node 22 Orchestrator
  participant C as Headless Chromium / Edge
  participant F as FFmpeg (image2pipe)
  participant A as audio-kit mix
  R->>C: Launch with native WebSocket CDP
  R->>C: Page.navigate to deterministic page
  R->>C: Override clock + expose window.renderAt(timeMs, meta)
  loop For each frame i at t = i * 1000 / fps
    R->>C: Runtime.evaluate renderAt(t)
    C-->>R: resolve after paint
    R->>C: Page.captureScreenshot (PNG)
    R->>F: write PNG frame to stdin
  end
  R->>A: Mix 12 SFX, duck BGM, apply -14 LUFS master
  R->>A: Shift SFX by AAC priming offset (+42.67 ms default)
  A->>F: mux H.264 video + 48 kHz AAC audio
  F-->>R: MP4 master
```

### 4.2 Page-Side Determinism Contract / 页内确定性契约

Every V6 template page must satisfy all of the following:

1. Expose a single pure entry point: `window.renderAt(timeMs, meta)`, where `timeMs` is in `[0, durationMs]`.
2. Inject a frozen clock: override `Date.now`, `performance.now` and timers with values derived from `timeMs`; never allow wall-clock time to reach layout or paint.
3. Ban non-deterministic APIs in render templates and effect previews: `Math.random()`, `Date.now()`, `requestAnimationFrame`, `setInterval`, `setTimeout`, `@keyframes`, `performance.now()`.
4. Two renders at the same `timeMs` must produce pixel-identical frames (verified by double-render hash tests).
5. Template state is a pure function of `{ timeMs, durationMs, timing, aspectRatio, palette, params }`.

### 4.3 Chromium Probes / 浏览器探测顺序

The engine auto-discovers a local browser in this order: `MILKFISH_CHROMIUM` → `CHROME_PATH` → `msedge.exe` → `chrome.exe`. Zero extra npm packages are required: Node 22's native WebSocket drives CDP directly, and `Page.captureScreenshot` PNG bytes stream to FFmpeg through `image2pipe`.

### 4.4 ShotCraft Engineering Fixes / 两项工程级修复

| Fix / 修复 | Root Cause / 根因 | V6 Implementation / 实现 | Acceptance / 验收 |
| :--- | :--- | :--- | :--- |
| **Q2 — Crisp zoomed 3D text** | Chromium rasterizes a 3D-composited layer before `transform: scale()`, causing blur and edge shimmer. | Use layout-level CSS `zoom` with 4× crisp rasterization for perspective docs, evidence windows and magnifier regions. | 3D and magnified text edges stay sharp; no double-image ghosting. |
| **S5 — AAC priming audio sync** | AAC encoder priming inserts a fixed 2048 samples (~42.67 ms ≈ 1.28 frames at 30 fps) delay in the audio stream. | `audio-sync.ts` subtracts the measured/configurable priming offset (default `42.67 ms`) from every SFX trigger before mux. | Picture peak and SFX peak differ by ≤ 1 frame; A/V stream duration delta ≤ 33 ms. |

### 4.5 Audio & Composite / 音频与底片合成

- All SFX and music go through `@milkfish/audio-kit`; never run a second loudnorm pass downstream.
- Target master: `-14 LUFS` integrated (V6 sample target `-14.5 ± 1.0`), true peak ≤ `-1.5 dBTP`, LRA 11.
- Dual-layer compositing with real footage: background dimmed and softly blurred (`brightness(0.42)` + radial vignette + depth-of-field blur) to separate foreground 3D and frosted glass layers.
- Output contract for vertical social masters: 1080×1920, 30 fps, exact frame count (e.g. 600 frames for 20.000 s), H.264 + 48 kHz AAC.

---

## 5. Oil-Style Physical Feel Library / Oil 物理手感曲线库

Location: `scripts/render/v6-physics/` (`easings.ts`, `cursor-drag.ts`, `grab-camera.ts`, `hand-clock.ts`, `templates/*`). Every curve is deterministic pure math of normalized progress `u ∈ [0, 1]`.

| Primitive / 原语 | Formula / Behavior | Use / 用途 |
| :--- | :--- | :--- |
| `handPull(u)` | Hand-speed peak near 40% progress, end velocity exactly zero. | Hand-drag board moves / 手抓拖拽移动 |
| `springOnce(u, 0.045)` | Single 4.5% overshoot, fully settled at `u = 1` with no lingering wobble. | Card landing, stamp settle / 卡片落位、印章落定 |
| `crispStop(u)` | `1 - (1 - u)^4.2` fast ease-out with a decisive stop. | Panel snap and drop / 面板干脆落位 |
| `snapCut(u)` | Hard midpoint cut with matched subject centers; no dissolve. | Match cuts / 动作接切 |
| `tug(u)` | Three acceleration pulls while grabbed + four inertial deceleration segments after release, C1 velocity-continuous. | Grab-and-fling interactions / 抓取甩动交互 |
| `dealDelay` | Staggered deal offsets across sibling items. | Sequence card reveals / 错峰发牌 |
| `aeExpoOut` | `cubic-bezier(0.16, 1, 0.3, 1)`. | Standard entrance / 标准入场 |
| `cameraShake(u, 120 ms)` | 120 ms decaying shake with `1.032×` edge bleed to prevent black borders. | Stamp impact, slam accents / 落章微震与强调 |

**Interaction primitives / 交互原语**

- `cursor-drag.ts`: 240 Hz discrete sampled cursor drag (arc flight + press squash + 1:1 locked dragging + neighbor `collideSlam` wobble rebound).
- `grab-camera.ts`: infinite-canvas grab camera with `zoomDip: 0`, fixed-anchor logarithmic zoom, and multi-stage grab-and-glide. Never use `slidePush`, `irisReveal`, or fade-only page swaps.
- `hand-clock.ts`: `handClock(startMs, distancePx)` returns `{ startMs, peakMs, endMs }`; `peakMs` is the canonical SFX trigger so picture and sound share one physical clock.

### 5.1 Sound-Picture Rhythm Score / 声画节奏谱

`@milkfish/director` emits `rhythmScore` ASCII beat strings using `~ . : o ! ' * # _ -`:

- At most **one** accent `!` per line, bound to `beatAnchorText` / `onsetMs`.
- After `!`, reserve at least two silent beats (`--`) for ≥ 1.0 s reading dwell.
- Risk / negative / non-guaranteed finance sentences (`isRiskOrNegative`) downgrade to `_` or `-`; no `!` and no celebratory SFX (`cash-chime`, celebratory `impact-boom`).

---

## 6. Director V6 Gates / 导演 V6 门禁

### 6.1 Layout-Rotation Gate / 版式轮换门禁

Each shot models `presenterForm` (full-screen talk / circular PiP / soft-focus background / no-person full frame) × `containerKind` (infinite board / 3D evidence window / obsidian terminal / frosted dual pane / light capsule) × `cardType`.

- No three consecutive shots may share the same `presenterForm + containerKind` pair.
- A single `cardType` must stay ≤ 1/3 of total shots when shot count ≥ 4.
- The auto-balancer first switches to an alternate container in the same domain; if impossible it returns an explicit `blocking` diagnostic.

### 6.2 `demoteAt` Yielding / 同屏让位

When multiple elements share the frame, the director emits explicit `demoteAtMs` timestamps to dim or exit secondary elements, preventing card pile-up. Clean-room methodology inspired by public editing patterns; implementation is independent original code.

---

## 7. Plainly / Creatomate-Style Whitelist Param Contract / 风格参数白名单契约

Milkfish masters are locked. Creators and AI agents may only mutate whitelisted dynamic parameters. The contract is shared by the main track and the AE/Jianying bridges so every downstream export has identical guardrails.

### 7.1 Allowed Control Types / 允许的六类强类型控件

| Control / 控件 | Payload | Example / 示例 | Bridge mapping / 导出映射 |
| :--- | :--- | :--- | :--- |
| `enum` | one of declared option strings | `trend: "up"` | AE `Source Text` lookup / draft text segment |
| `colorToken` | semantic token key only | `accent` → `palette.tokens.accent` | AE `Color` via resolved token / draft color |
| `text` | escaped plain text | `headline` | AE `Source Text` / draft text |
| `slider` | bounded numeric range step | `opacity: 0.85` | AE `Scale`/`Position`/expression input / draft keyframe |
| `checkbox` | boolean | `showGuides: true` | AE `Opacity`/visibility expression / draft switch |
| `point` | normalized `[x, y]` in `[0, 1]` | `target: [0.75, 0.25]` | AE `Position` / draft anchor |

### 7.2 Scope & Modifications / 作用域与补丁映射

- `scope`: `shot` (single shot), `scene` (scene group) or `global` (whole film).
- `modifications`: explicit patch list resolved deterministically in order; later scopes override earlier ones.
- Every path must target a declared whitelisted control. Unknown paths fail validation.

### 7.3 Rejected Fields / 明确拒绝的字段

- Easing curves or timing curve overrides.
- Layer order / z-index / z-order overrides.
- Arbitrary raw hexadecimal colors; colors may only reference semantic tokens.
- Free-form HTML/SVG injection or unbounded script expressions.
- Any `text`/numeric change must pass `verifyNumbers` (financial zero-fabrication) before it reaches a renderer or export bridge.

Illustrative contract shape / 契约示意：

```json
{
  "version": "6.0",
  "templateId": "obsidian-kpi-pro",
  "scope": "shot",
  "controls": [
    { "key": "headline", "type": "text", "scope": "shot" },
    { "key": "accent", "type": "colorToken", "scope": "scene", "options": ["accent", "accentAlt", "highlight"] },
    { "key": "trend", "type": "enum", "scope": "shot", "options": ["up", "down"] },
    { "key": "value", "type": "slider", "scope": "shot", "min": 0, "max": 100, "step": 0.01 },
    { "key": "showGuides", "type": "checkbox", "scope": "global" },
    { "key": "target", "type": "point", "scope": "shot" }
  ],
  "modifications": [
    { "scope": "shot", "key": "headline", "value": "Retention Overview" }
  ]
}
```

> Protocol design is aligned with commercial template parameter contracts (Plainly/Creatomate style) but implemented independently in Milkfish. No commercial SaaS code or assets are bundled.

---

## 8. `milkfish look` Automatic Visual QA / 先做再看自动视觉 QA

Location: `scripts/render/v6-look-qa.ts`. Every render can be audited before delivery; the command consumes any rendered MP4 plus page/event metadata and produces three visual sheets and a machine-readable JSON report.

### 8.1 Outputs / 产出

| Artifact / 产物 | Contents / 内容 |
| :--- | :--- |
| `qa-sheet.png` | 8-cell high-resolution contact sheet across the whole film. / 全片 8 格高清联络图 |
| `look-text.png` | Phone-actual-size typography plate for small-screen readability. / 手机实寸字号检验图 |
| `look-sound.png` | Audio energy waveform aligned with motion peaks; red bars flag visual cuts with no SFX and silent gaps > 0.8 s. / 声画能量对位图与静音/无声红条 |
| JSON diagnostic report | Full DOM geometry, timing, loudness and policy findings. / 完整诊断 JSON |

### 8.2 Blocking Checks / 阻断级检查

- Text bounding-box overflow / clipping outside the frame.
- Text collisions with overlap area > 25%.
- 9:16 platform safe-area intrusion (top status bar, right like rail, bottom caption zone).
- Mobile font minima at 1080 short edge: main subtitle < 56 px, auxiliary label < 32 px.
- Disclaimer footer occluded or clipped.
- Empty/black transition frames or NaN coordinates.
- Audio silence gaps or missing sync at core scene changes; A/V stream duration delta > 33 ms.

### 8.3 Policy Levels / 策略分级

- `blocking`: hard failure, non-zero exit code; the film must not ship.
- `advisory`: aesthetic and polish suggestions; reported but non-fatal.

Acceptance gate: `blocking === 0` and deterministic double-render pixel equality for the same `timeMs`.

### 8.4 VETO Red Lines / 六条一票否决红线

1. **VETO-1 — Physical feel & depth**: dimmed soft-focus depth, real `backdrop-filter` + CSS 3D perspective, at least one Oil physical interaction, zero > 0.8 s frozen frames or mechanical linear slides.
2. **VETO-2 — Crispness & mobile readability**: sharp 3D/zoom text via CSS `zoom`, font minima 56 px / 32 px at 1080×1920, safe-area compliant, zero clipped or > 25% overlapping text.
3. **VETO-3 — Sync & AAC bite**: 1080×1920, 30 fps, A/V delta ≤ 33 ms, AAC priming compensation implemented, loudness `-14.5 ± 1.0 LUFS`, true peak ≤ -1.5 dBTP, no silent bars at core cuts.
4. **VETO-4 — Zero financial fabrication & calm risk**: every number/product/term traceable to the source audio; risk/negative sentences never trigger celebratory stamp or excitement SFX; disclaimer always visible.
5. **VETO-5 — Layout diversity & `look` zero blocking**: layout-rotation gate passed, `blocking: 0`, deterministic replay.
6. **VETO-6 — License & de-branding compliance**: no PolyForm Noncommercial / AGPL / GPL / Oil Pro / non-commercial BRIA weights; no new Remotion/GSAP paid runtime; no third-party logos, avatars or host likeness; no large media committed.

---

## 9. Pluggable Export Bridges / 可插拔导出桥

Bridges live in `packages/jianying-cua/`. They consume the same director plan and whitelist params. The main MP4 pipeline never imports or requires them.

### 9.1 Nexrender After Effects Bridge / Nexrender AE 桥

`exportNexrenderJob(plan, options)` emits a standard `inlife/nexrender` (MIT) Job JSON:

- `template`: `{ src, composition, frameStart, frameEnd, outputModule, outputExt }`.
- `assets`:
  - `footage` for original talking-head video, B-roll and audio tracks;
  - `data` mapping whitelisted params to AE layer `layerName` + `property` (`Source Text` | `Color` | `Position` | `Scale`), with optional safe expression templates such as odometer roll driven by `resolvedNumbers`.
- `actions.postrender`: pre-declared `@nexrender/action-encode` (H.264 MP4) and `@nexrender/action-copy`.
- Built-in finance pre-audit: any `Source Text` replacement containing a financial number absent from the transcript/fact table throws a structured validation error.
- `validateNexrenderJob(job)` validates the job fully offline; tests require no local After Effects installation.

Illustrative job shape / 作业示意：

```json
{
  "template": {
    "src": "file:///templates/obsidian-kpi-pro.aep",
    "composition": "kpi_title",
    "frameStart": 0,
    "frameEnd": 599,
    "outputModule": "Lossless",
    "outputExt": "avi"
  },
  "assets": [
    { "type": "footage", "src": "file:///footage/talking-head.mp4", "layerName": "TalkingHead" },
    {
      "type": "data",
      "layerName": "KPIHeadline",
      "property": "Source Text",
      "value": "Retention Overview"
    }
  ],
  "actions": {
    "postrender": [
      { "module": "@nexrender/action-encode", "preset": "mp4", "output": "out.mp4" },
      { "module": "@nexrender/action-copy", "input": "out.mp4", "output": "final.mp4" }
    ]
  }
}
```

### 9.2 Jianying / CapCut Draft Bridge / 剪映草稿桥

`exportJianyingBundle(plan, options)` packages a plaintext draft bundle compatible with Jianying 5.9.x or CapCut international. Rules:

- Detect the installed version only; never decrypt or reverse-engineer Jianying 6.0+ encrypted drafts.
- Use plaintext draft JSON and project bundles only; never scrape or bundle commercial templates, paid fonts or third-party brand assets.
- Whitelist params map deterministically to draft text, color, transform and timing fields.
- Existing single-track timeline exports (SRT, FCPXML, Jianying JSON, After Effects JSX, GSAP JS, CSS timeline, Remotion TSX) remain available as lightweight translation formats; generating target tool source strings does not bundle, import or license any target runtime.

---

## 10. End-to-End Flow / 端到端流程

```mermaid
flowchart LR
  A["Source footage + audio + SRT"] --> B["@milkfish/asr-bridge<br/>TimedTranscript"]
  B --> C["@milkfish/director<br/>plan + facts + rhythm + layout gate"]
  C --> D{"Layout & fact gates"}
  D -->|pass| E["V6 master + palette<br/>whitelist params"]
  D -->|block| Z["Structured diagnostics"]
  E --> F["v6-physics + v6-cdp-engine<br/>renderAt(t) frame capture"]
  F --> G["audio-kit mix<br/>priming compensated"]
  G --> H["milkfish look QA"]
  H -->|blocking > 0| Z
  H -->|blocking = 0| I["MP4 master + QA sheets + JSON"]
  I --> J["Optional: exportNexrenderJob / exportJianyingBundle"]
```

### 10.1 Verification Gates / 仓库验证门禁

```sh
npm run check:assets     # build:registry + lint:catalog + catalog & planner tests
npm run typecheck        # workspace typecheck + render tsconfig
npx vitest run packages/catalog
```

All three must exit 0 before merge. Catalog invariants: zero hardcoded colors in previews, only palette tokens for paint, deterministic rendering at 0/30/50/70/100%, filename equals asset ID, 13 palette tokens with inkPrimary contrast ≥ 4.5:1 against `bg` and `surface`.

### 10.2 Contribution Checklist / 贡献清单

- New palette: add `packages/catalog/src/palettes/<id>.json` with bilingual name/description, mode, tags and exactly 13 six-digit hex tokens passing WCAG AA primary-ink contrast.
- New recipe: add `packages/catalog/src/recipes/<id>.json` using existing effect, sticker and typography IDs only; keep whitelist/blacklist metadata clean and de-branded.
- Do not edit `packages/catalog/src/generated/*` by hand; run `npm run build:registry`.
- New V6 master assets must not mention third-party content brands, host names, logos or copied template code.
- Follow [V6-LICENSES.md](./V6-LICENSES.md) before adding any third-party inspiration, code, font, audio or model weight.

---

## 11. Related Documents / 相关文档

- [ARCHITECTURE.md](./ARCHITECTURE.md) — V2.5 protocol and monorepo topology.
- [PROTOCOL.md](./PROTOCOL.md) — MCP, HTTP and export protocol contract.
- [V6-LICENSES.md](./V6-LICENSES.md) — V6 license boundary and provenance table.
- [AGENTS.md](../AGENTS.md) — engineering invariants for contributors and agents.
