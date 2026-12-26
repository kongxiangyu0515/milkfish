import { StoryboardSpecSchema, validateSingleTrackTimeline } from "@milkfish/schema";
import { compileForPreview } from "./storyboard";

export function failure(error: string, status = 400) {
  return Response.json({ error }, { status });
}

const MiB = 1024 ** 2;
export const jsonLimit = MiB;
export const videoLimit = 256 * MiB;
export const multipartLimit = videoLimit + 2 * MiB;
export const maxShots = 300;
export const maxDurationMs = 480_000;
export const contentType = (request: Request) =>
  request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();

export class BodyError extends Error {
  constructor(message: string, readonly status = 413) { super(message); }
  response() { return failure(this.message, this.status); }
}

export function guard(request: Request, multipart = false) {
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  const origin = request.headers.get("origin");
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host) ||
      (origin && origin !== url.protocol + "//" + host) ||
      request.headers.get("sec-fetch-site") === "cross-site")
    return failure("仅允许本机同源访问", 403);
  if (request.method === "POST") {
    if (contentType(request) !== (multipart ? "multipart/form-data" : "application/json"))
      return failure("请求格式错误", 415);
    const size = request.headers.get("content-length");
    if (size !== null) {
      if (!/^[0-9]+$/.test(size) || request.headers.has("transfer-encoding"))
        return failure("请求长度无效", 400);
      if (Number(size) > (multipart ? multipartLimit : jsonLimit))
        return failure("请求体过大，请缩小稿件或视频", 413);
    }
  }
}

// Header checks only reject early. Count actual bytes before parsing, including
// chunked requests. A stalled sender must not hold the single upload slot forever.
export async function* bodyChunks(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) throw new BodyError("请求体为空", 400);
  let bytes = 0;
  let expired = false;
  const timer = setTimeout(() => {
    expired = true;
    void reader.cancel().catch(() => {});
  }, 120_000);
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (expired) throw new BodyError("上传超时，请重试", 408);
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) throw new BodyError("请求体过大，请缩小稿件或视频");
      yield value;
    }
    const declared = request.headers.get("content-length");
    if (declared !== null && Number(declared) !== bytes)
      throw new BodyError("请求长度不符", 400);
  } finally {
    clearTimeout(timer);
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function readJson(request: Request) {
  const chunks = [];
  for await (const chunk of bodyChunks(request, jsonLimit)) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export function checkedTimeline(value: unknown) {
  const board = StoryboardSpecSchema.parse(value);
  if (!board.shots.length || board.shots.length > maxShots) throw Error("shot count");
  const timeline = compileForPreview(board);
  if (timeline.totalDurationMs > maxDurationMs) throw Error("duration limit");
  validateSingleTrackTimeline(timeline);
  return timeline;
}
