import { parseSubtitles } from "@milkfish/director";

export interface Cue { startMs: number; endMs: number; text: string }

// Cut points in the source. Phrase boundaries below are listening marks on
// the finished 72 s edit, not interpolated word timestamps.
const cuts = [
  { start: 30300, end: 74300, offset: 30300 },
  { start: 82500, end: 110500, offset: 38500 },
];
const breaks: Record<number, [string, number][]> = {
  6: [["尊享2，", 1570], ["时代", 3640]],
  7: [["回报，", 7320]],
  8: [["都强，", 10640]],
  9: [["产品", 13460]],
  11: [["产品", 19300], ["啊，", 20640]],
  13: [["啊，", 25080]],
  17: [["一下，", 33850]],
  18: [["利用", 38530]],
  19: [["类似于", 42000]],
  20: [["提领，", 45700]],
  22: [["五年交，", 51900], ["开始", 52850]],
  23: [["储蓄险", 55980], ["一样", 57200]],
  24: [["啊，", 60950], ["说的", 62090]],
  25: [["等等", 65820]],
  26: [["方式，", 70050]],
};

export function phrases(cue: Cue, marks: [string, number][]): Cue[] {
  const lines: Cue[] = [];
  let { text, startMs } = cue;
  function push(length: number, endMs: number) {
    const line = text.slice(0, length).replace(/[，。！？、]+$/u, "");
    if (!line || endMs <= startMs || endMs > cue.endMs || line.length > 15)
      throw Error("Review caption break at " + startMs + " ms");
    lines.push({ startMs, endMs, text: line });
    text = text.slice(length);
    startMs = endMs;
  }
  for (const [suffix, at] of marks) {
    const index = text.indexOf(suffix);
    if (index < 0) throw Error("Missing caption marker " + suffix);
    push(index + suffix.length, at);
  }
  push(text.length, cue.endMs);
  return lines;
}

// Only show rows whose terms are actually described by this recording.
// The third example is explained later in the uncut source (cues 38–40).
export function withdrawalRows(transcript: string) {
  const normalized = transcript.replace(/两|二/g, "2").replace(/五/g, "5");
  return ["225", "555", "567"].map(code => {
    const [pay, start, percent] = code;
    const evidence = code === "567"
      ? /567提取[^，。0-9]{0,20}，我以5年交、每年5万、总保费25万的情况下，从第6年开始，年年都可以提取7%/
      : new RegExp(code + "提领啊?，就是" + pay + "年交，从第" + start + "年开始，?每年(?:可以)?领取总保费的5%");
    if (!evidence.test(normalized)) throw Error("Missing withdrawal evidence for " + code);
    return [code, pay + "年", "第" + start + "年", percent + "%"];
  });
}

export function highlightCopy(srt: string) {
  const { sentences } = parseSubtitles(srt);
  const cues = sentences.flatMap(({ startMs, endMs, text }, i) => {
    const cut = cuts.find(c => startMs >= c.start && endMs <= c.end);
    if (!cut) return [];
    return phrases({ startMs: startMs - cut.offset, endMs: endMs - cut.offset, text }, breaks[i+1] ?? []);
  });
  if (cues.length !== 21 + Object.values(breaks).flat().length ||
    cues[0]?.startMs !== 260 || cues.at(-1)?.endMs !== 71670 ||
    cues.some((c, i) => i > 0 && c.startMs < cues[i-1]!.endMs)) throw Error("Unexpected source timeline");
  const evidence = sentences.slice(19, 22).concat(sentences.slice(37, 40)).map(s => s.text).join("");
  return { cues, rows: withdrawalRows(evidence) };
}

const timestamp = (ms: number) => new Date(ms).toISOString().slice(11, 23).replace(".", ",");
export function asSrt(cues: Cue[]) {
  return cues.map((c, i) => [i+1, timestamp(c.startMs) + " --> " + timestamp(c.endMs), c.text, ""].join("\n")).join("\n");
}
