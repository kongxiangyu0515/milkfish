import {
  auditV5FinancialFacts,
  buildV6RhythmScore,
  directStoryboard,
  parseSubtitles,
  v6Calm,
  v6NumericFacts,
  verifyNumbers,
  V6_MASTERS,
  type DirectorShot,
  type V6Layout,
  type TimedSentence,
} from '@milkfish/director'
import { risk, splitsDenial } from './facts'

export type StylePack = V6Layout['master'] | 'auto'
export type Template = 'hook' | 'evidence' | 'paper' | 'comparison' | 'clean'
export const calm = (text: string) => v6Calm(text) || risk(text)
const frameAt = (ms: number) => Math.ceil((ms * 30) / 1000)
const chars = (s: string) => Array.from(s).length

// Paginate in source coordinates. A numeric range, signed amount or denial
// must never be cut into two separately timed claims.
export function captionPages(sentence: TimedSentence) {
  const { text, startMs, endMs } = sentence
  const facts = v6NumericFacts(text)
  const quiet = calm(text)
  const pieces: string[] = []
  let tail = text
  while (chars(tail) > (quiet ? 34 : 22)) {
    const offset = text.length - tail.length
    const candidates = Array.from(tail)
      .slice(0, Math.min(chars(tail) - 5, quiet ? 32 : 21))
      .map((_, i) =>
        Array.from(tail)
          .slice(0, i + 1)
          .join(''),
      )
      .filter(
        (s) => !facts.some((f) => f.index < offset + s.length && f.index + f.text.length > offset + s.length),
      )
    const clauses = candidates.filter((s) => /[，。；！？,;!?、]$/.test(s))
    // For an ASR cue without punctuation prefer whitespace. In cautions,
    // keep a denial and a nearby guarantee in the same page even when
    // separated by a pause or intervening modifiers.
    const safe = candidates.filter((prefix) => !quiet || !splitsDenial(prefix, tail.slice(prefix.length)))
    const cut = quiet
      ? (safe.filter((s) => clauses.includes(s)).at(-1) ??
        safe.filter((s) => /\s$/.test(s)).at(-1) ??
        safe.at(-1))
      : (clauses.filter((s) => chars(s) >= 5).at(-1) ??
        candidates.filter((s) => /\s$/.test(s) && chars(s) >= 10).at(-1) ??
        candidates.at(-1))
    if (!cut) {
      // Keep long unpunctuated cautions together when possible. Refuse to
      // publish if a single protected phrase exceeds the readable safe area.
      if (chars(tail) <= 36) break
      throw Error('Subtitle needs a clause boundary before character 33')
    }
    pieces.push(cut)
    tail = tail.slice(cut.length)
  }
  if (tail) pieces.push(tail)
  let index = 0
  const at = (i: number) => startMs + Math.round((i * (endMs - startMs)) / text.length)
  return pieces.map((part) => {
    const start = at(index)
    index += part.length
    const highlight = quiet ? '' : (v6NumericFacts(part).find((f) => chars(f.text) > 1)?.text ?? '')
    if (highlight) verifyNumbers(text, highlight)
    return { startMs: start, endMs: at(index), text: part, quiet, highlight }
  })
}

type Row = [string, string]
function dataRows(shot: DirectorShot, sources: string[]): Row[] {
  const data = shot.params.metrics ?? shot.params.plans
  const rows: Row[] = []
  if (Array.isArray(data))
    for (const row of data) {
      if (typeof row !== 'string') continue
      const [label, ...values] = row.split('=')
      const value = values.filter((v) => v && v !== '—').join(' · ')
      if (!label || !value || chars(label) > 10 || chars(value) > 12) continue
      // The director supplies neutral schema headings. Recheck every quantity,
      // including recalled summary rows, against earlier non-caution cues.
      if (calm(row) || /保[证證]|承[诺諾]/.test(row)) continue
      const facts = v6NumericFacts(row)
      if (
        facts.some((f) => !sources.some((s) => !calm(s) && v6NumericFacts(s).some((v) => v.text === f.text)))
      )
        continue
      if (!facts.length && !shot.text.includes(value)) continue
      rows.push([label, value])
    }
  return rows.slice(0, 3)
}

