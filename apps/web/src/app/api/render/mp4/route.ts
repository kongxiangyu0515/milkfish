import { execFile, spawn, type ChildProcess } from "node:child_process";
import { createReadStream } from "node:fs";
import { open, realpath, stat, writeFile } from "node:fs/promises";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { z } from "zod";
import { AspectRatioSchema, checkParamKeys } from "@milkfish/schema";
import { getEffectModule } from "@milkfish/catalog";
import { isVisualKitIconId } from "@milkfish/visual-kit";
import { BodyError, checkedTimeline, contentType, failure, guard, maxDurationMs, readJson } from "../../../../lib/local-api";
import { readUpload, videoExtension } from "../../../../lib/video-upload";
import { RenderJobs, type Job } from "../../../../lib/render-jobs";

export const runtime = "nodejs";
const root = basename(process.cwd()) === "web" ? resolve("../..") : process.cwd();
const media = join(root, "apps", "web", "media");
const input = z.object({
  storyboard: z.unknown(), aspectRatio: AspectRatioSchema,
  preset: z.enum(["test-portrait", "source"]).optional(),
  sourceVideoPath: z.string().min(1).max(1024).optional(),
  icons: z.record(z.string().refine(isVisualKitIconId)).default({}),
  durationMs: z.number().int().positive().max(480000).optional(),
  autoTrimSilence: z.boolean().default(false),
  minSilenceMs: z.number().int().min(300).max(3000).default(600),
}).strict();

const shared = globalThis as typeof globalThis & { milkfishJobs?: RenderJobs };
const jobs = shared.milkfishJobs ??= new RenderJobs();
const status = ({ jobId, status, progress, stage }: Job, code = 200) =>
  Response.json({ jobId, status, progress, stage }, { status: code, headers: { "Cache-Control": "no-store" } });

async function localSource(path: string) {
  if (/^[\\/]{2}|(?:^|[\\/])\.\.(?:[\\/]|$)|[<>|;&$\x00-\x1f"]/.test(path) ||
      !videoExtension.test(path) || path.replace(/^[a-z]:/i, "").includes(":")) throw Error();
  const insideMedia = (file: string, base = media) => {
    const rel = relative(base, file);
    return !isAbsolute(rel) && !rel.startsWith("..");
  };
  const candidate = resolve(media, path);
  if (!insideMedia(candidate)) throw Error();
  const file = await realpath(candidate);
  if (!insideMedia(file, await realpath(media)) || !(await stat(file)).isFile()) throw Error();
  return file;
}

// Disallow playlist files masquerading as movies before invoking FFmpeg.
async function checkContainer(path: string) {
  const file = await open(path, "r");
  try {
    const header = Buffer.alloc(12);
    await file.read(header);
    if (header.toString("ascii", 4, 8) !== "ftyp" && header.readUInt32BE() !== 0x1a45dfa3) throw Error();
  } finally { await file.close(); }
}

// Playwright and FFmpeg are descendants of the worker. Kill the whole tree
// on Windows or the dedicated process group on Unix, with a direct fallback.
function stopWorker(child: ChildProcess) {
  const pid = child.pid;
  const fallback = () => {
    try { child.kill("SIGKILL"); } catch { /* Worker already exited. */ }
  };
  if (!pid || pid < 1) return fallback();
  try {
    if (process.platform === "win32") {
      execFile("taskkill.exe", ["/PID", String(pid), "/T", "/F"],
        { windowsHide: true, timeout: 5000 }, error => { if (error) fallback(); });
    } else process.kill(-pid, "SIGKILL");
  } catch { fallback(); }
}

async function render(job: Job, source?: string) {
  const { dir } = job;
  let reason = "合成失败，请检查原片格式、本机浏览器和 FFmpeg 环境";
  try {
    job.status = "rendering";
    job.stage = "正在启动本机渲染器";
    await new Promise<void>((done, fail) => {
      const child = spawn(process.execPath, [
        "--import", "tsx", join(root, "apps/web/scripts/render-wizard.tsx"), dir, ...(source ? [source] : []),
      ], { cwd: root, shell: false, detached: process.platform !== "win32", windowsHide: true, stdio: ["ignore", "pipe", "inherit"] });
      const lines = createInterface({ input: child.stdout });
      let settled = false;
      const finish = (ok: boolean, terminate = false) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        lines.close();
        if (ok) done();
        else fail();
        // Release the slot even if a stuck descendant never closes stdout.
        if (terminate) {
          stopWorker(child);
          child.stdout.destroy();
          child.unref();
        }
      };
      const timer = setTimeout(() => {
        reason = "渲染超时，任务已停止，请缩短视频或检查本机环境";
        finish(false, true);
      }, 10 * 60_000);
      lines.once("error", () => finish(false, true));
      lines.on("line", line => {
        if (settled || !line.startsWith("{")) return;
        try {
          const { progress, stage } = JSON.parse(line);
          if (progress === -1) reason = stage;
          else if (progress > job.progress && progress < 100) Object.assign(job, { progress, stage });
        } catch { /* Ignore non-progress diagnostics. */ }
      });
      child.once("error", () => finish(false));
      child.once("close", code => finish(code === 0));
    });
    const file = join(dir, "movie.mp4");
    if (!(await stat(file)).size) throw Error();
    Object.assign(job, { file, status: "done", progress: 100, stage: "成片已生成" });
  } catch {
    job.status = "error";
    job.stage = reason;
  } finally {
    jobs.finish(job);
  }
}

