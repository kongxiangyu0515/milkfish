import {
  DOMAIN_BOOST_TAGS,
  expandSemanticTags,
  extractRawTokensFromText,
  normalizeRelativePath,
} from "./semantics.js";
import type {
  AspectRatioHint,
  BrollMemoryState,
  IndexedMediaItem,
  MatchResult,
  MediaColdIndex,
  MediaMatchCandidate,
  MediaPlacement,
  MediaSlotQuery,
} from "./types.js";

export interface MatchOptions {
  /** Minimum semantic relevance score required to appear in results (default 1). */
  minScore?: number;
}

function getEffectiveAspectRatio(item: IndexedMediaItem): AspectRatioHint {
  if (item.probeMeta && item.probeMeta.aspectRatio !== "unknown") {
    return item.probeMeta.aspectRatio;
  }
  return item.inferredAspectRatio;
}

/**
 * Matches a director `MediaSlotQuery` against the cold file index + hot `BROLL_MEMORY.md`.
 * - Hard-excludes blacklisted assets.
 * - Combines direct filename/directory token hits, bilingual semantic tag expansion,
 *   domain context, aspect ratio compatibility, approval status, usage trust, and anti-repeat cooldown.
 * - Always returns `assetRef.mute = true` by default so B-roll never pollutes voiceover.
 */
