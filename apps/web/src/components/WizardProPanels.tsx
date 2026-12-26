"use client";
import { useI18n } from "../lib/i18n";
import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FolderOpen,
  Lock,
  Mic,
  Palette,
  RefreshCw,
  Scissors,
  Send,
  ShieldCheck,
  Sparkles,
  Unlock,
  Upload,
} from "lucide-react";
import { formatTimecode } from "@milkfish/schema";
import type { AsrAvailabilitySummary } from "../lib/asr-service";
import type { BrollScanSummary } from "../lib/broll-service";
import type { QuickPatchAction } from "../lib/director-patch";

export interface AsrCorrectionItem {
  before: string;
  after: string;
  startMs: number;
}

export interface AsrAuditState {
  auditSummary: string;
  providerLabel: string;
  corrections: AsrCorrectionItem[];
  needsSetup: boolean;
  vadSegmentCount?: number;
  estimatedSilenceTrimMs?: number;
}

export function estimateSavingsText({
  enabled,
  hasVideo,
  videoDurationMs,
  scriptDurationMs,
  measuredTrimMs,
  lang = "zh",
}: {
  enabled: boolean;
  hasVideo: boolean;
  videoDurationMs?: number;
  scriptDurationMs: number;
  measuredTrimMs?: number;
  lang?: "zh" | "en";
}) {
  if (!enabled) {
    return lang === "en"
      ? "Auto-trim disabled. Original pauses will be kept on export."
      : "已关闭自动剪气口，出片时保留全部原始停顿节奏";
  }
  if (hasVideo && measuredTrimMs && measuredTrimMs > 0) {
    const sec = (measuredTrimMs / 1000).toFixed(1);
    return lang === "en"
      ? `Silence detected. Estimated ~${sec}s of pauses trimmed on export.`
      : `已探测原片停顿，出片时预计自动剪除约 ${sec} 秒静音气口`;
  }
  if (hasVideo && videoDurationMs && videoDurationMs > 0) {
    const sec = videoDurationMs / 1000;
    const low = Math.max(1, Math.round(sec * 0.08));
    const high = Math.max(low + 1, Math.round(sec * 0.14));
    return lang === "en"
      ? `Trims >0.6s pauses on export (~${low}–${high}s saved) and re-syncs captions.`
      : `出片时自动剪除 >0.6 秒静音气口，预计节省约 ${low}–${high} 秒并自动对齐字幕`;
  }
  const estSec = Math.max(1, Math.round((scriptDurationMs / 1000) * 0.1));
  return lang === "en"
    ? `Trims >0.6s pauses after binding a local video (~${estSec}s estimated savings).`
    : `上传原片后自动剪除 >0.6 秒静音气口（按当前稿件预计可省约 ${estSec} 秒）`;
}

