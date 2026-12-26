import { basename, resolve } from "node:path";
import { z } from "zod";
import { V6_MASTERS, V6FactError } from "@milkfish/director";
import { storyboardToNexrenderJob, verifyNexrenderJob, type NexrenderOptions } from "@milkfish/jianying-cua";
import { BodyError, checkedTimeline, guard, maxShots, readJson } from "../../../../lib/local-api";
import { checkedLabel, masterOf, verifyStudioText } from "../../../../lib/masters";

export const runtime = "nodejs";

const input = z.object({
  storyboard: z.unknown(),
  edits: z.array(z.object({
    shotId: z.string().min(1),
    source: z.string().trim().min(1),
    numberLabel: z.string().min(1).max(80).optional(),
    showBadge: z.boolean().optional(),
  }).strict()).min(1).max(maxShots),
}).strict();

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const fail = (code: string, status = 400) => Response.json({ code }, { status, headers });

export async function POST(request: Request) {
  const denied = guard(request);
  if (denied) return fail(denied.status === 403 ? "LOCAL_ONLY" : "INVALID_REQUEST", denied.status);
  try {
    const data = input.parse(await readJson(request));
    const { storyboard, resolvedShots, palette } = checkedTimeline(data.storyboard);
    if (storyboard.fps !== 30) return fail("INVALID_TIMELINE");
    if (data.edits.length !== storyboard.shots.length) return fail("INVALID_REQUEST");
    const sources = Object.fromEntries(data.edits.map(e => [e.shotId, e.source]));
    // Rebuild the AE contract here. Never forward native effect params, caller
    // paths, scripts, expressions or an untrusted template parameter schema.
    const patches: NexrenderOptions["patches"] = resolvedShots.map(({ shotId, notes, palette }, i) => {
      const edit = data.edits[i]!;
      if (edit.shotId !== shotId || !notes?.trim()) throw Error("INVALID_SOURCE");
      const caption = notes.trim();
      verifyStudioText(edit.source, caption, "caption");
      const variant = masterOf(palette.id);
      return { scope: "shot", shotId, modifications: {
        ...(caption !== edit.source && { caption }),
        ...(variant ? { variant } : { accentToken: "accent" }),
        ...(edit.numberLabel !== undefined && { numberLabel: checkedLabel(edit.source, edit.numberLabel) }),
        ...(edit.showBadge !== undefined && { showBadge: edit.showBadge }),
      } };
    });
    const options: NexrenderOptions = {
      workspaceRoot: process.env.MILKFISH_AE_ROOT || resolve(basename(process.cwd()) === "web" ? "." : "apps/web", "media"),
      templatePath: "milkfish.aep", composition: "Main", sources, patches, palette: palette.tokens,
      specs: [
        { scope: "shot", control: "enum", key: "variant", options: [...V6_MASTERS] },
        { scope: "shot", control: "colorToken", key: "accentToken" },
        { scope: "shot", control: "text", key: "caption", maxChars: 500 },
        { scope: "shot", control: "text", key: "numberLabel", maxChars: 80 },
        { scope: "shot", control: "checkbox", key: "showBadge" },
      ],
    };
    const plan = { ...storyboard, shots: storyboard.shots.map(({ params, ...shot }) => shot) };
    const json = JSON.stringify(storyboardToNexrenderJob(plan, options), null, 2);
    verifyNexrenderJob(JSON.parse(json), plan, options);
    return new Response(json, { headers: { ...headers, "Content-Type": "application/json",
      "Content-Disposition": 'attachment; filename="nexrender-job.json"' } });
  } catch (error) {
    if (error instanceof BodyError) return fail("INVALID_REQUEST", error.status);
    if (error instanceof V6FactError || (error instanceof Error && error.message === "UNVERIFIED_FACT"))
      return fail("UNVERIFIED_FACT", 422);
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") return fail("TEMPLATE_MISSING", 404);
    if (error instanceof Error && error.message === "INVALID_SOURCE") return fail("MISSING_SOURCE");
    if (error instanceof Error && error.message === "Occupied Nexrender output") return fail("OUTPUT_EXISTS", 409);
    if (error instanceof Error && ["Unsafe Nexrender path", "Invalid Nexrender path or link",
      "Escaped workspace", "Expected local workspace directory"].includes(error.message)) return fail("UNSAFE_PATH");
    return fail("INVALID_REQUEST");
  }
}
