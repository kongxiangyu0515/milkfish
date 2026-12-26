import { createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import type { Readable } from "node:stream";
import busboy from "next/dist/compiled/busboy";
import { BodyError, bodyChunks, jsonLimit, multipartLimit, videoLimit } from "./local-api";

export const videoExtension = /\.(mp4|mov|webm)$/i;

// Stream directly from the HTTP body to our fixed path. Never materialize
// either the complete multipart message or an additional File/ArrayBuffer.
export async function readUpload(request: Request, path: string) {
  const parser = busboy({
    headers: { "content-type": request.headers.get("content-type")!.trim() },
    // Busboy triggers "limit" at equality, so allow one sentinel byte.
    limits: { files: 1, fields: 1, parts: 3, fileSize: videoLimit + 1, fieldSize: jsonLimit + 1 },
  });
  let metadata: string | undefined;
  let write: Promise<void> | undefined;
  let invalid: Error | undefined;
  const reject = (error = new BodyError("请仅上传一个视频和一份分镜", 400)) => {
    invalid ??= error;
    parser.destroy(invalid);
  };
  for (const event of ["filesLimit", "fieldsLimit", "partsLimit"]) parser.on(event, () => reject());
  parser.on("field", (key: string, value: string, info: { valueTruncated: boolean }) => {
    if (key !== "request") return reject();
    if (info.valueTruncated || Buffer.byteLength(value) > jsonLimit)
      return reject(new BodyError("分镜数据不能超过 1 MiB"));
    metadata = value;
  });
  parser.on("file", (key: string, file: Readable, info: { filename: string }) => {
    if (key !== "video" || !videoExtension.test(info.filename)) {
      file.on("error", () => {});
      return reject(new BodyError("仅支持 MP4、MOV 和 WebM 视频", 400));
    }
    file.on("limit", () => { invalid = new BodyError("视频不能超过 256 MiB"); });
    write = pipeline(file, async function* (chunks) {
      let bytes = 0;
      for await (const chunk of chunks) {
        bytes += chunk.length;
        if (bytes > videoLimit) throw new BodyError("视频不能超过 256 MiB");
        yield chunk;
      }
    }, createWriteStream(path, { flags: "wx" })).catch(error => {
      invalid ??= error;
      parser.destroy(error);
    });
  });
  try {
    await pipeline(bodyChunks(request, multipartLimit), parser);
  } catch (error) {
    throw invalid ?? error;
  } finally {
    await write;
  }
  if (invalid) throw invalid;
  if (!metadata || !write) throw new BodyError("缺少分镜或视频", 400);
  return JSON.parse(metadata);
}
