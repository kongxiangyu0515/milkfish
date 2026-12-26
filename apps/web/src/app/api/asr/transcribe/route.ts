import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { BodyError, contentType, failure, guard, readJson } from "../../../../lib/local-api";
import {
  buildCorrectionAuditSummary,
  checkAudioVideoContainer,
  correctSrtText,
  providerLabel,
  readAsrUpload,
  runAsrWorker,
  summarizeAvailability,
  toGlossaryDomain,
} from "../../../../lib/asr-service";

export const runtime = "nodejs";

const jsonInput = z.object({
  srtText: z.string().trim().min(1).max(1_000_000),
  domain: z.enum(["finance-insurance", "ai-creator", "general-knowledge"]).default("finance-insurance"),
}).strict();

const shared = globalThis as typeof globalThis & { milkfishAsrBusy?: boolean };

async function cleanupDir(dir: string) {
  try {
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    /* Best-effort cleanup if OS still releases a handle. */
  }
}

export async function GET(request: Request) {
  const denied = guard(request);
  if (denied) return denied;
  try {
    const out = await runAsrWorker({ action: "detect" }, 15_000);
    const summary = summarizeAvailability(out.availability ?? []);
    return Response.json(summary, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json(
      summarizeAvailability([]),
      { headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST(request: Request) {
  const multipart = contentType(request) === "multipart/form-data";
  const denied = guard(request, multipart);
  if (denied) return denied;

  if (!multipart) {
    try {
      const data = jsonInput.parse(await readJson(request));
      return Response.json(correctSrtText(data.srtText, data.domain), {
        headers: { "Cache-Control": "no-store" },
      });
    } catch (error) {
      if (error instanceof BodyError) return error.response();
      return failure("请粘贴或导入有效的 .srt 字幕文件", 400);
    }
  }

  if (shared.milkfishAsrBusy) {
    return failure("已有视频正在听写字幕，请稍候片刻再试", 409);
  }
  shared.milkfishAsrBusy = true;
  let tempDir: string | undefined;

  try {
    tempDir = await mkdtemp(join(tmpdir(), "milkfish-asr-"));
    const upload = await readAsrUpload(request, tempDir);

    if (upload.isSrt) {
      const text = await readFile(upload.filePath, "utf8");
      return Response.json(correctSrtText(text, upload.domain), {
        headers: { "Cache-Control": "no-store" },
      });
    }

    await checkAudioVideoContainer(upload.filePath, upload.extension);

    const workerOut = await runAsrWorker(
      {
        action: "transcribe",
        mediaPath: upload.filePath,
        domain: toGlossaryDomain(upload.domain),
        allowCloud: upload.allowCloud,
      },
      120_000,
    );

    const result = workerOut.result;
    if (!result) {
      return failure("未能从音视频中提取字幕，请确认文件包含清晰人声", 500);
    }

    const availability = summarizeAvailability(workerOut.availability ?? []);
    const needsSetup = result.provider === "vad-segments";
    const estimatedSilenceTrimMs = result.silences.reduce((acc, s) => {
      const len = s.endMs - s.startMs;
      return len >= 600 ? acc + Math.max(0, len - 240) : acc;
    }, 0);

    return Response.json(
      {
        mode: needsSetup ? "vad-fallback" : "transcribed",
        provider: result.provider,
        providerLabel: providerLabel(result.provider),
        needsSetup,
        availability,
        durationMs: result.durationMs,
        // Never leak synthetic "[有声片段]" placeholders as subtitle SRT.
        srt: needsSetup ? "" : (workerOut.srt ?? ""),
        segments: needsSetup ? [] : result.segments,
        vadSegmentCount: result.segments.length,
        silences: result.silences,
        estimatedSilenceTrimMs,
        corrections: result.corrections,
        auditSummary: buildCorrectionAuditSummary(
          result.corrections,
          upload.domain,
          result.provider,
          result.segments.length,
        ),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof BodyError) return error.response();
    return failure("听写字幕失败，请确认音视频格式完整，或直接拖入 .srt 字幕文件", 400);
  } finally {
    shared.milkfishAsrBusy = false;
    if (tempDir) await cleanupDir(tempDir);
  }
}
