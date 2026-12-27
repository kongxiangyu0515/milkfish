// Run after npm run build. Only the temporary Edge profile belongs to this run.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";

const root = resolve(import.meta.dirname, "..");
const web = join(root, "apps/web");
const isolated = process.env.MILKFISH_BUILD_DIR === ".next-build";
const output = isolated ? join(web, ".next-build/evidence") : join(root, "docs/qa/final-evidence");
const edge = process.env.EDGE_PATH ?? String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`;
const host = "127.0.0.1";
const port = "3133";
const url = `http://${host}:${port}/`;
const viewport = { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false };
const mobile = { width: 390, height: 844, deviceScaleFactor: 1, mobile: true };
const report = {
  started: new Date().toISOString(), node: process.version, url, viewport,
  screenshots: [], checks: [], console: [], exceptions: [], log: [], requests: [],
  loadingFailures: [], server: [], browserDiagnostics: [], cleanup: [], errors: [],
};
let server, browser, profile, socket, send;
const active = new Map();
const pending = new Map();
const controller = new AbortController();
const draft = "localStorage.getItem('milkfish.storyboard.draft.v1')";

export function makeSharedBoard(board) {
  const [first] = board.shots;
  if (!first) throw Error("A saved shot is required for share verification");
  const shots = [first];
  if (board.shots.length === 1) {
    shots.push({ ...first, shotId: first.shotId + "-copy",
      startMs: first.endMs, endMs: first.endMs + (first.endMs - first.startMs) });
  }
  return { ...board, title: "分享 · " + board.title, shots };
}

// The DOM probe records only enabled button labels in each row's actions.
export function validateExportSuiteRows(rows) {
  const remaining = new Set([".srt", ".tsx", ".json", ".css", ".js", ".jsx", ".fcpxml"]);
  if (!Array.isArray(rows) || rows.length !== remaining.size) return false;
  for (const row of rows) {
    const actions = row?.actions;
    if (!Array.isArray(actions) || actions.length !== 2 || !actions.includes("复制")) return false;
    const download = actions.find(action => action !== "复制");
    if (typeof download !== "string") return false;
    const extension = /^下载 (\.[a-z]+)$/.exec(download)?.[1];
    if (!remaining.delete(extension)) return false;
  }
  return remaining.size === 0;
}

export function validateMobileLayout(layout) {
  if (!layout || layout.innerWidth !== mobile.width || layout.innerHeight !== mobile.height ||
      !Number.isFinite(layout.scrollWidth) || layout.scrollWidth < layout.innerWidth ||
      layout.scrollWidth > layout.innerWidth + 1 ||
      !Array.isArray(layout.cards) || !layout.cards.length) return false;
  return layout.cards.every(card => {
    if (!card || ![card.left, card.right, card.selectLeft, card.selectRight].every(Number.isFinite))
      return false;
    return card.left >= 0 && card.right <= layout.innerWidth &&
      card.selectLeft >= card.left && card.selectRight <= card.right &&
      card.selectRight > card.selectLeft && card.selectLeft - card.left <= 1 &&
      card.right - card.selectRight <= 1 && card.visible === true;
  });
}

function check(name, ok, details) {
  report.checks.push({ name, pass: Boolean(ok), details });
  if (!ok) throw Error(name + ": " + JSON.stringify(details));
}

function launch(exe, args, cwd) {
  const child = spawn(exe, args, {
    cwd, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
  });
  child.on("error", e => controller.abort(e));
  for (const stream of [child.stdout, child.stderr]) {
    stream.on("data", data => {
      const line = data.toString().trim();
      if (child === server) report.server.push(line);
      else if (/ERROR|FATAL/.test(line)) report.browserDiagnostics.push(line);
    });
  }
  return child;
}

async function waitFor(name, probe, ms = 12000) {
  const deadline = Date.now() + ms;
  do {
    controller.signal.throwIfAborted();
    for (const child of [server, browser]) {
      if (child?.exitCode != null || child?.signalCode)
        throw Error("Process exited before " + name + ": " + child.spawnfile);
    }
    const result = await probe();
    if (result) return result;
    await delay(80);
  } while (Date.now() < deadline);
  throw Error("Timed out waiting for " + name);
}

async function stop(child, name) {
  if (!child?.pid) return;
  const running = () => child.exitCode === null && child.signalCode === null;
  if (running()) {
    const exit = once(child, "exit");
    if (child === browser && send) {
      await send("Browser.close", {}, 1500).catch(() => {});
    } else child.kill("SIGTERM");
    await Promise.race([exit, delay(3500, null, { ref: false })]);
    if (running()) {
      child.kill("SIGKILL");
      await Promise.race([exit, delay(2000, null, { ref: false })]);
    }
  }
  if (running()) throw Error(name + " still running");
  report.cleanup.push(name + " stopped");
}

function record(method, p) {
  switch (method) {
    case "Runtime.consoleAPICalled":
      report.console.push(p);
      break;
    case "Runtime.exceptionThrown":
      report.exceptions.push(p.exceptionDetails);
      break;
    case "Log.entryAdded":
      report.log.push(p.entry);
      break;
    case "Network.requestWillBeSent": {
      if (!/^https?:/.test(p.request.url)) break;
      const prior = active.get(p.requestId);
      if (prior && p.redirectResponse) prior.status = p.redirectResponse.status;
      const request = { id: p.requestId, url: p.request.url, method: p.request.method,
        type: p.type, start: p.timestamp };
      active.set(p.requestId, request);
      report.requests.push(request);
      break;
    }
    case "Network.responseReceived": {
      const request = active.get(p.requestId);
      if (request) Object.assign(request, { status: p.response.status, mime: p.response.mimeType });
      break;
    }
    case "Network.loadingFailed":
      report.loadingFailures.push({ ...p, url: active.get(p.requestId)?.url });
      active.delete(p.requestId);
      break;
    case "Network.loadingFinished": {
      const request = active.get(p.requestId);
      if (request) Object.assign(request, { bytes: p.encodedDataLength, end: p.timestamp });
      active.delete(p.requestId);
    }
  }
}

async function connect(endpoint) {
  socket = new WebSocket(endpoint);
  socket.addEventListener("close", () => {
    for (const request of pending.values()) request.reject(Error("CDP disconnected"));
    pending.clear();
  });
  socket.addEventListener("message", ({ data }) => {
    const { id, method, params, result, error } = JSON.parse(data);
    if (!id) return record(method, params);
    const request = pending.get(id);
    if (!request) return;
    pending.delete(id);
    if (error) request.reject(Error(request.method + ": " + error.message));
    else request.resolve(result);
  });
  await once(socket, "open", { signal: AbortSignal.timeout(8000) });
  let serial = 0;
  return (method, params = {}, timeout = 15000) => {
    const id = ++serial;
    let timer;
    return new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Error("CDP timeout: " + method)), timeout);
      pending.set(id, { method, resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    }).finally(() => { clearTimeout(timer); pending.delete(id); });
  };
}

