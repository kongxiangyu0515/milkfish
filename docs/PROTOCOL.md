# Milkfish Protocol Specification (v1.0)

This document is the **locked interface contract** shared by `@milkfish/schema`, `@milkfish/catalog`, `@milkfish/mcp-server`, and `@milkfish/web`.
All parallel packages MUST adhere strictly to these exact type names, field names, and semantics.

---

## 1. Semantic Palette Contract (`PaletteSpec`)

Every color palette defines 13 semantic tokens. Wireframe components MUST ONLY read from `palette.tokens`.

```ts
export interface PaletteTokens {
  bg: string;            // Main canvas background
  surface: string;       // Primary card / panel background
  surfaceAlt: string;    // Secondary container / pill / bar track
  inkPrimary: string;    // High-contrast primary text & headline
  inkSecondary: string;  // Supporting body text / subtitle
  inkMuted: string;      // Grid lines, axis labels, metadata
  accent: string;        // Primary focal highlight / brand action color
  accentAlt: string;     // Secondary series / contrasting highlight
  accentSoft: string;    // Soft fill tint / highlight halo
  stroke: string;        // Wireframe outline / card border / divider
  highlight: string;     // Marker pen / badge / callout emphasis
  danger: string;        // Negative delta / warning accent
  success: string;       // Positive delta / completed step accent
}

export interface PaletteSpec {
  id: string;            // kebab-case unique ID, e.g. "editorial-cream"
  name: string;          // English display name
  nameZh: string;        // Chinese display name
  description: string;
  descriptionZh: string;
  mode: "light" | "dark" | "wireframe";
  tags: string[];
  tokens: PaletteTokens;
}
```

---

## 2. Timing & Stretch Contract (`TimingModel`)

```ts
export type StretchMode = "hold" | "scale" | "loop";
export type AspectRatio = "16:9" | "9:16" | "1:1";
export type EffectCategoryId =
  | "talking-head"
  | "data-viz"
  | "transitions"
  | "overlays";

export interface TimingModel {
  fps: number;               // Standard 30 or 60 (default 30)
  enterMs: number;           // Entrance animation duration in ms
  holdMs: number;            // Default steady hold duration in ms
  exitMs: number;            // Exit animation duration in ms
  defaultDurationMs: number; // Normally enterMs + holdMs + exitMs
  minDurationMs: number;
  maxDurationMs: number;
  stretchMode: StretchMode;  // How timing adapts when user changes durationMs
  stretchNote: string;       // Natural-language rule for AI explaining stretch behavior
}

export interface PhaseProgress {
  phase: "enter" | "hold" | "exit";
  rawProgress: number;       // 0..1 across total durationMs
  enterProgress: number;     // 0..1 (1 after enter finishes)
  holdProgress: number;      // 0..1 during hold (0 before, 1 after)
  exitProgress: number;      // 0..1 during exit (0 before exit starts)
  effectiveEnterMs: number;
  effectiveHoldMs: number;
  effectiveExitMs: number;
}
```

### Stretch Semantics (`resolvePhaseProgress(timeMs, durationMs, timing)`)
- **`"hold"`**: Keep `enterMs` and `exitMs` fixed (proportionally compressed only if `durationMs < enterMs + exitMs`), and expand/shrink `holdMs = Math.max(0, durationMs - effectiveEnterMs - effectiveExitMs)`.
- **`"scale"`**: Proportionally scale `enterMs`, `holdMs`, `exitMs` by `durationMs / (timing.enterMs + timing.holdMs + timing.exitMs)`.
- **`"loop"`**: Keep `enterMs` and `exitMs` fixed (proportionally compressed only if `durationMs < enterMs + exitMs`, in which case `effectiveHoldMs = 0`); during `hold`, `holdProgress` cycles every `Math.max(timing.holdMs, 400)` ms as `(holdTime % cycleMs) / cycleMs`.

---

## 3. Effect Specification (`EffectSpec` & `AdapterHints`)

Each effect folder `packages/catalog/src/effects/<category>/<id>/` contains:
- `spec.json` — Metadata, motion anatomy, timing, parameter UI schema, AI prompt hints
- `adapters.json` — Downstream editor reproduction recipes (`jianying`, `after-effects`, `remotion`, `chatcut`)
- `schema.ts` — Zod param schema + TypeScript `Params` type + `defaultParams`
- `Preview.tsx` — Pure deterministic SVG React component
- `index.ts` — Exports `{ spec, adapters, paramsSchema, defaultParams, Preview }`

