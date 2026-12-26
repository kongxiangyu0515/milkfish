import { execFile, spawn } from "node:child_process";
import { mkdtemp, open, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, isAbsolute, join, normalize, resolve } from "node:path";
import type { Health, RenderInput, Scan } from "./ae";
import { RenderJobs, type Job } from "./render-jobs";

const root = basename(process.cwd()) === "web" ? resolve("../..") : process.cwd();
const shared = globalThis as typeof globalThis & { milkfishAeJobs?: RenderJobs };
export const jobs = shared.milkfishAeJobs ??= new RenderJobs();

export async function localFile(path: string, video = false) {
  const tail = path.replace(/^[a-z]:/i, "");
  if (!isAbsolute(path) || (process.platform === "win32" && !/^[a-z]:[\\/]/i.test(path)) ||
      /^[\\/]{2}/.test(path) || /[<>:"|?*;&$%\x00-\x1f]/.test(tail) ||
      tail.split(/[\\/]/).some(part => /[ .]$/.test(part) || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part)) ||
      !(video ? /\.(mov|mp4)$/i : /\.aep$/i).test(path)) throw Error("Invalid path");
  const canonical = await realpath(path);
  if (canonical !== normalize(path) || !(await stat(canonical)).isFile()) throw Error("Invalid file");
  const handle = await open(canonical, "r");
  try {
    const header = Buffer.alloc(12);
    await handle.read(header);
    if (video ? header.toString("latin1", 4, 8) !== "ftyp" :
      header.toString("latin1", 0, 4) !== "RIFX" || header.toString("latin1", 8) !== "Egg!")
      throw Error("Invalid container");
  } finally { await handle.close(); }
  return canonical;
}

async function run(action: "health" | "deep" | "inspect" | "render", dir: string, input?: object) {
  if (input) await writeFile(join(dir, "input.json"), JSON.stringify(input));
  await new Promise<void>((done, fail) => {
    const child = spawn(process.execPath, ["--import", "tsx", join(root, "apps/web/scripts/ae-worker.ts"), action, dir],
      { cwd: root, shell: false, windowsHide: true, stdio: "ignore" });
    const timer = setTimeout(() => {
      if (process.platform === "win32" && child.pid)
        execFile("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true, timeout: 5000 },
          error => { if (error) child.kill(); });
      else child.kill();
    }, action === "render" ? 7200000 : action === "health" ? 15000 : 210000);
    child.once("error", fail);
    child.once("close", code => {
      clearTimeout(timer);
      if (code === 0) done();
      else fail(Error("Native worker failed"));
    });
  });
}

async function result<T>(action: "health" | "deep" | "inspect", input?: object): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), "milkfish-ae-"));
  try {
    await run(action, dir, input);
    return JSON.parse(await readFile(join(dir, "result.json"), "utf8"));
  } finally { await rm(dir, { recursive: true, force: true, maxRetries: 5 }); }
}

let cached: { expires: number; value: Promise<Health> } | undefined;
export function health(deep = false): Promise<Health> {
  if (!deep && cached && cached.expires > Date.now()) return cached.value;
  const missing = { available: false, aerender: false };
  const value = process.platform === "win32" ? result<Health>(deep ? "deep" : "health").catch(() => missing)
    : Promise.resolve(missing);
  if (!deep) cached = { expires: Date.now() + 30000, value };
  return value;
}

export const inspect = (templatePath: string) => result<Scan>("inspect", { templatePath });

export async function render(job: Job, input: RenderInput) {
  job.status = "rendering";
  try {
    await run("render", job.dir, input);
    const file = join(job.dir, input.mode === "alpha" ? "alpha.mov" : "overlay.mp4");
    if (!(await stat(file)).size) throw Error("Empty output");
    job.file = file;
    job.status = "done";
  } catch {
    job.status = "error";
  } finally { jobs.finish(job); }
}
