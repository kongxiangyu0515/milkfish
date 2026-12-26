// Keep the native V7 scripts and blocking codecs out of Next's server bundle.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bindings, discover, execute } from "../../../scripts/render/v7-ae-engine/engine";
import { alphaOptions, encodeAlpha } from "../../../scripts/render/v7-ae-engine/alpha";
import { galleryBindings } from "../../../scripts/render/v7-ae-engine/gallery-bind";
import { externalShot, type ExternalShot } from "../../../scripts/render/v7-ae-engine/gallery-contract";
import { fingerprint, indexedTemplate } from "../../../scripts/render/v7-ae-engine/gallery-files";
import { run } from "../../../scripts/render/v6-cdp-engine/media";
import type { RenderInput } from "../src/lib/ae";

const [, , action, dir] = process.argv;
if (!dir) throw Error("Missing work directory");
const file = (name: string) => join(dir!, name);
const save = (value: unknown) => writeFileSync(file("result.json"), JSON.stringify(value));

async function main() {
  const pair = discover();
  if (action === "health" || action === "deep") {
    const deep = action === "deep";
    const version = deep ? (await execute("health", dir!, {})).split("\n")[0] : pair.version;
    return save({ available: true, aerender: true, version, year: /After Effects (\d{4})/i.exec(pair.after)?.[1], deep });
  }
  const input: RenderInput & { galleryShot?: ExternalShot } = JSON.parse(readFileSync(file("input.json"), "utf8"));
  const template = input.templatePath;
  if (action === "inspect") {
    const rows = (await execute("template", dir!, { template })).split("\n").filter(Boolean).map(line => {
      const [id, name, value, type, edit, font] = line.split("|");
      return { id, name: decodeURIComponent(name!), value: decodeURIComponent(value!),
        type, editable: edit === "yes", font: font ? decodeURIComponent(font) : undefined };
    });
    return save({
      compositions: rows.filter(r => r.type === "composition")
        .map(r => ({ id: r.id, name: r.name, duration: Number(r.value) })),
      // Omit footage paths. Essential media controls remain visible, read-only.
      slots: rows.filter(r => r.type !== "composition" && !r.id?.startsWith("media:"))
        .map(r => r.type === "media" ? { ...r, type: "control", editable: false } : r),
    });
  }
  if (action !== "render") throw Error("Invalid action");
  const flags = ["--alpha"];
  if (input.hide) flags.push("--hide=" + input.hide.join(","));
  const alpha = alphaOptions(dir!, input.compName, flags)!;
  const output = file("bound.aep");
  if (input.galleryShot) {
    const shot = externalShot.parse(input.galleryShot);
    if (shot.aepPath !== template || shot.compName !== input.compName || input.hide) throw Error("Invalid gallery job");
    const { source, slots } = await galleryBindings(await indexedTemplate(shot), shot, dir!);
    await execute("template", dir!, { template: source, output, slots, alpha });
    if (await fingerprint(source) !== shot.fingerprint) throw Error("Project changed");
  } else {
    const slots = bindings(Object.fromEntries(Object.entries(input.bindings).map(([id, b]) =>
      [id, { ...b, kind: "text", font: b.kind === "text" ? input.font : undefined }])), input.cues);
    await execute("template", dir!, { template, output, slots, alpha });
  }
  execFileSync(pair.render, ["-mem_usage", "15", "32", "-project", output, "-rqindex", "1"],
    { windowsHide: true, timeout: 3600000, stdio: "ignore" });
  const mov = file("alpha.mov");
  await encodeAlpha(alpha.file, mov);
  if (input.mode === "overlay") {
    run("-protocol_whitelist", "file", "-f", "mov", "-i", input.sourceVideoPath!, "-i", mov,
      "-filter_complex", "[1:v][0:v]scale2ref=w=iw:h=ih[fg][bg];[bg][fg]overlay=eof_action=pass:repeatlast=0,format=yuv420p[v]",
      "-map", "[v]", "-map", "0:a:0?", "-c:v", "libx264", "-crf", "17", "-c:a", "aac",
      "-movflags", "+faststart", file("overlay.mp4"));
  }
}
main().catch(() => { process.exitCode = 1; });
