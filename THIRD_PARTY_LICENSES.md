# Milkfish · Third-Party Licenses

This file is the canonical inventory of the open-source components that
Milkfish uses directly, and of the reference projects whose ideas informed its
design. It complements the source-of-truth compliance boundary in
[`docs/V6-LICENSES.md`](docs/V6-LICENSES.md) and the root [`LICENSE`](LICENSE).

> **Key guarantee.** Milkfish's own source code — the Chromium CDP render
> engine, the Oil-style physical feel library, `milkfish look` QA, and the Web
> workbench — contains **no statically linked GPL / AGPL / LGPL code, no
> PolyForm Noncommercial code, no Remotion runtime, and no GSAP runtime or paid
> plugin code**. The only copyleft components present are the
> `@ffmpeg-installer/ffmpeg` and `@ffprobe-installer/ffprobe` locator packages
> (LGPL-2.1), whose platform optional binary packages (GPLv3 / GPL-3.0) supply
> the FFmpeg/FFprobe executables that Milkfish invokes strictly as independent
> external CLI subprocesses — never linked into Milkfish source. See §2.1 and §4.

---

## 1. Milkfish original work

All source code, catalog assets, palettes, recipes, templates, and
documentation authored by the Milkfish project are released under the
**MIT License** (see root `LICENSE`). This includes:

- `packages/**`, `apps/**`, `scripts/**` — original TypeScript.
- `packages/catalog/src/effects/**`, `typography/**`, `stickers/**` — original
  deterministic SVG previews (no hardcoded colors, no third-party logos or faces).
- `packages/catalog/src/palettes/*.json`, `recipes/*.json`, `templates/*.json` —
  original de-branded semantic assets.
- `packages/audio-kit/**` — original procedurally synthesized SFX.
- `assets/sfx/*.wav` — the only committed audio (four short synthesized cues).

---

## 2. Direct npm dependencies

Versions are taken verbatim from the workspace manifests (`package.json`) at
the time of release. Licenses reflect the upstream projects' declared licenses;
a full lockfile license audit should be re-run before each public release.

### 2.1 Runtime & web application dependencies

| Package | Declared version | License | Role |
| :--- | :--- | :--- | :--- |
| `next` | `^15.3.0` | MIT | Next.js App Router web workbench (`apps/web`) |
| `react` | `^19.0.0` | MIT | UI runtime |
| `react-dom` | `^19.0.0` | MIT | UI runtime |
| `zod` | `^3.24.2` | MIT | Schema validation across all packages |
| `lucide-react` | `^0.511.0` | ISC | UI icons |
| `@modelcontextprotocol/sdk` | `^1.12.0` | MIT | MCP server transport (`@milkfish/mcp-server`) |
| `tsx` | `^4.19.3` | MIT | TypeScript runtime for the `asr-bridge` / `milkfish` CLIs (also used as build tooling) |
| `@ffmpeg-installer/ffmpeg` | `^1.1.0` | LGPL-2.1 | Local FFmpeg binary locator (see note below) |
| `@ffprobe-installer/ffprobe` | `^2.1.2` | LGPL-2.1 | Local FFprobe binary locator (see note below) |

### 2.2 Build, test & type tooling (dev-only)

| Package | Declared version | License | Role |
| :--- | :--- | :--- | :--- |
| `typescript` | `^5.8.2` | Apache-2.0 | Compiler & type checking |
| `playwright-core` | `^1.66.1` | Apache-2.0 | Local browser verification (no bundled binary) |
| `vitest` | `^3.1.1` | MIT | Test runner |
| `tailwindcss` | `^4.1.0` | MIT | Web styling (`apps/web` devDependency) |
| `@tailwindcss/postcss` | `^4.1.0` | MIT | Web styling (`apps/web` devDependency) |
| `postcss` | `^8.5.0` | MIT | Web styling (`apps/web` devDependency) |
| `@types/node` | `^22.14.0` | MIT | Type definitions |
| `@types/react` | `^19.0.0` | MIT | Type definitions |
| `@types/react-dom` | `^19.0.0` | MIT | Type definitions |

> **About `@ffmpeg-installer/ffmpeg` and `@ffprobe-installer/ffprobe`.** These
> two locator packages are themselves declared **LGPL-2.1**. During `npm ci`
> they pull platform optional binary packages (`@ffmpeg-installer/*` and
> `@ffprobe-installer/*`) that supply the FFmpeg/FFprobe executables; on
> Windows and Linux (and some macOS builds) those binary packages are declared
> **GPLv3** / **GPL-3.0**. Milkfish invokes the executables strictly as
> **independent external CLI subprocesses** (via `child_process`) and never
> statically links any GPL/AGPL/LGPL code into Milkfish source. Do not
> redistribute the binary packages; if you must ship them, you are responsible
> for fulfilling the corresponding LGPL/GPL source-offer obligations yourself.

