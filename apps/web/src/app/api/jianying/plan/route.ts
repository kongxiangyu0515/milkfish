import { resolve } from "node:path";
import { z } from "zod";
import { compileStoryboard, DryRunDriver, RunnerError, runPlan, SafetyViolationError } from "@milkfish/jianying-cua";
import { BodyError, checkedTimeline, failure, guard, maxShots, readJson } from "../../../../lib/local-api";

const input = z.object({
  storyboard: z.unknown(),
  mainVideoPath: z.string().min(1).max(1024).refine(p => !/^[\\/]{2}|^file:/i.test(p)).optional(),
  draftTitle: z.string().trim().min(1).max(120),
}).strict();

export async function POST(request: Request) {
  const denied = guard(request);
  if (denied) return denied;
  try {
    const { storyboard, mainVideoPath, draftTitle } = input.parse(await readJson(request));
    const { storyboard: board, totalDurationMs } = checkedTimeline(storyboard);
    const plan = compileStoryboard({
      id: "wizard", title: board.title, saveAsTitle: draftTitle,
      aspectRatio: board.aspectRatio, fps: board.fps, durationMs: totalDurationMs,
      mainVideoPath: mainVideoPath ?? resolve("media", "source.mp4"),
      shots: board.shots.map(({ shotId, effectId, startMs, endMs, notes }, index) => ({
        shotId, startMs, endMs, overlayTrackIndex: 1,
        overlayClipPath: resolve("media", "overlays", index + 1 + ".mov"),
        text: notes?.trim() || undefined, animation: { kind: "enter", presetId: effectId },
      })),
    }, { skipPathExistenceCheck: true, maxSteps: Math.min(2000, 7 * maxShots) });
    const report = await runPlan(plan, new DryRunDriver());
    return Response.json({ plan, steps: report.steps, driver: report.driver, mediaVerified: false });
  } catch (error) {
    if (error instanceof BodyError) return error.response();
    if (error instanceof SafetyViolationError || error instanceof RunnerError)
      return failure("安全预演未通过，请检查草稿名和文案中的受限操作", 422);
    return failure("剪映预演失败，请检查分镜、草稿名与素材绝对路径");
  }
}