export async function POST(request: Request) {
  const multipart = contentType(request) === "multipart/form-data";
  const denied = guard(request, multipart);
  if (denied) return denied;
  let reserved: Job | undefined;
  try {
    const job = await jobs.reserve();
    if (job === "busy") return failure("已有任务正在上传或渲染，请稍后重试", 409);
    if (job === "full") return failure("成片正在下载或清理中，请稍后重试", 503);
    reserved = job;
    const video = multipart ? join(job.dir, "source.video") : undefined;
    const data = input.parse(video ? await readUpload(request, video) : await readJson(request));
    const { storyboard, totalDurationMs } = checkedTimeline(data.storyboard);
    const durationMs = Math.max(totalDurationMs, data.durationMs ?? 0);
    if (storyboard.aspectRatio !== data.aspectRatio || storyboard.fps !== 30 || durationMs > maxDurationMs)
      return failure("请核对画幅，支持 30 fps、8 分钟以内的分镜");
    for (const shot of storyboard.shots) {
      const module = getEffectModule(shot.effectId)!;
      const params = module.paramsSchema.parse(shot.params);
      if (Object.keys(module.defaultParams).some(k => !Object.hasOwn(shot.params ?? {}, k))) throw Error();
      checkParamKeys(shot.params!, params, shot.shotId);
      checkParamKeys(params, shot.params, shot.shotId);
    }
    if (Number(!!data.sourceVideoPath) + Number(!!video) + Number(data.preset === "test-portrait") !== 1)
      return failure("请选择本机原片或勾选测试人像底片");
    const source = data.sourceVideoPath ? await localSource(data.sourceVideoPath) : video;
    if (source) await checkContainer(source);
    await writeFile(join(job.dir, "input.json"), JSON.stringify({
      storyboard, durationMs, icons: data.icons,
      autoTrimSilence: data.autoTrimSilence, minSilenceMs: data.minSilenceMs,
    }));
    const response = status(job, 202);
    void render(job, source).catch(console.error);
    reserved = undefined;
    return response;
  } catch (error) {
    if (error instanceof BodyError) return error.response();
    return failure("请检查分镜参数或重新选择有效的本机视频文件");
  } finally {
    if (reserved) await jobs.discard(reserved);
  }
}

export async function GET(request: Request) {
  const denied = guard(request);
  if (denied) return denied;
  const params = new URL(request.url).searchParams;
  const job = jobs.get(params.get("jobId") ?? "");
  if (!job) return failure("任务不存在或已过期", 404);
  if (params.get("download") !== "1") return status(job);
  if (!job.file || job.status !== "done") return failure("成片尚不可用", 409);
  job.readers++;
  const size = (await stat(job.file).catch(() => null))?.size;
  if (!size) {
    jobs.releaseReader(job);
    return failure("成片已失效", 410);
  }
  const range = request.headers.get("range");
  const match = range?.match(/^bytes=(\d*)-(\d*)$/);
  const start = match && !match[1] ? Math.max(0, size - Number(match[2])) : Number(match?.[1] || 0);
  const end = match?.[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if ((range && (!match || range === "bytes=-")) || start > end) {
    jobs.releaseReader(job);
    return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
  }
  const stream = createReadStream(job.file, { start, end });
  stream.once("close", () => jobs.releaseReader(job));
  const disposition = params.get("inline") === "1" ? "inline" : "attachment";
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    status: range ? 206 : 200, headers: {
      "X-Content-Type-Options": "nosniff", "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, no-store",
      "Content-Disposition": disposition + '; filename="milkfish.mp4"',
      "Content-Length": String(end - start + 1),
      ...(range && { "Content-Range": "bytes " + start + "-" + end + "/" + size }),
    },
  });
}
