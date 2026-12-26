import type { CompiledStoryboard } from "../storyboard";
import { validateSingleTrackTimeline } from "../sequence";
import { mapOverlay } from "./mapping";
import { fps } from "../common";
import { canvasSizes, shotMarkers } from "./shared";

function xml(value: string): string {
  // XML 1.0 forbids these code points even as numeric character references.
  return value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]/gu, "\ufffd")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;")
    .replace(/\t/g, "&#9;").replace(/\n/g, "&#10;").replace(/\r/g, "&#13;");
}

function fcpxmlClock(rate: number) {
  fps.parse(rate);
  // Preserve decimal rates as supplied, and recognize exact NTSC ratios.
  const ntsc = [24000, 30000, 60000, 120000].find(n => n / 1001 === rate);
  const scale = ntsc ? 1001 : 10 ** (String(rate).split(".")[1]?.length ?? 0);
  const denominator = ntsc ?? Math.round(rate * scale);
  if (!Number.isSafeInteger(scale) || denominator < 1 || denominator > 0xffffffff ||
      denominator / scale !== rate) throw new Error("Unsupported FCPXML frame rate");
  return (frames: number) => {
    if (!Number.isSafeInteger(frames)) throw new Error("Invalid FCPXML frame");
    if (frames === 0) return "0s";
    const numerator = BigInt(frames) * BigInt(scale);
    if (numerator > 0x7fffffffffffffffn) throw new Error("FCPXML time exceeds range");
    return `${numerator}/${denominator}s`;
  };
}

export function exportStoryboardFcpxml(compiled: CompiledStoryboard): string {
  validateSingleTrackTimeline(compiled);
  const { storyboard: { title, aspectRatio, fps }, totalDurationMs, resolvedShots } = compiled;
  const { width, height } = canvasSizes[aspectRatio];
  const time = fcpxmlClock(fps);
  const frame = (seconds: number) => Math.round(seconds * fps);
  const total = frame(totalDurationMs / 1000);
  const format = aspectRatio === "16:9" && [24, 25, 30, 50, 60].includes(fps)
    ? "FFVideoFormat1080p" + fps : "FFVideoFormatRateUndefined";
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE fcpxml>',
    '<fcpxml version="1.9">',
    '  <resources>',
    `    <format id="r1" name="${format}" frameDuration="${time(1)}" width="${width}" height="${height}"/>`,
    '  </resources>',
    '  <library>',
    '    <event name="Milkfish">',
    `      <project name="${xml(title)}">`,
    `        <sequence format="r1" duration="${time(total)}">`,
    '          <spine>',
  ];
  let previousEnd = 0;
  const gapUntil = (end: number) => {
    if (end > previousEnd) {
      lines.push(`            <gap offset="${time(previousEnd)}" duration="${time(end - previousEnd)}" start="0s"/>`);
    }
  };
  for (const [index, shot] of resolvedShots.entries()) {
    const start = frame(shot.startMs / 1000);
    const end = frame(shot.endMs / 1000);
    if (end <= start) throw new Error(shot.shotId + ": span collapses to zero frames");
    gapUntil(start);
    const markers = shotMarkers(shot, index);
    const note = JSON.stringify({
      paletteId: shot.palette.id, tokens: shot.palette.tokens, effectId: shot.effect.id,
      mergedParams: shot.mergedParams, overlay: mapOverlay(shot, "fcpxml"), notes: shot.notes ?? "",
    });
    lines.push(
      `            <gap name="${xml(markers[0]!.label)}" offset="${time(start)}" duration="${time(end - start)}" start="0s">`,
      `              <note>${xml(note)}</note>`,
    );
    for (const { at, label } of markers) {
      // A one-frame marker at the out point belongs on the last visible frame.
      const local = Math.min(frame(at), end - 1) - start;
      lines.push(`              <marker start="${time(local)}" duration="${time(1)}" value="${xml(label)}"/>`);
    }
    lines.push("            </gap>");
    previousEnd = end;
  }
  gapUntil(total);
  lines.push("          </spine>", "        </sequence>", "      </project>",
    "    </event>", "  </library>", "</fcpxml>", "");
  return lines.join("\n");
}
