// Browser smoke verification for the /wizard 3-step flow (desktop 1440x900 & mobile 390x844).
// Run after `npm run build` via `node apps/web/scripts/verify-wizard.mjs`.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const web = resolve(import.meta.dirname, "..");
const root = resolve(web, "../..");
const buildDir = process.env.MILKFISH_BUILD_DIR === ".next-build" ? ".next-build" : ".next";
const outDir = join(web, buildDir, "wizard-smoke");
const edge =
  process.env.EDGE_PATH ??
  String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`;
const host = "127.0.0.1";
const port = "3137";
const baseUrl = `http://${host}:${port}`;
const desktop = { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false };
const mobile = { width: 390, height: 844, deviceScaleFactor: 2, mobile: true };

let server, browser, profile, socket, send;
const pending = new Map();
const consoleErrors = [];
const pageErrors = [];
const httpErrors = [];
const activeReq = new Map();

function launch(exe, args, cwd) {
  return spawn(exe, args, {
    cwd,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
  });
}

async function waitFor(label, probe, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const val = await probe();
    if (val) return val;
    await delay(80);
  }
  throw Error("Timed out waiting for " + label);
}

async function connect(wsUrl) {
  socket = new WebSocket(wsUrl);
  socket.addEventListener("message", ({ data }) => {
    const msg = JSON.parse(data);
    if (!msg.id) {
      if (msg.method === "Runtime.consoleAPICalled" && ["error", "assert"].includes(msg.params.type)) {
        consoleErrors.push(msg.params);
      } else if (msg.method === "Runtime.exceptionThrown") {
        pageErrors.push(msg.params.exceptionDetails);
      } else if (msg.method === "Network.requestWillBeSent") {
        activeReq.set(msg.params.requestId, msg.params.request.url);
      } else if (msg.method === "Network.responseReceived") {
        if (msg.params.response.status >= 400) {
          httpErrors.push({
            url: activeReq.get(msg.params.requestId),
            status: msg.params.response.status,
          });
        }
      }
      return;
    }
    const req = pending.get(msg.id);
    if (!req) return;
    pending.delete(msg.id);
    if (msg.error) req.reject(Error(msg.error.message));
    else req.resolve(msg.result);
  });
  await once(socket, "open", { signal: AbortSignal.timeout(8000) });
  let seq = 0;
  return (method, params = {}) =>
    new Promise((resolvePromise, reject) => {
      const id = ++seq;
      pending.set(id, { resolve: resolvePromise, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
}

async function evaluate(expression) {
  const { result, exceptionDetails } = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (exceptionDetails) {
    throw Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  }
  return result.value;
}

const ready = (expr) => waitFor(expr, () => evaluate(expr));

async function click(selector, text = "") {
  const point = await ready(`(() => {
    const els = [...document.querySelectorAll(${JSON.stringify(selector)})];
    const el = els.find(e => (!${JSON.stringify(text)} || e.innerText.includes(${JSON.stringify(text)})) && !e.disabled && e.getClientRects().length);
    if (!el) return null;
    el.scrollIntoView({ block: "center" });
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  })()`);
  for (const type of ["mousePressed", "mouseReleased"]) {
    await send("Input.dispatchMouseEvent", { type, ...point, button: "left", clickCount: 1 });
  }
}

async function shot(name) {
  await evaluate(
    "document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))))",
  );
  const { data } = await send("Page.captureScreenshot", { format: "png", fromSurface: true });
  await writeFile(join(outDir, name + ".png"), Buffer.from(data, "base64"));
  console.log("Captured", name + ".png");
}

async function assertNoOverflow(label) {
  const metrics = await evaluate("({ innerWidth, scrollWidth: document.documentElement.scrollWidth })");
  if (metrics.scrollWidth > metrics.innerWidth + 1) {
    throw Error(`${label} horizontal overflow: ${JSON.stringify(metrics)}`);
  }
}

async function stop(child) {
  if (!child?.pid || child.exitCode !== null) return;
  const done = once(child, "exit");
  child.kill("SIGTERM");
  await Promise.race([done, delay(3000)]);
  if (child.exitCode === null) child.kill("SIGKILL");
}

await mkdir(outDir, { recursive: true });
const nextBin = createRequire(join(web, "package.json")).resolve("next/dist/bin/next");
let serverReady = false;
server = launch(process.execPath, [nextBin, "start", "-H", host, "-p", port], web);
server.stderr.pipe(process.stderr);
server.stdout.on("data", (d) => {
  if (d.toString().includes("Ready")) serverReady = true;
});

try {
  await waitFor("Next server", async () => {
    if (!serverReady) return false;
    const res = await fetch(baseUrl + "/wizard").catch(() => null);
    return res?.ok;
  }, 25000);

  const temp = join(process.env.LOCALAPPDATA, "Temp", "opencode");
  await mkdir(temp, { recursive: true });
  profile = await mkdtemp(join(temp, "milkfish-wizard-"));
  browser = launch(
    edge,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--remote-debugging-port=0",
      "--user-data-dir=" + profile,
      "about:blank",
    ],
    root,
  );

  const target = await waitFor("Edge CDP", async () => {
    const file = await readFile(join(profile, "DevToolsActivePort"), "utf8").catch(() => "");
    const debugPort = parseInt(file, 10);
    if (!debugPort) return null;
    const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`).catch(() => null);
    if (!res?.ok) return null;
    return (await res.json()).find((t) => t.type === "page" && t.url === "about:blank");
  }, 20000);

  send = await connect(target.webSocketDebuggerUrl);
  for (const domain of ["Page", "Runtime", "Network"]) await send(domain + ".enable");
  await send("Emulation.setDeviceMetricsOverride", desktop);
  await send("Page.navigate", { url: baseUrl + "/wizard" });

  await ready("document.readyState === 'complete' && !!document.querySelector('[data-testid=milkfish-wizard]')");
  await assertNoOverflow("Wizard Step 1 Desktop");
  const ctaRect = await evaluate("document.querySelector('[data-testid=wizard-generate-btn]').getBoundingClientRect()");
  if (ctaRect.bottom > desktop.height) {
    throw Error("Step 1 primary CTA below the fold on 1440x900: " + JSON.stringify(ctaRect));
  }
  const step1ProCheck = await evaluate(`(() => {
    const trimChecked = document.querySelector('[data-testid=auto-trim-toggle]')?.checked === true;
    const brollCollapsed = document.querySelector('[data-testid=broll-mount-drawer]')?.open === false;
    const text = document.querySelector('.wizStep1')?.innerText ?? '';
    return {
      trimChecked,
      brollCollapsed,
      hasJargon: /\\b(PatchOp|FFmpeg|ASR|CLI|JSON)\\b/.test(text),
    };
  })()`);
  if (!step1ProCheck.trimChecked || !step1ProCheck.brollCollapsed || step1ProCheck.hasJargon) {
    throw Error("Step 1 Pro check failed: " + JSON.stringify(step1ProCheck));
  }
  await shot("wizard-step1-desktop");

  // Exercise local B-roll zero-copy mount with wrapping double quotes & mixed slashes
  const brollDir = await mkdtemp(join(temp, "milkfish-broll-e2e-"));
  await mkdir(join(brollDir, "金融保单"), { recursive: true });
  await writeFile(join(brollDir, "金融保单", "香港保单合同_9x16.mp4"), "0000ftypisom");
  await click('[data-testid="broll-mount-drawer"] summary');
  await evaluate(`(() => {
    const input = document.querySelector('[data-testid=broll-folder-input]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify('"' + brollDir.replace(/\\/g, "/") + '"')});
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await click('[data-testid="broll-scan-btn"]');
  await ready("document.querySelector('[data-testid=broll-status-strip]')?.innerText.includes('识别 1 条素材')");

  // Exercise SRT import with financial glossary audit (hidden English rule IDs)
  await evaluate(`(() => {
    const input = document.querySelector('.wizStep1 input[accept*=".srt"]');
    const files = new DataTransfer();
    const srt = "1\\n00:00:00,000 --> 00:00:02,400\\n永名这份保单归元红利演示 6.49%，保单现价稳健。\\n\\n2\\n00:00:02,400 --> 00:00:05,200\\n2 2 5 方案适合长期现金流规划。\\n";
    files.items.add(new File([srt], "港险口播.srt", { type: "text/plain" }));
    input.files = files.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  })()`);
  await ready("document.querySelector('[data-testid=asr-audit-banner]')?.innerText.includes('已自动纠偏')");
  const auditNoRuleId = await evaluate("!(document.querySelector('[data-testid=asr-audit-banner]')?.innerText ?? '').includes('reversion')");
  if (!auditNoRuleId) throw Error("English glossary rule ID leaked into audit banner");

  // Try AI example then Finance example (9:16) and generate storyboard
  await click('[data-testid="load-ai-example"]');
  await click('[data-testid="load-finance-example"]');
  await click('[data-testid="wizard-generate-btn"]');
  await ready("document.querySelectorAll('[data-testid^=wizard-shot-card-]').length >= 5");
  await ready("!!document.querySelector('[data-testid=douyin-safe-guides]') && !!document.querySelector('.wizStageMotionLayer svg')");

  // Verify PM Redline 3: More Adjustments drawer is collapsed by default, and natural-language micro-tweak works offline
  const moreCollapsed = await evaluate("document.querySelector('[data-testid=wizard-more-drawer-0]')?.open === false");
  if (!moreCollapsed) throw Error("Step 2 More Adjustments drawer should be collapsed by default");

  await evaluate(`(() => {
    const input = document.querySelector('[data-testid=shot-nl-input]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '这镜太快了慢一点');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await click('[data-testid="shot-nl-submit"]');
  await ready("document.querySelector('[data-testid=shot-patch-feedback]')?.innerText.includes('放慢')");

  // Open collapsed More Adjustments drawer to exercise layout, SFX, icon & lock retention
  await click('[data-testid="wizard-more-drawer-0"] summary');
  await click('[data-testid="wizard-lock-shot-0"]');
  await ready("document.querySelector('[data-testid=wizard-lock-shot-0]').getAttribute('aria-pressed') === 'true'");
  await click(".wizPillGroup button", "人物小窗");
  await click(".wizPillGroup button", "叮");
  const dupPresenter = await evaluate("!!document.querySelector('.wizStageFrame .wizSafePresenter')");
  if (dupPresenter) throw Error("Duplicate presenterSlot rendered on host-evidence-dock");
  const safeCheck = await evaluate(`(() => {
    const frame = document.querySelector('.wizStageFrame').getBoundingClientRect();
    const overlay = document.querySelector('.wizSafeOverlay')?.getBoundingClientRect();
    const bottomZone = document.querySelector('.wizSafeBottom')?.getBoundingClientRect();
    const rightZone = document.querySelector('.wizSafeRight')?.getBoundingClientRect();
    return {
      overlayBottomOk: !overlay || !bottomZone || overlay.bottom <= bottomZone.top + 1,
      overlayRightOk: !overlay || !rightZone || overlay.right <= rightZone.left + 1,
      frameHeight: frame.height,
    };
  })()`);
  if (!safeCheck.overlayBottomOk || !safeCheck.overlayRightOk) {
    throw Error("Overlay intruded into 9:16 safe red zone: " + JSON.stringify(safeCheck));
  }
  await ready("document.querySelector('[data-testid=director-summary]').innerText.includes('金融')");
  await click(".wizTweakDrawer summary", "选择图标");
  await ready("document.querySelectorAll('.wizIconGrid button[aria-label]').length === 30");
  await click(".wizIconGrid button[aria-label]");
  const change = await evaluate("document.querySelector('.wizIconGrid button[aria-pressed=true]').title");
  await click('[data-testid="wizard-regenerate-btn"]');
  await ready("!document.querySelector('[data-testid=wizard-regenerate-btn]').disabled");
  const retained = await evaluate("document.querySelector('[data-testid=wizard-shot-card-0]').dataset.locked === 'true' && [...document.querySelectorAll('.wizPillGroup [aria-pressed=true]')].map(el=>el.innerText).join() === '人物小窗,叮' && document.querySelector('.wizIconGrid button[aria-pressed=true]').title");
  if (!change || change !== retained) throw Error("Locked shot edits were lost");
  await rm(brollDir, { recursive: true, force: true }).catch(() => {});
  await assertNoOverflow("Wizard Step 2 Desktop");
  await shot("wizard-step2-desktop");

  // Step 3 Export: verify plain-language cards & collapsed CLI drawer by default
  await click('[data-testid="wizard-to-export-btn"]');
  await ready("!!document.querySelector('[data-testid=delivery-mp4]') && !!document.querySelector('[data-testid=delivery-jianying-cua]') && !!document.querySelector('[data-testid=delivery-pro-exports]')");
  const step3Check = await evaluate(`(() => {
    const drawer = document.querySelector('[data-testid=advanced-render-drawer]');
    const bodyText = document.querySelector('.wizStep3')?.innerText ?? '';
    return {
      drawerCollapsed: drawer && !drawer.open,
      hasComputerUseJargon: bodyText.includes('Computer Use'),
      hasDryRunJargon: bodyText.includes('干跑校验'),
    };
  })()`);
  if (!step3Check.drawerCollapsed || step3Check.hasComputerUseJargon || step3Check.hasDryRunJargon) {
    throw Error("Step 3 plain-language check failed: " + JSON.stringify(step3Check));
  }
  const cmdText = await evaluate("document.querySelector('.wizCmdBox code')?.textContent ?? ''");
  if (!cmdText.includes("npm run render:mp4")) throw Error("Missing render:mp4 command: " + cmdText);
  await assertNoOverflow("Wizard Step 3 Desktop");
  await ready("document.querySelector('[data-testid=delivery-jianying-cua]').innerText.includes('安全预演通过')");
  await shot("wizard-step3-desktop");

  // Switch seamlessly to Library mode and verify shots synced to Storyboard Basket
  await click('[data-testid="mode-switch-library"]');
  await ready("document.querySelectorAll('aside .shot').length >= 5 && !!document.querySelector('.gallery .preview > svg')");
  await assertNoOverflow("Library Mode Desktop");
  await shot("library-polished-desktop");

  // Switch back to Wizard and check Mobile 390x844
  await click('[data-testid="mode-switch-wizard"]');
  await ready("!!document.querySelector('[data-testid=milkfish-wizard]')");
  await send("Emulation.setDeviceMetricsOverride", mobile);
  await ready("innerWidth === 390");
  await assertNoOverflow("Wizard Step 3 Mobile");
  await click(".wizStepBtn", "分镜微调与预览");
  await ready("document.querySelectorAll('[data-testid^=wizard-shot-card-]').length >= 5");
  await assertNoOverflow("Wizard Step 2 Mobile");
  await shot("wizard-step2-mobile");

  // A short real render exercises the worker, concurrent job guard, seek and attachment endpoints.
  await send("Emulation.setDeviceMetricsOverride", desktop);
  await click(".wizStepBtn", "放稿子与风格");
  await evaluate(`(() => {
    const field = document.querySelector('.wizStep1 textarea');
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field, '1\\n00:00:00,000 --> 00:00:02,200\\n先看清保障范围。');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await click('[data-testid="wizard-generate-btn"]');
  await ready("document.querySelectorAll('[data-testid^=wizard-shot-card-]').length === 1");
  await click(".wizSkinChip", "杂志暖金");
  await ready("!!document.querySelector('.wizStageMotionLayer [data-theme=magazine-warm-amber]')");
  await click('[data-testid="wizard-to-export-btn"]');
  await click('[data-testid="render-start"]');
  await ready("!!document.querySelector('.wizRender progress')");
  const concurrent = await fetch(baseUrl + "/api/render/mp4", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
  });
  if (concurrent.status !== 409) throw Error("Concurrent job was not blocked");
  await waitFor("MP4 metadata", async () => {
    const result = await evaluate("document.querySelector('.wizRender').innerText");
    if (/失败|错误|不可用/.test(result)) throw Error(result);
    return evaluate("document.querySelector('.wizRender video')?.readyState >= 1");
  }, 90000);
  await evaluate("document.querySelector('.wizRender video').play().then(()=>true)");
  await ready("document.querySelector('.wizRender video').currentTime > 0.1");
  const link = await evaluate("document.querySelector('.wizRender a').href");
  const download = await fetch(link);
  const bytes = Buffer.from(await download.arrayBuffer());
  if (bytes.toString("ascii",4,8) !== "ftyp" || !download.headers.get("content-disposition")?.startsWith("attachment"))
    throw Error("MP4 download invalid");
  const seek = await fetch(link, { headers: { Range: "bytes=16-63" } });
  if (seek.status !== 206 || !bytes.subarray(16,64).equals(Buffer.from(await seek.arrayBuffer())))
    throw Error("MP4 byte ranges invalid");
  console.log("MP4 playback, download and seek passed", bytes.length, "bytes");
  await shot("wizard-render-done");

  // Reuse the downloaded clip to exercise a browser file upload and widescreen export.
  await click(".wizStepBtn", "放稿子与风格");
  await evaluate(`(async () => {
    const input = document.querySelector('.wizStep1 input[accept*=".mp4"]');
    const files = new DataTransfer();
    files.items.add(new File([await (await fetch(${JSON.stringify(link)})).blob()], "本机原片.mp4", { type: "video/mp4" }));
    input.files = files.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  })()`);
  await ready("document.querySelector('.wizStep1').innerText.includes('已识别 9:16')");
  await click('.wizRatioBtn:has([data-ratio="16:9"])');
  await click('[data-testid="wizard-generate-btn"]');
  await ready("!!document.querySelector('[data-testid=wizard-to-export-btn]')");
  await click('[data-testid="wizard-to-export-btn"]');
  await ready("document.querySelector('.wizRender input')?.checked === false");
  await click('[data-testid="render-start"]');
  await waitFor("Uploaded clip rendered", async () => {
    const result = await evaluate("document.querySelector('.wizRender').innerText");
    if (/失败|错误|不可用|请检查|短于/.test(result)) throw Error(result);
    return evaluate("document.querySelector('.wizRender video')?.readyState >= 1");
  }, 90000);
  if (!await evaluate("document.querySelector('.wizRender video').videoWidth === 1920 && document.querySelector('.wizRender video').videoHeight === 1080"))
    throw Error("Unexpected landscape dimensions");
  console.log("File upload and 1920 × 1080 render passed");

  if (consoleErrors.length || pageErrors.length || httpErrors.length) {
    throw Error(
      "Runtime errors detected: " +
        JSON.stringify({ consoleErrors, pageErrors, httpErrors }, null, 2),
    );
  }
  console.log("WIZARD SMOKE PASS: desktop + mobile zero errors, zero overflow!");
} finally {
  if (send) await send("Browser.close").catch(() => {});
  socket?.close();
  await stop(browser);
  await stop(server);
  if (profile) await rm(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 });
}
