/**
 * Safety boundaries for Computer Use automation against the Jianying desktop client.
 *
 * Red lines (hard-coded, never configurable away):
 *  1. Never click an export / paid / purchase / upgrade dialog button.
 *  2. Never delete an existing draft.
 *  3. Never send destructive shortcuts (Ctrl+Delete, Shift+Delete, Ctrl+Shift+Delete...).
 *  4. Never act outside the owned Jianying window (no desktop-wide coordinates, no user windows).
 *
 * This module is imported by BOTH the compiler (to attach policies) and the runner (to enforce
 * them again at execution time). The runner enforcement is authoritative.
 */
import type { CuaAction, SafetyPolicy } from "./types.js";

export const SAFETY_BOUNDARY_DESCRIPTIONS = [
  "禁止点击导出付费弹窗 (forbidPaidExport: true)",
  "禁止删除已有草稿 (forbidDeleteExistingDraft: true)",
  "禁止破坏性快捷键 (forbidDestructiveShortcuts: true)",
  "禁止在自有剪映窗口之外操作 (allowOutsideWindow: false)",
  "只允许新建草稿与保存，不允许覆盖或删除现有项目",
] as const;

/** Labels/keywords that mean "this is an export/paywall surface" — any locator containing them is refused. */
export const EXPORT_OR_PAY_PATTERNS: readonly RegExp[] = [
  /导出/,
  /付费/,
  /会员/,
  /购买/,
  /充值/,
  /升级/,
  /解锁/,
  /去水印/,
  /开通/,
  /export/i,
  /upgrade/i,
  /pay\s*now/i,
  /purchase/i,
  /subscribe/i,
  /pro\s*unlock/i,
  /buy\s*now/i,
];

/** Labels/keywords that mean "this deletes" — refused. */
export const DELETE_PATTERNS: readonly RegExp[] = [
  /删除/,
  /删掉/,
  /清空/,
  /移除草稿/,
  /delete\s*draft/i,
  /remove\s*draft/i,
  /clear\s*all/i,
  /discard\s*draft/i,
];

/** Shortcuts that are structurally destructive and may never be issued by an automated plan. */
export const DESTRUCTIVE_SHORTCUTS: readonly string[] = [
  "ctrl+delete",
  "shift+delete",
  "ctrl+shift+delete",
  "ctrl+alt+delete",
  "alt+f4",
  "ctrl+shift+w",
];

export interface SafetyEvaluation {
  ok: boolean;
  /** Machine code when violated; undefined when ok. */
  code?: "SAFETY_VIOLATION";
  reason?: string;
}

const OK: SafetyEvaluation = { ok: true };

function collectText(action: CuaAction): string {
  const parts: string[] = [action.title, action.description, action.phase, action.type];
  parts.push(action.target?.name ?? "", action.target?.role ?? "");
  for (const value of Object.values(action.params)) {
    if (typeof value === "string") parts.push(value);
  }
  return parts.join("\n");
}

/**
 * Evaluate whether an action may run under the safety policy.
 * Pure function; used by compiler self-audit, runner (enforced), and unit tests.
 */
export function evaluateActionSafety(action: CuaAction, policy: SafetyPolicy = action.safety): SafetyEvaluation {
  if (!policy.forbidPaidExport || !policy.forbidDeleteExistingDraft || !policy.forbidDestructiveShortcuts || policy.allowOutsideWindow !== false) {
    return { ok: false, code: "SAFETY_VIOLATION", reason: "policy flag disabled: all safety boundaries must remain enabled" };
  }
  const text = collectText(action);

  for (const pattern of EXPORT_OR_PAY_PATTERNS) {
    if (pattern.test(text)) {
      return { ok: false, code: "SAFETY_VIOLATION", reason: `refused: action matches paid/export surface pattern ${pattern}` };
    }
  }
  for (const pattern of DELETE_PATTERNS) {
    if (pattern.test(text)) {
      return { ok: false, code: "SAFETY_VIOLATION", reason: `refused: action matches draft deletion surface pattern ${pattern}` };
    }
  }
  for (const raw of policy.denyPatterns) {
    let re: RegExp;
    try {
      re = new RegExp(raw, "i");
    } catch {
      return { ok: false, code: "SAFETY_VIOLATION", reason: `invalid deny pattern ${raw}` };
    }
    if (re.test(text)) return { ok: false, code: "SAFETY_VIOLATION", reason: `refused: action matches deny pattern ${raw}` };
  }

  if (action.type === "hotkey" || action.type === "press_key") {
    const keys = String(action.params.keys ?? action.params.key ?? "").toLowerCase().trim();
    if (keys.length === 0) return { ok: false, code: "SAFETY_VIOLATION", reason: "keyboard action without keys" };
    const normalized = keys.split("+").map((k) => k.trim()).join("+");
    if (DESTRUCTIVE_SHORTCUTS.includes(normalized)) {
      return { ok: false, code: "SAFETY_VIOLATION", reason: `refused: destructive shortcut ${normalized}` };
    }
    // Any combo containing delete/backspace with a modifier is destructive.
    const parts = normalized.split("+");
    if ((parts.includes("delete") || parts.includes("backspace")) && parts.some((p) => p !== "delete" && p !== "backspace")) {
      return { ok: false, code: "SAFETY_VIOLATION", reason: `refused: modified delete shortcut ${normalized}` };
    }
  }

  if (action.target && action.target.kind === "coordinate") {
    const hasPoint = action.target.x !== undefined && action.target.y !== undefined;
    const hasRect = action.target.rect !== undefined;
    if (!hasPoint && !hasRect) {
      return { ok: false, code: "SAFETY_VIOLATION", reason: "coordinate action without coordinates" };
    }
    // Outside-window click attempts are caught by the driver; here we refuse desktop/global scope markers.
    const scope = String(action.params.scope ?? "window");
    if (scope !== "window") {
      return { ok: false, code: "SAFETY_VIOLATION", reason: `refused: scope='${scope}' (only window scope allowed)` };
    }
  }

  return OK;
}