async function start() {
  report.buildId = (await readFile(join(web, isolated ? ".next-build" : ".next", "BUILD_ID"), "utf8")).trim();
  const next = createRequire(join(web, "package.json")).resolve("next/dist/bin/next");
  server = launch(process.execPath, [next, "start", "-H", host, "-p", port], web);
  await waitFor("production server", async () => {
    if (!report.server.some(line => line.includes("Ready"))) return false;
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    await response.text();
    check("Production HTTP ready", response.ok, response.status);
    return true;
  }, 30000);
  const temp = join(process.env.LOCALAPPDATA, "Temp", "opencode");
  await mkdir(temp, { recursive: true });
  profile = await mkdtemp(join(temp, "milkfish-"));
  browser = launch(edge, ["--headless=new", "--disable-gpu", "--no-first-run",
    "--no-default-browser-check", "--disable-extensions", "--disable-background-networking",
    "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank"], root);
  const target = await waitFor("Edge debugger", async () => {
    const file = await readFile(join(profile, "DevToolsActivePort"), "utf8")
      .catch(e => { if (e.code !== "ENOENT") throw e; });
    const debugPort = parseInt(file, 10);
    if (!debugPort) return;
    const response = await fetch(`http://127.0.0.1:${debugPort}/json/list`,
      { signal: AbortSignal.timeout(2000) }).catch(() => null);
    if (response?.ok) return (await response.json()).find(t => t.type === "page" && t.url === "about:blank");
  }, 25000);
  send = await connect(target.webSocketDebuggerUrl);
  report.browser = await send("Browser.getVersion");
  for (const domain of ["Page", "Runtime", "Network", "Log"]) await send(domain + ".enable");
  await send("Emulation.setDeviceMetricsOverride", viewport);
  await send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  const navigation = await send("Page.navigate", { url });
  check("Navigation", !navigation.errorText, navigation.errorText ?? url);
}

async function evaluate(expression) {
  const { result, exceptionDetails } = await send("Runtime.evaluate", {
    expression, returnByValue: true, awaitPromise: true,
  });
  if (exceptionDetails) throw Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}

const ready = expression => waitFor(expression, () => evaluate(expression));
const selector = css => "document.querySelector(" + JSON.stringify(css) + ")";
async function click(css, text = "", fraction = 0.5) {
  const point = await ready(`(() => {
    const el = [...document.querySelectorAll(${JSON.stringify(css)})].find(el =>
      el.innerText.includes(${JSON.stringify(text)}) && !el.disabled && el.getClientRects().length);
    if (!el) return;
    // A sticky mobile toolbar may cover controls aligned to a viewport edge.
    for (const block of ["nearest", "center"]) {
      el.scrollIntoView({block});
      const r = el.getBoundingClientRect();
      const x = r.x + r.width*${fraction}, y = r.y + r.height/2;
      if (el.contains(document.elementFromPoint(x,y))) return {x,y};
    }
  })()`);
  for (const type of ["mousePressed", "mouseReleased"])
    await send("Input.dispatchMouseEvent", { type, ...point, button: "left", clickCount: 1 });
}

async function historyKey(key, modifiers = 2) {
  const letter = key.toUpperCase();
  for (const type of ["rawKeyDown", "keyUp"])
    await send("Input.dispatchKeyEvent", {
      type, key, code: "Key" + letter, windowsVirtualKeyCode: letter.charCodeAt(0), modifiers,
    });
}

async function closeDialog() {
  await click("dialog[open] button[data-testid='modal-close']");
  await ready("!document.querySelector('dialog[open]')");
}

async function capture(name, svgSelector, ratio, metrics = viewport) {
  await evaluate("document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))))");
  let geometry;
  if (svgSelector) {
    geometry = await ready(`(() => {
      const svg = ${selector(svgSelector)};
      if (!svg) return;
      const {x,y,width,height} = svg.getBoundingClientRect();
      const shapes = [...svg.querySelectorAll("path,rect,circle,line,polygon,polyline,ellipse,text")]
        .filter(el => {
          const b = el.getBoundingClientRect();
          return (b.width || b.height) && !el.closest("defs,clipPath,mask") &&
            b.right > x && b.left < x+width && b.bottom > y && b.top < y+height;
        });
      return {x,y,width,height, viewBox:svg.getAttribute("viewBox"), shapes:shapes.length};
    })()`);
    const { x, y, width, height, shapes } = geometry;
    check(name + " visible SVG", width > 100 && height > 100 && shapes > 1 &&
      x >= 0 && y >= 0 && x + width <= metrics.width + 1 && y + height <= metrics.height + 1 &&
      Math.abs(width / height - ratio) < 0.01, geometry);
  }
  const { data } = await send("Page.captureScreenshot", { format: "png", fromSurface: true });
  const bytes = Buffer.from(data, "base64");
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  check(name + " PNG", bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" &&
    width === metrics.width * metrics.deviceScaleFactor &&
    height === metrics.height * metrics.deviceScaleFactor, { width, height });
  const file = name + ".png";
  await writeFile(join(output, file), bytes);
  report.screenshots.push({ file, width, height, bytes: bytes.length, geometry,
    dialog: await evaluate("document.querySelector('dialog[open]')?.getAttribute('aria-label') ?? null") });
  console.log(file, width, height);
}

async function checkExportRows(name) {
  const rows = await evaluate(`[...document.querySelectorAll("dialog[open] .exportRow")].map(row => ({
    label: row.getAttribute("aria-label"),
    actions: [...row.querySelectorAll('button:enabled:not([aria-disabled="true"])')]
      .filter(b => {
        const r = b.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && b.scrollWidth <= b.clientWidth + 1 &&
          [r.left + 2, r.right - 2].every(x => b.contains(document.elementFromPoint(x, r.top + r.height / 2)));
      }).map(b=>b.innerText.trim())
  }))`);
  check(name, validateExportSuiteRows(rows) &&
    !await evaluate("!!document.querySelector('dialog[open] [role=alert]')"), rows);
  return rows;
}

