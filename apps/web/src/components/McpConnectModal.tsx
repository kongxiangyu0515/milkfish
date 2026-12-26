"use client";

import React, { useState } from "react";
import { Activity, Bot, Clapperboard, Code2, MessageCircle, NotebookPen, Scissors, Waves } from "lucide-react";
import { useI18n } from "../lib/i18n";
import {
  buildGuide, checkMcpHealth, downloadGuide, mcpTools, stdioConfig, tMcp, writingPrompt,
  type McpHealth, type McpTool,
} from "../lib/mcp-guide";
import { CopyButton, DownloadButton, Modal } from "./Shared";
import "../app/mcp-connect.css";

const icons = { jianying: Scissors, claude: MessageCircle, cursor: Code2, orca: Waves, other: Bot };
const healthMessages = {
  ready: "连接正常，可立即接入 AI 工具",
  tools: "服务已连通，但工具清单不完整",
  index: "接口已连通，但资产索引未就绪",
  connection: "暂时无法连接，请按下方提示排查",
  timeout: "连接超时，请按下方提示排查",
};

function HealthCheck({ origin }: { origin: string }) {
  const { lang } = useI18n();
  const t = (key: string) => tMcp(key, lang);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<McpHealth>();
  async function run() {
    setPending(true);
    setResult(undefined);
    setResult(await checkMcpHealth());
    setPending(false);
  }
  return (
    <section className="mcpHealth" data-status={result?.status} aria-label={t("连接状态体检")}>
      <div aria-live="polite">
        <h3><Activity />{t("本机连接体检")}</h3>
        <p>{t(result ? healthMessages[result.reason] : pending ? "正在体检…" : "一键检查服务、AI 工具接口和资产库是否正常")}</p>
        {result && result.status !== "red" && (
          <div className="mcpStats">
            <span>{t("响应 {ms} ms").replace("{ms}", String(result.ms))}</span>
            <span>{t("{count} 个 AI 工具就绪").replace("{count}", String(result.tools))}</span>
            <span>{t("{count} 项资产在线").replace("{count}", result.assets.toLocaleString("en-US"))}</span>
            <span>{t("{count} 套场景套餐").replace("{count}", String(result.templates))}</span>
          </div>
        )}
        {result?.reason === "index" && <p>{t("在项目目录重新构建索引后再试。")} <code>npm run build:registry</code></p>}
        {result?.reason === "tools" && <p>{t("请确认服务版本与工作台一致，重启服务后再试。")}</p>}
        {result?.status === "red" && (
          <ol>
            <li>{t("确认本地工作台服务正在运行（在项目目录执行启动命令）。")} <code>npm run dev</code></li>
            <li>{t("如更换了本地端口，请刷新页面后重新复制配置。")} {t("当前地址")} <code>{origin}</code></li>
            <li>{t("若部署在公网，请检查站点接口是否返回正常状态。")} <code>/api/mcp</code></li>
          </ol>
        )}
      </div>
      <button data-testid="mcp-health-check" disabled={pending} onClick={run}>
        {t(pending ? "正在体检…" : result ? "重新体检" : "立即体检")}
      </button>
    </section>
  );
}

function DeveloperSetup({ origin }: { origin: string }) {
  const { lang } = useI18n();
  const t = (key: string) => tMcp(key, lang);
  const entries = [
    ["远程服务配置", buildGuide("other", origin, lang).text],
    ["本地命令配置", stdioConfig(lang)],
    ["启动命令", "npm run mcp:stdio"],
    ["AI 索引", origin + "/llms.txt"],
    ["注册表第一版", origin + "/registry.json"],
    ["注册表第二版（含场景套餐）", origin + "/registry.json?v=2"],
    ["单个动效说明（替换编号）", origin + "/spec/{id}.md"],
  ] as const;
  return (
    <details className="mcpDevDetails">
      <summary>{t("开发者高级配置（可选）")}</summary>
      <p>{t("原始远程接口、本地命令行接入与静态索引地址")}</p>
      {entries.map(([label, value]) => (
        <div key={label}>
          <div className="row spread">
            <h3>{t(label)}</h3>
            <CopyButton label={t("复制")} subject={t(label)} value={value} />
          </div>
          <pre>{value}</pre>
        </div>
      ))}
      <p>{t("跨域访问时，用 MILKFISH_ALLOWED_ORIGINS 指定允许的来源，多个完整来源用英文逗号分隔。")}</p>
    </details>
  );
}