```ts
export type TargetToolId = "jianying" | "after-effects" | "remotion" | "chatcut";

export interface ParamFieldMeta {
  key: string;
  label: string;
  labelZh: string;
  type: "string" | "number" | "boolean" | "enum" | "string-list" | "data-series";
  description: string;
  defaultValue: unknown;
  min?: number;
  max?: number;
  step?: number;
  options?: Array<{ value: string; label: string; labelZh?: string }>;
}

export interface MotionBeat {
  phase: "enter" | "hold" | "exit";
  atPercent: number;       // 0..100
  description: string;     // Concrete physical motion description for AI
  easing: string;          // e.g. "cubic-bezier(0.22, 1, 0.36, 1)" or "spring(stiffness=260, damping=22)"
}

export interface AdapterRecipe {
  tool: TargetToolId;
  summary: string;
  steps: string[];
  keyParameters: Record<string, string | number | boolean>;
}

export interface EffectSpec {
  id: string;              // Unique kebab-case ID, e.g. "hook-title-card"
  version: string;         // Semver, e.g. "1.0.0"
  name: string;
  nameZh: string;
  category: EffectCategoryId;
  summary: string;         // 1-2 sentences describing visual structure & motion
  summaryZh: string;
  useCases: string[];      // When to pick this shot
  tags: string[];
  supportedAspectRatios: AspectRatio[];
  defaultAspectRatio: AspectRatio;
  timing: TimingModel;
  motionBeats: MotionBeat[];
  paramFields: ParamFieldMeta[];
  defaultParams: Record<string, unknown>;
  aiDescription: string;   // Precise, tool-agnostic English+structured visual motion spec for AI
}

export interface EffectRegistryEntry {
  spec: EffectSpec;
  adapters: Record<TargetToolId, AdapterRecipe>;
  sourcePath: string;      // e.g. "packages/catalog/src/effects/talking-head/hook-title-card"
}
```

---

## 4. Storyboard Contract (`StoryboardSpec`)

```ts
export interface StoryboardShot {
  shotId: string;          // Unique within storyboard, e.g. "shot-01"
  effectId: string;
  startMs: number;
  endMs: number;           // Must be > startMs
  paletteOverrideId?: string;
  params?: Record<string, unknown>;
  notes?: string;          // Human director note, e.g. "sync with voiceover emphasis"
}

export interface StoryboardSpec {
  title: string;
  aspectRatio: AspectRatio;
  fps: number;
  paletteId: string;
  targetTool?: TargetToolId;
  shots: StoryboardShot[];
}

export interface CompiledStoryboard {
  storyboard: StoryboardSpec;
  totalDurationMs: number;
  palette: PaletteSpec;
  resolvedShots: Array<{
    shotId: string;
    timecode: string;      // "00:00.00 - 00:03.20"
    startMs: number;
    endMs: number;
    durationMs: number;
    effect: EffectSpec;
    palette: PaletteSpec;
    mergedParams: Record<string, unknown>;
    phaseBreakdown: {
      enterMs: number;
      holdMs: number;
      exitMs: number;
      stretchMode: StretchMode;
    };
    adapterRecipe?: AdapterRecipe;
    jianyingRecipe?: AdapterRecipe & { tool: "jianying" }; // Populated automatically when targetTool !== "jianying" so Jianying export remains self-contained
    afterEffectsRecipe?: AdapterRecipe & { tool: "after-effects" }; // Populated automatically when targetTool !== "after-effects" so AE JSX export remains self-contained
    notes?: string;
  }>;
  mcpShortPrompt: string;  // Token-efficient directive referencing IDs & timecodes
  markdownBrief: string;   // Self-contained AI execution brief (works without MCP)
}

export interface StoryboardTemplateShot {
  effectId: string;
  durationMs?: number;     // Defaults to effect.timing.defaultDurationMs
  params?: Record<string, unknown>;
  note?: string;           // Mapped to StoryboardShot.notes on expansion
}

export interface StoryboardTemplate {
  id: string;              // Unique kebab-case ID, matching <id>.json filename
  name: string;
  nameZh: string;
  vertical: "finance" | "product-comparison" | "screen-demo" | "ai-creator" | "general";
  description: string;
  descriptionZh: string;
  recommendedPaletteId: string;
  recommendedAspectRatio: AspectRatio;
  shots: StoryboardTemplateShot[]; // Non-empty (min 1)
}

export interface ExpandTemplateOptions {
  mode?: "replace" | "append";     // Defaults to "replace"
  existingBoard?: StoryboardSpec;  // Required when mode === "append"
  title?: string;
  aspectRatio?: AspectRatio;
  fps?: number;                    // Defaults to 30 (or existingBoard.fps on append)
  paletteId?: string;
  targetTool?: TargetToolId;
  shotOverrides?: Array<{
    index: number;
    durationMs?: number;
    paletteOverrideId?: string;
    params?: Record<string, unknown>;
    notes?: string;
  }>;
}

export type SequenceFrameResolution =
  | {
      status: "active";
      globalTimeMs: number;
      totalDurationMs: number;
      shotIndex: number;
      localTimeMs: number;
      activeShot: CompiledStoryboard["resolvedShots"][number];
    }
  | {
      status: "idle";
      globalTimeMs: number;
      totalDurationMs: number;
      shotIndex: -1;
      localTimeMs: 0;
      activeShot: null;
      nextShotIndex: number | null;
    };
```

