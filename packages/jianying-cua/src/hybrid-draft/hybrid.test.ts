import { afterEach, expect, it, vi } from "vitest";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import ff from "@ffmpeg-installer/ffmpeg";
import { exportHybridDraft, type HybridStoryboardInput } from "./index.js";
import * as native from "./native.js";

let root: string;
function fixture() {
  root = mkdtempSync(join(tmpdir(), "mf-jy-"));
  const storyboard: HybridStoryboardInput = {
    title: "项目",
    aspectRatio: "9:16",
    fps: 30,
    paletteId: "paper",
    shots: [
      {
        shotId: "a",
        effectId: "headline",
        startMs: 0,
        endMs: 500.123,
        transition: "dissolve",
        overlay: { typographyId: "headline", text: "标题" },
      },
      {
        shotId: "b",
        effectId: "chart",
        startMs: 500.123,
        endMs: 1000,
        sourceText: "提领5%",
        externalAep: {
          templateId: "demo",
          aepPath: join(root, "原件.aep"),
          compName: "Demo",
          bindings: { "text:1:2": "5%" },
        },
      },
    ],
    subtitles: [
      { startMs: 0, endMs: 650, text: "开场" },
      { startMs: 500.123, endMs: 1000, text: "提领5%" },
    ],
  };
  return { outputDir: root, storyboard };
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  if (root) rmSync(root, { recursive: true, force: true });
});
const read = (dir: string, name: string) => JSON.parse(readFileSync(join(dir, name + ".json"), "utf8"));

// No mkdir or write against any real protected location, even on regression.
it.each([
  "C:/",
  "C:/Windows",
  "C:/Windows/System32",
  "C:/WINDOWS/Temp",
  "C:/System32",
  "C:/Program Files",
  "C:/Program Files (x86)/Milkfish",
  "C:/ProgramData",
  "C:/PROGRA~1/out",
  "D:/System Volume Information",
  "D:/$Recycle.Bin/out",
  "C:/profiles/fixture/AppData/Roaming/Microsoft/Windows/Start Menu/Programs/Startup",
  "D:/Start Menu/Programs/sTaRtUp/subdir",
  "/",
  "/etc",
  "/usr/local",
  "/System",
  "/bin",
  "/sbin",
  "/Library",
  "/var",
  "/proc",
  "/sys",
  "/private/etc",
  "/dev",
  "/boot",
])("rejects protected directory %s before filesystem writes", (path) => {
  if (path !== "/" && path !== "C:/") expect(native.systemDirectory(path)).toBe(true);
  expect(() => native.local(path, "dir")).toThrow("INVALID_PATH");
});

it("keeps ordinary user folders and Chinese multi-drive paths writable", () => {
  for (const path of [
    "Z:/测试用户/剪辑模板/输出目录",
    "C:/WindowsClips",
    "C:/profiles/fixture/Documents/Program Files Backup",
    "/usr-data",
    "/home/测试用户/作品",
  ]) {
    expect(native.systemDirectory(path)).toBe(false);
    if (path.startsWith("/") === (process.platform !== "win32"))
      expect(native.local(path, "dir")).toBe(join(path));
  }
});

it.runIf(process.platform === "win32")(
  "rejects a drive mapped inside a protected root even for a new first subdirectory",
  () => {
    vi.spyOn(realpathSync, "native").mockReturnValueOnce("C:/Windows/Temp");
    expect(() => native.local("C:/new-output-" + crypto.randomUUID(), "dir")).toThrow("INVALID_PATH");
  },
);

it.runIf(process.platform === "win32")(
  "checks custom system roots, sync targets and the final project component",
  async () => {
    const req = fixture();
    const protectedBase = join(root, "重定位系统");
    vi.stubEnv("SystemRoot", protectedBase);
    const dir = join(protectedBase, "out");
    expect(() => native.local(dir, "dir")).toThrow("INVALID_PATH");
    expect(native.local(protectedBase + "副本", "dir")).toBe(protectedBase + "副本");
    await expect(exportHybridDraft({ ...req, syncDir: dir })).rejects.toMatchObject({
      status: 400,
      message: "INVALID_PATH",
    });
    expect(() => native.reserve(join(root, "Programs"), "Startup")).toThrow("INVALID_PATH");
    expect(existsSync(protectedBase)).toBe(false);
    expect(existsSync(join(root, "Programs"))).toBe(false);
  },
);

