import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, linkSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import installer from "@ffmpeg-installer/ffmpeg";
import probe from "@ffprobe-installer/ffprobe";
import { chromium, type Page } from "playwright-core";
import { width, height } from "./art";

export function ffmpeg(...args: string[]) {
  execFileSync(process.env.FFMPEG_PATH || installer.path, ["-hide_banner", "-loglevel", "error", "-xerror", "-y", ...args],
    { stdio: ["ignore", "inherit", "inherit"], windowsHide: true });
}

export function inspect(file: string) {
  const metadata = execFileSync(process.env.FFPROBE_PATH || probe.path,
    ["-v", "error", "-show_streams", "-show_format", "-of", "json", file], { encoding: "utf8", windowsHide: true });
  const { streams, format } = JSON.parse(metadata);
  const video = streams.find((s: { codec_type: string }) => s.codec_type === "video");
  const audio = streams.find((s: { codec_type: string }) => s.codec_type === "audio");
  if (!video) throw Error("No video stream");
  const seconds = Number(video.duration || format.duration);
  if (!(seconds > 0 && Number.isFinite(seconds))) throw Error("Invalid video duration");
  return { video, audio, seconds };
}

export async function scratch(out: string, work: (dir: string) => Promise<void>) {
  mkdirSync(dirname(out), { recursive: true });
  const dir = mkdtempSync(join(dirname(out), ".milkfish-"));
  try { await work(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}

async function png(page: Page, svg: string) {
  const data = await page.evaluate(async ({ svg, width, height }) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const image = new Image();
    image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    await image.decode();
    // Keep readback on the CPU so identical SVG edges use the same rasterizer.
    canvas.getContext("2d", { willReadFrequently: true })!.drawImage(image, 0, 0);
    return canvas.toDataURL().split(",")[1]!;
  }, { svg, width, height });
  return Buffer.from(data, "base64");
}

// PNGs retain alpha. Reuse identical hold frames without a second browser draw.
export async function frames(dir: string, count: number, draw: (index: number) => string) {
  const browser = await chromium.launch({
    args: ["--disable-gpu", "--disable-accelerated-2d-canvas"],
    ...(process.env.MILKFISH_CHROMIUM ? { executablePath: process.env.MILKFISH_CHROMIUM } :
      { channel: process.platform === "win32" ? "msedge" : "chrome" }),
  });
  try {
    const lanes = Math.min(4, count);
    await Promise.all(Array.from({ length: lanes }, async (_, lane) => {
      const page = await browser.newPage();
      let last = "", previous = "";
      for (let i = lane; i < count; i += lanes) {
        const svg = draw(i);
        const file = join(dir, i + ".png");
        if (last === svg) {
          try { linkSync(previous, file); } catch { copyFileSync(previous, file); }
        } else {
          writeFileSync(file, await png(page, svg));
          previous = file;
          last = svg;
        }
      }
    }));
  } finally { await browser.close(); }
  return join(dir, "%d.png");
}
