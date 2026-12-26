"use client";

import React, { useEffect, useId, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { getSafeStorage, useI18n } from "../lib/i18n";
import "../app/workflow-ribbon.css";

const storageKey = "milkfish.workflowRibbon.collapsed.v1";

export interface WorkflowRibbonProps {
  onFocusSearch?: () => void;
  onOpenDeck?: () => void;
  onPreviewFirst?: () => void;
  onOpenMcp?: () => void;
}

export default function WorkflowRibbon({
  onFocusSearch, onOpenDeck, onPreviewFirst, onOpenMcp,
}: WorkflowRibbonProps) {
  const { local } = useI18n();
  const [collapsed, setCollapsed] = useState(false);
  const stepsId = useId();
  useEffect(() => {
    const phone = matchMedia("(max-width: 640px)");
    function sync() {
      let preference;
      try { preference = getSafeStorage()?.getItem(storageKey); } catch { /* Storage is optional. */ }
      setCollapsed(preference == null ? phone.matches : preference === "true");
    }
    sync();
    phone.addEventListener("change", sync);
    return () => phone.removeEventListener("change", sync);
  }, []);

  function toggle() {
    setCollapsed(!collapsed);
    try {
      getSafeStorage()?.setItem(storageKey, String(!collapsed));
    } catch {
      // Keep the in-memory preference for this visit.
    }
  }

  const steps = [
    [local("找效果 / 花字", "Find effects or text"), onFocusSearch],
    [local("复制标注 / 加分镜", "Copy a cue or add a shot"), onOpenDeck],
    [local("调参与连播预览", "Adjust and preview"), onPreviewFirst],
    [local("导剪映 / 连 AI 工具", "Export to CapCut or connect AI"), onOpenMcp],
  ] as const;
  return (
    <nav className="workflowRibbon" aria-label={local("分镜工作流", "Storyboard workflow")}>
      <ol id={stepsId} hidden={collapsed}>
        {steps.map(([label, action], index) => {
          const content = <><b aria-hidden>{index + 1}</b>{label}</>;
          return (
            <li key={index}>
              {action ? <button type="button" onClick={action}>{content}</button> : <span>{content}</span>}
            </li>
          );
        })}
      </ol>
      <button type="button" aria-controls={stepsId} aria-expanded={!collapsed} onClick={toggle}>
        {collapsed ? <ChevronDown aria-hidden /> : <ChevronUp aria-hidden />}
        {collapsed ? local("展开 4 步工作流", "Show 4 steps") : local("收起", "Hide")}
      </button>
    </nav>
  );
}