async function exerciseTemplates() {
  const dialog = "dialog[open] ";
  const input = dialog + ".templateSearch input";
  const pills = dialog + ".templateFilters button";
  const total = report.templates;
  const state = `(() => {
    const modal = document.querySelector("dialog[open]");
    const cards = [...modal.querySelectorAll(".template")];
    return {
      count: cards.length, visible: cards.every(card => card.checkVisibility()),
      first: cards[0]?.querySelector("h3")?.innerText,
      status: modal.querySelector(".templateSearch [role=status]").innerText.trim(),
      query: modal.querySelector(".templateSearch input").value,
      empty: !!modal.querySelector(".empty")?.checkVisibility(),
      pill: [...modal.querySelectorAll(".templateFilters button")]
        .findIndex(button => button.getAttribute("aria-pressed") === "true")
    };
  })()`;
  async function verify(name, condition) {
    const result = await evaluate(state);
    check(name, result.visible && result.status === result.count + " / " + total + " 套餐" &&
      condition(result), result);
    return result;
  }
  await click(pills + ":nth-child(2)");
  await ready(selector(pills + ":nth-child(2)") + ".ariaPressed === 'true'");
  await verify("Vertical narrows template results", s => s.count > 0 && s.count < total);
  const query = "无匹配 milkfish-e2e-no-match";
  await click(input);
  await send("Input.insertText", { text: query });
  await ready(selector(dialog + ".empty button") + "?.checkVisibility()");
  await verify("Unmatched template search", s => s.pill === 1 && s.query === query && s.empty && !s.count);
  await click(dialog + ".empty button[data-testid='template-reset']", "重置筛选");
  await ready(selector(input) + ".value === ''");
  const { first: name } = await verify("Reset restores all templates", s =>
    s.pill === 0 && !s.query && !s.empty && s.count === total);

  // Derive a positive bilingual query from the UI, without relying on a catalog ID.
  const bilingual = name.replace(" · ", " ").toLowerCase();
  await click(input);
  await send("Input.insertText", { text: bilingual });
  await ready("document.querySelectorAll('dialog[open] .template').length < " + total);
  await verify("Bilingual search retains matching template", s =>
    s.query === bilingual && s.count > 0 && s.count < total && !s.empty &&
    /\p{Script=Han}/u.test(bilingual) && /[a-z]/.test(bilingual) && s.first === name);
}

async function networkIdle() {
  await waitFor("network idle", async () => {
    if (active.size) return false;
    const count = report.requests.length;
    await delay(350);
    return !active.size && count === report.requests.length;
  });
}

async function navigate(target) {
  await networkIdle();
  const { loaderId, errorText } = await send("Page.navigate", { url: target });
  if (errorText || !loaderId) throw Error(errorText || "Expected a new document");
  // The old document has the same URL and basket on the first reload.
  await waitFor("new document", async () =>
    (await send("Page.getFrameTree")).frameTree.frame.loaderId === loaderId);
  await ready("document.readyState === 'complete'");
}

async function exerciseDrafts() {
  await send("Emulation.setDeviceMetricsOverride", viewport);
  const title = "aside .project input[data-testid='board-title-input']";
  const basket = `({
    expanded: !!document.querySelector("aside.expanded"),
    title: ${selector(title)}?.value,
    shots: document.querySelectorAll("aside .shot").length,
    undoDisabled: document.querySelector('.historyActions [data-testid="history-undo"]')?.disabled,
    redoDisabled: document.querySelector('.historyActions [data-testid="history-redo"]')?.disabled
  })`;
  async function verifyBoard(name, board) {
    await ready("document.querySelector('aside.expanded .shot')?.checkVisibility()");
    const view = await evaluate(basket);
    check(name, view.expanded && view.title === board.title && view.shots === board.shots.length, view);
    check(name + " starts with clean history", view.undoDisabled && view.redoDisabled, view);
  }

  const saved = await ready(draft);
  const a = JSON.parse(saved);
  const initial = await evaluate(basket);
  check("Stored draft matches loaded template", a.title === initial.title && a.shots.length === report.shots, initial);
  await navigate(url);
  await verifyBoard("Same-profile draft restore", a);
  check("Reload preserves draft", await evaluate(draft) === saved);

  const b = makeSharedBoard(a);
  const token = Buffer.from(JSON.stringify(b)).toString("base64url");
  await navigate(url + "?sb=" + token);
  await verifyBoard("Share overrides stored draft", b);
  await networkIdle();
  check("Unedited share preserves original draft", await evaluate(draft) === saved);

  await click(title);
  await historyKey("a");
  const edited = { ...b, title: "已编辑 · " + b.title };
  await send("Input.insertText", { text: edited.title });
  await ready(selector(title) + ".value === " + JSON.stringify(edited.title));
  const updated = await ready(draft + " !== " + JSON.stringify(saved) + " && " + draft);
  check("First share edit saves complete shared board", isDeepStrictEqual(JSON.parse(updated), edited));

  await navigate(url + "?sb=invalid_payload!!!");
  const warning = await ready(`[...document.querySelectorAll('[role=alert]')].find(el =>
    el.checkVisibility({ opacityProperty:true, visibilityProperty:true }) &&
    el.innerText.includes("分享链接无效"))?.innerText`);
  check("Invalid share displays warning", !!warning, warning);
  await networkIdle();
  const empty = await evaluate(basket);
  check("Invalid share has no draft fallback", empty.shots === 0 && empty.title !== undefined, empty);
  check("Invalid share preserves edited draft", await evaluate(draft) === updated);
}

async function assertEnglish(selector) {
  const leaks = await evaluate(String.raw`(() => {
    const area = document.querySelector(${JSON.stringify(selector)});
    return [area.innerText, ...Array.from(area.querySelectorAll("input, textarea, [aria-label], svg"),
      n => n.value || n.getAttribute("aria-label") || n.textContent)]
      .filter(s => /[\p{Script=Han}\u3000-\u303f\uff01-\uff60]/u.test(s)).slice(0, 5);
  })()`);
  check("English text and labels " + selector, leaks.length === 0, leaks);
}

async function exerciseStyleLock() {
  const total = "Number(document.querySelector('.catalogPager [role=status]')?.textContent.split('/').pop())";
  await click(".styleDnaBar [data-style-dna=finance-noir]");
  for (const domain of ["effects", "typography", "stickers", "palettes", "recipes"]) {
    if (domain !== "effects") await click("[data-domain=" + domain + "]");
    await ready("document.querySelector('[data-domain=" + domain + "]').ariaPressed === 'true' && !!document.querySelector('.styleTools')");
    const state = await evaluate(`(() => {
      const chip = document.querySelector('.styleDnaBar [data-style-dna=finance-noir]');
      const cards = [...document.querySelectorAll('.gallery article')];
      return { locked: chip.ariaPressed, count: Number(chip.querySelector('code').innerText),
        total: ${total}, cards: cards.length, consistent: cards.every(card =>
          card.dataset.styleDna === 'finance-noir' && card.querySelector('.styleBadge')?.dataset.styleDna === 'finance-noir') };
    })()`);
    check(domain + " keeps Finance Noir", state.locked === "true" && state.count === state.total &&
      state.cards > 0 && state.cards === Math.min(state.total, 24) && state.consistent, state);
  }
  await click(".styleTools button", "同步色板");
  await ready("document.querySelector('.styleTools [aria-pressed=true]')?.innerText === '色板已同步'");
  const palette = await evaluate("document.querySelector('.toolbar .current span:nth-child(2)').innerText");
  check("Style sync updates global palette", palette === "黑曜石数据大屏", palette);
  await click(".styleTools button", "复制风格指令");
  await ready("document.querySelector('.styleTools .actionNotice:not([data-failed=true])')?.innerText.includes('已复制')");
  check("Style brief copied", await evaluate("document.querySelector('.styleTools .actionNotice').innerText.includes('风格指令')"));
  await click("[data-testid=history-undo]");
  await ready("!!document.querySelector('.styleTools [aria-pressed=false]')");
  await click("[data-domain=effects]");
  await click(".styleTools button[aria-label]");
  await ready("!document.querySelector('.styleTools')");
  check("Unlock restores all effects", await evaluate(total) === 280);
}