### Template Expansion & Single-Track Timeline Rules
- **`expandStoryboardTemplate(template, registry, options?)`** (`@milkfish/schema`):
  - Single shared compiler used by both `@milkfish/mcp-server` and `@milkfish/web`, followed by `compileStoryboard`.
  - Validates non-empty `shots`, existing `effectId`s & `paletteId`s, `minDurationMs <= durationMs <= maxDurationMs`, and `effect.supportedAspectRatios.includes(effectiveAspectRatio)` BEFORE returning or mutating basket state.
  - Maps `template.shots[i].note` to `StoryboardShot.notes`, generates collision-free deterministic `shotId`s (`shot-01`, `shot-02`, ... continuing past the highest existing index on `"append"`), and places contiguous intervals starting at `0` (`"replace"`) or `existingBoard.shots.reduce((max, s) => Math.max(max, s.endMs), 0)` (`"append"`, seeding `0` for empty boards).
- **Single-Track Playback & Exporters (`validateSingleTrackTimeline`, `resolveSequenceFrame`, `exportStoryboardSrtMarkers`, `exportStoryboardRemotionTsx`, `exportStoryboardJianyingPlan`, `exportStoryboardCssTimeline`, `exportStoryboardGsapTimeline`, `exportStoryboardAfterEffectsJsx`, `exportStoryboardFcpxml`)**:
  - Do NOT tighten legacy `compileStoryboard`; enforce chronological, non-overlapping shots (`startMs >= 0`, `endMs > startMs`, `shots[i].startMs >= shots[i-1].endMs`) inside these single-track functions with a clear error message.
  - `resolveSequenceFrame` preserves absolute times and explicit gaps: half-open intervals `[startMs, endMs)` (next shot at a shared cut), final shot at `localTimeMs = finalShot.durationMs` when `globalTimeMs === totalDurationMs` and `finalShot.endMs === totalDurationMs`, `"idle"` during gaps or empty boards, clamps finite seeks into `[0, totalDurationMs]`, and rejects non-finite timestamps.
  - `exportStoryboardSrtMarkers` rounds fractional ms with `Math.round`, formats `HH:MM:SS,mmm --> HH:MM:SS,mmm` (comma separator), normalizes multiline cue text, and preserves gaps.
  - `exportStoryboardRemotionTsx` quantizes absolute boundaries (`startFrame = Math.round((startMs / 1000) * fps)`, `endFrame = Math.round((endMs / 1000) * fps)`, `durationInFrames = endFrame - startFrame`), rejects collapsed spans (`durationInFrames <= 0`), preserves gaps via explicit `<Sequence from={startFrame} durationInFrames={durationInFrames}>`, and escapes user values via `JSON.stringify`.
  - `exportStoryboardJianyingPlan` returns a `JianyingTimelinePlanSchema`-validated JSON plan (`schemaVersion: "1.0.0"`, `tool: "jianying"`, canvas dimensions `1920×1080` / `1080×1920` / `1080×1080`) using absolute microsecond rounding (`startUs = Math.round(startMs * 1000)`, `endUs = Math.round(endMs * 1000)`, `durationUs = endUs - startUs`, `totalDurationUs = Math.round(totalDurationMs * 1000)`). Each shot selects `shot.adapterRecipe` when `tool === "jianying"`, falling back to `shot.jianyingRecipe` (and throwing if neither is present on legacy pre-compiled inputs). Motion beats in `tracks.beatMarkers` map each beat's original phase-relative fraction onto the shot's stretched `phaseBreakdown` (`enter` / `hold` / `exit`), clamped to `[startUs, endUs]` with `offsetUs = atUs - startUs`, sorted chronologically by `atUs`.
  - `exportStoryboardCssTimeline` emits `:root` `--milkfish-*` custom properties from `compiled.palette.tokens`, binds sequential numeric classes `.milkfish-shot-1`, `.milkfish-shot-2`, ... (plus per-shot `--milkfish-*` overrides when `shot.palette.id !== compiled.palette.id`) with matching `@keyframes milkfish-shot-N` derived from each shot's `enterMs`/`holdMs`/`exitMs` percentages and `animation-delay: <startMs>ms`, sanitizes labels inside CSS comments, and emits `@media (prefers-reduced-motion: reduce)` which disables animation on all shots and displays only the first shot (`.milkfish-shot-1`) statically.
  - `exportStoryboardGsapTimeline` emits a self-contained GSAP 3 ESM module (`export default function createTimeline(container, gsap = globalThis.gsap)`) that applies `--milkfish-*` palette custom properties on `container` (plus per-shot overrides), schedules absolute-time `.fromTo`/`.to` choreography per shot (`startMs / 1000`, `enterMs`/`holdMs`/`exitMs`, preserving gaps), adds stretched motion-beat labels via `tl.addLabel(...)`, escapes literals safely (`<`, U+2028, U+2029), and honors `prefers-reduced-motion: reduce` by displaying only `.milkfish-shot-1` statically.
  - `exportStoryboardAfterEffectsJsx` emits deterministic ExtendScript (`.jsx`) wrapped in `app.beginUndoGroup("Milkfish Storyboard")` / `app.endUndoGroup()` creating a comp matching `aspectRatio` (`1920×1080` / `1080×1920` / `1080×1080`), `fps`, and `totalDurationMs / 1000` (returning a clean comment on empty `0`-duration boards), adding trimmed guide solid layers (`inPoint`/`outPoint`, preserving gaps), coalesced comp & layer `MarkerValue` entries for coincident cuts/stretched motion beats, palette token comments, and escaped `after-effects` adapter instructions (`shot.adapterRecipe` when `tool === "after-effects"`, else `shot.afterEffectsRecipe`, else `shot.effect.aiDescription`).
  - `exportStoryboardFcpxml` emits deterministic **FCPXML 1.9** (`.fcpxml`, `application/xml`) compatible with Final Cut Pro and DaVinci Resolve (Premiere Pro requires format conversion): defines a `<format id="r1">` matching `aspectRatio` (`1920×1080` / `1080×1920` / `1080×1080`) and rational `frameDuration` derived from `fps`, quantizes shot spans onto the frame grid (rejecting collapsed zero-frame spans), preserves leading and inter-shot gaps via `<gap>` elements, emits per-shot spine clips with nested `<marker>` elements for shot cuts and stretched motion beats plus XML-escaped `<note>` metadata (palette ID, resolved tokens JSON, effect ID, merged params, notes), strips illegal XML 1.0 control characters, and emits a valid empty `<spine/>` (`duration="0s"`) on empty storyboards.
  - `exportStoryboardByFormat(compiled, format)` provides the single unified dispatcher across all 7 `STORYBOARD_EXPORT_FORMATS` (`"srt" | "remotion-tsx" | "jianying-json" | "css-timeline" | "gsap-js" | "after-effects-jsx" | "fcpxml"`, validated via `StoryboardExportFormatSchema`), enforcing `validateSingleTrackTimeline` and returning `{ format, extension, mimeType, content }` (with `jianying-json` serialized via pretty-printed JSON).

