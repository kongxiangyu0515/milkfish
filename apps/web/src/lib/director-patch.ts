import { getEffectModule } from "@milkfish/catalog";
import { REGISTRY } from "@milkfish/catalog/registry";
import {
  applyStoryboardDraftPatch,
  diffStoryboards,
  type DirectorShot,
  type DirectorStoryboard,
  type Intent,
  type Layout,
  type Sfx,
  type StoryboardPatchOp,
} from "@milkfish/director";
import { BodyError, maxDurationMs } from "./local-api";

export type QuickPatchAction =
  | "lock"
  | "unlock"
  | "slower"
  | "faster"
  | "swap_effect"
  | "emphasize_warning"
  | "light_skin"
  | "dark_skin"
  | "delete";

export interface PatchInterpretation {
  ops: StoryboardPatchOp[];
  nextPaletteId?: string;
  description: string;
}

const STRUCTURAL_NUMERIC_KEYS = new Set([
  "markerSkew",
  "decimals",
  "startValue",
  "columns",
  "rows",
  "maxItems",
  "progress",
  "angle",
]);

/**
 * Exact boundary-aware signed numeric+unit token matcher.
 * Preserves leading sign (+/-/−) when not immediately preceded by a digit or %,
 * and captures the complete unit so "-6.49%" never matches "6.49%" or "49%".
 * Input text is normalized by normalizeNumericText() before matching.
 */
const NUMBER_TOKEN_RE =
  /(?:(?<![0-9%％])[+\-−])?\d+(?:\.\d+)?(?:\s*(?:%|％|‰|万|亿|倍|年|个月|月|天|小时|元|美元|美金|港元|港币|人民币|ms|s|GB|MB|tokens?\/s))?/gi;

/**
 * Fold full-width / compatibility numeric characters into their ASCII equivalents so
 * extraction and fact verification treat "９９％", "－６．４９％" and "−6.49%" the same
 * as their ASCII forms. NFKC covers full-width digits (０-９), full-width percent
 * (％ → %), full-width signs (＋ → +, － → -, ． → .) and full-width unit letters
 * (Ｓ → S); Unicode minus (−) and heavy minus (➖) are mapped explicitly because NFKC
 * leaves them untouched.
 */
export function normalizeNumericText(text: string): string {
  return text.normalize("NFKC").replace(/[−➖]/g, "-");
}

const UNRECOGNIZED_NUMERIC_CHAR_RE = /[\p{Nd}\p{Nl}\p{No}]/u;

/**
 * Collect numeric code points that survive normalization but cannot be tokenized
 * (e.g. Arabic-Indic digits or rare numeric symbols). Verification treats these
 * conservatively instead of silently ignoring a numeric representation it cannot compare.
 */
function findUnrecognizedNumericChars(normalizedText: string): string[] {
  const found = new Set<string>();
  for (const ch of normalizedText) {
    if (ch.codePointAt(0)! <= 0x7f) continue;
    if (UNRECOGNIZED_NUMERIC_CHAR_RE.test(ch)) found.add(ch);
  }
  return [...found];
}

function scanNumericText(text: string): { tokens: string[]; unrecognized: string[] } {
  const normalized = normalizeNumericText(text);
  const tokens = [...normalized.matchAll(NUMBER_TOKEN_RE)].map((m) =>
    m[0].replace(/\s+/g, "").toLowerCase(),
  );
  return { tokens, unrecognized: findUnrecognizedNumericChars(normalized) };
}

export function extractNumericTokens(text: string): string[] {
  return scanNumericText(text).tokens;
}

export function collectParamStrings(value: unknown, parentKey = ""): string[] {
  if (value === null || value === undefined) return [];
  if (typeof value === "string") return [value];
  if (typeof value === "number") {
    if (STRUCTURAL_NUMERIC_KEYS.has(parentKey)) return [];
    return [String(value)];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item) => collectParamStrings(item, parentKey));
  }
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) => {
      // Skip only structural numeric scalars (e.g. markerSkew: -8, decimals: 2);
      // content arrays/strings that happen to share a structural key name
      // (e.g. analogy-columns' `columns`, spec-row-duel's `rows`) are still verified.
      if (STRUCTURAL_NUMERIC_KEYS.has(k) && typeof v === "number") return [];
      return collectParamStrings(v, k);
    });
  }
  return [];
}