async function exerciseScriptStyles(lang) {
  let previous;
  for (const [source, id] of [[".styleDnaBar", "editorial-paper"], [".lineMatcher", "cyber-hud"]]) {
    const chip = " button[data-style-dna=" + id + "]";
    await click(source + chip);
    await ready("document.querySelectorAll('.styleChips" + chip + "[aria-pressed=true]').length === 2");
    const state = await evaluate(`({
      refs: [...document.querySelectorAll('.lineCards code')].map(el => el.innerText),
      styles: [...document.querySelectorAll('.lineCards .styleBadge')].map(el => el.dataset.styleDna),
      text: document.querySelector('.lineMatcher').innerText,
      width: document.documentElement.scrollWidth
    })`);
    check(lang + " script lock " + id, state.styles.length === 3 && state.styles.every(style => style === id) &&
      state.refs.length === 3 && state.refs.every((ref, i) => ref !== previous?.[i]) && state.width <= 390 &&
      (lang === "en" || !/[a-z]/i.test(state.text.replace(/MF-[A-Z]{2}-\d{3}/g, ""))), state);
    if (lang === "en") await assertEnglish(".lineMatcher");
    previous = state.refs;
  }
  await click(".lineExamples button:last-child");
  await ready("document.querySelectorAll('.scriptBeats li').length === 6");
  const badges = await evaluate("[...document.querySelectorAll('.beatAssets .styleBadge')].map(el => el.dataset.styleDna)");
  check(lang + " full script follows style", badges.length === 15 && badges.every(id => id === "cyber-hud"), badges);
  if (lang === "en") await assertEnglish(".lineMatcher");
  else check("Localized full script", !/[a-z]/i.test((await evaluate("document.querySelector('.lineMatcher').innerText")).replace(/MF-[A-Z]{2}-\d{3}/g, "")));
  await click(".lineMatcher .styleChips button:first-of-type");
  await ready("!document.querySelector('.styleTools')");
  await click(".lineExamples button");
}

async function checkViewport(metrics, lang) {
  await send("Emulation.setDeviceMetricsOverride", metrics);
  await ready("innerWidth === " + metrics.width + " && innerHeight === " + metrics.height);
  const layout = await evaluate("({width:innerWidth, scroll:document.documentElement.scrollWidth})");
  check(lang + " viewport " + metrics.width, layout.scroll <= layout.width + 1, layout);
  const styles = await evaluate(`(() => {
    const bar = document.querySelector('.styleDnaBar');
    const chips = [...bar.querySelectorAll('button[data-style-dna]')];
    const ids = new Set(chips.map(el => el.dataset.styleDna));
    const cards = [...document.querySelectorAll('.gallery article')];
    return { height: bar.offsetHeight, overflow: bar.firstChild.scrollWidth - bar.firstChild.clientWidth,
      tap: Math.min(...chips.map(el => el.offsetHeight)), ids: [...ids],
      total: chips.reduce((sum, el) => sum + Number(el.querySelector('code').innerText), 0),
      cards: cards.length, badges: cards.every(card => {
        const badge = card.querySelector('.cardHead span.styleBadge');
        return badge?.checkVisibility() && ids.has(card.dataset.styleDna) && badge.dataset.styleDna === card.dataset.styleDna;
      }) };
  })()`);
  check(lang + " style bar and card badges " + metrics.width, styles.height >= 36 && styles.height <= 40 &&
    styles.tap >= 36 && styles.ids.length === 8 && styles.total === 280 && styles.cards === 24 && styles.badges &&
    (metrics.mobile || styles.overflow <= 1), styles);
  if (metrics.width <= 640) {
    await ready("document.querySelector('.workflowRibbon ol')?.hidden");
    // Draft recovery opens the storyboard over the catalog on phones.
    if (await evaluate("!!document.querySelector('.basketAside.expanded')")) {
      await click(".basketAside .collapse");
      await ready("!document.querySelector('.basketAside.expanded')");
    }
    await evaluate("scrollTo(0, 0)");
    const phone = await evaluate(`({
      tool: document.querySelector('.mobileTools').getBoundingClientRect().height,
      chip: document.querySelector('.catalogScenes button').getBoundingClientRect().height,
      first: document.querySelector('.gallery .preview').getBoundingClientRect().top,
      titleBottom: document.querySelector('.gallery h3').getBoundingClientRect().bottom,
      match: document.querySelector('.matchToggle').getBoundingClientRect().height,
      styles: document.querySelector('.styleToggle').getBoundingClientRect().height,
      hidden: !document.querySelector('.catalogTree').checkVisibility() &&
        !document.querySelector('.masterDrawer').checkVisibility() && !document.querySelector('.companionBanner')?.checkVisibility()
    })`);
    check(lang + " mobile tap targets and first card", Math.min(phone.tool, phone.chip, phone.match, phone.styles) >= 36 &&
      phone.first > 0 && phone.first <= 480 && phone.titleBottom <= 844 && phone.hidden && layout.scroll <= 390, phone);
    await click(".mobileTools");
    await ready("document.querySelector('.masterDrawer').checkVisibility()");
    await click(".mobileTools");
    await ready("!document.querySelector('.masterDrawer').checkVisibility()");
    await click(".styleToggle");
    await ready("document.querySelector('.catalogTree').checkVisibility()");
    check(lang + " expanded style chips fit", await evaluate(`(() => {
      const chips = [...document.querySelectorAll('.catalogTree details button')];
      const first = chips[0].getBoundingClientRect(), second = chips[1].getBoundingClientRect();
      return document.documentElement.scrollWidth <= 390 && first.height >= 36 &&
        (second.left - first.right >= 4 || second.top - first.bottom >= 4) && parseFloat(getComputedStyle(chips[0]).borderWidth) > 0;
    })()`));
    await click(".styleToggle");
    await ready("!document.querySelector('.catalogTree').checkVisibility()");
    await click(".matchToggle");
    await click(".lineExamples button");
    await ready("document.querySelectorAll('[data-match]').length === 3");
    check(lang + " mobile line matcher fits", await evaluate("document.documentElement.scrollWidth <= 390"));
    await exerciseScriptStyles(lang);
    await click(".matchToggle");
    await ready("!document.querySelector('.lineMatcher')");
  } else {
    const palette = await evaluate(`(() => {
      const name = document.querySelector('.toolbar .current span:nth-child(2)');
      return { label: name.innerText, width: name.clientWidth, content: name.scrollWidth };
    })()`);
    check(lang + " desktop palette label fits", palette.width >= palette.content, palette);
    for (const id of styles.ids) {
      const selector = ".styleDnaBar button[data-style-dna=" + id + "]";
      await click(selector);
      await ready("document.querySelector('" + selector + "').ariaPressed === 'true'");
      const locked = await evaluate(`(() => {
        const chips = document.querySelector('.styleDnaBar .styleChips');
        const tools = document.querySelector('.styleDnaBar .styleTools');
        return { scrollWidth: chips.scrollWidth, clientWidth: chips.clientWidth,
          buttons: [...chips.querySelectorAll('button')].filter(el => el.checkVisibility()).length,
          gap: tools.getBoundingClientRect().top - chips.getBoundingClientRect().bottom };
      })()`);
      check(lang + " desktop locked style fits " + id, locked.scrollWidth <= locked.clientWidth + 1 &&
        locked.buttons === 9 && locked.gap >= 0, locked);
    }
    await click(".styleDnaBar .styleChips button:first-of-type");
    await ready("!document.querySelector('.styleTools')");
  }
}

