import { copyFile, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { indexedTemplate } from "../../../../scripts/render/v7-ae-engine/gallery-files";
import { assemble, meta, type Media } from "./draft.js";
import { HybridError, hybridRequestSchema, prepare, us, type HybridExportRequest } from "./input.js";
import { checkContainer, checkName, local, metadata, render, reserve } from "./native.js";
export * from "./input.js";

export async function exportHybridDraft(request: HybridExportRequest) {
  const input = hybridRequestSchema.parse(request);
  const board = input.storyboard;
  const plan = prepare(board);
  const project = input.projectName ?? board.title;
  checkName(project);
  const output = local(input.outputDir, "dir");
  const sync = input.syncDir && local(input.syncDir, "dir");
  const hasAe = plan.shots.some((s) => s.externalAep);
  const dryRun = input.dryRun ?? (hasAe && !input.renderAe);
  if ((dryRun && (input.renderAe || sync)) || (hasAe && !dryRun && !input.renderAe))
    throw new HybridError("INVALID_MODE");
  for (const s of plan.shots)
    if (s.externalAep) {
      const file = local(s.externalAep.aepPath, "ae");
      if ("slots" in s.externalAep) {
        await indexedTemplate(s.externalAep).catch(() => {
          throw new HybridError("INVALID_TEMPLATE", 422);
        });
      }
      if (!dryRun) await checkContainer(file, true);
    }
  let source: Media | undefined;
  if (input.sourceVideoPath) {
    const path = local(input.sourceVideoPath, "video");
    const info = await metadata(path).catch(() => {
      throw new HybridError("INVALID_MEDIA");
    });
    source = { path, ...info };
    for (const s of plan.shots)
      if (us(s.sourceStartMs ?? s.startMs) + s.end - s.start > info.duration)
        throw new HybridError("SHORT_VIDEO", 422);
  }
  if (!source && !hasAe && !plan.captions.length && !plan.shots.some((s) => s.title))
    throw new HybridError("EMPTY_DRAFT");
  const dir = reserve(output, project);
  let synced: string | undefined;
  const overlays = new Map<string, Media>();
  try {
    if (sync) synced = reserve(sync, project);
    for (const [i, s] of plan.shots.entries())
      if (s.externalAep) {
        const path = join(dir, "alpha-" + (i + 1) + ".mov");
        const info = dryRun
          ? { width: 1080, height: 1920, duration: s.end - s.start, has_audio: false }
          : await render(s, path, dir);
        overlays.set(s.shotId, { path, ...info });
      }
    const { content, manifest } = assemble(board, plan, source, overlays, dryRun);
    for (const dest of [dir, synced])
      if (dest) {
        const draft = structuredClone(content),
          audit = structuredClone(manifest);
        if (dest !== dir)
          for (const shot of audit.shots)
            if (shot.overlayPath) {
              const path = join(dest, basename(shot.overlayPath));
              await copyFile(shot.overlayPath, path);
              shot.overlayPath = path;
              draft.materials.videos.find((v) => v.id === shot.overlayId)!.path = path;
            }
        const save = (name: string, obj: object) =>
          writeFile(join(dest, name), JSON.stringify(obj, null, 2), { flag: "wx" });
        await save("draft_content.json", draft);
        await save("milkfish-track-manifest.json", audit);
        await save("draft_meta_info.json", meta(draft, dest));
      }
    return {
      draftDir: dir,
      syncedDir: synced,
      manifestPath: join(dir, "milkfish-track-manifest.json"),
      summary: manifest.summary,
      manifest,
    };
  } catch (error) {
    for (const owned of [synced, dir])
      if (owned) await rm(owned, { recursive: true, force: true, maxRetries: 5 });
    throw error;
  }
}
