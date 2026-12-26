import { execFile } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, realpathSync } from "node:fs";
import { mkdtemp, open, rename, rm, writeFile } from "node:fs/promises";
import { basename, isAbsolute, join, parse, relative, resolve, sep } from "node:path";
import { promisify } from "node:util";
import probe from "@ffprobe-installer/ffprobe";
import { HybridError, type PreparedShot } from "./input.js";

const execute = promisify(execFile);
const invalid = () => new HybridError("INVALID_PATH");

// Called with absolute, joined paths. Compare whole components so e.g.
// WindowsClips and a user's Program Files Backup remain valid project folders.
const canonical = (path: string) => path.replaceAll("\\", "/").toLowerCase().replace(/\/+$/, "");
export function systemDirectory(path: string) {
  const p = canonical(path).replace(/^\/\/[^/]+\/([a-z])\$(?=\/|$)/, "$1:");
  if (p.startsWith("/"))
    return /^\/(?:etc|usr|bin|sbin|system|library|var|proc|sys|boot|dev|run|lib\d*|private\/(?:etc|var))(?:\/|$)/.test(
      p,
    );
  if (
    /^[a-z]:\/(?:windows|winnt|program files(?: \(x86\))?|programdata|system volume information|\$recycle\.bin|progra~\d+)(?:\/|$)/.test(
      p,
    ) ||
    /\/(?:system32|startup)(?:\/|$)/.test(p)
  )
    return true;
  return ["SystemRoot", "windir", "ProgramFiles", "ProgramFiles(x86)", "ProgramW6432", "ProgramData"].some(
    (key) => {
      const base = process.env[key] && canonical(process.env[key]!);
      return !!base && (p === base || p.startsWith(base + "/"));
    },
  );
}
export function checkName(name: string) {
  if (name.toLowerCase() === ".git") throw invalid();
  if (
    !name.trim() ||
    /[ .]$|[<>:"/\\|?*%\p{C}]|^(?:con|aux|prn|nul|com[0-9¹²³]|lpt[0-9¹²³]) *(?:\.|$)/iu.test(name)
  )
    throw invalid();
}
export function local(path: string, kind: "dir" | "video" | "ae") {
  if (
    !isAbsolute(path) ||
    /^[\\/]{2}/.test(path) ||
    (process.platform === "win32" ? !/^[a-z]:[\\/]/i.test(path) : path.includes("\\")) ||
    (kind === "ae" && !/\.aep$/i.test(path)) ||
    (kind === "video" && !/\.(mov|mp4)$/i.test(path))
  )
    throw invalid();
  const root = parse(path).root;
  // Resolve even when the first output folder does not exist yet. A drive
  // mapped into a protected folder must fail before recursive mkdir.
  const realRoot = kind === "dir" && existsSync(root) ? realpathSync.native(root) : root;
  if (kind === "dir" && (systemDirectory(realRoot) || existsSync(join(root, ".git")))) throw invalid();
  let current = root;
  for (const part of path
    .slice(root.length)
    .split(sep === "/" ? /\// : /[\\/]/)
    .filter(Boolean)) {
    checkName(part);
    current = join(current, part);
    const expected = join(realRoot, relative(root, current));
    if (kind === "dir" && (systemDirectory(current) || systemDirectory(expected))) throw invalid();
    const stat = lstatSync(current, { throwIfNoEntry: false });
    if (stat?.isSymbolicLink()) throw invalid();
    if (kind === "dir" && stat) {
      // A mapped drive can resolve to a share. Allow that root mapping only,
      // rejecting short-name aliases or redirections beneath it.
      const actual = realpathSync.native(current);
      if (relative(expected, actual) || existsSync(join(current, ".git"))) throw invalid();
    }
  }
  if (current === root) throw invalid();
  return current;
}
export function reserve(parent: string, name: string) {
  checkName(name);
  const dir = join(local(parent, "dir"), name);
  if (systemDirectory(dir)) throw invalid();
  mkdirSync(parent, { recursive: true });
  local(parent, "dir");
  try {
    mkdirSync(dir);
  } catch {
    throw new HybridError("DESTINATION_UNAVAILABLE", 409);
  }
  return dir;
}
export async function checkContainer(path: string, ae = false) {
  if (!lstatSync(path, { throwIfNoEntry: false })?.isFile()) throw invalid();
  const f = await open(path, "r");
  try {
    const bytes = Buffer.alloc(12);
    await f.read(bytes);
    const header = bytes.toString("latin1");
    if (ae ? !/^RIFX[\s\S]{4}Egg!$/.test(header) : header.slice(4, 8) !== "ftyp") throw invalid();
  } finally {
    await f.close();
  }
}
export async function metadata(path: string, alpha = false) {
  await checkContainer(path);
  const { stdout } = await execute(
    process.env.FFPROBE_PATH || probe.path,
    [
      "-v",
      "error",
      "-protocol_whitelist",
      "file",
      "-f",
      "mov",
      "-show_entries",
      "stream=codec_type,width,height,duration,codec_name,profile,pix_fmt",
      "-of",
      "json",
      path,
    ],
    { windowsHide: true, timeout: 30000 },
  );
  const streams: {
    codec_type: string;
    width: number;
    height: number;
    duration: string;
    codec_name: string;
    profile: string;
    pix_fmt: string;
  }[] = JSON.parse(stdout).streams;
  const video = streams.find((v) => v.codec_type === "video");
  if (
    !video?.width ||
    !video.height ||
    !Number.isFinite(Number(video.duration)) ||
    (alpha &&
      (video.codec_name !== "prores" || !video.profile.includes("4444") || !/^yuva/.test(video.pix_fmt)))
  )
    throw invalid();
  return {
    width: video.width,
    height: video.height,
    duration: Math.round(Number(video.duration) * 1e6),
    has_audio: streams.some((v) => v.codec_type === "audio"),
  };
}

// The existing worker calls V7 bindings, scans/reads back slots in template.jsx,
// queues the untouched composition and checks decoded transparency in encodeAlpha.
export async function render(shot: PreparedShot, path: string, dir: string) {
  const root = basename(process.cwd()) === "web" ? resolve("../..") : process.cwd();
  const tmp = await mkdtemp(join(dir, "ae-"));
  try {
    const ae = shot.externalAep!;
    await writeFile(
      join(tmp, "input.json"),
      JSON.stringify({
        templatePath: ae.aepPath,
        compName: ae.compName,
        hide: "hide" in ae ? ae.hide : undefined,
        galleryShot: "slots" in ae ? ae : undefined,
        mode: "alpha",
        font: "HarmonyOS Sans SC Bold",
        bindings: shot.bindings,
        cues: shot.cues,
      }),
    );
    await execute(
      process.execPath,
      ["--import", "tsx", join(root, "apps/web/scripts/ae-worker.ts"), "render", tmp],
      { windowsHide: true, cwd: root, timeout: 7200000 },
    );
    const mov = join(tmp, "alpha.mov");
    const info = await metadata(mov, true);
    if (info.duration < shot.end - shot.start) throw new HybridError("SHORT_TEMPLATE", 422);
    await rename(mov, path);
    return info;
  } catch (e) {
    if (e instanceof HybridError && e.status === 422) throw e;
    throw new HybridError("RENDER_FAILED", 502);
  } finally {
    await rm(tmp, { recursive: true, force: true, maxRetries: 5 });
  }
}