/**
 * Strict exact-token fact guard: every signed numeric+unit token in candidateParams
 * must exist verbatim (exact sign, digits, and unit — no substring or unit-stripped matching)
 * in the authoritative sourceScript (or explicitly allowed baseline tokens).
 */
export function assertNoFabricatedNumbers(
  sourceScript: string,
  candidateParams: Record<string, unknown>,
  priorParams: Record<string, unknown> = {},
) {
  const allowedSourceTokens = new Set(extractNumericTokens(sourceScript));
  const priorTexts = collectParamStrings(priorParams);
  const priorTokens = new Set(extractNumericTokens(priorTexts.join(" ")));
  const knownUnrecognized = new Set<string>([
    ...findUnrecognizedNumericChars(normalizeNumericText(sourceScript)),
    ...priorTexts.flatMap((text) => findUnrecognizedNumericChars(normalizeNumericText(text))),
  ]);

  for (const text of collectParamStrings(candidateParams)) {
    const { tokens, unrecognized } = scanNumericText(text);
    for (const ch of unrecognized) {
      if (knownUnrecognized.has(ch)) continue;
      throw new BodyError(
        `为保障数据真实性，局部微调包含无法识别且原稿中不存在的数字表示「${ch}」`,
        422,
      );
    }
    for (const token of tokens) {
      if (allowedSourceTokens.has(token) || priorTokens.has(token)) continue;
      throw new BodyError(
        `为保障数据真实性，局部微调不能新增或改写原稿中不存在的数字「${token}」`,
        422,
      );
    }
  }
}

/**
 * Check whether a shot's current visible params strictly satisfy source-only fact verification
 * (every token in params matches sourceScript, and every numeric entity from shot.entities is preserved).
 */
export function isShotFactVerified(sourceScript: string, shot: DirectorShot): boolean {
  const allowedSourceTokens = new Set(extractNumericTokens(sourceScript));
  const renderedTexts = collectParamStrings(shot.params);
  const renderedTokens = new Set<string>();
  for (const text of renderedTexts) {
    const { tokens, unrecognized } = scanNumericText(text);
    // Conservative: any numeric representation we could not normalize/tokenize
    // (e.g. non-ASCII decimal digits) makes the shot unverifiable.
    if (unrecognized.length > 0) return false;
    for (const token of tokens) {
      if (!allowedSourceTokens.has(token)) return false;
      renderedTokens.add(token);
    }
  }
  const requiredTokens = extractNumericTokens(shot.entities.map((e) => e.raw).join(" "));
  for (const req of requiredTokens) {
    if (!renderedTokens.has(req)) return false;
  }
  return true;
}

/**
 * Enforce that every signed numeric entity on the shot remains intact as an exact token
 * in the final visible params (applies to BOTH update_params and replace_effect),
 * and that metric key=value rows never split a sign onto the label side.
 */
export function assertEntitiesPreserved(shot: DirectorShot, nextParams: Record<string, unknown>) {
  const requiredTokens = extractNumericTokens(shot.entities.map((e) => e.raw).join(" "));
  if (!requiredTokens.length) return;

  const renderedTexts = collectParamStrings(nextParams);
  const renderedTokens = new Set(renderedTexts.flatMap((t) => extractNumericTokens(t)));
  const missing = requiredTokens.filter((token) => !renderedTokens.has(token));
  if (missing.length > 0) {
    throw new BodyError(
      `当前镜头包含原稿核验数据（${missing.join("、")}），微调操作不能删改或丢失关键数字与符号`,
      422,
    );
  }

  // Row-level check for key=value metric tables: reject any row that puts a stray sign before "="
  if (Array.isArray(nextParams.metrics)) {
    for (const row of nextParams.metrics) {
      if (typeof row !== "string") continue;
      const eqIdx = row.indexOf("=");
      if (eqIdx > 0) {
        const labelPart = normalizeNumericText(row.slice(0, eqIdx).trim());
        if (/[+\-−]$/.test(labelPart)) {
          throw new BodyError("汇总表行格式异常：正负号不能拆分到标签列", 422);
        }
      }
    }
  }
}

