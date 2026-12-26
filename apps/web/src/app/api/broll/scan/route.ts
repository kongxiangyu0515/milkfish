import { z } from "zod";
import { BodyError, failure, guard, readJson } from "../../../../lib/local-api";
import { scanBrollFolder } from "../../../../lib/broll-service";

export const runtime = "nodejs";

const slotSchema = z.object({
  beatId: z.string().min(1).max(120),
  query: z.string().trim().min(1).max(160),
  aspectRatio: z.enum(["9:16", "16:9", "1:1", "4:5", "unknown"]).optional(),
  domain: z.string().max(64).optional(),
}).strict();

const inputSchema = z.object({
  folderPath: z.string().min(1).max(512),
  domain: z.enum(["finance-insurance", "ai-creator", "general-knowledge"]).optional(),
  aspectRatio: z.enum(["9:16", "16:9", "1:1", "4:5", "unknown"]).optional(),
  slots: z.array(slotSchema).max(100).optional(),
}).strict();

export async function POST(request: Request) {
  const denied = guard(request);
  if (denied) return denied;
  try {
    const data = inputSchema.parse(await readJson(request));
    const summary = await scanBrollFolder(data.folderPath, {
      domain: data.domain,
      aspectRatio: data.aspectRatio,
      slots: data.slots,
    });
    return Response.json(summary, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof BodyError) return error.response();
    return failure("无法扫描该本地文件夹，请确认路径有效且为本机可读目录", 400);
  }
}