---

## 5. Registry Snapshot Contract (`RegistrySnapshot` v1 & v2)

```ts
export interface CategoryMeta {
  id: EffectCategoryId;
  name: string;
  nameZh: string;
  description: string;
  descriptionZh: string;
  effectCount: number;
}

/** Strict v1 wire contract (default `/registry.json` & `milkfish://registry`). */
export interface RegistrySnapshotV1 {
  schemaVersion: "1.0.0";
  generatedAt: string;
  categories: CategoryMeta[];
  palettes: PaletteSpec[];
  effects: EffectRegistryEntry[];
}

/** Strict v2 wire contract (`/registry.json?v=2` & `milkfish://registry/v2`). */
export interface RegistrySnapshotV2 {
  schemaVersion: "2.0.0";
  generatedAt: string;
  categories: CategoryMeta[];
  palettes: PaletteSpec[];
  effects: EffectRegistryEntry[];
  templates: StoryboardTemplate[];
}

export type RegistrySnapshotInput = RegistrySnapshotV1 | RegistrySnapshotV2;
export type NormalizedRegistrySnapshot = RegistrySnapshotV2;
export type RegistrySnapshot = RegistrySnapshotV1 | RegistrySnapshotV2;
```

- **Wire Compatibility Rule**:
  - `packages/catalog/src/generated/registry.json` stores the single compiled v2 snapshot (`schemaVersion: "2.0.0"`, with `templates`).
  - `projectRegistryV1(snapshot)` projects a strict `RegistrySnapshotV1` (`schemaVersion: "1.0.0"`, omitting `templates`) served on default `GET /registry.json` and MCP resource `milkfish://registry`.
  - `normalizeRegistrySnapshot(input)` accepts either v1 (defaulting `templates` to `[]`) or v2 and returns `NormalizedRegistrySnapshot`, served on `GET /registry.json?v=2` and MCP resource `milkfish://registry/v2`.