export async function compileFullPlan(srt: string, durationMs: number, stylePack: StylePack = 'auto') {
  if (stylePack !== 'auto' && !V6_MASTERS.includes(stylePack)) throw Error('Unknown style pack')
  const transcript = parseSubtitles(srt)
  if (!Number.isSafeInteger(durationMs) || durationMs < 34 || transcript.durationMs > durationMs)
    throw Error('Invalid duration')
  const finance = /保[单單險险費费]|提[领領]|收益|利率|回[报報]|[现現]金|投[资資]|分[红紅]|[美港]元/.test(
    transcript.source,
  )
  const domainPack = finance
    ? 'finance-insurance'
    : /AI|模型|提示[词詞]/i.test(transcript.source)
      ? 'ai-creator'
      : 'general-knowledge'
  const board = await directStoryboard({ ...transcript, durationMs }, { domainPack })
  auditV5FinancialFacts(board)
  const rhythm = buildV6RhythmScore(board)
  const frames = frameAt(durationMs)
  const occupied = rhythm.shots.reduce((n, s) => n + frameAt(s.demoteAtMs) - frameAt(s.startMs), 0)
  const scale = Math.min(1, Math.floor(frames * 0.65) / Math.max(1, occupied))
  const captions = transcript.sentences.flatMap(captionPages)
  let last: Template | undefined
  const shots = rhythm.shots.map((s) => {
    const shot = board.shots.find((v) => 'beat-' + v.beatId === s.shotId)!
    const directive = board.v5Plan!.shotDirectives[s.shotId]
    const first = Math.min(frames - 1, frameAt(s.startMs))
    const quiet = s.isRiskOrNegative || calm(s.text)
    const caution = captions.find((c) => c.quiet && c.endMs > s.startMs && c.startMs < s.demoteAtMs)
    let end = Math.min(
      first + Math.floor((frameAt(s.demoteAtMs) - first) * scale),
      frameAt(caution?.startMs ?? durationMs),
    )
    const summary = shot.effectId === 'withdrawal-summary-table'
    const sources = summary
      ? transcript.sentences.filter((c) => c.endMs <= s.startMs).map((c) => c.text)
      : [s.text]
    const rows = quiet ? [] : dataRows(shot, sources)
    const anchor = quiet ? s.text : s.beatAnchorText
    verifyNumbers(s.text, anchor, 'anchor', quiet)
    const title =
      typeof shot.params.heading === 'string' &&
      chars(shot.params.heading) <= 12 &&
      !v6NumericFacts(shot.params.heading).length &&
      !calm(shot.params.heading)
        ? shot.params.heading
        : '口播要点'
    const headline =
      typeof shot.params.headline === 'string' && s.text.includes(shot.params.headline)
        ? shot.params.headline
        : anchor
    if (!quiet) verifyNumbers(s.text, headline)
    let template: Template = 'clean'
    if (!quiet && end - first >= 27 && s.cardType !== 'none') {
      if (
        (s.cardType === 'comparison' || last === 'paper') &&
        rows.length === 2 &&
        rows.every(([a, b]) => chars(a) <= 7 && chars(b) <= 7)
      )
        template = 'comparison'
      else if ((s.cardType === 'diagram' || s.cardType === 'metric') && rows.length) template = 'paper'
      else if ((!last || s.cardType === 'keyword' || last === 'evidence') && chars(headline) <= 10)
        template = 'hook'
      else if (chars(anchor) <= 14) template = 'evidence'
      else if (rows.length) template = 'paper'
    }
    if (template === 'clean') end = first
    else last = template
    const master = stylePack === 'auto' ? s.master : stylePack
    return {
      ...s,
      beatAnchorText: anchor,
      first,
      end,
      template,
      master,
      rows,
      headline,
      title,
      quiet,
      allowStamp: !!directive?.allowStamp && !quiet,
    }
  })
  const cleanFrames = frames - shots.reduce((n, s) => n + s.end - s.first, 0)
  const cleanRatio = cleanFrames / frames
  if (cleanRatio < 0.35) throw Error('Clean frame budget exceeded')
  const events = shots.flatMap((s) => s.foleyCues.filter((e) => frameAt(e.atMs) < s.end))
  return {
    frames,
    durationMs,
    domainPack,
    stylePack,
    cleanRatio,
    cleanFrames,
    shots,
    captions,
    events,
    footer: board.v5Plan!.defaultComplianceText || '口播摘录 · 以原文为准',
    rhythm,
    v5Plan: board.v5Plan!,
  }
}
export type FullPlan = Awaited<ReturnType<typeof compileFullPlan>>
export type Scene = FullPlan['shots'][number]
export function atFrame(plan: FullPlan, frame: number) {
  const t = (frame * 1000) / 30
  const shot = plan.shots.find((s) => s.first <= frame && frame < s.end)
  // A cue can begin between the last sample timestamp and the media end.
  // Preserve it on the final frame without displacing an active subtitle.
  const caption =
    plan.captions.find((c) => c.startMs <= t && t < c.endMs) ??
    (frame === plan.frames - 1 ? plan.captions.find((c) => c.startMs > t) : undefined)
  return { t, shot, caption, footer: plan.footer, durationMs: plan.durationMs }
}
