import type { StoryboardShot, StoryboardSpec } from "@milkfish/schema";
import { formatScriptAnnotation } from "./asset-refs";
import { formatStyleDirective, type StyleElementId } from "./asset-styles";
import type { Lang } from "./i18n";
import { englishCaption, englishSample } from "./preview-samples";
import { matchScriptLineCandidates, supportsBoard } from "./script-line-matcher";
import { nextShotId } from "./storyboard";

export const scriptExample = {
  zh: [
    "你知道为什么很多人做短视频，播到第 3 秒就被划走了吗？",
    "其实道理没有你想的那么复杂，问题往往出在节奏上。",
    "我们对比了三套剪辑方案，完播率差距超过 40%。",
    "听起来很省事，但满屏糊花字其实藏着 3 个隐形坑。",
    "只要按这三步来拆解，普通口播也能有清晰的视觉层次。",
    "觉得有用记得点赞收藏，我们下期接着拆实操细节。",
  ].join("\n"),
  en: [
    "Have you ever wondered why viewers swipe away in the first 3 seconds?",
    "The reason is simpler than it looks, and it usually comes down to pacing.",
    "We compared three edit flows and saw a retention gap of over 40%.",
    "It looks effortless, yet flooding every line with captions hides 3 traps.",
    "Break your script down in three steps to keep the visual hierarchy clear.",
    "Save this checklist and subscribe for the next walkthrough.",
  ].join("\n"),
};

const sfx = {
  zh: { "impact-boom": "重击音", ding: "清脆音", whoosh: "划过音", pop: "弹出音" },
  en: { "impact-boom": "Impact", ding: "Ding", whoosh: "Whoosh", pop: "Pop" },
};

export const maxSentences = 12;