---

## 6. MCP Tool Contract (`@milkfish/mcp-server`)

All 9 tools operate purely on a normalized `RegistrySnapshotInput` (accepting v1 or v2 input):

1. `list_categories()` -> Returns all categories with counts and descriptions.
2. `search_effects({ category?, keyword?, tag?, aspectRatio?, stretchMode? })` -> Returns lightweight matching effect summaries (id, name, nameZh, category, summary, defaultDurationMs, stretchMode, tags).
3. `get_effect_spec({ id, targetTool? })` -> Returns full `EffectSpec`, parameter metadata, timing model, motion beats, and either all adapter recipes or the filtered `targetTool` recipe.
4. `list_palettes({ mode? })` -> Returns all palettes (id, name, nameZh, mode, description, tokens).
5. `get_palette({ id })` -> Returns full `PaletteSpec`.
6. `compile_storyboard({ title?, aspectRatio?, fps?, paletteId, targetTool?, shots })` -> Validates all shot IDs/palettes/durations, computes exact timecodes and stretched phase breakdowns, and returns `CompiledStoryboard` (structured JSON + `markdownBrief` + `mcpShortPrompt`).
7. `list_storyboard_templates({ vertical?, keyword? })` -> Returns matching `StoryboardTemplate` summaries (id, name, nameZh, vertical, description, descriptionZh, recommendedPaletteId, recommendedAspectRatio, shotCount, effectIds).
8. `compile_template_storyboard({ templateId, title?, aspectRatio?, fps?, paletteId?, targetTool?, shotOverrides? })` -> Looks up `templateId` (throws clear error if unknown), expands via `expandStoryboardTemplate` (replace mode), compiles via `compileStoryboard`, and returns `{ template, compiled }` (including `markdownBrief` & `mcpShortPrompt`).
9. `export_storyboard({ format, storyboard?, templateId?, title?, aspectRatio?, fps?, paletteId?, targetTool?, shotOverrides? })` -> Accepts `format` (`STORYBOARD_EXPORT_FORMATS`) plus strictly one of `storyboard` or `templateId` (top-level `title`, `aspectRatio`, `fps`, `paletteId`, `targetTool`, `shotOverrides` apply only to `templateId`), validates shot parameters and single-track timeline constraints, and returns metadata (`format`, `extension`, `mimeType`, `shotCount`, `totalDurationMs`) plus the deterministic exported artifact `content`.

### MCP Resources
- `milkfish://registry` -> Strict v1 JSON projection (`schemaVersion: "1.0.0"`, no `templates`).
- `milkfish://registry/v2` -> Full v2 JSON snapshot (`schemaVersion: "2.0.0"`, with `templates`).
- `milkfish://llms.txt` -> Canonical `renderLlmsTxt` index linking `/registry.json`, `/registry.json?v=2`, effects, palettes, and templates.
- `milkfish://effect/{id}` -> Canonical Markdown spec for a single effect (preserved v1 resource URI).
- `milkfish://spec/{id}` -> Alias returning identical canonical Markdown spec for a single effect.

---

## 7. Preview Component Contract (`EffectPreviewProps`)

```ts
export interface EffectPreviewProps<TParams = Record<string, unknown>> {
  timeMs: number;
  durationMs: number;
  timing: TimingModel;
  aspectRatio: AspectRatio;
  palette: PaletteSpec;
  params: TParams;
  className?: string;
}
```