async function exerciseFullScript(lang) {
  await click(".lineExamples button", lang === "zh" ? "整篇口播示例" : "Full script example");
  await ready("document.querySelectorAll('.scriptBeats li').length === 6");
  const modes = await evaluate("[...document.querySelectorAll('.scriptBeats li')].map(row => row.dataset.mode)");
  check(lang + " full script keeps the second line clean",
    modes.join() === "matched,clean,matched,matched,matched,matched", modes);
  if (lang === "en") return assertEnglish(".lineMatcher");

  const refs = "[...document.querySelectorAll('.scriptBeats li:first-child code')].map(el => el.innerText)";
  const before = await evaluate(refs);
  await click(".scriptBeats li:first-child button", "换一套");
  const after = await evaluate(refs);
  check("Swap changes the first recommendation", before.length === 3 && after.length === 3 &&
    !isDeepStrictEqual(before, after), { before, after });
  await click(".lineSummary button", "装入分镜篮");
  await ready("document.querySelectorAll('aside .shot').length === 5");
  await click("[data-testid=play-sequence]", "连播预览");
  await click("dialog[open] .sequence button.primary", "播放");
  await ready("document.querySelector('dialog[open] [data-timeline-scrubber]')?.valueAsNumber > 0");
  check("Five-shot script plays without a preview error", await evaluate(`
    !!document.querySelector('dialog[open] .sequenceFrame > svg') &&
    !document.querySelector('dialog[open] [role=alert]')`));
  await closeDialog();
  await historyKey("z");
  await ready("!document.querySelector('aside .shot')");
  check("Ctrl+Z undoes the entire script load", await evaluate("!document.querySelector('aside .timeline')"));
}

async function exerciseMatcher(lang) {
  check(lang + " line matcher collapsed", await evaluate("!document.querySelector('.lineMatcher')"));
  await click(".matchToggle");
  await ready("document.activeElement.matches('.lineMatcher textarea') && document.querySelectorAll('.lineExamples button').length === 4");
  await send("Input.insertText", { text: lang === "zh" ? "你知道为什么吗" : "Did you know?" });
  await ready("document.querySelectorAll('[data-match]').length === 3");
  await exerciseFullScript(lang);
  const reasons = new Set();
  for (let i = 1; i <= 3; i++) {
    await click(".lineExamples button:nth-of-type(" + i + ")");
    await ready("document.querySelector('.lineExamples button:nth-of-type(" + i + ")').ariaPressed === 'true'");
    const result = await evaluate(`({
      domains: [...document.querySelectorAll('[data-match]')].map(n => n.dataset.match),
      refs: [...document.querySelectorAll('[data-match] code')].map(n => n.innerText),
      text: document.querySelector('.lineMatcher').innerText,
      reason: document.querySelector('.lineSummary p').innerText,
    })`);
    reasons.add(result.reason);
    check(lang + " three recommendations " + i, result.domains.join() === "effects,typography,stickers" &&
      result.refs.length === 3 && result.refs.every(ref => /^MF-[A-Z]{2}-\d{3}$/.test(ref)) &&
      result.reason && (lang === "en" || !/[a-z]/i.test(result.text.replace(/MF-[A-Z]{2}-\d{3}/g, ""))), result);
    if (lang === "en") await assertEnglish(".lineMatcher");
  }
  check(lang + " distinct line recommendations", reasons.size === 3);
  await click(".lineSummary button");
  await ready("document.querySelector('.lineSummary .actionNotice:not([data-failed=true])')?.innerText.trim()");
  if (lang === "zh") {
    await click("[data-match=effects] .tint");
    await ready("document.querySelectorAll('aside .shot').length === 1");
    await click("[data-testid=history-undo]");
    await ready("!document.querySelector('aside .timeline')");
  }
  await click(".lineMatcher [data-style-dna=editorial-paper]");
  await ready("!!document.querySelector('.styleTools')");
  const code = await evaluate("document.querySelector('[data-match=typography] code').innerText");
  await click("[data-match=typography] .row button");
  await ready("!document.querySelector('.lineMatcher') && document.querySelector('.gallery code')?.innerText === " + JSON.stringify(code));
  check(lang + " exact location clears style", await evaluate("!document.querySelector('.styleTools')"));
  await click("[data-domain=effects]");
  await ready("document.querySelectorAll('.gallery .preview > svg').length === 24");
}