export function matchMediaSlot(
  slot: MediaSlotQuery,
  index: MediaColdIndex,
  memory?: BrollMemoryState,
  options: MatchOptions = {},
): MatchResult {
  const queryTokens = extractRawTokensFromText(slot.query);
  const expandedQueryTags = expandSemanticTags(queryTokens);
  const queryTokenSet = new Set(queryTokens);
  const expandedQuerySet = new Set(expandedQueryTags);
  const maxCandidates = Math.max(1, slot.maxCandidates ?? 5);
  const minScore = options.minScore ?? 1;
  const avoidRecent = slot.avoidRecent ?? true;

  const excludedSet = new Set<string>(
    (slot.excludePaths ?? []).map((p) => normalizeRelativePath(p)),
  );
  const recentIndexMap = new Map<string, number>();
  if (memory && avoidRecent) {
    memory.recentUsed.forEach((entry, idx) => {
      const key = normalizeRelativePath(entry.relativePath);
      if (!recentIndexMap.has(key)) {
        recentIndexMap.set(key, idx);
      }
    });
  }

  const domainTagSet = slot.domain ? new Set(DOMAIN_BOOST_TAGS[slot.domain] ?? []) : null;
  const preferredKinds = slot.preferredKinds ? new Set(slot.preferredKinds) : null;

  let excludedBlacklisted = 0;
  let excludedExplicit = 0;
  const scored: MediaMatchCandidate[] = [];

  for (const item of Object.values(index.items)) {
    const relKey = normalizeRelativePath(item.relativePath);
    const memEntry = memory?.assets[relKey];

    if (memEntry?.status === "blacklisted") {
      excludedBlacklisted += 1;
      continue;
    }

    if (excludedSet.has(relKey) || excludedSet.has(normalizeRelativePath(item.absolutePath))) {
      excludedExplicit += 1;
      continue;
    }

    if (preferredKinds && !preferredKinds.has(item.kind)) {
      continue;
    }

    const itemRawSet = new Set(item.rawTokens);
    const itemTagSet = new Set([...item.tags, ...(memEntry?.tags ?? []).map((t) => t.toLowerCase())]);
    const dirTokenSet = new Set(
      item.directorySegments.flatMap((seg) => extractRawTokensFromText(seg)),
    );

    const matchedTokens: string[] = [];
    const matchedSemanticTags: string[] = [];
    const reasons: string[] = [];
    let score = 0;

    // 1. Direct query token matches against filename/directory raw tokens (strongest signal)
    for (const qTok of queryTokenSet) {
      if (itemRawSet.has(qTok)) {
        matchedTokens.push(qTok);
        score += 18;
        if (dirTokenSet.has(qTok)) {
          score += 6;
        }
      } else if (itemTagSet.has(qTok)) {
        matchedSemanticTags.push(qTok);
        score += 11;
      }
    }

    // 2. Expanded semantic query tags hitting item tags (synonym / cross-lingual recall)
    for (const expTag of expandedQuerySet) {
      if (queryTokenSet.has(expTag)) continue;
      if (itemRawSet.has(expTag)) {
        matchedSemanticTags.push(expTag);
        score += 9;
      } else if (itemTagSet.has(expTag)) {
        matchedSemanticTags.push(expTag);
        score += 5;
      }
    }

    if (matchedTokens.length > 0) {
      reasons.push(`直击文件名/目录词: ${matchedTokens.join("、")}`);
    }
    if (matchedSemanticTags.length > 0) {
      reasons.push(`语义联想命中: ${matchedSemanticTags.slice(0, 6).join("、")}`);
    }

    // Require at least some semantic relevance before applying domain/memory tie-breakers
    const hasSemanticHit = matchedTokens.length > 0 || matchedSemanticTags.length > 0;
    if (!hasSemanticHit) {
      continue;
    }

    // 3. Multi-token coverage bonus
    if (queryTokens.length > 1) {
      const coverage = matchedTokens.length / queryTokens.length;
      if (coverage >= 0.5) {
        score += Math.round(coverage * 12);
      }
    }

    // 4. Domain alignment bonus
    if (domainTagSet && domainTagSet.size > 0) {
      let domainHits = 0;
      for (const tag of itemTagSet) {
        if (domainTagSet.has(tag)) domainHits += 1;
      }
      if (domainHits > 0) {
        const bonus = Math.min(8, domainHits * 2);
        score += bonus;
        reasons.push(`领域契合 (${slot.domain})`);
      }
    }

    // 5. Aspect ratio compatibility & placement recommendation (PM Pitfall #1)
    const itemRatio = getEffectiveAspectRatio(item);
    let recommendedPlacement: MediaPlacement = slot.placement ?? "cover";

    if (slot.aspectRatio && slot.aspectRatio !== "unknown") {
      if (itemRatio === slot.aspectRatio) {
        score += 12;
        reasons.push(`画幅精准匹配 (${itemRatio})`);
      } else if (slot.aspectRatio === "9:16" && itemRatio === "16:9") {
        if (slot.placement === "split" || slot.placement === "pip") {
          score += 3;
          reasons.push(`横屏素材适配 ${slot.placement} 构图`);
        } else if (memEntry?.qualityFlags?.verticalCropSafe) {
          score += 2;
          reasons.push("横屏素材已验证居中裁切安全");
        } else {
          score -= 10;
          recommendedPlacement = "split";
          reasons.push("横屏(16:9)用于竖屏(9:16)已降权，建议改用 split/pip");
        }
      } else if (slot.aspectRatio === "16:9" && itemRatio === "9:16") {
        if (slot.placement === "pip" || slot.placement === "split") {
          score += 2;
        } else {
          score -= 8;
          recommendedPlacement = "pip";
          reasons.push("竖屏(9:16)用于横屏(16:9)已降权，建议画中画");
        }
      }
    }

    // 6. Hot memory signals (approval trust, proven usage, anti-repeat cooldown)
    const memoryStatus = memEntry ? memEntry.status : "unseen";
    const useCount = memEntry?.useCount ?? 0;

    if (memEntry?.status === "approved") {
      score += 14;
      reasons.push("热记忆已审核通过 (approved)");
    }
    if (useCount > 0) {
      const trustBonus = Math.min(8, Math.round(Math.log2(useCount + 1) * 3));
      score += trustBonus;
      reasons.push(`历史复用 ${useCount} 次`);
    }

    const recentIdx = recentIndexMap.get(relKey);
    if (recentIdx !== undefined) {
      const cooldownPenalty = Math.max(4, 12 - recentIdx * 2);
      score -= cooldownPenalty;
      reasons.push(`近期已用防撞衫降权 (-${cooldownPenalty})`);
    }

    if (score < minScore) {
      continue;
    }

    scored.push({
      item,
      score: Number(score.toFixed(2)),
      matchedTokens,
      matchedSemanticTags: [...new Set(matchedSemanticTags)],
      reasons,
      memoryStatus,
      useCount,
      recommendedPlacement,
      assetRef: {
        path: item.absolutePath,
        ...(memEntry?.preferredInMs !== undefined ? { inMs: memEntry.preferredInMs } : {}),
        ...(memEntry?.preferredOutMs !== undefined ? { outMs: memEntry.preferredOutMs } : {}),
        mute: true,
      },
    });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.item.relativePath.localeCompare(b.item.relativePath);
  });

  return {
    query: slot.query,
    queryTokens,
    expandedQueryTags,
    candidates: scored.slice(0, maxCandidates),
    totalIndexed: Object.keys(index.items).length,
    excludedBlacklisted,
    excludedExplicit,
    usedHotMemory: Boolean(memory),
  };
}
