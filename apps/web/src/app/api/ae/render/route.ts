import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { basename } from "node:path";
import { Readable } from "node:stream";
import { acquireHost, body, denied, fail, headers, json } from "../../../../lib/ae-api";
import { renderInput, verified } from "../../../../lib/ae";
import { health, jobs, localFile, render } from "../../../../lib/ae-native";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const input = await body(request, renderInput);
  if (input instanceof Response) return input;
  if (Object.values(input.bindings).some(b => !verified(input.cues, b)))
    return fail("UNVERIFIED_FACT", 422);
  try {
    input.templatePath = await localFile(input.templatePath);
    if (input.sourceVideoPath) input.sourceVideoPath = await localFile(input.sourceVideoPath, true);
  } catch { return fail("INVALID_PATH"); }
  if (!(await health()).available) return fail("AE_UNAVAILABLE", 503);
  const release = acquireHost();
  if (!release) return fail("BUSY", 409);
  const job = await jobs.reserve().catch(() => "full" as const);
  if (typeof job === "string") {
    release();
    return fail("BUSY", 409);
  }
  void render(job, input).finally(release);
  return json({ jobId: job.jobId, status: "rendering" }, 202);
}

export async function GET(request: Request) {
  const blocked = denied(request);
  if (blocked) return blocked;
  const query = new URL(request.url).searchParams;
  const job = jobs.get(query.get("jobId") ?? "");
  if (!job) return fail("EXPIRED", 404);
  const { status, jobId, file } = job;
  if (!file || status !== "done") return json({ status, jobId });
  job.readers++;
  const bytes = (await stat(file).catch(() => null))?.size;
  if (!bytes || query.get("download") !== "1") {
    jobs.releaseReader(job);
    if (!bytes) return fail("EXPIRED", 410);
    return json({ status, jobId, bytes, download: "/api/ae/render?jobId=" + jobId + "&download=1" });
  }
  const stream = createReadStream(file);
  stream.once("close", () => jobs.releaseReader(job));
  return new Response(Readable.toWeb(stream) as ReadableStream, { headers: {
    ...headers, "Content-Type": file.endsWith(".mov") ? "video/quicktime" : "video/mp4",
    "Content-Length": String(bytes), "Content-Disposition": 'attachment; filename="' + basename(file) + '"',
  } });
}
