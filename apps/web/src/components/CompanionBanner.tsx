"use client";

import React, { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import type { CompanionStatus } from "../app/api/companion/status/route";
import { useI18n } from "../lib/i18n";
import "../app/workflow-ribbon.css";

async function getStatus(): Promise<CompanionStatus> {
  try {
    const response = await fetch("/api/companion/status", { cache: "no-store" });
    if (response.ok) return await response.json();
  } catch {
    // Optional service. Keep the workbench silent even if the network goes away.
  }
  return { available: false };
}

export default function CompanionBanner() {
  const { local } = useI18n();
  const [status, setStatus] = useState<CompanionStatus>({ available: false });
  const request = useRef<Promise<CompanionStatus> | null>(null);
  useEffect(() => {
    let active = true;
    request.current ??= getStatus();
    request.current.then((result) => {
      if (active && result?.available === true) setStatus(result);
    });
    return () => { active = false; };
  }, []);

  if (!status.available) return null;
  const labels = {
    studio: local("340 套实拍选片墙", "340 live-action sets"),
    fancy: local("花字贴纸实拍墙", "Text and sticker gallery"),
    script: local("写稿标注台", "Script annotation"),
    bakeoff: local("赛马对比台", "Side-by-side comparison"),
  };
  return (
    <div className="companionBanner">
      <strong>{local("本地 ShotCraft 实拍工作台在线", "Local ShotCraft studio online")}</strong>
      {status.links.map(({ id, url }) => (
        <a key={id} href={url} target="_blank" rel="noreferrer">
          {labels[id]} <ExternalLink size={12} aria-hidden />
        </a>
      ))}
    </div>
  );
}
