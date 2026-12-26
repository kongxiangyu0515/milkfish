#!/usr/bin/env node
/**
 * Milkfish Context Watchdog — Zero-LLM-Cost 30% Auto-Compaction Guardian
 *
 * Monitors ALL active OpenCode sessions for this project (including the coordinator window)
 * and all active Codex sessions under this worktree:
 *   - For every OpenCode session in this worktree:
 *       Reads `/api/experimental/session/<id>/context/usage`
 *       If `measured / limit >= 0.30` (30%) -> queues `POST /api/session/<id>/compact`
 *       with `{ "delivery": "queue" }` so it compacts cleanly right after the current task finishes.
 *   - For every Codex session in this worktree (from `~/.codex/sessions`):
 *       Reads latest `token_count` vs `model_context_window` and verifies `~/.codex/config.toml`
 *       keeps `model_auto_compact_token_limit <= 81600` (~30% of 258,400).
 *       Flags any Codex thread above 32% without native compaction so Orca can send `/compact`
 *       when that thread becomes idle.
 *
 * Run manually or via OpenCode `shell` automation (costs 0 LLM tokens per check).
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const THRESHOLD_RATIO = Number(process.env.MILKFISH_COMPACT_THRESHOLD ?? "0.30");
const CODEX_WARN_RATIO = 0.32;
const WORKTREE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WORKTREE_KEY = WORKTREE_ROOT.toLowerCase();
const DRY_RUN = process.argv.includes("--dry-run");
const STATE_PATH = path.join(os.tmpdir(), "milkfish-context-watchdog-state.json");

const OPENCODE_CLI =
  process.platform === "win32" && process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, "Programs", "ai.opencode.desktop", "opencode-cli.exe")
    : "opencode";

function runOpenCode(args) {
  try {
    const bin = process.platform === "win32" && fs.existsSync(OPENCODE_CLI) ? OPENCODE_CLI : "opencode";
    return execFileSync(bin, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
      timeout: 15000,
    }).trim();
  } catch {
    return null;
  }
}

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
  } catch {
    return { lastCompactedSeq: {} };
  }
}

function saveState(state) {
  try {
    fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // ignore temp write errors
  }
}

function checkOpenCodeSessions(state) {
  const rawList = runOpenCode(["api", "get", "/api/session"]);
  if (!rawList) {
    return { ok: false, error: "opencode api unreachable", sessions: [] };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawList);
  } catch {
    return { ok: false, error: "invalid JSON from /api/session", sessions: [] };
  }

  const all = Array.isArray(parsed?.data) ? parsed.data : Array.isArray(parsed) ? parsed : [];
  const matching = all.filter((s) => {
    const dir = s?.location?.directory;
    return typeof dir === "string" && path.resolve(dir).toLowerCase() === WORKTREE_KEY;
  });

  const results = [];
  for (const s of matching) {
    const rawUsage = runOpenCode([
      "api",
      "get",
      `/api/experimental/session/${s.id}/context/usage`,
    ]);
    if (!rawUsage) {
      results.push({ id: s.id, title: s.title, status: "usage_error" });
      continue;
    }

    let usage;
    try {
      usage = JSON.parse(rawUsage)?.data;
    } catch {
      results.push({ id: s.id, title: s.title, status: "parse_error" });
      continue;
    }

    const measured = Number(usage?.window?.measured ?? 0);
    const limit = Number(usage?.window?.limit ?? 0);
    const trigger = Number(usage?.window?.compactionTrigger ?? 0);
    const throughSeq = Number(usage?.throughSeq ?? 0);
    const ratio = limit > 0 ? measured / limit : 0;
    const pct = Number((ratio * 100).toFixed(1));

    const entry = {
      id: s.id,
      title: s.title,
      measured,
      limit,
      pct,
      nativeTrigger: trigger,
      compactionCount: usage?.compactionCount ?? 0,
      action: "ok",
    };

    const lastSeq = state.lastCompactedSeq?.[s.id] ?? -1;
    if (limit > 0 && ratio >= THRESHOLD_RATIO && throughSeq > lastSeq) {
      if (DRY_RUN) {
        entry.action = "would_queue_compact";
      } else {
        const res = runOpenCode([
          "api",
          "post",
          `/api/session/${s.id}/compact`,
          "--data",
          JSON.stringify({ delivery: "queue" }),
        ]);
        if (res) {
          entry.action = "queued_compact_after_turn";
          state.lastCompactedSeq[s.id] = throughSeq;
        } else {
          entry.action = "compact_post_failed";
        }
      }
    }

    results.push(entry);
  }

  return { ok: true, sessions: results };
}

function walkJsonl(dir, maxAgeMs, out = []) {
  if (!fs.existsSync(dir)) return out;
  const now = Date.now();
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkJsonl(full, maxAgeMs, out);
    } else if (entry.isFile() && entry.name.endsWith(".jsonl")) {
      try {
        const stat = fs.statSync(full);
        if (now - stat.mtimeMs <= maxAgeMs) {
          out.push(full);
        }
      } catch {
        // ignore
      }
    }
  }
  return out;
}

function checkCodexSessions() {
  const codexRoot = path.join(os.homedir(), ".codex");
  const configPath = path.join(codexRoot, "config.toml");
  let configuredLimit = null;
  if (fs.existsSync(configPath)) {
    const cfg = fs.readFileSync(configPath, "utf8");
    const m = cfg.match(/model_auto_compact_token_limit\s*=\s*(\d+)/);
    if (m) configuredLimit = Number(m[1]);
  }

  const sessionsDir = path.join(codexRoot, "sessions");
  const files = walkJsonl(sessionsDir, 24 * 60 * 60 * 1000);
  const threads = [];

  for (const file of files) {
    let raw;
    try {
      raw = fs.readFileSync(file, "utf8");
    } catch {
      continue;
    }
    const lines = raw.split(/\r?\n/).filter(Boolean);
    let cwd = "";
    let sid = "";
    let win = 0;
    let lastIn = 0;
    let compactedCount = 0;

    for (const line of lines) {
      try {
        const obj = JSON.parse(line);
        if (obj.type === "session_meta") {
          cwd = obj.payload?.cwd || cwd;
          sid = obj.payload?.id || sid;
        } else if (
          obj.type === "event_msg" &&
          obj.payload?.type === "task_started" &&
          obj.payload?.model_context_window
        ) {
          win = Number(obj.payload.model_context_window);
        } else if (
          obj.type === "event_msg" &&
          obj.payload?.type === "token_count" &&
          obj.payload?.info?.last_token_usage
        ) {
          lastIn = Number(obj.payload.info.last_token_usage.input_tokens || 0);
        } else if (obj.type === "compacted" || obj.payload?.type === "context_compacted") {
          compactedCount += 1;
        }
      } catch {
        // ignore partial JSON line while Codex is writing
      }
    }

    if (cwd && path.resolve(cwd).toLowerCase() === WORKTREE_KEY) {
      const ratio = win > 0 ? lastIn / win : 0;
      threads.push({
        sid,
        lastIn,
        window: win,
        pct: Number((ratio * 100).toFixed(1)),
        compactedCount,
        status: ratio >= CODEX_WARN_RATIO ? "over_32pct_check_native_compact" : "ok",
      });
    }
  }

  return {
    configuredAutoCompactLimit: configuredLimit,
    threads,
  };
}

const state = loadState();
const report = {
  timestamp: new Date().toISOString(),
  thresholdPct: Math.round(THRESHOLD_RATIO * 100),
  worktree: WORKTREE_ROOT,
  opencode: checkOpenCodeSessions(state),
  codex: checkCodexSessions(),
};
saveState(state);

console.log(JSON.stringify(report, null, 2));