> **Explicitly absent.** No `remotion`, no `gsap`, no `@nexrender/*` runtime
> package, and no commercial font or template bundle appears in any workspace
> manifest. Apart from the two LGPL-2.1 locator packages and their GPLv3 /
> GPL-3.0 platform binary packages described above, no other GPL/AGPL/LGPL
> npm runtime is declared.

---

## 3. Reference & admission projects

The projects below were studied strictly as **license-cleared ideas and
engineering parameters**, reimplemented as original Milkfish TypeScript. No
source snippets or assets from these projects are copied into this repository.
Where a project is listed as Apache-2.0, it is included for provenance only —
Apache-2.0 source would require its own license text, copyright notices and a
modification statement if ever vendored.

| Project | License | What Milkfish absorbed (reimplemented originally) |
| :--- | :--- | :--- |
| `oil-oil/oil-video` (Free core) | MIT | Physical feel primitives (`handPull`, `springOnce`, `crispStop`, `tug`, grab camera), 240 Hz cursor drag concept, ASCII `rhythmScore` grammar, `look` visual-accident checks and policy levels. |
| `whaleyxbt/claude-motion` | MIT | Quantified motion timing rules (entrance curve, accelerated exits, phrase dwell, frame-0 non-black). |
| `Remocn/remocn` | MIT | Anti-"AI-plastic" aesthetic checklist (single accent color, no gradient-text spam, no fake dashboards). |
| `inlife/nexrender` | MIT | Standard `nexrender-job.json` job schema (`template`, `assets`, `actions.postrender`). |
| `midrender/revideo` | Apache-2.0 | Declarative deterministic video rendering architecture concepts. |
| `LottieFiles/dotlottie-web` | MIT | Future Lottie parameter-replacement concept (not yet integrated). |
| `airbnb/lottie-web` | MIT | Lottie player reference architecture (not yet integrated). |
| `renezander030/capcut-cli` | MIT | Plaintext draft automation and "detect version only, never reverse-decrypt" principle. |
| `heygen-com/hyperframes` | Apache-2.0 | Deterministic HTML/CSS/JS timeline + headless Chrome capture + FFmpeg; CSS 3D and `backdrop-filter` techniques. |
| `Vincentwei1021/video-shotcraft` | Apache-2.0 | Layout-level CSS `zoom` 4× crisp rasterization fix; AAC priming (~42.67 ms) compensation; mobile minimum type sizes. |
| `GuanYixuan/pyJianYingDraft` | Apache-2.0 | Plaintext Jianying draft data model and workflow (independent TypeScript implementation). |
| `google-ai-edge/mediapipe` | Apache-2.0 | Future selfie-segmentation reference (not yet integrated; model-card license check required before any bundling). |

Additional permissive references for future assets (not currently bundled):
**CC0 1.0** audio, **SIL OFL 1.1** fonts, and **MPL-2.0** assets (file-level
isolation only). None are currently committed.

---

## 4. Hard exclusions (never introduced)

Milkfish deliberately excludes the following from its repository and default
pipeline. These are enforced by CI, the catalog linter, and the QA gate:

- **GPL-3.0 / AGPL-3.0** code or models (e.g. `etro`, `RobustVideoMatting`,
  `OpenChatCut`, `Concat`, `pireel`): zero admission as Milkfish source, zero
  copying, zero linking. The one documented exception is the FFmpeg/FFprobe
  executables pulled by the `@ffmpeg-installer/*` / `@ffprobe-installer/*`
  binary packages (GPLv3 / GPL-3.0), invoked only as external CLI subprocesses
  and never linked; see §2.1.
- **PolyForm Noncommercial** code (e.g. `video-talkcraft`): zero lines copied.
- **Remotion** (custom commercial license): never added as a dependency or
  runtime. The existing `exportStoryboardRemotionTsx` only emits target-source
  text for user-owned tools.
- **GSAP** paid Club plugins (and competitor-use restrictions): never added.
  The `exportStoryboardGsapTimeline` exporter emits plain target strings only.
- **Non-commercial model weights** (e.g. BRIA RMBG-2.0): never downloaded,
  bundled, or set as default.
- **Paid/closed assets** (e.g. Oil Video Pro): never copied.
- **Third-party trademarks, logos, avatars, host portraits, or program
  screenshots**: never used as master IDs, display copy, fixtures, or bundled
  assets. V6 masters remain de-branded (`freeform-wealth-canvas`,
  `editorial-mark-studio`, `obsidian-kpi-pro`).

For the complete admission matrix and isolation architecture, see
[`docs/V6-LICENSES.md`](docs/V6-LICENSES.md).