async function exerciseCatalog() {
  check("Empty basket has no timeline", await evaluate("!document.querySelector('aside .timeline')"));
  check("Starter kits and scenes fit on desktop", await evaluate(`
    document.querySelectorAll('.starterKits button').length === 3 &&
    document.querySelector('.catalogScenes').scrollWidth <= document.querySelector('.catalogScenes').clientWidth + 1`));
  check("Professional tools initially collapsed", await evaluate(`
    !document.querySelector('.advancedTools').open && !document.querySelector('.masterDrawer').open &&
    !document.querySelector('#externalToggle') && !document.querySelector('[data-testid=mode-switch-wizard]').innerText.includes('推荐')`));
  await click(".advancedTools summary");
  await ready("document.querySelector('.advancedPanel select').checkVisibility()");
  await click(".masterDrawer summary");
  await ready("!document.querySelector('.advancedTools').open && document.querySelector('[data-master]').checkVisibility()");
  await click(".masterDrawer summary");
  await click("header .primary");
  await ready("document.querySelectorAll('.mcpTools [data-tool]').length === 5");
  check("Direct draft guide", await evaluate(`
    document.querySelector('.mcpInstructions .primary')?.innerText === '直达分镜篮导出' &&
    document.querySelectorAll('.mcpInstructions ol li').length === 3`));
  check("Developer settings initially closed", await evaluate("document.querySelector('.mcpDevDetails')?.open === false"));
  await click("[data-tool=cursor]");
  await ready("!!document.querySelector('[data-tool=cursor][aria-pressed=true]')");
  await click("[data-testid=mcp-health-check]");
  await ready("!!document.querySelector('.mcpHealth[data-status]')");
  const health = await evaluate("({status:document.querySelector('.mcpHealth').dataset.status, stats:document.querySelector('.mcpHealth').innerText})");
  check("MCP service and catalog", health.status === "green" && /\b10 个 AI 工具/.test(health.stats) && health.stats.includes("1,012 项资产"), health);
  await click(".mcpShortcuts button", "打开写稿配方台");
  await ready("document.activeElement.id === 'timed-script'");
  await click(".workflowRibbon li:nth-child(4) button");
  await click(".mcpShortcuts button", "去分镜篮导剪映草稿");
  await ready("document.activeElement.id === 'load-export-example'");
  await click("#load-export-example");
  await ready("document.activeElement.id === 'export-jianying'");
  await click("[data-testid=history-undo]");
  await ready("!document.querySelector('aside .timeline')");
  await click(".workflowRibbon li:nth-child(2) button");
  await ready("document.activeElement.dataset.testid === 'board-title-input'");
  await click(".workflowRibbon li:first-child button");
  await ready("document.activeElement.matches('.catalogTools input')");
  await click("[data-domain=typography]");
  await click(".assetTarget button", "新建空白口播镜并绑定");
  await ready("!!document.querySelector('.assetTarget select') && !!document.querySelector('.gallery article > button[aria-pressed=true]')");
  await click("[data-testid=history-undo]");
  await click("[data-domain=effects]");
  await click(".starterKits button");
  await ready("!!document.querySelector('dialog[open] .sequence') && document.querySelectorAll('aside .shot').length === 4");
  await closeDialog();
  await click("[data-testid=history-undo]");
  await ready("!document.querySelector('aside .timeline')");
  await click(".workflowRibbon li:nth-child(3) button");
  await ready("!!document.querySelector('dialog[open] .inspector')");
  check("Chinese inspector has descriptive beats", await evaluate(String.raw`
    document.querySelectorAll('[data-beat-description]').length > 0 &&
    Array.from(document.querySelectorAll('[data-beat-description]')).every(n => /\p{Script=Han}/u.test(n.textContent))`));
  await closeDialog();

  const total = "Number(document.querySelector('.catalogPager [role=status]')?.textContent.split('/').pop())";
  check("Full effects catalog", await evaluate(total) === 280);
  await click("[data-style=screen]");
  await ready(total + " === 49");
  check("Screen recording page", await evaluate("document.querySelectorAll('.gallery article').length === 24"));
  await click(".catalogPager button", "加载更多");
  await ready("document.querySelectorAll('.gallery article').length === 48");
  check("Screen recording pagination retains total", await evaluate(total) === 49);
  await click("[data-scene=data-finance]");
  await ready("!!document.querySelector('[data-scene=data-finance][aria-pressed=true]') && " + total + " > 0 && " + total + " < 280");
  await click("[data-scene=featured]");
  await ready(total + " === 280");
  await click(".styleDnaBar [data-style-dna=editorial-paper]");
  await ready("!!document.querySelector('.styleTools')");
  await click(".catalogTools input");
  await send("Input.insertText", { text: "MF-TY-019" });
  await ready("document.querySelector('.catalogActions code')?.innerText === 'MF-TY-019' && " + total + " === 1");
  check("Exact catalog search clears style", await evaluate("!document.querySelector('.styleTools')"));
  await click(".catalogActions button[aria-pressed=false]");
  await ready("!!document.querySelector('.catalogActions button[aria-pressed=true]')");
  await click(".catalogActions button[aria-live]");
  await ready("document.querySelector('.catalogActions button[aria-live]')?.innerText === '已复制'");
  for (const name of ["我的收藏", "最近复制"]) {
    await click(".catalogFilters nav button", name);
    await ready("document.querySelector('.catalogActions code')?.innerText === 'MF-TY-019' && document.querySelector('.catalogFilters [aria-pressed=true]')?.innerText.includes(" + JSON.stringify(name) + ")");
    check("Style bar hidden in " + name, await evaluate("!document.querySelector('.styleDnaBar')"));
    await click(".catalogBatch button");
    await ready("document.querySelector('.catalogBatch .actionNotice')?.innerText.includes('已复制')");
  }
  await click("[data-domain=effects]");
  await click(".styleDnaBar [data-style-dna=cyber-hud]");
  await ready("!!document.querySelector('.styleTools')");
  for (const ref of ["MF-TY-019", "MF-ST-001", "MF-RC-001", "MF-PA-001"]) {
    await click("[data-testid=open-command-palette]");
    await ready("document.activeElement?.role === 'combobox'");
    await send("Input.insertText", { text: ref });
    await click("#commands [role=option]", ref);
    await ready(`!document.querySelector('dialog[open]') &&
      document.activeElement === document.querySelector('.gallery article button') &&
      document.querySelector('.catalogTools input')?.value === ${JSON.stringify(ref)} &&
      document.querySelector('.catalogActions code')?.innerText === ${JSON.stringify(ref)}`);
    check("Command locates " + ref + " without style filter", await evaluate("!document.querySelector('.styleTools')"));
  }
  check("Command applies palette", await evaluate("!!document.querySelector('.gallery article > button[aria-pressed=true]')"));
  for (const [domain, card] of [["effects", ".preview"], ["typography", ".assetArt svg"],
    ["stickers", ".assetArt svg"], ["palettes", ".assetColor"], ["recipes", "#timed-script"]]) {
    await click("[data-domain=" + domain + "]");
    await ready("!!document.querySelector('[data-domain=" + domain + "][aria-pressed=true]') && !!" + selector(card));
  }
}