export function splitScriptSentences(input: string, maxLines = maxSentences) {
  const lines: string[] = [];
  // Keep punctuation with the speaker's words, including closing quotation marks.
  const boundaries = /[\r\n]+|[。！？；]+[”’」』]*|[.!?]+["'”’]*(?=\s|$)/gu;
  let start = 0;
  for (const match of input.matchAll(boundaries)) {
    const end = match.index + match[0].length;
    const line = input.slice(start, end).trim();
    if (/[\p{L}\p{N}\p{S}]/u.test(line)) lines.push(line);
    if (lines.length >= maxLines) return lines.slice(0, maxLines);
    start = end;
  }
  const tail = input.slice(start).trim();
  if (tail && lines.length < maxLines) lines.push(tail);
  return lines;
}

type Candidates = NonNullable<ReturnType<typeof matchScriptLineCandidates>>;
export interface ScriptBeat {
  index: number;
  text: string;
  mode: "matched" | "clean";
  candidates: Candidates;
  choice: number;
}

export function selectedAssets({ candidates, choice }: ScriptBeat) {
  const { effects, typography, stickers } = candidates;
  return [effects[choice % effects.length]!, typography[choice % typography.length]!,
    stickers[choice % stickers.length]!] as const;
}

export function planScriptAnnotations(input: string, lang: Lang,
  options?: Partial<Pick<StoryboardSpec, "aspectRatio" | "targetTool">> & { styleDna?: StyleElementId | "" }) {
  const lines = splitScriptSentences(input, maxSentences + 1);
  const plannedLines = lines.slice(0, maxSentences);
  const beats: ScriptBeat[] = [];
  const strict = lines.length > 1;
  const intentCounts = new Map<Candidates["intent"], number>();
  const lastEffectByIntent = new Map<Candidates["intent"], string>();
  const usedEffects = new Set<string>();
  const usedTypography = new Set<string>();
  const usedStickers = new Set<string>();
  const usedCombos = new Set<string>();

  for (let i = 0; i < plannedLines.length; i++) {
    const text = plannedLines[i]!;
    const isLast = strict && i === lines.length - 1;
    const candidates = matchScriptLineCandidates(text, lang, { ...options, strict, isLast })!;
    const previous = beats[beats.length - 1];
    const mode = (!strict || candidates.matchedByRule) && candidates.effects.length ? "matched" : "clean";
    const beat: ScriptBeat = { index: beats.length, text, candidates, mode, choice: 0 };
    if (mode === "matched") {
      const { intent } = candidates;
      const seen = intentCounts.get(intent) ?? 0;
      const avoidEffects = new Set<string>();
      if (previous?.mode === "matched") avoidEffects.add(selectedAssets(previous)[0].id);
      const lastForIntent = lastEffectByIntent.get(intent);
      if (lastForIntent) avoidEffects.add(lastForIntent);

      const span = Math.max(candidates.effects.length, candidates.typography.length, candidates.stickers.length);
      let bestChoice = seen;
      let bestScore = Infinity;
      for (let step = 0; step < span; step++) {
        const choice = seen + step;
        const [fx, ty, st] = selectedAssets({ ...beat, choice });
        const score =
          (usedEffects.has(fx.id) ? 16 : 0) +
          (avoidEffects.has(fx.id) ? 8 : 0) +
          (usedCombos.has(`${fx.id}|${ty.id}|${st.id}`) ? 4 : 0) +
          (usedTypography.has(ty.id) ? 1 : 0) +
          (usedStickers.has(st.id) ? 1 : 0);
        if (score < bestScore) {
          bestScore = score;
          bestChoice = choice;
          if (score === 0) break;
        }
      }
      beat.choice = bestChoice;
      const [fx, ty, st] = selectedAssets(beat);
      intentCounts.set(intent, seen + 1);
      lastEffectByIntent.set(intent, fx.id);
      usedEffects.add(fx.id);
      usedTypography.add(ty.id);
      usedStickers.add(st.id);
      usedCombos.add(`${fx.id}|${ty.id}|${st.id}`);
    }
    beats.push(beat);
  }
  return { beats, truncated: lines.length > maxSentences };
}

export function beatSfx(beat: ScriptBeat, lang: Lang) {
  return sfx[lang][selectedAssets(beat)[1].item.sfxHint];
}

export function formatAnnotatedScript(beats: ScriptBeat[], lang: Lang, styleDna?: StyleElementId | "") {
  const script = beats.map((beat, i) => {
    const tags = beat.mode === "clean"
      ? lang === "zh" ? "[留白 · 保持真人画面]" : "[Clean · Keep presenter frame]"
      : [...selectedAssets(beat).map(row => formatScriptAnnotation(row.domain, row.id,
        lang === "zh" ? row.nameZh : row.nameEn, lang)),
        "[" + (lang === "zh" ? "音效" : "SFX") + ": " + beatSfx(beat, lang) + "]"].join(" ");
    return (i + 1) + ". " + beat.text + "\n   " + tags;
  }).join("\n");
  return styleDna ? formatStyleDirective(styleDna, lang) + "\n" + script : script;
}

// Return the full next timeline so a single setBoard call records one undo step.
export function buildShotsFromAnnotations(beats: ScriptBeat[], board: StoryboardSpec, lang: Lang,
  mode: "append" | "replace" = "append") {
  const shots: StoryboardShot[] = mode === "append" ? [...board.shots] : [];
  let startMs = shots.reduce((end, shot) => Math.max(end, shot.endMs), 0);
  for (const beat of beats) {
    if (beat.mode === "clean") continue;
    const [motion, typography, sticker] = selectedAssets(beat);
    if (!supportsBoard(motion, board)) throw Error("Incompatible script effect");
    const spec = motion.item;
    const endMs = startMs + spec.timing.defaultDurationMs;
    shots.push({
      shotId: nextShotId(shots), startMs, endMs, effectId: spec.id,
      params: lang === "en" ? englishSample(spec.defaultParams) : spec.defaultParams,
      overlay: {
        typographyId: typography.id, stickerId: sticker.id,
        ...(lang === "en" ? { text: englishCaption(typography.item) } : {}),
      },
      sfxHint: typography.item.sfxHint, notes: beat.text,
    });
    startMs = endMs;
  }
  return shots;
}