export function AsrAuditBanner({ audit }: { audit: AsrAuditState }) {
  const { tr, lang, local, nameOf } = useI18n();
  return (
    <div
      className={audit.needsSetup ? "wizAuditStrip subtle" : "wizAuditStrip"}
      data-testid="asr-audit-banner"
    >
      <div className="wizAuditTop">
        <span className="wizAuditLead">
          <ShieldCheck size={14} />
          <span>{audit.auditSummary}</span>
        </span>
        <span className="wizMicroBadge">{audit.providerLabel}</span>
      </div>

      {audit.corrections.length > 0 && (
        <details className="wizAuditDetails">
          <summary>{tr("查看")} {audit.corrections.length} {tr("处专有名词校对明细")}</summary>
          <table className="wizAuditTable" aria-label={tr("专有名词纠偏明细")}>
            <thead>
              <tr>
                <th>{tr("时间")}</th>
                <th>{tr("原词")}</th>
                <th>{tr("核校后")}</th>
              </tr>
            </thead>
            <tbody>
              {audit.corrections.map((item, idx) => (
                <tr key={`${item.startMs}-${idx}`}>
                  <td>
                    <code>{formatTimecode(item.startMs)}</code>
                  </td>
                  <td className="wizAuditBefore">{item.before}</td>
                  <td className="wizAuditAfter">→ {item.after}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </div>
  );
}

export function AsrGentleGuideCard({
  availability,
  allowCloud,
  onToggleCloud,
  onImportSrt,
  onRunTranscribe,
  canTranscribeVideo,
  transcribing,
}: {
  availability: AsrAvailabilitySummary;
  allowCloud: boolean;
  onToggleCloud: (next: boolean) => void;
  onImportSrt: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRunTranscribe: () => void;
  canTranscribeVideo: boolean;
  transcribing: boolean;
}) {
  const { tr, lang, local, nameOf } = useI18n();
  return (
    <div className="wizGuideCard" data-testid="asr-guide-card">
      <div className="wizGuideHead">
        <Mic size={15} />
        <strong>{availability.setupGuide.headline}</strong>
      </div>
      <p>{availability.setupGuide.summary}</p>
      <div className="wizGuideActions">
        <label className="wizFileBtn">
          <Upload size={13} />
          {tr("直接导入 .srt 字幕（自动校对专有名词）")}
          <input type="file" accept=".srt,text/plain" onChange={onImportSrt} hidden />
        </label>
        {availability.readyCloud && canTranscribeVideo && (
          <label className="wizCheckRow">
            <input
              type="checkbox"
              checked={allowCloud}
              onChange={(e) => onToggleCloud(e.target.checked)}
            />
            {tr("允许使用已配置的云端语音听写")}
          </label>
        )}
        {availability.readyCloud && allowCloud && canTranscribeVideo && (
          <button type="button" className="wizChipBtn" disabled={transcribing} onClick={onRunTranscribe}>
            {transcribing ? tr("正在云端听写…") : tr("开始云端听写")}
          </button>
        )}
      </div>
      <details className="wizAdvancedDrawer">
        <summary>{tr("专业设置：查看一步开启本机离线听写方式")}</summary>
        <ul className="wizGuideList">
          {availability.setupGuide.quickSteps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ul>
        <div className="wizCmdBox">
          <code>{availability.setupGuide.advancedCommands.join("\n")}</code>
        </div>
      </details>
    </div>
  );
}

export function AutoTrimSilenceCard({
  enabled,
  onChange,
  hasVideo,
  videoDurationMs,
  scriptDurationMs,
  measuredTrimMs,
}: {
  enabled: boolean;
  onChange: (next: boolean) => void;
  hasVideo: boolean;
  videoDurationMs?: number;
  scriptDurationMs: number;
  measuredTrimMs?: number;
}) {
  const { tr, lang } = useI18n();
  const detail = estimateSavingsText({
    enabled,
    hasVideo,
    videoDurationMs,
    scriptDurationMs,
    measuredTrimMs,
    lang,
  });

  return (
    <div className="wizTrimRow" data-testid="auto-trim-card">
      <div className="wizTrimInfo">
        <div className="wizTrimTitle">
          <Scissors size={14} />
          <strong>{tr("自动去停顿（剪气口）")}</strong>
          <span className={enabled ? "wizMicroBadge active" : "wizMicroBadge"}>
            {enabled ? tr("已开启") : tr("已关闭")}
          </span>
        </div>
        <small>{detail}</small>
      </div>
      <label className="wizSwitch" aria-label={tr("自动去停顿（剪气口）")}>
        <input
          type="checkbox"
          data-testid="auto-trim-toggle"
          checked={enabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="wizSwitchTrack" aria-hidden />
      </label>
    </div>
  );
}

export function BrollMountDrawer({
  folderPath,
  onFolderPathChange,
  scanning,
  summary,
  error,
  onScan,
  onClear,
}: {
  folderPath: string;
  onFolderPathChange: (next: string) => void;
  scanning: boolean;
  summary: BrollScanSummary | null;
  error: string;
  onScan: () => void;
  onClear: () => void;
}) {
  const { tr, lang, local, nameOf } = useI18n();
  function cleanPastedPath(raw: string) {
    let cleaned = raw.trim();
    while (
      cleaned.length >= 2 &&
      ((cleaned.startsWith('"') && cleaned.endsWith('"')) ||
        (cleaned.startsWith("'") && cleaned.endsWith("'")))
    ) {
      cleaned = cleaned.slice(1, -1).trim();
    }
    return cleaned;
  }

  return (
    <details className="wizCard wizBrollDrawer" data-testid="broll-mount-drawer">
      <summary className="wizBrollSummary">
        <span className="wizBrollSummaryLeft">
          <FolderOpen size={15} />
          <span>
            <strong>{tr("挂载本地空镜文件夹")}</strong>
            <span className="wizOptional" style={{ marginLeft: 8 }}>
              {tr("可选 · 零拷贝只读")}
            </span>
          </span>
        </span>
        {summary ? (
          <span className="wizMicroBadge active" data-testid="broll-mounted-badge">
            {tr("✓ 已挂载 ·")} {summary.totalFiles} {tr("条素材")}
          </span>
        ) : (
          <span className="wizBrollChevron">{tr("展开设置")}</span>
        )}
      </summary>

      <div className="wizBrollBody">
        <small className="wizBrollHint">
          {tr("仅在本机只读扫描文件名与目录标签，绝不上传或复制你的大体积素材；挂载后第 2 步自动为镜头推荐空镜并强制静音防串音。")}
        </small>
        <div className="wizBrollInputRow">
          <input
            type="text"
            data-testid="broll-folder-input"
            aria-label={tr("本地空镜文件夹路径")}
            value={folderPath}
            placeholder={tr("粘贴本机文件夹路径，如 D:\\素材库\\空镜（自动清理首尾引号）")}
            onChange={(e) => onFolderPathChange(e.target.value)}
            onBlur={(e) => {
              const cleaned = cleanPastedPath(e.target.value);
              if (cleaned !== folderPath) onFolderPathChange(cleaned);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onScan();
              }
            }}
          />
          <button
            type="button"
            data-testid="broll-scan-btn"
            disabled={scanning || !folderPath.trim()}
            onClick={onScan}
          >
            {scanning ? tr("扫描中…") : tr("3 秒快扫")}
          </button>
        </div>

        {error && <p role="alert">{error}</p>}

        {summary && (
          <div className="wizBrollStatus" data-testid="broll-status-strip">
            <div className="wizBrollStatusLine1">
              <CheckCircle2 size={14} />
              <span>
                {lang === "en" ? (
                  <>
                    Mounted “<strong>{summary.folderName}</strong>” · Found{" "}
                    <strong>{summary.totalFiles}</strong> files ({summary.videoCount} videos /{" "}
                    {summary.imageCount} images) · <strong>{summary.tagCount}</strong> tags ·{" "}
                    {Math.max(1, Math.round(summary.durationMs))}ms
                  </>
                ) : (
                  <>
                    已挂载「<strong>{summary.folderName}</strong>」· 识别{" "}
                    <strong>{summary.totalFiles}</strong> 条素材（{summary.videoCount} 视频 /{" "}
                    {summary.imageCount} 图片）· <strong>{summary.tagCount}</strong> 个分类标签 ·{" "}
                    {Math.max(1, Math.round(summary.durationMs))}ms
                  </>
                )}
              </span>
              <button type="button" className="wizLinkBtn" onClick={onClear}>
                {tr("取消挂载")}
              </button>
            </div>
            <div className="wizBrollStatusLine2">
              <div className="wizTagStrip">
                {summary.topTags.slice(0, 6).map((tag) => (
                  <span key={tag} className="wizTagChip">
                    {tag}
                  </span>
                ))}
              </div>
              <details className="wizBrollMemDetails">
                <summary>{tr("查看素材库记忆摘要")}</summary>
                <pre className="wizBrollMemPre">{summary.memorySummary}</pre>
              </details>
            </div>
          </div>
        )}
      </div>
    </details>
  );
}

export function ShotQuickPatchBar({
  isLocked,
  isLightPalette,
  patching,
  feedback,
  error,
  onQuickAction,
  onSubmitInstruction,
}: {
  isLocked: boolean;
  isLightPalette: boolean;
  patching: boolean;
  feedback: string;
  error: string;
  onQuickAction: (action: QuickPatchAction) => void;
  onSubmitInstruction: (text: string) => Promise<boolean>;
}) {
  const { tr, lang, local, nameOf } = useI18n();
  const [text, setText] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || patching) return;
    const ok = await onSubmitInstruction(trimmed);
    if (ok) setText("");
  }

  return (
    <div
      className="wizQuickPatchBox"
      data-testid="shot-quick-patch-bar"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="wizQuickPatchHead">
        <span className="wizQuickPatchTitle">
          <Sparkles size={13} />
          {tr("单镜局部微调")}
        </span>
        <div className="wizPatchChips">
          <button
            type="button"
            data-testid="patch-chip-lock"
            disabled={patching}
            onClick={() => onQuickAction(isLocked ? "unlock" : "lock")}
          >
            {isLocked ? <Unlock size={12} /> : <Lock size={12} />}
            {isLocked ? tr("解除锁定") : tr("锁定此镜")}
          </button>
          <button
            type="button"
            data-testid="patch-chip-slower"
            disabled={patching || isLocked}
            onClick={() => onQuickAction("slower")}
          >
            <Clock size={12} />
            {tr("放慢 0.5 秒")}
          </button>
          <button
            type="button"
            data-testid="patch-chip-swap"
            disabled={patching || isLocked}
            onClick={() => onQuickAction("swap_effect")}
          >
            <RefreshCw size={12} />
            {tr("换一个动效")}
          </button>
          <button
            type="button"
            data-testid="patch-chip-warn"
            disabled={patching || isLocked}
            onClick={() => onQuickAction("emphasize_warning")}
          >
            <AlertTriangle size={12} />
            {tr("加强警示")}
          </button>
          <button
            type="button"
            data-testid="patch-chip-skin"
            disabled={patching}
            onClick={() => onQuickAction(isLightPalette ? "dark_skin" : "light_skin")}
          >
            <Palette size={12} />
            {isLightPalette ? tr("换深色皮肤") : tr("换浅色皮肤")}
          </button>
        </div>
      </div>

      <form className="wizNlForm" onSubmit={handleSubmit}>
        <input
          type="text"
          data-testid="shot-nl-input"
          aria-label={tr("一句话微调当前镜头")}
          value={text}
          disabled={patching}
          placeholder={tr("说一句想法：如“这镜太快了慢一点”“换成汇总表”“左右分屏”“锁定别改”")}
          onChange={(e) => setText(e.target.value)}
        />
        <button
          type="submit"
          data-testid="shot-nl-submit"
          disabled={patching || !text.trim()}
        >
          <Send size={13} />
          {patching ? tr("微调中…") : tr("微调")}
        </button>
      </form>

      {feedback && (
        <div className="wizPatchFeedback" role="status" data-testid="shot-patch-feedback">
          <CheckCircle2 size={13} />
          <span>{feedback}</span>
        </div>
      )}
      {error && (
        <p className="wizPatchError" role="alert" data-testid="shot-patch-error">
          {error}
        </p>
      )}
    </div>
  );
}
