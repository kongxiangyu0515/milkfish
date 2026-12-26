# Milkfish · Visual motion storyboards

![License: MIT](https://img.shields.io/badge/License-MIT-blue)
![Node.js: 22+](https://img.shields.io/badge/Node.js-22%2B-43853d)
![Catalog: 1,012 Assets](https://img.shields.io/badge/Catalog-1%2C012%20Assets-006d77)
![Protocol: MCP + llms.txt](https://img.shields.io/badge/Protocol-MCP%20%2B%20llms.txt-6554c0)

[Chinese edition](README.md) · [Architecture](docs/ARCHITECTURE.md) · [Protocol](docs/PROTOCOL.md)

Milkfish is a renderer-independent storyboard layer that turns a script into timed visual cues creators can preview and AI tools can read.

![Milkfish desktop motion storyboard workbench showing 1,012 assets, three-level filters, and storyboard basket](docs/media/workbench-hero.webp)

*Desktop workbench: browse 1,012 motion effects, typography treatments, stickers, palettes, and recipes with scene filters and instant deterministic previews.*

## 1. Preview a shot

Open the [local workbench](http://localhost:3000/?lang=en) after following section 4. Try illustrating “Growth reached 12% this year.”

1. Search for growth and pick a motion preset or text treatment.
2. Copy its reference into your script or add a shot to the storyboard.
3. Enter the figure, scrub through the entrance, hold and exit, then play the sequence.
4. Export a Jianying draft or hand the storyboard prompt to an AI tool.

Paste a full script of 3–12 sentences into **Script Annotator** to plan shots automatically and keep the speaker on screen during transitions, or import and export a `.milkfish.json` project from the storyboard.

![Full-script annotator matching motion effects, typography, stickers, and clean presenter beats](docs/media/script-annotator.webp)

*Full-script annotation: automatically pairs key beats with motion, typography, stickers, and sound cues while leaving transitional lines clean.*

![Sequence player modal previewing multi-shot motion graphics, caption overlays, and sound cues](docs/media/sequence-player.webp)

*Deterministic sequence player: scrub frame-by-frame across enter, hold, and exit phases with overlaid typography and sound-cue badges.*

```mermaid
flowchart LR
    script["Finished script / Creator"] --> layer["Milkfish storyboard layer (1,012 assets · Full-script annotation · Deterministic previews)"]
    layer --> draft["Jianying hybrid draft"]
    layer --> ai["AI via MCP (Claude · Cursor · Orca)"]
    layer --> files["Remotion · AE · FCPXML · .milkfish.json"]
```

## 2. Catalog

| Asset | Count | Use |
| --- | ---: | --- |
| Typography | 442 | Emphasize a headline or keyword |
| Stickers | 173 | Point to a control or highlight a detail |
| Motion effects | 280 | Explain trends, comparisons and steps |
| Palettes | 70 | Coordinate colors across shots |
| Recipes | 47 | Set the pace of a sequence |
| Total | **1,012** | |

An additional **15 scene packs** combine these assets into starter storyboards and are counted separately.

## 3. Connect an AI tool in 30 seconds

Open the **Connect AI / MCP** wizard, choose a tool, copy or download its configuration, import it and run the connection test.

- For **Claude Desktop, Cursor or Orca**, select a transport your client supports. Use the workbench origin plus `/api/mcp` for HTTP, or launch `npm run mcp:stdio` from the repository root for local stdio.
- For **Jianying**, use a draft or follow the script annotations. For other tools without MCP, paste the storyboard prompt and attach the four-frame contact sheet.
- Try asking “Find two effects for a growth rate. Return their IDs and suggested durations. Preserve the number and unit.”

![Three-step Connect AI and MCP wizard showing green-light health diagnostics and client presets](docs/media/mcp-wizard.webp)

*Three-step MCP onboarding: run the built-in health check, pick your client, and copy or download ready-to-use configuration without manual plumbing.*

## 4. Run locally in 3 minutes or deploy to Vercel

Use Node.js 22 and npm. From the repository root, run

```sh
npm ci && npm run build:registry && npm run dev
```

Visit the [workbench](http://localhost:3000/?lang=en) or [AI index](http://localhost:3000/llms.txt). To deploy, import the repository into Vercel, select Next.js, set the root directory to `apps/web`, include workspace files outside that directory, use `npm run build` and select Deploy. The site serves both the workbench and `/api/mcp`.

Local video rendering uses Chromium and FFmpeg. If you run ShotCraft separately on port 3001, the local workbench offers shortcuts to its galleries. Public deployments skip this probe.

## 5. The 13 workspaces

| Path | Responsibility |
| --- | --- |
| `apps/web` | Workbench, video wizard and public routes |
| `packages/schema` | Contracts, phase timing, storyboard compiler and exporters |
| `packages/catalog` | Asset sources, registry builder and validators |
| `packages/mcp-server` | Registry-backed HTTP and stdio transports |
| `packages/planner` | Script annotation parsing and number checks |
| `packages/director` | Transcript timing, shot planning and B-roll cues |
| `packages/visual-kit` | Themes, icons and transparent layers |
| `packages/brand-kit` | Brand palettes, contrast and safe-area checks |
| `packages/audio-kit` | Procedural sound effects and mixing |
| `packages/media-memory` | Local footage indexing and matching |
| `packages/asr-bridge` | Local speech recognition adapters |
| `packages/jianying-cua` | Jianying drafts, edit plans and optional Nexrender jobs |
| `packages/batch-cli` | Environment checks and resumable batch runs |

## 6. Contribute an effect

Read the [contribution guide](CONTRIBUTING.md). Set `NAME_ZH` to the Chinese title and scaffold a preset in a POSIX shell.

```sh
npm run new:effect -- --category overlays --id title-glide --name "Title Glide" --name-zh "$NAME_ZH"
```

Use semantic palette tokens for color. Derive every frame from the supplied time and parameters. Stage the intended files, then run

```sh
npm run check:assets
npm run check:oss-hygiene
npm run typecheck
npm test
npm run build
```

## 7. License and acknowledgements

Milkfish original code and assets use the [MIT License](LICENSE). The core motion pipeline requires no paid or restricted motion runtime. Optional Jianying and After Effects adapters require your own valid licenses.

- **Code / heavy-asset isolation** keeps commercial projects, preview videos and fonts local. See the [external template guide](docs/EXTERNAL-AEP-TEMPLATES.en.md).

Thanks to [Oil Video](https://github.com/oil-oil/oil-video) · [Hyperframes](https://github.com/heygen-com/hyperframes) · [video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) · [Nexrender](https://github.com/inlife/nexrender) and the other projects credited in [NOTICE](NOTICE) for engineering ideas independently implemented in TypeScript. See [third-party licenses](THIRD_PARTY_LICENSES.md) and [license boundaries](docs/V6-LICENSES.md) for the full inventory.
