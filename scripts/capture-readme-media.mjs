/**
 * Reproducible README media capture script for Milkfish.
 *
 * Launches the local Next.js production server (with VERCEL=1 so the optional
 * local ShotCraft port-3001 probe is strictly disabled), drives the workbench
 * with Playwright (playwright-core), and encodes four clean WebP screenshots
 * under docs/media/ using @ffmpeg-installer/ffmpeg (libwebp).
 *
 * Usage:
 *   npm run build
 *   node scripts/capture-readme-media.mjs
 *
 * Optional environment variables:
 *   MILKFISH_URL          Reuse an already-running server URL instead of spawning Next.js
 *   MILKFISH_PORT         Port for the temporary local Next.js server (default: 3137)
 *   MILKFISH_BUILD_DIR    Custom Next.js build dir (e.g. ".next-build")
 *   MILKFISH_BROWSER_PATH Explicit Chromium/Edge executable path
 */

import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { access, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const WEB_DIR = join(ROOT, "apps", "web");
const OUT_DIR = join(ROOT, "docs", "media");
const FFMPEG = ffmpegInstaller.path;

const HOST = "127.0.0.1";
const PORT = process.env.MILKFISH_PORT ?? "3137";
const BASE_URL = (process.env.MILKFISH_URL ?? `http://${HOST}:${PORT}`).replace(/\/+$/, "");
const VIEWPORT = { width: 1440, height: 900 };
const MAX_SINGLE_BYTES = 150 * 1024;
const HARD_SINGLE_BYTES = 200 * 1024;
const MAX_TOTAL_BYTES = 500 * 1024;

async function startServer() {
  if (process.env.MILKFISH_URL) {
    return { server: null, stop: async () => {} };
  }
  const buildDir = process.env.MILKFISH_BUILD_DIR || ".next";
  const buildIdPath = join(WEB_DIR, buildDir, "BUILD_ID");
  await access(buildIdPath).catch(() => {
    throw new Error(`Missing production build at ${buildIdPath}. Run "npm run build" first.`);
  });

  const requireFromWeb = createRequire(join(WEB_DIR, "package.json"));
  const nextBin = requireFromWeb.resolve("next/dist/bin/next");
  const serverLogs = [];

  // Setting VERCEL=1 disables the local localhost:3001 ShotCraft companion probe
  // in /api/companion/status so screenshots stay 100% pure and reproducible.
  const server = spawn(process.execPath, [nextBin, "start", "-H", HOST, "-p", PORT], {
    cwd: WEB_DIR,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      NEXT_TELEMETRY_DISABLED: "1",
      VERCEL: "1",
    },
  });

  for (const stream of [server.stdout, server.stderr]) {
    stream.on("data", (chunk) => serverLogs.push(chunk.toString().trim()));
  }

  const deadline = Date.now() + 30000;
  let ready = false;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Next.js server exited prematurely (${server.exitCode}):\n${serverLogs.join("\n")}`);
    }
    try {
      const res = await fetch(`${BASE_URL}/?lang=zh`, { signal: AbortSignal.timeout(3000) });
      if (res.ok) {
        ready = true;
        break;
      }
    } catch {
      // Wait for server socket to bind.
    }
    await delay(150);
  }
  if (!ready) {
    server.kill("SIGTERM");
    throw new Error(`Timed out waiting for Next.js server at ${BASE_URL}:\n${serverLogs.join("\n")}`);
  }

  const stop = async () => {
    if (server.exitCode !== null || server.signalCode !== null) return;
    const exit = once(server, "exit");
    server.kill("SIGTERM");
    await Promise.race([exit, delay(3500, null, { ref: false })]);
    if (server.exitCode === null && server.signalCode === null) {
      server.kill("SIGKILL");
      await Promise.race([exit, delay(2000, null, { ref: false })]);
    }
  };
  return { server, stop };
}

async function launchBrowser() {
  const executablePath =
    process.env.MILKFISH_BROWSER_PATH ||
    process.env.EDGE_PATH ||
    process.env.CHROME_PATH ||
    undefined;
  const baseArgs = [
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-background-networking",
    "--font-render-hinting=none",
  ];

  if (executablePath) {
    return chromium.launch({ headless: true, executablePath, args: baseArgs });
  }
  for (const channel of ["msedge", "chrome", undefined]) {
    try {
      return await chromium.launch({
        headless: true,
        ...(channel ? { channel } : {}),
        args: baseArgs,
      });
    } catch {
      // Try next browser channel.
    }
  }
  throw new Error("Unable to launch Chromium/Edge. Set MILKFISH_BROWSER_PATH to a Chromium-based browser.");
}

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

async function assertCleanPage(page, label) {
  const issues = await page.evaluate(() => {
    const found = [];
    if (document.querySelector(".companionBanner")) {
      found.push("companionBanner is rendered");
    }
    const text = document.body.innerText || "";
    if (/shotcraft/i.test(text) || /localhost:3001|127\.0\.0\.1:3001/.test(text)) {
      found.push("ShotCraft / port 3001 reference detected in visible text");
    }
    if (/[a-z]:\\users\\/i.test(text) || /\/users\//i.test(text)) {
      found.push("local user directory path detected in visible text");
    }
    return found;
  });
  if (issues.length > 0) {
    throw new Error(`[${label}] Hygiene check failed: ${issues.join("; ")}`);
  }
}

async function encodeWebp(pngBuffer, outPath, workDir, targetWidth = 1440) {
  const tmpPng = join(workDir, "frame.png");
  await writeFile(tmpPng, pngBuffer);

  // Start high-quality and step down gently only if needed to stay <= 150 KB.
  const qualities = [88, 84, 80, 76, 72, 68];
  let best = null;
  for (const q of qualities) {
    execFileSync(
      FFMPEG,
      [
        "-y",
        "-loglevel", "error",
        "-i", tmpPng,
        "-vf", `scale=${targetWidth}:-2:flags=lanczos`,
        "-c:v", "libwebp",
        "-quality", String(q),
        "-compression_level", "6",
        "-preset", "picture",
        outPath,
      ],
      { stdio: "pipe" },
    );
    const info = await stat(outPath);
    best = { bytes: info.size, quality: q };
    if (info.size <= MAX_SINGLE_BYTES) break;
  }

  if (best.bytes >= HARD_SINGLE_BYTES) {
    throw new Error(`${outPath} is ${best.bytes} bytes (exceeds hard limit ${HARD_SINGLE_BYTES})`);
  }
  return best;
}

async function captureToWebp(page, fileName, workDir, options = {}) {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
  await settle(page);
  await assertCleanPage(page, fileName);

  const png = await page.screenshot({
    type: "png",
    animations: "disabled",
    clip: options.clip,
  });
  const outPath = join(OUT_DIR, fileName);
  const result = await encodeWebp(png, outPath, workDir, options.targetWidth ?? VIEWPORT.width);
  console.log(
    `Captured ${fileName}: ${(result.bytes / 1024).toFixed(1)} KB (q=${result.quality})`,
  );
  return { fileName, ...result };
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const workDir = await mkdtemp(join(tmpdir(), "milkfish-media-"));
  const { stop } = await startServer();
  let browser;

  try {
    browser = await launchBrowser();
    const context = await browser.newContext({
      viewport: VIEWPORT,
      deviceScaleFactor: 2,
      reducedMotion: "reduce",
      locale: "zh-CN",
    });
    const page = await context.newPage();

    // Belt-and-suspenders: also stub /api/companion/status on the browser side.
    await page.route("**/api/companion/status", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ available: false }),
      }),
    );

    const results = [];

    // 1. workbench-hero.webp — Clean desktop 1,012-asset workbench main view
    await page.goto(`${BASE_URL}/?lang=zh`, { waitUntil: "networkidle" });
    await page.waitForSelector(".gallery .preview > svg");
    await page.evaluate(() => window.scrollTo(0, 0));
    results.push(await captureToWebp(page, "workbench-hero.webp", workDir));

    // 2. script-annotator.webp — Full-script smart annotation panel with clean beat
    // Collapse workflow ribbon so all 6 beats (including the clean beat) fit cleanly.
    const collapseRibbon = page.locator(".workflowRibbon button").filter({ hasText: "收起" });
    if (await collapseRibbon.count()) {
      await collapseRibbon.first().click();
    }
    await page.click(".matchToggle");
    await page.waitForSelector(".lineMatcher textarea");
    await page.click(".lineExamples button.tint");
    await page.waitForFunction(
      () =>
        document.querySelectorAll(".scriptBeats li").length === 6 &&
        !!document.querySelector('.scriptBeats li[data-mode="clean"]'),
    );
    await settle(page);

    // Measure full annotator bottom so all 6 beats fit without clipping.
    const scriptHeight = await page.evaluate(() => {
      const panel = document.querySelector(".lineMatcher");
      if (!panel) return 900;
      const bottom = panel.getBoundingClientRect().bottom;
      return Math.min(1120, Math.max(900, Math.floor(bottom + 4)));
    });
    if (scriptHeight !== VIEWPORT.height) {
      await page.setViewportSize({ width: VIEWPORT.width, height: scriptHeight });
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    results.push(await captureToWebp(page, "script-annotator.webp", workDir));

    // Restore standard 1440x900 viewport, re-expand ribbon, and load 5 shots into basket.
    if (scriptHeight !== VIEWPORT.height) {
      await page.setViewportSize(VIEWPORT);
    }

    // 3. sequence-player.webp — Load the 5 annotated shots & preview with SFX cue
    await page.click(".lineSummary button.tint");
    await page.waitForFunction(() => document.querySelectorAll("aside .shot").length === 5);
    // Collapse ScriptAnnotator so the clean 1,012-asset grid frames the modal backdrop.
    await page.click(".matchToggle");
    const expandRibbon = page.locator(".workflowRibbon button").filter({ hasText: "展开" });
    if (await expandRibbon.count()) {
      await expandRibbon.first().click();
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.click('[data-testid="play-sequence"]');
    await page.waitForSelector("dialog[open] .sequenceFrame > svg");
    await page.waitForSelector('dialog[open] input[data-timeline-scrubber]');

    // Scrub into Shot 2 (pricing comparison card + ♪ 清脆音) peak hold phase for a crisp, uncrowded frame.
    const scrubber = page.locator('dialog[open] input[data-timeline-scrubber]');
    const box = await scrubber.boundingBox();
    if (!box) throw new Error("Sequence scrubber not visible");
    await page.mouse.click(box.x + box.width * 0.34, box.y + box.height / 2);
    await page.waitForFunction(
      () => (document.querySelector('dialog[open] input[data-timeline-scrubber]')?.valueAsNumber ?? 0) > 4500,
    );
    results.push(await captureToWebp(page, "sequence-player.webp", workDir));

    // Close sequence player
    await page.click('dialog[open] button[data-testid="modal-close"]');
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));

    // 4. mcp-wizard.webp — 3-step AI / MCP connect wizard with green-light health check
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.click("header .primary");
    await page.waitForSelector('.mcpTools [data-tool="cursor"]');
    await page.click('.mcpTools [data-tool="cursor"]');
    await page.waitForSelector('.mcpTools [data-tool="cursor"][aria-pressed="true"]');
    await page.click('[data-testid="mcp-health-check"]');
    await page.waitForSelector('.mcpHealth[data-status="green"]');
    results.push(await captureToWebp(page, "mcp-wizard.webp", workDir));

    const totalBytes = results.reduce((sum, item) => sum + item.bytes, 0);
    console.log(
      `\nTotal size: ${(totalBytes / 1024).toFixed(1)} KB (${results.length} files)`,
    );
    if (totalBytes > MAX_TOTAL_BYTES) {
      console.warn(`Warning: total size exceeds preferred ${MAX_TOTAL_BYTES / 1024} KB target.`);
    }
  } finally {
    if (browser) await browser.close().catch(() => {});
    await stop();
    await rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