// Support hosts still using the original close-only Connect signature.
function openLegacyPanel(recipes: boolean) {
  document.querySelector<HTMLButtonElement>('[data-testid="mode-switch-library"][aria-selected="false"]')?.click();
  requestAnimationFrame(() => {
    const trigger = recipes ? '[data-domain="recipes"]' : 'aside .collapse[aria-expanded="false"]';
    document.querySelector<HTMLButtonElement>(trigger)?.click();
    requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(recipes ? "#timed-script" : 'aside .sequenceActions + button[aria-haspopup="dialog"]');
      target?.focus();
      target?.scrollIntoView({ block: "center" });
    });
  });
}

export function McpConnectModal({ close, onOpenRecipes, onOpenExport }: {
  close: () => void;
  onOpenRecipes?: () => void;
  onOpenExport?: () => void;
}) {
  const { lang } = useI18n();
  const t = (key: string) => tMcp(key, lang);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const [tool, select] = useState<McpTool>("jianying");
  const guide = buildGuide(tool, origin, lang);
  const editing = tool === "jianying";
  function openPanel(recipes: boolean) {
    close();
    const navigate = recipes ? onOpenRecipes : onOpenExport;
    if (navigate) navigate();
    else openLegacyPanel(recipes);
  }

  return (
    <Modal title={t("让 AI 直接帮你选效果、排分镜")} close={close}>
      <div className="mcpWizard">
        <p>{t("连上后，AI 助手可直接查阅 1,012 套花字、贴纸与动效，自动输出分镜单和剪映草稿。")}</p>
        <HealthCheck origin={origin} />
        <section>
          <h3>{t("第 1 步：选择你正在用的工具")}</h3>
          <div className="mcpTools">
            {(Object.keys(mcpTools) as McpTool[]).map(id => {
              const Icon = icons[id];
              return (
                <button key={id} data-tool={id} aria-pressed={tool === id} onClick={() => select(id)}>
                  <Icon /><strong>{t(mcpTools[id].title)}</strong><small>{t(mcpTools[id].hint)}</small>
                </button>
              );
            })}
          </div>
        </section>
        <section className="mcpInstructions">
          <h3>{t(editing ? "3 步直接出剪映草稿" : "第 2 步：跟着这 3 步就能连上")}</h3>
          <ol aria-live="polite">{guide.instructions.map(step => <li key={step}>{step}</li>)}</ol>
          {(tool === "orca" || tool === "other") && (
            <div className="mcpActions">
              <code>{origin}/api/mcp</code>
              <CopyButton label={t("复制服务地址")} value={origin + "/api/mcp"} />
              {tool === "other" && <CopyButton label={t("复制索引链接")} value={origin + "/llms.txt"} />}
            </div>
          )}
          <div className="mcpActions">
            {editing && <button className="primary" onClick={() => openPanel(false)}>{t("直达分镜篮导出")}</button>}
            <CopyButton label={t(editing ? "复制剪映 AI 协作指令" : "一键复制配置")} value={guide.text} />
            <DownloadButton label={t(editing ? "下载剪映速查卡" : "一键下载配置文件") + (editing ? " (.md)" : " (.json)")}
              subject={guide.filename} download={() => downloadGuide(guide)} />
          </div>
          <details key={tool}>
            <summary>{t(editing ? "查看剪映协作指令" : "查看配置详情")}</summary>
            <pre>{guide.text}</pre>
          </details>
        </section>
        <section className="mcpShortcuts">
          <h3>{t("不想折腾连接？零配置直接用")}</h3>
          <div className="mcpActions">
            <CopyButton label={t("复制写稿选效指令词")} value={writingPrompt(origin, lang)} />
            <button onClick={() => openPanel(true)}><NotebookPen />{t("打开写稿配方台")}</button>
            <button onClick={() => openPanel(false)}><Clapperboard />{t("去分镜篮导剪映草稿")}</button>
          </div>
          <small>{t("分镜篮为空时，可先用场景套餐载入示例。")}</small>
        </section>
        <DeveloperSetup origin={origin} />
      </div>
    </Modal>
  );
}
