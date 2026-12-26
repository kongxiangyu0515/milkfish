import { execFile } from "node:child_process";
import { open } from "node:fs/promises";
import { resolve } from "node:path";
import { Readable } from "node:stream";
import { promisify } from "node:util";
import { z } from "zod";
import { library, readIndex } from "../../../../scripts/render/v7-ae-engine/gallery-files";
import { BodyError, guard, readJson } from "./local-api";

const defaultDir = () => process.env.MILKFISH_TEMPLATE_DIR || "D:\\milkfish-templates";
const options = z.object({ dir: z.string().optional(), skipExisting: z.boolean().optional() }).strict();
const fail = (status: number, error: string) => Response.json({ error }, { status });
const json = (value: unknown) =>
  Response.json(value, { headers: { "Cache-Control": "private, no-store" } });
function directory(url: URL) {
  return library(url.searchParams.get("dir") ?? defaultDir());
}
export function external(request: Request) {
  const denied = guard(request);
  if (denied) return denied;
  try {
    const root = directory(new URL(request.url));
    return json({ root, templates: readIndex(root) });
  } catch {
    return fail(400, "directory");
  }
}

let busy = false;
export async function ingest(request: Request) {
  const denied = guard(request);
  if (denied) return denied;
  let root: string, skip: boolean;
  try {
    const body = options.parse(await readJson(request));
    root = library(body.dir ?? defaultDir());
    skip = body.skipExisting ?? true;
  } catch (e) {
    return e instanceof BodyError ? e.response() : fail(400, "directory");
  }
  if (busy) return fail(409, "busy");
  busy = true;
  try {
    // Keep the ExtendScript sources beside the native engine outside the Next bundle.
    const cwd = process.cwd().replace(/[\\/]apps[\\/]web$/i, "");
    const script = resolve(cwd, "scripts/render/v7-ae-engine/ingest.ts");
    const { stdout } = await promisify(execFile)(
      process.execPath,
      ["--import", "tsx", script, root, String(skip)],
      { cwd, windowsHide: true, maxBuffer: 40 * 1024 * 1024 },
    );
    return json(JSON.parse(stdout.trim().split("\n").at(-1)!));
  } catch {
    return fail(500, "ingest");
  } finally {
    busy = false;
  }
}

export function byteRange(value: string, size: number) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!m || (!m[1] && !m[2])) return;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
  if (!Number.isSafeInteger(start) || start > end) return;
  return { start, end };
}
export async function preview(request: Request) {
  const denied = guard(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (
    !id ||
    !/^[a-f0-9]{24}$/.test(id) ||
    [...url.searchParams.keys()].some((k) => !["dir", "id"].includes(k))
  )
    return fail(400, "id");
  try {
    const [entry] = readIndex(directory(url), id);
    if (!entry) return fail(404, "preview");
    const file = await open(entry.previewVideoPath, "r");
    let streaming = false;
    try {
      const stat = await file.stat();
      const { size } = stat;
      if (!stat.isFile() || !size || stat.nlink !== 1) return fail(404, "preview");
      const header = request.headers.get("range");
      const range = header === null ? { start: 0, end: size - 1 } : byteRange(header, size);
      const headers = new Headers({
        "Content-Type": "video/mp4",
        "Accept-Ranges": "bytes",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      });
      if (!range) {
        headers.set("Content-Range", "bytes */" + size);
        return new Response(null, { status: 416, headers });
      }
      const { start, end } = range;
      headers.set("Content-Length", String(end - start + 1));
      if (header) headers.set("Content-Range", "bytes " + start + "-" + end + "/" + size);
      const stream = file.createReadStream({ start, end });
      const response = new Response(Readable.toWeb(stream) as ReadableStream, {
        status: header ? 206 : 200,
        headers,
      });
      streaming = true;
      return response;
    } finally {
      if (!streaming) await file.close();
    }
  } catch {
    return fail(404, "preview");
  }
}
