# Milkfish contributor guide

Keep the workbench, static specs, and MCP transports on one generated registry.
Start with [the project map](PROJECT_CONTEXT.md) and [the protocol](docs/PROTOCOL.md).

## Engineering invariants

- Keep `@milkfish/schema` independent of UI and rendering libraries. Validate changes to public data and exporters against existing clients.
- Register effects by directory in `packages/catalog/src/effects/<category>/<id>/`. Include `spec.json`, `schema.ts`, `Preview.tsx`, `adapters.json`, and `index.ts`. Run `npm run build:registry`. Never patch generated files or branch on catalog IDs in the UI or MCP server.
- In previews, use only semantic `palette.tokens` for color. The only CSS exceptions are `none`, `transparent`, and `currentColor`.
- Derive every frame from preview props and deterministic timing math. No clocks, random samples, intervals, animation frames, or CSS keyframes in previews. Check frames at 0%, 30%, 50%, 70%, and 100%, including four-frame export.
- Declare enter, hold, exit, default, minimum, and maximum durations in milliseconds, plus fps and stretch mode. Use `resolvePhaseProgress(timeMs, durationMs, timing)` for hold, scale, and loop behavior.
- Keep Chinese and English UI copy separate. Test both locales and preserve user-authored content.
- Keep licensed projects, private footage, credentials, machine paths, and internal reports outside Git. Review [license boundaries](docs/V6-LICENSES.md) before adding dependencies or assets.

## Collaboration and review

Coordinate file ownership before parallel work. Install dependencies once from the root with `npm ci`. Avoid concurrent installs or registry generation. Preserve unrelated changes.

Run `npm run check:assets`, `npm run check:oss-hygiene`, `npm run typecheck`, `npm test`, and `npm run build` before release. Stage intended files before hygiene checks. For UI changes, run `npm run verify:browser` against the running workbench. Include regression tests, verification results, and remaining risks in review. Keep deployment separate from local verification.