/** Throws a descriptive Error when an action is unsafe. */
export function assertActionSafety(action: CuaAction, policy?: SafetyPolicy): void {
  const evaluation = evaluateActionSafety(action, policy);
  if (!evaluation.ok) throw new SafetyViolationError(evaluation.reason ?? "safety violation", action.id);
}

export class SafetyViolationError extends Error {
  readonly code = "SAFETY_VIOLATION" as const;
  readonly actionId: string;
  constructor(message: string, actionId: string) {
    super(message);
    this.name = "SafetyViolationError";
    this.actionId = actionId;
  }
}

/** Extra UI-surface patterns inspected on live controls and modal dialogs before any write. */
export const UI_DANGEROUS_PATTERNS: readonly RegExp[] = [
  /\bdelete\b/i,
  /\bremove\b/i,
  /\bdiscard\b/i,
  /\berase\b/i,
  /\btrash\b/i,
  /\bpay\b/i,
  /\bpayment\b/i,
  /\bcheckout\b/i,
  /\bbilling\b/i,
  /\bvip\b/i,
  /\bsvip\b/i,
  /\bpro\s*(?:unlock|upgrade|plan|member|subscription)\b/i,
  /支付/,
  /付款/,
  /续费/,
  /废纸篓/,
  /彻底删除/,
  /永久删除/,
  /确认删除/,
];

/** Generic confirmation button labels that are unsafe outside strictly allowlisted non-destructive dialogs. */
const GENERIC_CONFIRM_PATTERNS: readonly RegExp[] = [
  /^(?:confirm|ok|okay|yes|continue|accept|proceed|submit|done|apply)$/i,
  /^(?:确认|确定|是|是的|继续|同意|好的|完成)$/,
];

/**
 * Strict allowlist of explicitly non-destructive dialog titles that may host a generic
 * confirmation button. Generic titles such as "提示" / "Notice" / "确认" are intentionally
 * excluded because they may conceal delete, overwrite, or exit confirmations.
 */
export const SAFE_CONFIRM_DIALOG_PATTERNS: readonly RegExp[] = [
  /^(?:新建项目|新建草稿|创建项目|创建草稿|导入媒体|导入素材|选择媒体|选择素材|保存草稿|字幕设置)$/,
  /^(?:new\s+project|create\s+project|new\s+draft|create\s+draft|import\s+media|save\s+draft)$/i,
];

export function isGenericConfirmLabel(label: string): boolean {
  const normalized = label.trim();
  if (!normalized) return false;
  return GENERIC_CONFIRM_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function isAllowlistedSafeDialogTitle(title: string): boolean {
  const normalized = title.trim();
  if (!normalized) return false;
  return SAFE_CONFIRM_DIALOG_PATTERNS.some((pattern) => pattern.test(normalized));
}

/**
 * Evaluate live UI control or dialog text against all safety red lines (export/paywall, deletion,
 * dangerous UI cues, and policy denyPatterns).
 */
export function evaluateUiTextSafety(text: string, policy?: SafetyPolicy): SafetyEvaluation {
  if (!text) return OK;
  for (const pattern of EXPORT_OR_PAY_PATTERNS) {
    if (pattern.test(text)) {
      return { ok: false, code: "SAFETY_VIOLATION", reason: `refused: live UI surface matches paid/export pattern ${pattern}` };
    }
  }
  for (const pattern of DELETE_PATTERNS) {
    if (pattern.test(text)) {
      return { ok: false, code: "SAFETY_VIOLATION", reason: `refused: live UI surface matches deletion pattern ${pattern}` };
    }
  }
  for (const pattern of UI_DANGEROUS_PATTERNS) {
    if (pattern.test(text)) {
      return { ok: false, code: "SAFETY_VIOLATION", reason: `refused: live UI surface matches dangerous UI pattern ${pattern}` };
    }
  }
  if (policy) {
    for (const raw of policy.denyPatterns) {
      let re: RegExp;
      try {
        re = new RegExp(raw, "i");
      } catch {
        return { ok: false, code: "SAFETY_VIOLATION", reason: `invalid deny pattern ${raw}` };
      }
      if (re.test(text)) {
        return { ok: false, code: "SAFETY_VIOLATION", reason: `refused: live UI surface matches deny pattern ${raw}` };
      }
    }
  }
  return OK;
}

export function defaultSafetyPolicy(overrides: Partial<Omit<SafetyPolicy, "forbidPaidExport" | "forbidDeleteExistingDraft" | "forbidDestructiveShortcuts" | "allowOutsideWindow">> = {}): SafetyPolicy {
  return {
    forbidPaidExport: true,
    forbidDeleteExistingDraft: true,
    forbidDestructiveShortcuts: true,
    allowOutsideWindow: false,
    denyPatterns: overrides.denyPatterns ?? [],
    readonlyPhase: overrides.readonlyPhase ?? false,
  };
}