it("links the main, title, caption and higher placeholder track in microseconds", async () => {
  const req = fixture();
  const path = join(root, "input.mp4");
  execFileSync(ff.path, ["-v", "error", "-f", "lavfi", "-i", "color=size=64x64:duration=1:rate=30", path], {
    windowsHide: true,
  });
  const { draftDir, summary } = await exportHybridDraft({ ...req, sourceVideoPath: path, dryRun: true });
  const c = read(draftDir, "draft_content"),
    m = read(draftDir, "draft_meta_info");
  expect(c.canvas_config).toMatchObject({ width: 1080, height: 1920 });
  expect(c.fps).toBe(30);
  expect(m).toMatchObject({ draft_id: c.id, tm_duration: 1000000, draft_fold_path: draftDir });
  expect(c.materials.audios).toEqual([]);
  const [main, ae, subs, title] = c.tracks;
  expect(c.render_index_track_mode_on).toBe(true);
  for (const [index, track] of c.tracks.entries()) {
    for (const segment of track.segments) expect(segment.track_render_index).toBe(index);
  }
  const clips = [...main.segments, ...ae.segments];
  for (const clip of clips) {
    expect(clip.hdr_settings).toMatchObject({ mode: 1 });
    expect(clip.clip.alpha).toBe(1);
  }
  for (const key of ["speeds", "placeholder_infos", "canvases", "sound_channel_mappings", "vocal_separations"]) {
    const ids = c.materials[key].map((v: { id: string }) => v.id);
    expect(new Set(ids).size).toBe(clips.length);
    clips.forEach((clip, i) => expect(clip.extra_material_refs).toContain(ids[i]));
  }
  expect(c.materials.transitions[0]).toMatchObject({ effect_id: "322577", resource_id: "6724845717472416269" });
  expect(main.segments[0].extra_material_refs).toEqual([
    c.materials.speeds[0].id,
    c.materials.placeholder_infos[0].id,
    c.materials.transitions[0].id,
    c.materials.canvases[0].id,
    c.materials.sound_channel_mappings[0].id,
    c.materials.vocal_separations[0].id,
  ]);
  expect(main.segments[1].extra_material_refs).not.toContain(c.materials.transitions[0].id);
  expect(main.segments[1].source_timerange).toEqual({ start: 500123, duration: 499877 });
  expect(ae.render_index).toBeGreaterThan(main.render_index);
  expect(ae.segments[0].render_index).toBeGreaterThan(main.segments[1].render_index);
  expect(ae.segments[0].target_timerange).toEqual(main.segments[1].target_timerange);
  expect(ae.segments[0].material_id).toBe(c.materials.videos[1].id);
  expect(subs.segments[0].target_timerange.duration).toBe(500123);
  expect(title.segments).toHaveLength(1);
  for (const track of [subs, title]) {
    for (const segment of track.segments) {
      expect(segment.source_timerange).toBeNull();
      expect(segment).not.toHaveProperty("hdr_settings");
      const mat = c.materials.texts.find((v: { id: string }) => v.id === segment.material_id);
      expect(mat.type).toBe(track === subs ? "subtitle" : "text");
      const { text, styles } = JSON.parse(mat.content);
      expect(styles[0].range).toEqual([0, Array.from(text).length]);
      expect(mat.font_size).toBe(styles[0].size);
      expect(mat.text_alpha).toBe(1);
      expect(mat.text_color).toBe(track === subs ? "#ffffff" : "#ffd13d");
      expect(styles[0].fill.content.solid.color).toEqual(track === subs ? [1, 1, 1] : [1, 209 / 255, 61 / 255]);
      expect(c.materials.material_animations).toContainEqual({
        id: segment.extra_material_refs[0],
        type: "sticker_animation",
        animations: [],
      });
    }
  }
  expect(summary.subtitles).toEqual({ count: 2, durationUs: 1000000 });
  expect(read(draftDir, "milkfish-track-manifest").shots[1].placeholder).toBe(true);
  expect(existsSync(c.materials.videos[1].path)).toBe(false);
  await expect(exportHybridDraft(req)).rejects.toMatchObject({ status: 409 });
  expect(read(draftDir, "draft_content").id).toBe(c.id);
});
it("accepts an unextended basket and synchronizes metadata without an AE host", async () => {
  const req = fixture();
  req.storyboard.shots.pop();
  delete req.storyboard.subtitles;
  delete req.storyboard.shots[0]!.transition;
  const r = await exportHybridDraft({ ...req, syncDir: join(root, "sync") });
  expect(r.summary.titles.count).toBe(1);
  const c = read(r.syncedDir!, "draft_content");
  expect(c.tracks).toHaveLength(1);
  expect(c.tracks[0].segments[0].track_render_index).toBe(0);
  expect(c.materials.speeds).toEqual([]);
  expect(read(r.syncedDir!, "draft_meta_info").draft_fold_path).toBe(r.syncedDir);
});
it("copies rendered overlays and rewrites only the synchronized references", async () => {
  const req = fixture();
  writeFileSync(req.storyboard.shots[1]!.externalAep!.aepPath, "RIFX1234Egg!");
  vi.spyOn(native, "render").mockImplementation(async (_, path) => {
    writeFileSync(path, "alpha");
    return { width: 1080, height: 1920, duration: 500000, has_audio: false };
  });
  const { draftDir, syncedDir } = await exportHybridDraft({
    ...req,
    renderAe: true,
    syncDir: join(root, "sync"),
  });
  for (const dir of [draftDir, syncedDir!]) {
    const mov = join(dir, "alpha-2.mov");
    expect(readFileSync(mov, "utf8")).toBe("alpha");
    const c = read(dir, "draft_content");
    expect(c.materials.videos[0].path).toBe(mov);
    expect(c.tracks[0].segments[0]).toMatchObject({ track_render_index: 0, volume: 0 });
    expect(c.tracks[1].segments[0].track_render_index).toBe(1);
    expect(read(dir, "draft_meta_info").draft_materials[0].value[0].file_Path).toBe(mov);
    expect(read(dir, "milkfish-track-manifest").shots[1]).toMatchObject({
      overlayPath: mov,
      placeholder: false,
    });
  }
});
it.each(["../out", "a/b", "..", ".GiT", "NUL.txt", "file:stream", "name. ", "..\\out"])(
  "rejects project %s",
  async (projectName) => {
    await expect(exportHybridDraft({ ...fixture(), projectName })).rejects.toThrow("INVALID_PATH");
  },
);
it("rejects traversal, repository destinations, invalid containers and dry sync", async () => {
  const req = fixture();
  for (const outputDir of [root + "/../other", process.cwd(), "\\\\server\\share"])
    await expect(exportHybridDraft({ ...req, outputDir })).rejects.toThrow("INVALID_PATH");
  await expect(exportHybridDraft({ ...req, syncDir: root + "/../sync" })).rejects.toThrow("INVALID_PATH");
  await expect(exportHybridDraft({ ...req, syncDir: root })).rejects.toThrow("INVALID_MODE");
  await expect(exportHybridDraft({ ...req, sourceVideoPath: join(root, "x.ps1") })).rejects.toThrow(
    "INVALID_PATH",
  );
  req.storyboard.shots[1]!.externalAep!.aepPath = join(root, "run.exe");
  await expect(exportHybridDraft(req)).rejects.toThrow("INVALID_PATH");
});
it("blocks unsupported financial titles and negations split across template cues", async () => {
  const req = fixture();
  delete req.storyboard.subtitles;
  req.storyboard.shots[0]!.title = "保证收益5%";
  await expect(exportHybridDraft(req)).rejects.toThrow("UNVERIFIED_FACT");
  delete req.storyboard.shots[0]!.title;
  req.storyboard.cues = ["不", "保证收益5%"];
  req.storyboard.shots[1]!.externalAep!.bindings = { "text:1:2": { cue: 1, text: "保证收益5%" } };
  await expect(exportHybridDraft(req)).rejects.toThrow("UNVERIFIED_FACT");
});
it("rejects conflicting timings and missing templates", async () => {
  const req = fixture(),
    shot = req.storyboard.shots[1]!;
  shot.startMs = 499;
  await expect(exportHybridDraft(req)).rejects.toThrow("INVALID_TIMELINE");
  shot.startMs = 501;
  shot.trackMode = "ae_template";
  delete shot.externalAep;
  await expect(exportHybridDraft(req)).rejects.toThrow("INVALID_TIMELINE");
});
it("cleans only newly reserved folders on renderer failure and never substitutes a placeholder", async () => {
  const req = fixture();
  writeFileSync(req.storyboard.shots[1]!.externalAep!.aepPath, "RIFX1234Egg!");
  vi.spyOn(native, "render").mockRejectedValue(new Error("unavailable"));
  await expect(exportHybridDraft({ ...req, renderAe: true, syncDir: join(root, "sync") })).rejects.toThrow(
    "unavailable",
  );
  expect(existsSync(join(root, "项目"))).toBe(false);
  expect(existsSync(join(root, "sync", "项目"))).toBe(false);
});
