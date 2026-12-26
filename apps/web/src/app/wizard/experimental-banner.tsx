"use client";
import React from "react";
import { useI18n } from "../../lib/i18n";

/**
 * Restrained bilingual banner shown at the top of /wizard.
 * Marks the one-click wizard as a legacy / experimental pipeline and
 * points creators at the homepage visual motion storyboard workbench.
 * Text follows the current language via the shared I18n context.
 */
export default function ExperimentalBanner() {
  const { local } = useI18n();
  return (
    <div role="note" className="wizardBanner" data-testid="wizard-experimental-banner">
      <strong>{local("出片向导（实验）", "Quick Studio (experimental)")}</strong>
      <span>{local("想逐镜调参或导出剪映草稿？试试动效分镜库。", "Edit individual shots or export a CapCut draft in the Motion Library.")}</span>
      <a href="/">{local("返回首页工作台", "Back to Workbench")}</a>
    </div>
  );
}
