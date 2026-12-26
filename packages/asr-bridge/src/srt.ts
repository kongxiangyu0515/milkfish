import { validateInterval, type Segment } from "./types.js";

function format(ms: number) {
  const parts = [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60];
  return parts.map(n => String(n).padStart(2, "0")).join(":") + "," + String(ms % 1000).padStart(3, "0");
}

export function toSrt(segments: readonly Segment[]): string {
  return segments.map((s, i) => {
    validateInterval(s);
    if (i && s.startMs < segments[i - 1]!.endMs) throw Error("Unordered or overlapping SRT cues");
    const text = s.text.replace(/\r\n?/g, "\n").trim();
    if (!text || /\n[ \t]*\n/.test(text)) throw Error("Invalid subtitle text");
    // Director recognizes the arrow as timing syntax anywhere in a cue.
    const escaped = text.replaceAll("&", "&amp;").replaceAll("-->", "--&gt;");
    return [i + 1, format(s.startMs) + " --> " + format(s.endMs), escaped, ""].join("\n");
  }).join("\n");
}

function parseTime(stamp: string) {
  const match = /^(\d{2,}):([0-5]\d):([0-5]\d)[,.](\d{3})$/.exec(stamp);
  if (!match) throw Error("Invalid SRT timestamp");
  return ((Number(match[1]) * 60 + Number(match[2])) * 60 + Number(match[3])) * 1000 + Number(match[4]);
}

export function parseSrt(srt: string): Segment[] {
  const body = srt.replace(/\r\n?/g, "\n").trim();
  if (!body) return [];
  return body.split(/\n[ \t]*\n+/).map(block => {
    const [id, times, ...lines] = block.split("\n");
    const match = /^(\S+)\s+-->\s+(\S+)$/.exec(times?.trim() ?? "");
    if (!/^\d+$/.test(id!) || !match || !lines.join("").trim() || lines.some(l => l.includes("-->")))
      throw Error("Invalid SRT cue");
    const text = lines.join("\n").replaceAll("--&gt;", "-->").replaceAll("&amp;", "&");
    const segment = { startMs: parseTime(match[1]!), endMs: parseTime(match[2]!), text };
    validateInterval(segment);
    return segment;
  });
}
