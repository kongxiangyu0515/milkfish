# Milkfish Architecture

## 1. Design Goals
1. **Visual Motion Intermediate Representation (Motion IR)**: Act as an unambiguous translation layer between human editing intent and AI execution across any downstream video tool (Jianying/CapCut, After Effects, Remotion, Chatcut).
2. **Additive, Decay-Resistant Extensibility**: Adding the 100th motion effect or 50th color palette must touch zero core workbench or MCP code.
3. **Three AI-Native Channels from One Source of Truth**:
   - **Channel A — Public Remote MCP (`/api/mcp`)** & local stdio MCP (`@milkfish/mcp-server`).
   - **Channel B — Static AI-Readable Web Protocol (`/llms.txt`, `/registry.json`, `/spec/{id}.md`)**.
   - **Channel C — Interactive Storyboard Basket** (one-click copy MCP short-prompt, self-contained JSON/Markdown prompt, URL share state, and client-side 4-frame keyframe contact-sheet PNG).
4. **Open-Source PR Readiness**: Strict Zod validation, zero-hardcoded-color lint gate, deterministic render tests at `t = 0%, 30%, 50%, 70%, 100%`, and a CLI scaffolder (`npm run new:effect`).

## 2. Four-Layer Monorepo Topology

```text
milkfish/
├── docs/
│   ├── ARCHITECTURE.md
│   └── PROTOCOL.md
├── packages/
│   ├── schema/                      # Layer 1: Protocol & Pure Math (Zero UI deps)
│   │   ├── package.json
│   │   └── src/
│   │       ├── palette.ts           # Semantic token schema & PaletteSpec
│   │       ├── timing.ts            # TimingModel, easings, resolvePhaseProgress
│   │       ├── effect.ts            # EffectSpec, CategoryId, AdapterHints, ParamFieldMeta
│   │       ├── storyboard.ts        # StoryboardSpec, Shot, compileStoryboard
│   │       ├── registry.ts          # RegistrySnapshot schema
│   │       └── index.ts
│   ├── catalog/                     # Layer 2: Wireframe Assets & Registry Compiler
│   │   ├── package.json
│   │   ├── scripts/
│   │   │   ├── build-registry.mjs   # Scans palettes & effects -> packages/catalog/src/generated/
│   │   │   ├── lint-catalog.mjs     # Enforces schema validity & bans hardcoded colors
│   │   │   └── new-effect.mjs       # Interactive / flag-driven PR scaffolder
│   │   └── src/
│   │       ├── core/
│   │       │   ├── types.ts         # EffectPreviewProps, EffectModule
│   │       │   ├── aspect.ts        # AspectRatio viewBox helpers (16:9, 9:16, 1:1)
│   │       │   └── index.ts
│   │       ├── palettes/            # One JSON file per semantic color scheme
│   │       ├── effects/
│   │       │   ├── talking-head/    # Oral / creator callouts, titles, lower-thirds
│   │       │   ├── data-viz/        # KPI counters, bar comparisons, timelines, flows
│   │       │   ├── transitions/     # Multi-block wipes, zoom-slides, shutters
│   │       │   └── overlays/        # Progress bars, split screens, chapters, checklists
│   │       ├── generated/           # Auto-generated registry.json & TS barrel
│   │       └── index.ts
│   ├── mcp-server/                  # Layer 3: AI Protocol Server (Reads Registry Only)
│   │   ├── package.json
│   │   └── src/
│   │       ├── server.ts            # createMilkfishMcpServer(registry)
│   │       ├── tools.ts             # 6 MCP tools (purely data-driven)
│   │       ├── http.ts              # Web-standard Streamable HTTP handler for Next.js / Edge
│   │       ├── stdio.ts             # Local stdio CLI entrypoint
│   │       └── index.ts
├── apps/
│   └── web/                         # Layer 4: Next.js App Router Workbench + Public MCP
│       ├── package.json             # build runs root build:registry before next build (Vercel-safe)
│       └── src/
│           ├── app/
│           │   ├── page.tsx         # Workbench UI
│           │   ├── api/mcp/route.ts # Public Streamable HTTP MCP endpoint (stateless + Origin validated)
│           │   ├── registry.json/route.ts # Canonical JSON registry route
│           │   ├── spec/[id]/route.ts # Canonical Markdown/JSON spec route (.md & bare ID)
│           │   └── llms.txt/route.ts  # Canonical origin-aware AI index route
│           ├── components/          # Gallery, Stage, Scrubber, PaletteSwitcher, Basket, Exporter
│           └── lib/                 # Contact-sheet PNG renderer, URL state codec, clipboard utils
└── .github/
    ├── workflows/ci.yml             # typecheck + lint:catalog + test + build
    └── PULL_REQUEST_TEMPLATE.md
```

## 3. Data Flow

```text
packages/catalog/src/{palettes,effects}
            │
            ▼  (npm run build:registry)
packages/catalog/src/generated/
  - registry.json
  - registry.ts (typed Zod-validated export)
  - effect-map.ts (React Preview map)
            │
            ├──▶ @milkfish/mcp-server (stdio + /api/mcp + canonical renderLlmsTxt / renderEffectMarkdown)
            └──▶ @milkfish/web (Workbench UI + canonical /llms.txt, /registry.json, /spec/[id] routes)
```

## 4. Aspect Ratio Strategy
Every `Preview.tsx` renders a responsive `<svg>` whose `viewBox` adapts cleanly via `getViewport(aspectRatio)` from `@milkfish/catalog`:
- `16:9` -> `0 0 1280 720` (landscape YouTube / Bilibili / slides)
- `9:16` -> `0 0 720 1280` (vertical Shorts / Douyin / Reels)
- `1:1`  -> `0 0 1000 1000` (square social / cards)

Because every wireframe is pure SVG + deterministic math, it scales crisply at any zoom level and serializes directly to an HTML5 Canvas for instant browser-side 4-frame keyframe contact sheet PNG generation.