async function exercise() {
  await ready("document.readyState === 'complete' && !!document.querySelector('.gallery .preview > svg')");
  const aspect = ".toolbar > .segments button";
  const current = selector(aspect + "[aria-pressed=true]") + "?.innerText";
  await ready(current + " === '16:9'");
  report.effects = await evaluate("document.querySelectorAll('.gallery .preview > svg').length");
  const response = await fetch(url);
  const html = await response.text();
  report.initial = { bytes: Buffer.byteLength(html), svgs: (html.match(/<svg\b/g) ?? []).length, cards: report.effects };
  check("Initial SSR budget", response.ok && report.initial.bytes < 250000 && report.initial.svgs < 90 && report.effects === 24, report.initial);
  await checkViewport(mobile, "zh");
  await checkViewport(viewport, "zh");
  await exerciseStyleLock();
  const zhClean = await evaluate(`(() => {
    const header = document.querySelector('header')?.innerText ?? '';
    const filters = document.querySelector('.filters')?.innerText ?? '';
    const aside = document.querySelector('aside')?.innerText ?? '';
    const cardSubtitles = document.querySelectorAll('.gallery .info p').length;
    return {
      htmlLang: document.documentElement.lang,
      cardSubtitles,
      mixed: /场景套餐\\s*Templates|分镜篮\\s*Storyboard|连播预览\\s*·\\s*Play Sequence|全部\\s*All|财经\\s*Macro|替换\\s*Replace|追加\\s*Append|全局配色\\s*·\\s*Global/.test(header + '\\n' + filters + '\\n' + aside),
    };
  })()`);
  check("Default zh mode has zero mixed UI labels", zhClean.htmlLang === "zh-CN" && zhClean.cardSubtitles === 0 && !zhClean.mixed, zhClean);
  await click("[data-testid='lang-en']");
  await ready("document.documentElement.lang === 'en' && document.querySelector('[data-testid=open-templates]')?.innerText.includes('Scene Templates')");
  const enClean = await evaluate(`(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const cjkMatches = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || parent.closest('script, style, noscript')) continue;
      const value = node.textContent?.trim();
      if (value && /[\\u4e00-\\u9fff]/.test(value)) cjkMatches.push(value);
    }
    return {
      htmlLang: document.documentElement.lang,
      cjkMatches,
      templatesBtn: document.querySelector('[data-testid=open-templates]')?.innerText.trim(),
      basketTitle: document.querySelector('aside h2')?.innerText.trim(),
    };
  })()`);
  check("English mode has zero Chinese UI chrome", enClean.htmlLang === "en" && enClean.cjkMatches.length === 0 && enClean.templatesBtn === "Scene Templates", enClean);
  await click("[data-testid='lang-zh']");
  await ready("document.documentElement.lang === 'zh-CN' && document.querySelector('[data-testid=open-templates]')?.innerText.includes('场景套餐')");
  await capture("01-desktop-16x9", ".gallery .preview > svg", 16/9);
  await exerciseMatcher("zh");
  await exerciseCatalog();
  await click('[data-asset-id="insurance-talk"] button', "编排并替换分镜");
  await ready("document.querySelector('.scriptEntry [role=status]')?.innerText.includes('已编排 4 镜')");
  check("Insurance script creates four shots", await evaluate("document.querySelectorAll('aside .shot').length === 4"));
  await click(".sequenceActions button[data-testid='play-sequence']", "连播预览");
  await ready("document.querySelector('.shotOverlay svg text')?.textContent === '先别只看数字！'");
  await click("dialog[open] .sequence input[data-timeline-scrubber]", "", 0.9);
  await ready("document.querySelector('.sequenceFrame .presenterSlot') && document.querySelector('.sequenceFrame svg')?.textContent.includes('波动可回撤')");
  await closeDialog();
  await click("[data-domain=effects]");
  await ready("document.querySelectorAll('.gallery .preview > svg').length === " + report.effects);
  for (const [label, name, ratio] of [
    ["9:16", "02-stage-9x16", 9/16], ["1:1", "03-stage-1x1", 1],
  ]) {
    await click(aspect, label);
    await ready(current + " === " + JSON.stringify(label));
    await click(".gallery .preview");
    await capture(name, "dialog[open] .inspector .stage > div > svg", ratio);
    await closeDialog();
  }
  await click(aspect, "16:9");
  await ready(current + " === '16:9'");
  await click(".catalogTools button[data-testid='open-templates']", "场景套餐");
  report.templates = await ready("document.querySelectorAll('dialog[open] .template h3').length");
  await capture("04-template-popover");
  await exerciseTemplates();
  await closeDialog();

  for (const type of ["rawKeyDown", "keyUp"])
    await send("Input.dispatchKeyEvent", { type, key: "k", code: "KeyK", windowsVirtualKeyCode: 75, modifiers: 2 });
  report.commands = await ready("document.activeElement?.role === 'combobox' && document.querySelectorAll('#commands [role=option]').length");
  await capture("05-command-palette");
  await closeDialog();

  await click(".catalogTools button[data-testid='open-templates']", "场景套餐");
  report.template = await ready("document.querySelector('dialog[open] .template h3')?.innerText");
  await click("dialog[open] .template button[data-testid='template-replace']", "替换");
  report.shots = await ready("!document.querySelector('dialog[open]') && document.querySelectorAll('aside .shot').length");
  for (const domain of ["花字", "贴纸与标注"]) {
    await click(".filters nav button", domain);
    const cues = await evaluate(`[...document.querySelectorAll('.gallery article')]
      .map(card => card.querySelector('.catalogActions small')?.innerText)`);
    check(domain + " cards show localized sound cues", cues.length > 0 &&
      cues.every(label => /^♪ (重击音|清脆音|划过音|弹出音)$/.test(label)), cues);
    await click(".gallery article button", "应用到分镜");
    await ready("!!document.querySelector('.gallery article > button[aria-pressed=true]')");
  }
  const sfx = selector("aside .shot [data-testid=shot-sfx-select]");
  for (const [cue, label] of [["ding", "清脆音"], ["impact-boom", "重击音"]]) {
    await evaluate(`(() => {
      const select = ${sfx};
      select.value = "${cue}";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    })()`);
    check("Shot sound cue switches to " + cue, await evaluate(
      `${sfx}.value === "${cue}" && ${sfx}.title.includes("${label}")`));
  }
  await click(".sequenceActions button[data-testid='play-sequence']", "连播预览");
  await ready("!!document.querySelector('.shotOverlay svg text') && !!document.querySelector('.shotOverlay svg path')");
  const sequence = await evaluate("document.querySelector('dialog[open] .sequence').innerText");
  check("Chinese sequence shows localized impact cue", sequence.includes("♪ 重击音") &&
    !sequence.includes("impact-boom"), sequence);
  await closeDialog();
  for (const domain of ["贴纸与标注", "花字"]) {
    await click(".filters nav button", domain);
    await click(".gallery article button", "移除样式");
    await ready("!document.querySelector('.gallery article > button[aria-pressed=true]')");
  }
  await click("[data-domain=effects]");
  const ratio = (await evaluate(current)).split(":").map(Number);
  await click(".sequenceActions button[data-testid='play-sequence']", "连播预览");
  const scrubber = "dialog[open] .sequence input[data-timeline-scrubber]";
  const slider = selector(scrubber);
  await ready(slider + "?.max > 0");
  const position = `({ timeMs:${slider}.valueAsNumber, durationMs:Number(${slider}.max),
    timecode:document.querySelector('.sequence .row code').textContent })`;
  const before = await evaluate(position);
  await click(scrubber, "", 0.38);
  const after = await ready(`(() => {
    const current = ${position};
    return current.timecode !== ${JSON.stringify(before.timecode)} && current;
  })()`);
  check("Sequence scrubbed", after.timeMs > before.timeMs && after.timeMs < after.durationMs, { before, after });
  await capture("06-sequence-player", "dialog[open] .sequenceFrame > svg", ratio[0]/ratio[1]);
  await closeDialog();

  // These are mutually exclusive native dialogs. Exercise Restore, then keep the
  // JSON backup controls visible beside the Export dialog in the final frame.
  await click("aside footer button", "导入分镜工程");
  await ready("!!document.querySelector('dialog[open] .boardJson')");
  check("Board JSON file and paste inputs", await evaluate(
    "[...document.querySelectorAll('dialog[open] input[type=file],dialog[open] textarea.boardJson')].filter(e=>e.checkVisibility()).length === 2"));
  await closeDialog();
  await click(".sequenceActions button", "时间轴导出");
  await ready("!!document.querySelector('dialog[open] .exportRow')");
  report.formats = await checkExportRows("Export actions");
  const backup = await evaluate(`[...document.querySelectorAll("aside footer button:enabled")]
    .filter(b=>/导[入出]分镜工程/.test(b.innerText)).map(b=>{
      const r=b.getBoundingClientRect(), d=document.querySelector("dialog[open]").getBoundingClientRect();
      return { label:b.innerText, visible:r.left>=d.right && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight };
    })`);
  check("Board JSON controls visible beside exports", backup.length === 2 && backup.every(b=>b.visible), backup);
  await capture("07-export-suite");
  await closeDialog();
  await send("Emulation.setDeviceMetricsOverride", mobile);
  await ready("innerWidth === 390 && innerHeight === 844 && !!document.querySelector('aside.expanded .shot')");
  await evaluate("document.querySelector('.shots').scrollTop = 0");
  await capture("08-mobile-390x844", undefined, undefined, mobile);
  const layout = await evaluate(`({
    innerWidth, innerHeight, scrollWidth: document.documentElement.scrollWidth,
    cards: [...document.querySelectorAll("aside .shot")].map((card, index) => {
      const select = card.querySelector('select[aria-label="分镜配色"]');
      if (!select) return null;
      const rect = card.getBoundingClientRect(), css = getComputedStyle(card);
      const r = select.getBoundingClientRect();
      const y = (r.top + r.bottom) / 2;
      return {
        left: rect.left + parseFloat(css.borderLeftWidth) + parseFloat(css.paddingLeft),
        right: rect.right - parseFloat(css.borderRightWidth) - parseFloat(css.paddingRight),
        selectLeft: r.left, selectRight: r.right,
        visible: r.height > 0 && select.checkVisibility({opacityProperty:true, visibilityProperty:true}) &&
          (index > 0 || [r.left + 1, r.right - 1].every(x => document.elementFromPoint(x, y) === select))
      };
    })
  })`);
  check("Mobile page and full-width shot palettes", validateMobileLayout(layout) &&
    layout.cards.length === report.shots, layout);
  await click(".sequenceActions button", "时间轴导出");
  await ready("!!document.querySelector('dialog[open] .exportRow')");
  report.mobileFormats = await checkExportRows("Mobile export actions");
  await closeDialog();
  const shotCount = "document.querySelectorAll('aside .shot').length";
  await click(".historyActions button[data-testid='history-clear']");
  await ready(shotCount + " === 0");
  await historyKey("z");
  await ready(shotCount + " === " + report.shots);
  await historyKey("Z", 10);
  await ready(shotCount + " === 0");
  await click(".historyActions button[data-testid='history-undo']");
  await ready(shotCount + " === " + report.shots);
  await click(".shot input[aria-label='导演备注']");
  await historyKey("y");
  check("Editable field retains native redo", await evaluate(shotCount) === report.shots);
  await click(".historyActions button[data-testid='history-redo']");
  await ready(shotCount + " === 0");
  await historyKey("z");
  await ready(shotCount + " === " + report.shots);
  check("History announces undo", await evaluate(
    "document.querySelector('.historyActions [role=status]').textContent.includes('已撤销')"));
  const favicon = await evaluate(`fetch("/favicon.ico", { method: "GET", cache: "no-store", redirect: "manual" })
    .then(async response => ({ status: response.status, bytes: (await response.arrayBuffer()).byteLength }))`);
  check("GET /favicon.ico", favicon.status === 200, favicon);
  await exerciseDrafts();
  await navigate(url + "?lang=en");
  await ready("document.documentElement.lang === 'en' && document.querySelector('[data-testid=lang-en]')?.getAttribute('aria-pressed') === 'true'");
  await checkViewport(mobile, "en");
  await checkViewport(viewport, "en");
  const urlEnState = await evaluate(`({
    htmlLang: document.documentElement.lang,
    templatesBtn: document.querySelector('[data-testid=open-templates]')?.innerText.trim(),
    basketHeading: document.querySelector('aside h2')?.innerText.trim(),
  })`);
  check("URL ?lang=en boots directly in English", urlEnState.htmlLang === "en" && urlEnState.templatesBtn === "Scene Templates" && urlEnState.basketHeading?.startsWith("Storyboard"), urlEnState);
  const leaks = await evaluate(String.raw`document.body.innerText.split("\n").filter(line => /\p{Script=Han}/u.test(line))`);
  check("English page contains no Han text", leaks.length === 0, leaks);
  await exerciseMatcher("en");
  await click(".gallery .preview");
  await ready("!!document.querySelector('dialog[open] .inspector')");
  await assertEnglish(".inspector");
  await closeDialog();
  for (const domain of ["typography", "stickers", "recipes"]) {
    await click("[data-domain=" + domain + "]");
    await ready("!!document.querySelector('[data-domain=" + domain + "][aria-pressed=true]')");
    await assertEnglish(".catalogResults");
  }
  await navigate(url + "wizard");
  for (const metrics of [viewport, mobile]) {
    await send("Emulation.setDeviceMetricsOverride", metrics);
    await ready("innerWidth === " + metrics.width);
    const height = await ready("document.querySelector('.wizardBanner[role=note]')?.getBoundingClientRect().height");
    check("Compact wizard banner " + metrics.width, height > 0 && height < 160, height);
  }
  await networkIdle();
}