function validateParams(effectId: string, candidate: Record<string, unknown>): Record<string, unknown> {
  const mod = getEffectModule(effectId);
  const entry = REGISTRY.effects.find((e) => e.spec.id === effectId);
  if (!mod || !entry) return candidate;
  const merged = { ...entry.spec.defaultParams, ...candidate };
  const parsed = mod.paramsSchema.safeParse(merged);
  if (parsed.success) return parsed.data as Record<string, unknown>;
  return { ...entry.spec.defaultParams };
}

function trimShort(text: string, max = 22): string {
  const clean = text.replace(/[。！？!?；;]+$/g, "").trim();
  return clean.length <= max ? clean : clean.slice(0, max - 1) + "…";
}

function cleanMetricLabel(raw: string, fallback: string): string {
  const stripped = raw
    .replace(/[，。！？：:；;、]+/g, " ")
    .replace(/(?:为|是|在|约|达|=|\s)+$/g, "")
    .replace(/[+\-−]+$/g, "")
    .trim();
  return stripped.length >= 2 ? trimShort(stripped, 10) : fallback;
}

/**
 * Build key=value summary table rows strictly from verified signed entities and verbatim clauses.
 * Never strips or splits leading +/- signs, and never fabricates synthetic row numbers or durations.
 */
function buildMetricsFromBoard(board: DirectorStoryboard, target: DirectorShot): string[] {
  const rows: string[] = [];
  const seenValues = new Set<string>();

  const pushRow = (label: string, value: string) => {
    const cleanVal = value.trim();
    const cleanLbl = cleanMetricLabel(label, "核心数据");
    if (!cleanVal || seenValues.has(cleanVal)) return;
    seenValues.add(cleanVal);
    rows.push(`${cleanLbl}=${cleanVal}`);
  };

  // 1. Primary source: signed entities from target shot first, then sibling shots (never splitting raw!)
  const entityShots = [target, ...board.shots.filter((s) => s.beatId !== target.beatId)];
  for (const s of entityShots) {
    const clauses = s.text
      .split(/[，,；;。！？]/)
      .map((c) => c.trim())
      .filter(Boolean);
    for (const entity of s.entities) {
      if (rows.length >= 4) break;
      if (!/\d/.test(entity.raw)) continue;
      const hostClause = clauses.find((c) => c.includes(entity.raw)) ?? s.text;
      const beforeEntity = hostClause.slice(0, hostClause.indexOf(entity.raw));
      const label = cleanMetricLabel(beforeEntity, "原稿数据");
      pushRow(label, entity.raw);
    }
    if (rows.length >= 4) break;
  }

  // 2. Secondary source: signed clause pairs from target text (preserving sign inside value group)
  if (rows.length < 2) {
    const clauses = target.text
      .split(/[：:、，,；;。！？]/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    for (const clause of clauses) {
      if (rows.length >= 4) break;
      const m =
        /^(.{2,10}?)(?:\s*(?:为|是|在|约|达|=)\s*|\s+)([+\-−]?(?:第)?\d+(?:\.\d+)?(?:%|％|万|亿|年|倍|元|小时|天)?)$/.exec(
          clause,
        );
      if (m) {
        pushRow(m[1]!, m[2]!);
      }
    }
  }

  // 3. Fill remaining row(s) with verbatim non-numeric clause text (zero synthetic digits!)
  if (rows.length < 2) {
    const nonNumericClauses = target.text
      .split(/[，,；;。！？]/)
      .map((c) => c.trim())
      .filter((c) => c.length >= 2 && !/\d/.test(c));
    const fallbackLabels = ["核心提示", "重点说明", "补充要点"];
    for (const clause of nonNumericClauses) {
      if (rows.length >= 2) break;
      const lbl = fallbackLabels[rows.length] ?? "重点说明";
      rows.push(`${lbl}=${trimShort(clause, 14)}`);
    }
  }

  if (rows.length < 2) {
    rows.push(`核对提醒=以原稿条款为准`);
  }
  return rows.slice(0, 4);
}

function buildSafeEffectReplacement(
  board: DirectorStoryboard,
  shot: DirectorShot,
  effectId: string,
  emphasizeWarning = false,
): { effectId: string; intent: Intent; params: Record<string, unknown>; layoutMode?: Layout; sfxHint?: Sfx } {
  const label = emphasizeWarning ? "风险警示" : "核心要点";
  switch (effectId) {
    case "insurance-metrics": {
      const metrics = buildMetricsFromBoard(board, shot);
      return {
        effectId: "insurance-metrics",
        intent: "summary",
        layoutMode: "full-card",
        sfxHint: "ding",
        params: validateParams("insurance-metrics", {
          heading: emphasizeWarning ? "关键风险与节点汇总" : "核心节点汇总表",
          metrics,
        }),
      };
    }
    case "quote-spotlight-card":
      return {
        effectId: "quote-spotlight-card",
        intent: "quote",
        layoutMode: "pip-bl",
        sfxHint: "pop",
        params: validateParams("quote-spotlight-card", {
          quote: shot.text,
          author: emphasizeWarning ? "重点提醒" : "口播原文",
          sourceLabel: label,
          accentBar: true,
        }),
      };
    case "hook-title-card":
      return {
        effectId: "hook-title-card",
        intent: "impact",
        layoutMode: "overlay",
        sfxHint: "impact-boom",
        params: validateParams("hook-title-card", {
          kicker: emphasizeWarning ? "⚠ 重点警示" : "核心观点",
          headline: shot.text,
          subheadline: emphasizeWarning ? "请务必核对条款与数据细节" : "",
          align: "center",
          showGuides: false,
        }),
      };
    case "host-evidence-dock":
      return {
        effectId: "host-evidence-dock",
        intent: "evidence",
        layoutMode: "overlay",
        sfxHint: "whoosh",
        params: validateParams("host-evidence-dock", {
          side: "right",
          evidenceLabel: shot.text,
        }),
      };
    case "step-flow-cards": {
      const rawSteps = shot.text
        .split(/[，、；。！？]|,(?!\d)/u)
        .map((s) => s.trim())
        .filter(Boolean);
      const steps = rawSteps.length >= 2 ? rawSteps.slice(0, 4) : [shot.text, "核对要点"];
      return {
        effectId: "step-flow-cards",
        intent: "list",
        layoutMode: "full-card",
        sfxHint: "whoosh",
        params: validateParams("step-flow-cards", {
          heading: emphasizeWarning ? "避坑核查步骤" : "要点拆解步骤",
          steps,
          highlightActiveStep: true,
        }),
      };
    }
    case "keyword-callout":
    default:
      return {
        effectId: "keyword-callout",
        intent: emphasizeWarning ? "impact" : "explain",
        layoutMode: shot.layoutMode === "full-card" ? "overlay" : shot.layoutMode,
        sfxHint: emphasizeWarning ? "impact-boom" : "pop",
        params: validateParams("keyword-callout", {
          leadText: emphasizeWarning ? "⚠ 风险警示" : "核心要点",
          keyword: shot.text,
          annotation: emphasizeWarning ? "注意核对原稿条款" : "口播原文",
          badgeText: emphasizeWarning ? "警示" : "重点",
          markerSkew: -8,
        }),
      };
  }
}

const SWAP_ROTATION = [
  "keyword-callout",
  "quote-spotlight-card",
  "host-evidence-dock",
  "hook-title-card",
  "insurance-metrics",
  "step-flow-cards",
] as const;

const EFFECT_NAMES_ZH: Record<string, string> = {
  "keyword-callout": "重点词高亮卡",
  "quote-spotlight-card": "金句聚光卡",
  "host-evidence-dock": "口播证据停靠栏",
  "hook-title-card": "大标题冲击卡",
  "insurance-metrics": "关键节点汇总表",
  "step-flow-cards": "步骤流程卡片",
};

function buildTimingOps(board: DirectorStoryboard, targetIdx: number, deltaMs: number): StoryboardPatchOp[] {
  const target = board.shots[targetIdx]!;
  const currentDuration = target.endMs - target.startMs;
  const minMs = 1200;
  const maxMs = 20_000;
  const desiredDuration = Math.max(minMs, Math.min(maxMs, currentDuration + deltaMs));
  const actualDelta = desiredDuration - currentDuration;
  if (actualDelta === 0) {
    throw new BodyError(deltaMs > 0 ? "当前镜头已达到建议最长时长" : "当前镜头已达到最短可读时长，无法再缩短", 400);
  }

  const nextEnd = target.endMs + actualDelta;
  const ops: StoryboardPatchOp[] = [];

  if (actualDelta > 0) {
    const nextShot = board.shots[targetIdx + 1];
    let tailEnd = nextEnd;
    if (nextShot && nextEnd > nextShot.startMs) {
      const shift = nextEnd - nextShot.startMs;
      for (let i = targetIdx + 1; i < board.shots.length; i++) {
        if (board.shots[i]!.locked) {
          throw new BodyError("后续存在已锁定镜头，请先解锁或缩短其他镜头再延长当前镜头", 409);
        }
      }
      tailEnd = (board.shots.at(-1)?.endMs ?? nextEnd) + shift;
      if (tailEnd > maxDurationMs) {
        throw new BodyError("延长后总时长将超过 8 分钟上限，请先缩短其他镜头", 400);
      }
      for (let i = board.shots.length - 1; i >= targetIdx + 1; i--) {
        const s = board.shots[i]!;
        ops.push({ op: "adjust_timing", beatId: s.beatId, startMs: s.startMs + shift, endMs: s.endMs + shift });
      }
    } else if (tailEnd > maxDurationMs) {
      throw new BodyError("延长后总时长将超过 8 分钟上限，请先缩短其他镜头", 400);
    }
    ops.push({ op: "adjust_timing", beatId: target.beatId, endMs: nextEnd });
  } else {
    ops.push({ op: "adjust_timing", beatId: target.beatId, endMs: nextEnd });
  }
  return ops;
}

function parseSecondsDelta(text: string, fallbackMs: number): number {
  const m = /(\d+(?:\.\d+)?)\s*(?:秒|s)/i.exec(text);
  if (!m) return fallbackMs;
  const ms = Math.round(Number(m[1]) * 1000);
  return Math.max(200, Math.min(5000, ms));
}

function pickPaletteForMode(mode: "light" | "dark", domainPack: string, currentPaletteId: string): string {
  if (mode === "light") {
    return currentPaletteId === "wireframe-neutral" ? "matcha-editorial" : "wireframe-neutral";
  }
  if (domainPack === "ai-creator") {
    return currentPaletteId === "cyber-graphite" ? "noir-amber" : "cyber-graphite";
  }
  return currentPaletteId === "noir-amber" ? "cyber-graphite" : "noir-amber";
}

/**
 * Deterministic 100%-offline natural-language & quick-action interpreter.
 * Maps plain Chinese creator instructions into validated @milkfish/director StoryboardPatchOp arrays.
 */
export function interpretShotInstruction(
  board: DirectorStoryboard,
  beatId: string,
  options: { instruction?: string; quickAction?: QuickPatchAction; currentPaletteId: string },
): PatchInterpretation {
  const idx = board.shots.findIndex((s) => s.beatId === beatId);
  if (idx < 0) throw new BodyError("未找到目标镜头，请重新选择分镜卡片", 404);
  const shot = board.shots[idx]!;
  const text = (options.instruction ?? "").trim();
  const action = options.quickAction;

  // 1. Skin switching (board-level, safe even if shot is locked)
  if (action === "light_skin" || /浅色|亮色|白底|瓷白|明亮/.test(text)) {
    const nextPaletteId = pickPaletteForMode("light", board.domainPack, options.currentPaletteId);
    const label = nextPaletteId === "wireframe-neutral" ? "瓷白蓝" : "杂志暖金";
    return { ops: [], nextPaletteId, description: `已切换为浅色皮肤「${label}」，其余分镜保持不变` };
  }
  if (action === "dark_skin" || /深色|暗色|黑金|暗底|深灰/.test(text)) {
    const nextPaletteId = pickPaletteForMode("dark", board.domainPack, options.currentPaletteId);
    const label = nextPaletteId === "noir-amber" ? "金融黑金" : "AI 极客深灰";
    return { ops: [], nextPaletteId, description: `已切换为深色皮肤「${label}」，其余分镜保持不变` };
  }

  // 2. Lock / unlock
  if (action === "unlock" || /解锁|取消锁|放开/.test(text)) {
    return {
      ops: [{ op: "unlock_shot", beatId }],
      description: "已解锁当前镜头，现在可以继续微调",
    };
  }
  if (action === "lock" || /锁定|别改|不要改|固定这镜|锁住/.test(text)) {
    return {
      ops: [{ op: "lock_shot", beatId }],
      description: "已锁定当前镜头，后续重排或微调不会覆盖它",
    };
  }

  if (shot.locked) {
    throw new BodyError("当前镜头已锁定，请先点击「解锁」后再微调", 409);
  }

  // 3. Delete shot
  if (action === "delete" || /删掉|删除这镜|去掉这镜|不要这镜/.test(text)) {
    if (board.shots.length <= 1) {
      throw new BodyError("至少需要保留 1 个分镜，无法删除最后一个镜头", 400);
    }
    return {
      ops: [{ op: "delete_shot", beatId }],
      description: "已删除当前镜头，其余镜头保持不变",
    };
  }

  // 4. Timing adjustments (slower / faster)
  if (action === "slower" || /太快|慢一点|放慢|延长|拉长|多停|留久/.test(text)) {
    const delta = action === "slower" ? 500 : parseSecondsDelta(text, 500);
    const ops = buildTimingOps(board, idx, delta);
    const prevSec = ((shot.endMs - shot.startMs) / 1000).toFixed(1);
    const nextSec = ((shot.endMs - shot.startMs + delta) / 1000).toFixed(1);
    return {
      ops,
      description: `已放慢 ${(delta / 1000).toFixed(1)} 秒（${prevSec}s → ${nextSec}s），其余未改镜头保持不变`,
    };
  }
  if (action === "faster" || /太慢|快一点|加快|缩短|紧凑|短一点/.test(text)) {
    const delta = action === "faster" ? 500 : parseSecondsDelta(text, 500);
    const ops = buildTimingOps(board, idx, -delta);
    const prevSec = ((shot.endMs - shot.startMs) / 1000).toFixed(1);
    const nextSec = Math.max(1.2, (shot.endMs - shot.startMs - delta) / 1000).toFixed(1);
    return {
      ops,
      description: `已加快节奏（${prevSec}s → ${nextSec}s），其余镜头保持不变`,
    };
  }

  // 5. Emphasize warning / risk
  if (action === "emphasize_warning" || /警示|警告|风险|避坑|强调|醒目|加重/.test(text)) {
    const replacement = buildSafeEffectReplacement(board, shot, "keyword-callout", true);
    const ops: StoryboardPatchOp[] = [
      {
        op: "replace_effect",
        beatId,
        effectId: replacement.effectId,
        intent: replacement.intent,
        params: replacement.params,
        reason: "加强风险警示提示",
      },
      { op: "set_sfx", beatId, sfxHint: "impact-boom" },
    ];
    return {
      ops,
      description: "已加强当前镜头警示样式并配重击音效，原稿数字 100% 保留",
    };
  }

  // 6. Specific effect requests (summary table, quote, steps, title, dock, swap)
  if (/汇总表|总览表|表格|汇总|节点表/.test(text)) {
    const replacement = buildSafeEffectReplacement(board, shot, "insurance-metrics");
    const ops: StoryboardPatchOp[] = [
      {
        op: "replace_effect",
        beatId,
        effectId: replacement.effectId,
        intent: replacement.intent,
        params: replacement.params,
        reason: "切换为关键节点汇总表",
      },
      ...(replacement.layoutMode ? [{ op: "set_layout" as const, beatId, layoutMode: replacement.layoutMode }] : []),
    ];
    return {
      ops,
      description: "已将当前镜头切换为「关键节点汇总表」，原稿事实完整保留",
    };
  }
  if (/金句|引用|语录/.test(text)) {
    const replacement = buildSafeEffectReplacement(board, shot, "quote-spotlight-card");
    return {
      ops: [
        {
          op: "replace_effect",
          beatId,
          effectId: replacement.effectId,
          intent: replacement.intent,
          params: replacement.params,
          reason: "切换为金句聚光卡",
        },
        { op: "set_layout", beatId, layoutMode: "pip-bl" },
      ],
      description: "已切换为「金句聚光卡」",
    };
  }
  if (/步骤|流程|拆解卡|清单/.test(text)) {
    const replacement = buildSafeEffectReplacement(board, shot, "step-flow-cards");
    return {
      ops: [
        {
          op: "replace_effect",
          beatId,
          effectId: replacement.effectId,
          intent: replacement.intent,
          params: replacement.params,
          reason: "切换为步骤流程卡片",
        },
        { op: "set_layout", beatId, layoutMode: "full-card" },
      ],
      description: "已切换为「步骤流程卡片」",
    };
  }
  if (/大标题|开场卡|冲击标题/.test(text)) {
    const replacement = buildSafeEffectReplacement(board, shot, "hook-title-card");
    return {
      ops: [
        {
          op: "replace_effect",
          beatId,
          effectId: replacement.effectId,
          intent: replacement.intent,
          params: replacement.params,
          reason: "切换为大标题冲击卡",
        },
        { op: "set_sfx", beatId, sfxHint: "impact-boom" },
      ],
      description: "已切换为「大标题冲击卡」",
    };
  }
  if (action === "swap_effect" || /换一个|换动效|换样式|换个效果|换模板/.test(text)) {
    const currentPos = SWAP_ROTATION.indexOf(shot.effectId as (typeof SWAP_ROTATION)[number]);
    const nextEffectId = SWAP_ROTATION[(currentPos + 1) % SWAP_ROTATION.length]!;
    const replacement = buildSafeEffectReplacement(board, shot, nextEffectId);
    const ops: StoryboardPatchOp[] = [
      {
        op: "replace_effect",
        beatId,
        effectId: replacement.effectId,
        intent: replacement.intent,
        params: replacement.params,
        reason: "切换为另一套动效",
      },
      ...(replacement.layoutMode ? [{ op: "set_layout" as const, beatId, layoutMode: replacement.layoutMode }] : []),
    ];
    return {
      ops,
      description: `已切换为「${EFFECT_NAMES_ZH[nextEffectId] ?? nextEffectId}」，原稿数字完整保留`,
    };
  }

  // 7. Layout adjustments (including creator colloquial phrases)
  if (/分屏|左右/.test(text)) {
    return { ops: [{ op: "set_layout", beatId, layoutMode: "split" }], description: "已改为「左右分屏」布局" };
  }
  if (/左下/.test(text)) {
    return { ops: [{ op: "set_layout", beatId, layoutMode: "pip-bl" }], description: "已改为「人物左下小窗」布局" };
  }
  if (/右下|小窗|画中画|不要挡脸|别挡脸|不挡脸/.test(text)) {
    return { ops: [{ op: "set_layout", beatId, layoutMode: "pip-br" }], description: "已改为「人物右下小窗」布局，避免遮挡主体" };
  }
  if (/全屏|数据页/.test(text)) {
    return { ops: [{ op: "set_layout", beatId, layoutMode: "full-card" }], description: "已改为「全屏数据页」布局" };
  }
  if (/叠层|透明|叠加|留真人|只看真人/.test(text)) {
    return { ops: [{ op: "set_layout", beatId, layoutMode: "overlay" }], description: "已改为「画面叠层」布局，保留真人画面" };
  }

  // 8. SFX adjustments
  if (/静音|无音效|不要音效|关掉音效|去掉音效|声音轻一点|太吵/.test(text)) {
    return { ops: [{ op: "set_sfx", beatId, sfxHint: null }], description: "已关闭当前镜头音效" };
  }
  if (/重击|低音|轰/.test(text)) {
    return { ops: [{ op: "set_sfx", beatId, sfxHint: "impact-boom" }], description: "已换为「重击」音效" };
  }
  if (/叮|清脆/.test(text)) {
    return { ops: [{ op: "set_sfx", beatId, sfxHint: "ding" }], description: "已换为「叮」提示音效" };
  }
  if (/嗖|滑动|转场音/.test(text)) {
    return { ops: [{ op: "set_sfx", beatId, sfxHint: "whoosh" }], description: "已换为「嗖」转场音效" };
  }
  if (/啵|气泡/.test(text)) {
    return { ops: [{ op: "set_sfx", beatId, sfxHint: "pop" }], description: "已换为「啵」轻点音效" };
  }

  throw new BodyError(
    "暂未理解这句调整指令，试试说：“这镜太快了慢一点”、“换成汇总表”、“加强警示”、“别挡脸”、“左右分屏”或“锁定别改”",
    400,
  );
}

export function applyValidatedPatches(
  board: DirectorStoryboard,
  ops: readonly StoryboardPatchOp[],
  sourceScript: string,
) {
  for (const op of ops) {
    if (op.op === "insert_shot") {
      assertNoFabricatedNumbers(sourceScript, op.shot.params);
      if (op.shot.endMs > maxDurationMs) {
        throw new BodyError("插入镜头超出 8 分钟总时长上限", 400);
      }
      continue;
    }
    const target = board.shots.find((s) => s.beatId === op.beatId);
    if (!target) throw new BodyError("未找到目标镜头", 404);
    if (target.locked && op.op !== "unlock_shot" && op.op !== "lock_shot") {
      throw new BodyError("当前镜头已锁定，请先解锁后再微调", 409);
    }
    if (op.op === "adjust_timing") {
      if ((op.endMs ?? target.endMs) > maxDurationMs || (op.startMs ?? target.startMs) >= maxDurationMs) {
        throw new BodyError("分镜总时长不能超过 8 分钟（480 秒）", 400);
      }
    }
    if (op.op === "update_params" || op.op === "replace_effect") {
      const nextParams = op.op === "update_params" ? { ...target.params, ...op.params } : op.params;
      assertNoFabricatedNumbers(sourceScript, op.params);
      assertNoFabricatedNumbers(sourceScript, nextParams);
      if (op.op === "update_params" || (op.op === "replace_effect" && op.effectId !== "passthrough")) {
        assertEntitiesPreserved(target, nextParams);
      }
    }
  }

  const nextBoard = applyStoryboardDraftPatch(board, ops);
  const tailEnd = nextBoard.shots.at(-1)?.endMs ?? 0;
  if (tailEnd > maxDurationMs) {
    throw new BodyError("分镜总时长不能超过 8 分钟（480 秒）", 400);
  }
  const diff = diffStoryboards(board, nextBoard);
  return { nextBoard, diff };
}
