# Milkfish Frontend Design System & Interaction Spec (Wave 2)

> Authoritative UI/UX & visual craft blueprint for `@milkfish/web`. All Wave 2+ frontend changes implemented by Codex Lane 4 MUST follow this specification.

## 1. Aesthetic Direction — Anti-AI-Slop Studio Craft

Milkfish is a **motion design workbench & AI storyboard instrument**, not a marketing landing page. Visual craft draws from **Vercel Geist** (10-step neutral precision, single hairline borders, zero overlapping alpha edges), **Jitter / Motion.dev** (quiet neutral chrome so motion canvases are the hero), **tweakcn** (tactile palette cycling & instant preview), and **OpenCut** (broadcast timeline clarity).

### Explicitly Forbidden ("AI-Slop" Ban List)
- **No** purple/cyan/indigo glowing gradients, neon outer glows, or dark-glassmorphism blur cards.
- **No** decorative marketing hero banners, vanity stat counters, or emoji clutter in toolbar/buttons.
- **No** double borders, overlapping translucent dividers, or heavy drop shadows on resting cards.
- **No** saturating the workbench chrome with the selected motion palette's accent color — the **workbench shell stays neutral** so every semantic palette (wireframe, editorial light, dark broadcast, signal-lemon, rose-studio, etc.) is judged accurately without optical color cast.

## 2. Two-Layer Color Architecture

Strictly separate **Workbench Chrome Tokens** (`apps/web/src/app/studio.css`) from **Motion Preset Palette Tokens** (`@milkfish/catalog`).

### Layer A — Workbench Chrome (Quiet Warm-Neutral Studio Light, optional Studio Dark later)
| Role | CSS Variable | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Canvas Backdrop | `--bg-canvas` | `#F6F6F4` | Page background, subtle warm drafting-paper neutral |
| Surface Primary | `--bg-surface` | `#FFFFFF` | Header, cards, inspector sheet, storyboard drawer |
| Surface Subtle | `--bg-subtle` | `#EFEFEA` | Segmented controls, input wells, code blocks, stage surround |
| Surface Hover | `--bg-hover` | `#EAEAE4` | Hover states for neutral buttons and list rows |
| Border Hairline | `--border-default` | `#E2E2DC` | Single 1px structural dividers & card frames (draw each border once) |
| Border Strong | `--border-strong` | `#C7C7BE` | Hover borders, active inputs, focus outlines |
| Ink Primary | `--ink-primary` | `#161614` | Headings, active tab labels, primary CTA background |
| Ink Secondary | `--ink-secondary` | `#575750` | Subtitles, metadata labels, icon default |
| Ink Muted | `--ink-muted` | `#84847A` | Placeholders, inactive badges, micro-hints |
| Accent Primary | `--accent-solid` | `#0F6E56` | Used sparingly: brand mark, "+ 加入分镜" tint/focus, primary confirm |
| Accent Soft | `--accent-soft` | `#E6F4EF` | Subtle badge/active wash only |
| Danger | `--danger` | `#B93815` | Validation alerts and destructive hover states |
| Timeline Enter | `--phase-enter` | `#16A37F` | Enter phase bar segment |
| Timeline Hold | `--phase-hold` | `#3B6FD4` | Hold phase bar segment |
| Timeline Exit | `--phase-exit` | `#D97724` | Exit phase bar segment |

### Layer B — Preview Stage Backdrop
- Keep the SVG preview stage on a clean subtle architectural dot/hairline grid (`#EBEBE6` with 16px grid lines at 5% ink opacity) so both light-mode and dark-mode wireframe palettes sit with crisp contrast and visible aspect-ratio framing (`16:9`, `9:16`, `1:1`).