async function main() {
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => controller.abort(Error(signal)));
  }
  await mkdir(output, { recursive: true });
  try {
    await start();
    await exercise();
  } catch (error) {
    report.errors.push(error.stack);
  } finally {
    for (const action of [
      () => stop(browser, "Edge"), () => socket?.close(), () => stop(server, "Next"),
      async () => {
        if (!profile) return;
        await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });
        report.cleanup.push("temporary profile removed");
      },
    ]) {
      try { await action(); } catch (error) { report.errors.push(error.stack); }
    }
    const httpErrors = report.requests.filter(r => r.status >= 400);
    const metrics = report.metrics = {
      screenshots: report.screenshots.length,
      consoleErrors: report.console.filter(e => ["error","assert"].includes(e.type)).length,
      logErrors: report.log.filter(e => e.level === "error").length,
      pageErrors: report.exceptions.length,
      requests: report.requests.length, httpErrors: httpErrors.length,
      loadingFailures: report.loadingFailures.length, unfinished: active.size,
    };
    for (const [name, count] of Object.entries(metrics)) {
      const pass = name === "screenshots" ? count === 8 : name === "requests" ? count > 0 : count === 0;
      report.checks.push({ name, pass, details: count });
    }
    report.pass = !report.errors.length && report.checks.every(c => c.pass);
    report.finished = new Date().toISOString();
    await writeFile(join(output, "report.json"), JSON.stringify(report, null, 2) + "\n");
    console.log(report.pass ? "PASS" : "FAIL", metrics);
    if (!report.pass) {
      console.error(report.errors, httpErrors, report.log.filter(e => e.level === "error"));
      process.exitCode = 1;
    }
  }
}

if (import.meta.main) await main();
