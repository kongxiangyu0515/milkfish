# External Commercial AE Template Guide (`milkfish-templates`)

> This document is English only. See [EXTERNAL-AEP-TEMPLATES.md](EXTERNAL-AEP-TEMPLATES.md) for the Chinese version.

## 1. Positioning and hard rules

Milkfish assembles each video through one human-and-machine pipeline:

1. The Milkfish storyboard layer produces a generic storyboard sheet;
2. The Jianying track handles rough voiceover cut, captions, and basic transitions and titles;
3. Your own commercial `.aep` transparent track handles the advanced motion: the V7 AE engine scans slots (`inspect`), swaps in Chinese text and images (`bind`), and renders transparent clips at the right timestamps (`render`).

Three rules keep the open-source and commercial worlds apart:

- **Strict code / heavy-asset separation**: commercial `.aep` files, preview videos, commercial fonts, SFX, and stickers all live in a local machine folder (e.g. `milkfish-templates`) and are **never committed to git**. The repository keeps only the lightweight `templates.json` index schema, minimal open-source example entries, and onboarding docs.
- **Commercial templates are tamper-proof**: an external `.aep` may only have its text, numbers, images, timings, and fixed brand palette switched. **AI must never rewrite layout whitespace, easing curves, or the visual structure.**
- **Pure bilingual**: docs and UI are strictly Chinese-only or English-only, never mixed.

## 2. Local asset directory layout

Keep every heavy asset under `milkfish-templates` (the folder name is yours to choose, but it must match the `templatesRoot` placeholder note in `templates.json`):

```
milkfish-templates\
├── finance\
│   ├── data-compare-cards\
│   │   ├── data-compare-cards.aep        # commercial project (never committed)
│   │   └── preview.mp4                   # 3-second real preview (never committed)
│   └── core-metric-emphasis\
│       ├── core-metric-emphasis.aep
│       └── preview.mp4
├── news\
│   └── doc-news-highlight\
│       ├── doc-news-highlight.aep
│       └── preview.mp4
├── fonts\                                 # commercial/licensed fonts (never committed)
└── sfx\                                   # SFX and BGM (never committed)
```

Each `aepRelativePath` and `previewVideoRelativePath` in `templates/templates.example.json` is relative to `templatesRoot`: relative paths only, never a `D:` drive letter.

## 3. Preparing a commercial `.aep`

Check each point before onboarding:

1. **No paid plugins**: the project must open without plugins on the target AE version (local baseline AE 2021 / 18.4.1);
2. **Chinese-swappable**: every text layer uses a project CJK font (e.g. Source Han Sans) to avoid missing-glyph tofu;
3. **Slots enumerable**: text layers, expression controls, and placeholder footage are discoverable by `inspect`;
4. **License clear**: you hold a legitimate commercial grant and record it in the `license` field.

Once the project, preview video, fonts, and SFX are in the folders above, run the one-command onboarding below.

## 4. Why layout and easing must never be edited

A commercial `.aep` is valuable precisely because its layout, whitespace, and easing curves are tuned. Letting AI "optimize" them causes three problems:

1. **Aesthetic collapse**: nudging whitespace, type size, or easing strips the template of its polish and rhythm;
2. **Structural breakage**: editing keyframes or expressions breaks slot binding and misaligns the transparent track;
3. **License breach**: most template licenses forbid restructuring or reselling.

So the index pins the constraints in `constraints`:

- `lockLayout: true` — layout and whitespace locked;
- `lockEasing: true` — easing curves locked;
- `allowOnlySlotAndPaletteEdits: true` — only slot contents and fixed brand palette switching are allowed.

The guard script `scripts/check-oss-hygiene.mjs` enforces these as `true`; any entry flipped to `false` is rejected.

## 5. The `templates.json` index shape

The schema lives in `schemas/templates.schema.json` (JSON Schema Draft 2020-12) and three minimal open-source examples in `templates/templates.example.json`.

- Top level: `schemaVersion`, `templatesRoot` (placeholder note for the external local asset root), `templates[]`;
- Per template: `id`, `code` (e.g. `MF-AEP-001`), `name` (`zh`/`en`), `aepRelativePath`, `compName`, `previewVideoRelativePath`, `sceneTags`, `durationSec`, `aspectRatio`, `slots[]`, `allowedBrandPalettes[]`, `constraints`, `license`;
- `slots[]`: `id`, `layerName`, `type` (`text`/`number`/`image`), `label`, `maxChars`, `required`.

## 6. One-command onboarding

1. Put the new template's `.aep` and preview video into the matching subfolder of `milkfish-templates`;
2. Append one entry to `templates[]` in `templates/templates.example.json` (relative paths, Chinese name, slots, fixed palettes, all three `constraints` set to `true`);
3. Run the guard:

```sh
npm run check:oss-hygiene
```

The script verifies two things: `git ls-files` contains no heavy assets (`.aep/.aet/.mp4/.mov/.wav/.ttf/.otf` and friends), and `templates.example.json` passes the `schemas/templates.schema.json` structure and constraint checks (including `lockLayout`/`lockEasing` and path-traversal protection).

## 7. Exporting the Jianying hybrid dual-track draft

- **Jianying track (rough voiceover cut + captions + basic transitions and titles)**: `exportJianyingBundle` in `packages/jianying-cua` emits a plaintext Jianying 5.9 / CapCut draft (version detection only, never decryption);
- **Own commercial `.aep` transparent track**: the `scripts/render/v7-ae-engine` `inspect → bind → render` pipeline renders transparent clips at the right timestamps (`--alpha` emits a transparent `.mov`), then inserts them back into the Jianying timeline.

The final video = the Jianying base track plus the `.aep` transparent motion track, aligned on timestamps so voiceover, captions, and advanced motion stay frame-synced.

## 8. Compliance and licensing

- The commercial `.aep` grant follows the template marketplace terms (VideoHive / Envato / Mixkit and so on); record it truthfully in `license`;
- Commercial CJK fonts need their own font license (Source Han Sans is OFL and free for commercial use; Founder/Hanyi need a license);
- The repository stores only the index and docs; committing any media heavy asset fails `npm run check:oss-hygiene` outright.