## 3. Typography & Spatial Rhythm
- **UI Sans**: `"Inter", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif` — clean optical weight (`500` controls, `600` headings, `400` body).
- **Technical Mono**: `"JetBrains Mono", "Cascadia Code", Consolas, monospace` with `font-variant-numeric: tabular-nums` on **all** timestamps (`00:01.40`), durations (`2400 ms`), frame indices (`F42`), and shot counters so numbers never jitter during playback scrubbing.
- **Grid & Density**:
  - Top bar: single slim `56px` utility bar (Brand + concise subtitle on left; `Palette Quick-Cycle [◀ Swatch Name ▶ ↻]`, `Aspect Ratio 16:9 / 9:16 / 1:1`, `Target Editor`, `Connect AI / MCP` on right).
  - Filter bar: slim `44px` sub-bar (Category pills with live counts on left; compact search with `/` shortcut hint + `Play All / Pause All` toggle on right).
  - Workspace split: responsive `minmax(0, 1fr)` Gallery + `360px` docked Storyboard Basket on desktop (`>=1120px`); collapsible bottom sheet on narrower viewports.
  - Card anatomy (clean 3-part hierarchy): Live deterministic preview frame (hover plays, resting shows signature keyframe) → Single-line header (`中文名` + compact duration/stretch badge) + subtle English ID/name → Two clean action buttons (`调参` secondary, `+ 分镜` subtle accent, plus visual badge `已在分镜 ×N` when already added).

## 4. Product Manager & XUI Interaction Flows (Anti-Friction Rules)

Design every click around the real editor workflow (**Browse → Audition → Tune → Sequence → Hand off to AI**):

1. **Zero-Friction Palette Audition (`tweakcn` pattern)**:
   - Users can cycle palettes in one click via `◀` / `▶` / `↻ Shuffle` buttons right in the top bar without opening a dropdown, OR click the swatch pill to open a visual popover grouped by `wireframe` / `light` / `dark` with 4-dot token strips.
   - Switching palette updates **every** gallery card, active inspector stage, and 4-frame contact sheet instantly with zero layout shift.
2. **Direct-Manipulation Inspector (`OpenCut` + `Jitter` pattern)**:
   - **Keyboard shortcuts** (when focus is not inside text inputs): `Space` Play/Pause, `←` / `→` step ±1 frame (`1000 / fps` ms), `Shift + ←/→` jump ±10 frames, `Esc` close modal, `/` focus gallery search.
   - **Proportional 3-Phase Timeline Scrubber**: Enter / Hold / Exit segments visually resize in real time as the user drags the Duration slider, showing exact `effectiveEnterMs` / `effectiveHoldMs` / `effectiveExitMs` and `stretchMode` behavior.
   - **Safe-Area Frame Overlay toggle**: Optional hairline title-safe / TikTok-Douyin UI safe-zone guide toggle on the inspector stage (excluded from exported PNGs) so creators know text won't collide with Douyin captions/buttons in `9:16`.
   - **Non-Destructive Validation**: Invalid parameter edits keep rendering the last valid/default preview and surface a calm inline `role="alert"` message; Reset button restores defaults in one click.
3. **Humane Storyboard Basket (XUI Editing & Ripple Logic)**:
   - **Immediate feedback**: Clicking `+ 加入分镜` from a card gives instant visual confirmation (button flashes `已加入 ✓`, basket shot count increments, mini-timeline appends block) WITHOUT abruptly hijacking focus or jarring scroll.
   - **Interactive Mini-Timeline Track**: Clicking any block in the horizontal mini-timeline highlights/scrolls to that shot card; hovering shows `shotId · nameZh · start–end` tooltip.
   - **Editable Shot Timing with Ripple Toggle**: Keep automatic ripple-shift when changing a shot's duration (so shots don't accidentally overlap), show clear `开始` / `时长` / `结束` tabular numbers, allow quick `+500ms / -500ms` nudge buttons or direct edit, and support one-click "点击回看/编辑参数" to reopen a shot in the Inspector with its saved params & duration.
   - **Clear AI Handoff Hierarchy**: Primary full-width CTA = `复制 MCP 极简指令` (for MCP-connected agents), Secondary full-width CTA = `复制完整 AI 分镜单 (Markdown)` (for any chat LLM), Tertiary two-column utility row = `复制 JSON` + `分享链接`.
4. **Accessible & Predictable States**:
   - Every interactive control has a crisp `:focus-visible` ring (`2px solid var(--accent-solid)` with `2px` offset).
   - Respect `prefers-reduced-motion`: disable `Play All` auto-looping by default and keep hover playback smooth & bounded.
   - Empty search states include a one-click `清空筛选` button instead of a dead-end message.
