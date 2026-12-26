// Original 24-unit finance glyphs. Style references: Lucide (ISC), Tabler (MIT).
import React from "react";
import { safeNumber } from "./math";
import { resolveThemeKit, type ThemeKit, type ThemeKitId, type VisualKitDomain } from "./themes";

export type IconCategoryId =
  | "income-dividend"
  | "protection-risk"
  | "life-milestone"
  | "annotation-guide"
  | "ai-tech";

export type VisualKitIconId =
  // 收入与分红类 (6)
  | "salary"
  | "bonus"
  | "stock"
  | "compound"
  | "piggybank"
  | "coins"
  // 保障与风控类 (6)
  | "shield"
  | "lock"
  | "warning"
  | "umbrella"
  | "check-badge"
  | "scale"
  // 人生与场景类 (6)
  | "calendar-payback"
  | "clock"
  | "house"
  | "medical"
  | "graduation"
  | "retirement"
  // 引导与标注类 (6)
  | "arrow-up-right"
  | "arrow-down-right"
  | "target"
  | "spark"
  | "document"
  | "user-host"
  // AI 自媒体与通用科技类 (6)
  | "cpu-ai"
  | "terminal-code"
  | "workflow-nodes"
  | "rocket-speed"
  | "benchmark-bar"
  | "lightbulb-idea"
  | "loupe"
  | "policy-doc"
  | "stamp-seal"
  | "warning-triangle"
  | "cross-badge"
  | "bank"
  | "calendar-year"
  | "calculator"
  | "clock-compound"
  | "scale-vs"
  | "globe-asset"
  | "lock-guaranteed"
  | "spark-bonus"
  | "arrow-step"
  | "browser-window"
  | "bookmark"
  | "percent-badge"
  | "coins-stack"
  | "umbrella-cover"
  | "receipt";

export interface IconCategoryMeta {
  id: IconCategoryId;
  labelZh: string;
  labelEn: string;
}

export const ICON_CATEGORIES: readonly IconCategoryMeta[] = [
  { id: "income-dividend", labelZh: "收入与分红", labelEn: "Income & Dividend" },
  { id: "protection-risk", labelZh: "保障与风控", labelEn: "Protection & Risk" },
  { id: "life-milestone", labelZh: "人生与场景", labelEn: "Life & Milestones" },
  { id: "annotation-guide", labelZh: "引导与标注", labelEn: "Annotation & Guide" },
  { id: "ai-tech", labelZh: "AI 与科技创作", labelEn: "AI & Tech Creator" },
] as const;

export interface VisualKitIconMeta {
  id: VisualKitIconId;
  category: IconCategoryId;
  labelZh: string;
  labelEn: string;
  metaphorZh: string;
  domains: readonly VisualKitDomain[];
}

interface IconRenderTokens {
  stroke: string;
  accent: string;
  softFill: string;
  strokeWidth: number;
}

type IconGeometryRenderer = (tokens: IconRenderTokens) => React.ReactNode;

interface IconDefinition extends VisualKitIconMeta {
  render: IconGeometryRenderer;
}

const STROKE_BASE = {
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function financeIcon(id: VisualKitIconId, category: IconCategoryId, labelZh: string,
  labelEn: string, outline: string, detail: string): IconDefinition {
  return { id, category, labelZh, labelEn, metaphorZh: labelZh, domains: ["finance-insurance", "general-knowledge"],
    render: ({stroke, accent, strokeWidth}) => (
      <g {...STROKE_BASE} transform="scale(2)" strokeWidth={strokeWidth / 2} stroke={stroke} fill="none">
        <path d={outline} />
        <path d={detail} stroke={accent} />
      </g>
    ) };
}

const ICON_DEFINITIONS: Record<VisualKitIconId, IconDefinition> = {
  // ==================== 收入与分红类 (6) ====================
  salary: {
    id: "salary",
    category: "income-dividend",
    labelZh: "每月工资袋",
    labelEn: "Salary Pouch",
    metaphorZh: "固定月薪、稳定现金流流入",
    domains: ["finance-insurance", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <path
          d="M17 13L14 7.5H34L31 13"
          fill={softFill}
          stroke={stroke}
        />
        <path
          d="M17 13C11.5 17 8.5 23 9.2 30.5C9.8 37.2 14.8 41 24 41C33.2 41 38.2 37.2 38.8 30.5C39.5 23 36.5 17 31 13H17Z"
          fill={softFill}
          stroke={stroke}
        />
        <line x1="15.5" y1="13" x2="32.5" y2="13" stroke={accent} />
        <path d="M19.5 21L24 26L28.5 21" stroke={accent} fill="none" />
        <line x1="19" y1="27" x2="29" y2="27" stroke={accent} />
        <line x1="19" y1="31.5" x2="29" y2="31.5" stroke={accent} />
        <line x1="24" y1="26" x2="24" y2="35" stroke={accent} />
      </g>
    ),
  },

  bonus: {
    id: "bonus",
    category: "income-dividend",
    labelZh: "年终奖礼盒",
    labelEn: "Bonus Gift & Trophy",
    metaphorZh: "年终分红、额外奖励与红利派发",
    domains: ["finance-insurance", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <rect x="9" y="18" width="30" height="7" rx="2.5" fill={softFill} stroke={stroke} />
        <path d="M12 25H36V38.5C36 40.2 34.7 41.5 33 41.5H15C13.3 41.5 12 40.2 12 38.5V25Z" fill={softFill} stroke={stroke} />
        <line x1="24" y1="18" x2="24" y2="41.5" stroke={accent} />
        <path d="M24 18C24 12.5 19.5 9.5 16.5 11.5C13.8 13.3 15.8 18 24 18Z" fill={softFill} stroke={accent} />
        <path d="M24 18C24 12.5 28.5 9.5 31.5 11.5C34.2 13.3 32.2 18 24 18Z" fill={softFill} stroke={accent} />
        <path d="M38 9L39 11.5L41.5 12.5L39 13.5L38 16L37 13.5L34.5 12.5L37 11.5L38 9Z" fill={accent} stroke="none" />
      </g>
    ),
  },

  stock: {
    id: "stock",
    category: "income-dividend",
    labelZh: "股票K线波动",
    labelEn: "Stock Candlesticks",
    metaphorZh: "权益市场起伏、净值波动与趋势交易",
    domains: ["finance-insurance", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <line x1="7" y1="40" x2="41" y2="40" stroke={stroke} strokeOpacity={0.55} />
        {/* Candle 1 */}
        <line x1="13" y1="22" x2="13" y2="36" stroke={stroke} />
        <rect x="10" y="25.5" width="6" height="7" rx="1.2" fill={softFill} stroke={stroke} />
        {/* Candle 2 */}
        <line x1="24" y1="16" x2="24" y2="34" stroke={stroke} />
        <rect x="21" y="20" width="6" height="9.5" rx="1.2" fill={softFill} stroke={stroke} />
        {/* Candle 3 (breakout) */}
        <line x1="35" y1="9" x2="35" y2="29" stroke={accent} />
        <rect x="32" y="13" width="6" height="11" rx="1.2" fill={accent} fillOpacity={0.28} stroke={accent} />
        <path d="M9 20L19 15L26 17.5L39 8.5" fill="none" stroke={accent} />
        <path d="M34.5 8.5H39.5V13.5" fill="none" stroke={accent} />
      </g>
    ),
  },

  compound: {
    id: "compound",
    category: "income-dividend",
    labelZh: "复利滚雪球",
    labelEn: "Compound Snowball",
    metaphorZh: "时间复利、利滚利指数级跃升",
    domains: ["finance-insurance", "ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <path d="M8 38C18 37.5 27.5 32 36.5 13.5" fill="none" stroke={accent} />
        <path d="M31.5 14.5L37.5 12L39.5 18" fill="none" stroke={accent} />
        <circle cx="13" cy="34" r="3" fill={softFill} stroke={stroke} />
        <circle cx="22.5" cy="29.5" r="4.8" fill={softFill} stroke={stroke} />
        <circle cx="33.5" cy="21.5" r="7" fill={accent} fillOpacity={0.2} stroke={accent} />
        <line x1="8" y1="41" x2="40" y2="41" stroke={stroke} strokeOpacity={0.5} />
      </g>
    ),
  },

  piggybank: {
    id: "piggybank",
    category: "income-dividend",
    labelZh: "储蓄存钱罐",
    labelEn: "Savings Piggybank",
    metaphorZh: "强制储蓄、稳健本金积累",
    domains: ["finance-insurance", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <circle cx="24" cy="10" r="3.4" fill={accent} fillOpacity={0.28} stroke={accent} />
        <path
          d="M11 26.5C11 20 16.8 16 24.5 16C31.5 16 36.2 19 37.6 23.5H40.5C41.6 23.5 42.5 24.4 42.5 25.5V28.5C42.5 29.6 41.6 30.5 40.5 30.5H37.8C36.8 33.4 34.8 35.6 32 36.8V40H27.5V37.6H20.5V40H16V36.5C12.8 34.4 11 30.8 11 26.5Z"
          fill={softFill}
          stroke={stroke}
        />
        <path d="M11 25C8.6 25 7.2 23.4 7.8 21.5" fill="none" stroke={stroke} />
        <line x1="20.5" y1="20.5" x2="27.5" y2="20.5" stroke={accent} />
        <circle cx="33.2" cy="24.5" r="1.4" fill={stroke} stroke="none" />
      </g>
    ),
  },

  coins: {
    id: "coins",
    category: "income-dividend",
    labelZh: "现金流金币",
    labelEn: "Cashflow Coins",
    metaphorZh: "持续派息、多笔稳定现金流",
    domains: ["finance-insurance", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <ellipse cx="18" cy="16" rx="9.5" ry="4" fill={softFill} stroke={stroke} />
        <path d="M8.5 16V23C8.5 25.2 12.8 27 18 27C23.2 27 27.5 25.2 27.5 23V16" fill="none" stroke={stroke} />
        <path d="M8.5 23V30C8.5 32.2 12.8 34 18 34C23.2 34 27.5 32.2 27.5 30V23" fill="none" stroke={stroke} />
        <ellipse cx="31" cy="24" rx="8.5" ry="3.8" fill={accent} fillOpacity={0.22} stroke={accent} />
        <path d="M22.5 24V31C22.5 33.1 26.3 34.8 31 34.8C35.7 34.8 39.5 33.1 39.5 31V24" fill="none" stroke={accent} />
        <path d="M22.5 31V37C22.5 39.1 26.3 40.8 31 40.8C35.7 40.8 39.5 39.1 39.5 37V31" fill="none" stroke={accent} />
      </g>
    ),
  },

  // ==================== 保障与风控类 (6) ====================
  shield: {
    id: "shield",
    category: "protection-risk",
    labelZh: "保障盾牌",
    labelEn: "Protection Shield",
    metaphorZh: "安全垫、风险隔离与保底保障",
    domains: ["finance-insurance", "ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <path
          d="M24 7L38 12.2V23.4C38 32.6 31.8 38.6 24 41.5C16.2 38.6 10 32.6 10 23.4V12.2L24 7Z"
          fill={softFill}
          stroke={stroke}
        />
        <path d="M18 24L22.2 28.2L30.5 19.5" fill="none" stroke={accent} />
      </g>
    ),
  },

  lock: {
    id: "lock",
    category: "protection-risk",
    labelZh: "锁定保证收益",
    labelEn: "Guaranteed Lock",
    metaphorZh: "写进合同的保证利率、资产锁定",
    domains: ["finance-insurance", "ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <path d="M16 21V15.5C16 11.1 19.6 7.5 24 7.5C28.4 7.5 32 11.1 32 15.5V21" fill="none" stroke={stroke} />
        <rect x="11" y="21" width="26" height="19.5" rx="4" fill={softFill} stroke={stroke} />
        <circle cx="24" cy="29.5" r="2.8" fill={accent} fillOpacity={0.28} stroke={accent} />
        <line x1="24" y1="32.3" x2="24" y2="36" stroke={accent} />
      </g>
    ),
  },

  warning: {
    id: "warning",
    category: "protection-risk",
    labelZh: "风险提醒三角",
    labelEn: "Risk Warning",
    metaphorZh: "避坑预警、非保证风险与合规提醒",
    domains: ["finance-insurance", "ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <path
          d="M21.8 10.2L8.4 35.2C7.4 37.1 8.8 39.5 10.9 39.5H37.1C39.2 39.5 40.6 37.1 39.6 35.2L26.2 10.2C25.2 8.3 22.8 8.3 21.8 10.2Z"
          fill={softFill}
          stroke={stroke}
        />
        <line x1="24" y1="19" x2="24" y2="28.5" stroke={accent} />
        <circle cx="24" cy="34" r="1.6" fill={accent} stroke="none" />
      </g>
    ),
  },

  umbrella: {
    id: "umbrella",
    category: "protection-risk",
    labelZh: "风险雨伞",
    labelEn: "Risk Umbrella",
    metaphorZh: "家庭风险兜底、未雨绸缪保障",
    domains: ["finance-insurance", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <path d="M8.5 25.5C9.5 16.2 16 11 24 11C32 11 38.5 16.2 39.5 25.5H8.5Z" fill={softFill} stroke={stroke} />
        <line x1="24" y1="7.5" x2="24" y2="11" stroke={stroke} />
        <path d="M24 25.5V36C24 38.5 26 40.5 28.5 40.5C31 40.5 32.8 38.8 32.8 36.6" fill="none" stroke={accent} />
        <line x1="14" y1="10" x2="12.5" y2="12.5" stroke={accent} />
        <line x1="35" y1="10" x2="33.5" y2="12.5" stroke={accent} />
      </g>
    ),
  },

  "check-badge": {
    id: "check-badge",
    category: "protection-risk",
    labelZh: "核验通过达标",
    labelEn: "Verified Check Badge",
    metaphorZh: "条款核验通过、实测达标认证",
    domains: ["finance-insurance", "ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <path
          d="M24 7.5L28.2 10.6L33.4 10.6L35 15.6L39.2 18.7L37.6 23.7L39.2 28.7L35 31.8L33.4 36.8L28.2 36.8L24 39.9L19.8 36.8L14.6 36.8L13 31.8L8.8 28.7L10.4 23.7L8.8 18.7L13 15.6L14.6 10.6L19.8 10.6L24 7.5Z"
          fill={softFill}
          stroke={stroke}
        />
        <path d="M18 24L22.2 28.2L30.5 19.8" fill="none" stroke={accent} />
      </g>
    ),
  },

  scale: {
    id: "scale",
    category: "protection-risk",
    labelZh: "对比天平",
    labelEn: "Comparison Scale",
    metaphorZh: "产品横向对比、收益与风险权衡",
    domains: ["finance-insurance", "ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <line x1="24" y1="10" x2="24" y2="39" stroke={stroke} />
        <line x1="15" y1="39" x2="33" y2="39" stroke={stroke} />
        <line x1="11" y1="15" x2="37" y2="15" stroke={accent} />
        <path d="M13 15L8.5 26.5H17.5L13 15Z" fill={softFill} stroke={stroke} />
        <path d="M35 15L30.5 26.5H39.5L35 15Z" fill={softFill} stroke={stroke} />
        <path d="M8.5 26.5C9.2 29.2 11 30.5 13 30.5C15 30.5 16.8 29.2 17.5 26.5" fill={accent} fillOpacity={0.2} stroke={accent} />
        <path d="M30.5 26.5C31.2 29.2 33 30.5 35 30.5C37 30.5 38.8 29.2 39.5 26.5" fill={accent} fillOpacity={0.2} stroke={accent} />
      </g>
    ),
  },

  // ==================== 人生与场景类 (6) ====================
  "calendar-payback": {
    id: "calendar-payback",
    category: "life-milestone",
    labelZh: "回本时间节点",
    labelEn: "Payback Calendar",
    metaphorZh: "第 N 年回本节点、关键交付里程碑",
    domains: ["finance-insurance", "ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <rect x="8.5" y="12.5" width="31" height="27.5" rx="4" fill={softFill} stroke={stroke} />
        <line x1="8.5" y1="20.5" x2="39.5" y2="20.5" stroke={stroke} />
        <line x1="16.5" y1="8.5" x2="16.5" y2="15" stroke={stroke} />
        <line x1="31.5" y1="8.5" x2="31.5" y2="15" stroke={stroke} />
        <circle cx="24" cy="30.2" r="5.5" fill={accent} fillOpacity={0.22} stroke={accent} />
        <path d="M21.4 30.2L23.2 32L26.8 28.4" fill="none" stroke={accent} />
      </g>
    ),
  },

  clock: {
    id: "clock",
    category: "life-milestone",
    labelZh: "时间复利",
    labelEn: "Time Compounding",
    metaphorZh: "长期持有周期、时间效率对比",
    domains: ["finance-insurance", "ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <circle cx="24" cy="24" r="15.5" fill={softFill} stroke={stroke} />
        <path d="M24 8.5A15.5 15.5 0 0 1 39.5 24" fill="none" stroke={accent} />
        <path d="M24 15.5V24L30.5 27.5" fill="none" stroke={accent} />
        <circle cx="24" cy="24" r="1.8" fill={accent} stroke="none" />
      </g>
    ),
  },

  house: {
    id: "house",
    category: "life-milestone",
    labelZh: "房产家庭资产",
    labelEn: "Home & Family Asset",
    metaphorZh: "房产配置、家庭财富大本营",
    domains: ["finance-insurance", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <path d="M8 22.5L24 9.5L40 22.5" fill="none" stroke={accent} />
        <path d="M12 20V39H36V20" fill={softFill} stroke={stroke} />
        <rect x="20" y="27.5" width="8" height="11.5" rx="1.5" fill={accent} fillOpacity={0.24} stroke={accent} />
      </g>
    ),
  },

  medical: {
    id: "medical",
    category: "life-milestone",
    labelZh: "医疗保障",
    labelEn: "Medical Protection",
    metaphorZh: "重疾险、高端医疗与健康保障",
    domains: ["finance-insurance", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <rect x="9" y="10" width="30" height="28" rx="6" fill={softFill} stroke={stroke} />
        <path d="M21 16.5H27V21H31.5V27H27V31.5H21V27H16.5V21H21V16.5Z" fill={accent} fillOpacity={0.25} stroke={accent} />
      </g>
    ),
  },

  graduation: {
    id: "graduation",
    category: "life-milestone",
    labelZh: "教育金规划",
    labelEn: "Education Fund",
    metaphorZh: "子女留学教育金、技能学习进阶",
    domains: ["finance-insurance", "ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <path d="M7.5 19L24 11.5L40.5 19L24 26.5L7.5 19Z" fill={softFill} stroke={stroke} />
        <path d="M14.5 22.5V31.5C14.5 34.2 18.8 36.5 24 36.5C29.2 36.5 33.5 34.2 33.5 31.5V22.5" fill="none" stroke={stroke} />
        <line x1="38.5" y1="20" x2="38.5" y2="32" stroke={accent} />
        <circle cx="38.5" cy="33.5" r="2" fill={accent} stroke="none" />
      </g>
    ),
  },

  retirement: {
    id: "retirement",
    category: "life-milestone",
    labelZh: "养老规划",
    labelEn: "Retirement Horizon",
    metaphorZh: "终身年金、退休品质现金流",
    domains: ["finance-insurance", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <path d="M14 29A10 10 0 0 1 34 29" fill={accent} fillOpacity={0.24} stroke={accent} />
        <line x1="24" y1="10" x2="24" y2="14" stroke={accent} />
        <line x1="13" y1="15" x2="15.8" y2="17.8" stroke={accent} />
        <line x1="35" y1="15" x2="32.2" y2="17.8" stroke={accent} />
        <line x1="8" y1="29" x2="40" y2="29" stroke={stroke} />
        <path d="M10 34.5C14 32.5 18 36.5 22 34.5C26 32.5 30 36.5 34 34.5C36 33.5 37.5 33.8 39 34.5" fill="none" stroke={stroke} />
        <path d="M14 39.5C18 38 22 40.5 26 39.5C30 38.5 32.5 39.5 34.5 39.5" fill="none" stroke={stroke} strokeOpacity={0.7} />
      </g>
    ),
  },

  // ==================== 引导与标注类 (6) ====================
  "arrow-up-right": {
    id: "arrow-up-right",
    category: "annotation-guide",
    labelZh: "增长指向",
    labelEn: "Growth Up-Right",
    metaphorZh: "业绩攀升、效率倍增与正向趋势",
    domains: ["finance-insurance", "ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <circle cx="24" cy="24" r="15.5" fill={softFill} stroke={stroke} strokeOpacity={0.45} />
        <line x1="16" y1="32" x2="32" y2="16" stroke={accent} />
        <path d="M19.5 16H32V28.5" fill="none" stroke={accent} />
      </g>
    ),
  },

  "arrow-down-right": {
    id: "arrow-down-right",
    category: "annotation-guide",
    labelZh: "回撤下行",
    labelEn: "Drawdown Down-Right",
    metaphorZh: "净值回撤、成本下降或延迟降低",
    domains: ["finance-insurance", "ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <circle cx="24" cy="24" r="15.5" fill={softFill} stroke={stroke} strokeOpacity={0.45} />
        <line x1="16" y1="16" x2="32" y2="32" stroke={accent} />
        <path d="M32 19.5V32H19.5" fill="none" stroke={accent} />
      </g>
    ),
  },

  target: {
    id: "target",
    category: "annotation-guide",
    labelZh: "聚焦重点",
    labelEn: "Focus Target",
    metaphorZh: "锚定核心指标、一针见血聚焦",
    domains: ["finance-insurance", "ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <circle cx="24" cy="24" r="15" fill={softFill} stroke={stroke} />
        <circle cx="24" cy="24" r="9" fill="none" stroke={stroke} />
        <circle cx="24" cy="24" r="3.4" fill={accent} stroke={accent} />
        <line x1="24" y1="5.5" x2="24" y2="10.5" stroke={accent} />
        <line x1="37.5" y1="24" x2="42.5" y2="24" stroke={accent} />
      </g>
    ),
  },

  spark: {
    id: "spark",
    category: "annotation-guide",
    labelZh: "爆点强调",
    labelEn: "Impact Spark",
    metaphorZh: "反转爆点、高光提醒与 AI 魔法",
    domains: ["finance-insurance", "ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <path
          d="M24 8L27.5 19.5L39 23L27.5 26.5L24 38L20.5 26.5L9 23L20.5 19.5L24 8Z"
          fill={accent}
          fillOpacity={0.24}
          stroke={accent}
        />
        <path
          d="M36.5 9.5L37.8 12.7L41 14L37.8 15.3L36.5 18.5L35.2 15.3L32 14L35.2 12.7L36.5 9.5Z"
          fill={softFill}
          stroke={stroke}
          strokeWidth={strokeWidth * 0.75}
        />
      </g>
    ),
  },

  document: {
    id: "document",
    category: "annotation-guide",
    labelZh: "保单条款",
    labelEn: "Policy Document",
    metaphorZh: "合同细则、白皮书与结构化报告",
    domains: ["finance-insurance", "ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <path d="M12 8.5H28.5L36.5 16.5V39.5H12V8.5Z" fill={softFill} stroke={stroke} />
        <path d="M28.5 8.5V16.5H36.5" fill="none" stroke={stroke} />
        <line x1="17" y1="22" x2="31" y2="22" stroke={stroke} />
        <line x1="17" y1="28" x2="29" y2="28" stroke={stroke} />
        <line x1="17" y1="34" x2="24" y2="34" stroke={accent} />
        <circle cx="31" cy="34" r="2.2" fill={accent} stroke="none" />
      </g>
    ),
  },

  "user-host": {
    id: "user-host",
    category: "annotation-guide",
    labelZh: "口播人物",
    labelEn: "Talking-Head Host",
    metaphorZh: "主讲人视角、博主亲测与观点输出",
    domains: ["finance-insurance", "ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <circle cx="21" cy="17.5" r="6.5" fill={softFill} stroke={stroke} />
        <path d="M9.5 39C10.5 31.8 15 28 21 28C27 28 31.5 31.8 32.5 39" fill={softFill} stroke={stroke} />
        <path d="M33.5 14C36.2 16 36.2 21 33.5 23" fill="none" stroke={accent} />
        <path d="M37.2 11C41.2 14.5 41.2 22.5 37.2 26" fill="none" stroke={accent} />
      </g>
    ),
  },

  // ==================== AI 自媒体与通用科技类 (6) ====================
  "cpu-ai": {
    id: "cpu-ai",
    category: "ai-tech",
    labelZh: "AI 芯片算力",
    labelEn: "AI Compute Chip",
    metaphorZh: "大模型底座、GPU 算力与本地推理",
    domains: ["ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <rect x="14" y="14" width="20" height="20" rx="3.5" fill={softFill} stroke={stroke} />
        <rect x="19" y="19" width="10" height="10" rx="1.8" fill={accent} fillOpacity={0.28} stroke={accent} />
        <line x1="19" y1="8.5" x2="19" y2="14" stroke={stroke} />
        <line x1="29" y1="8.5" x2="29" y2="14" stroke={stroke} />
        <line x1="19" y1="34" x2="19" y2="39.5" stroke={stroke} />
        <line x1="29" y1="34" x2="29" y2="39.5" stroke={stroke} />
        <line x1="8.5" y1="19" x2="14" y2="19" stroke={stroke} />
        <line x1="8.5" y1="29" x2="14" y2="29" stroke={stroke} />
        <line x1="34" y1="19" x2="39.5" y2="19" stroke={stroke} />
        <line x1="34" y1="29" x2="39.5" y2="29" stroke={stroke} />
      </g>
    ),
  },

  "terminal-code": {
    id: "terminal-code",
    category: "ai-tech",
    labelZh: "终端代码 CLI",
    labelEn: "Terminal & Code",
    metaphorZh: "AI Coding、命令行自动化与脚本实测",
    domains: ["ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <rect x="7.5" y="10.5" width="33" height="27" rx="4" fill={softFill} stroke={stroke} />
        <line x1="7.5" y1="17.5" x2="40.5" y2="17.5" stroke={stroke} strokeOpacity={0.5} />
        <circle cx="12.5" cy="14" r="1.1" fill={accent} stroke="none" />
        <circle cx="16.5" cy="14" r="1.1" fill={stroke} stroke="none" />
        <path d="M14 23.5L19.5 27.5L14 31.5" fill="none" stroke={accent} />
        <line x1="23.5" y1="31.5" x2="33.5" y2="31.5" stroke={accent} />
      </g>
    ),
  },

  "workflow-nodes": {
    id: "workflow-nodes",
    category: "ai-tech",
    labelZh: "多 Agent 工作流",
    labelEn: "Agent Workflow Nodes",
    metaphorZh: "多代理编排、MCP 工具链与自动化流水线",
    domains: ["ai-creator", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <path d="M16 14H23C25.5 14 26.5 16 26.5 18.5V29.5C26.5 32 27.5 34 30 34H32" fill="none" stroke={stroke} />
        <line x1="16" y1="34" x2="32" y2="14" stroke={accent} strokeOpacity={0.75} />
        <rect x="8" y="9.5" width="8.5" height="8.5" rx="2.2" fill={softFill} stroke={stroke} />
        <rect x="8" y="29.5" width="8.5" height="8.5" rx="2.2" fill={softFill} stroke={stroke} />
        <rect x="31.5" y="9.5" width="8.5" height="8.5" rx="2.2" fill={accent} fillOpacity={0.26} stroke={accent} />
        <rect x="31.5" y="29.5" width="8.5" height="8.5" rx="2.2" fill={accent} fillOpacity={0.26} stroke={accent} />
      </g>
    ),
  },

  "rocket-speed": {
    id: "rocket-speed",
    category: "ai-tech",
    labelZh: "提速发布上线",
    labelEn: "Rocket Speed",
    metaphorZh: "效率飙升、版本发布与爆发增长",
    domains: ["ai-creator", "finance-insurance", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <path
          d="M28.5 9.5C34.5 9 38.5 10 38.5 10C38.5 10 39.5 14 39 20C38.2 25.5 33.5 30 27.5 33.5L15 21C18.5 15 23 10.3 28.5 9.5Z"
          fill={softFill}
          stroke={stroke}
        />
        <circle cx="29" cy="19.5" r="3" fill={accent} fillOpacity={0.28} stroke={accent} />
        <path d="M18 24L11.5 25L9.5 31L15.5 29" fill="none" stroke={stroke} />
        <path d="M24.5 30.5L23.5 37L17.5 39L19.5 33" fill="none" stroke={stroke} />
        <path d="M10.5 37.5L15.5 32.5" stroke={accent} />
      </g>
    ),
  },

  "benchmark-bar": {
    id: "benchmark-bar",
    category: "ai-tech",
    labelZh: "跑分性能对比",
    labelEn: "Benchmark Bars",
    metaphorZh: "大模型基准跑分、横向数据评测",
    domains: ["ai-creator", "finance-insurance", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <line x1="8" y1="39" x2="40" y2="39" stroke={stroke} />
        <rect x="11" y="25" width="6.5" height="14" rx="1.6" fill={softFill} stroke={stroke} />
        <rect x="20.7" y="18" width="6.5" height="21" rx="1.6" fill={softFill} stroke={stroke} />
        <rect x="30.5" y="10" width="6.5" height="29" rx="1.6" fill={accent} fillOpacity={0.28} stroke={accent} />
      </g>
    ),
  },

  "lightbulb-idea": {
    id: "lightbulb-idea",
    category: "ai-tech",
    labelZh: "灵感核心结论",
    labelEn: "Insight Lightbulb",
    metaphorZh: "一句话结论、实操技巧与独家洞察",
    domains: ["ai-creator", "finance-insurance", "general-knowledge"],
    render: ({ stroke, accent, softFill, strokeWidth }) => (
      <g {...STROKE_BASE} strokeWidth={strokeWidth}>
        <path
          d="M18.5 31.5V29.2C14.8 27 12.8 23.2 13.5 18.8C14.3 13.6 18.6 9.8 24 9.8C29.8 9.8 34.5 14.5 34.5 20.3C34.5 24.2 32.4 27.5 29.5 29.2V31.5H18.5Z"
          fill={softFill}
          stroke={stroke}
        />
        <line x1="19.5" y1="35.5" x2="28.5" y2="35.5" stroke={stroke} />
        <line x1="21.5" y1="39.5" x2="26.5" y2="39.5" stroke={accent} />
        <path d="M21 21L23.5 23.5L27.5 18.5" fill="none" stroke={accent} />
      </g>
    ),
  },
  "loupe": financeIcon("loupe", "annotation-guide", "证据放大镜", "Loupe",
    "M16 10a6 6 0 1 1-12 0 6 6 0 1 1 12 0M15 15l6 6", "M7 10h6M10 7v6"),
  "policy-doc": financeIcon("policy-doc", "annotation-guide", "保单条款", "Policy Doc",
    "M5 3h10l4 4v14H5ZM14 3v5h5M9 11h6", "M9 15l2 2 4-3"),
  "stamp-seal": financeIcon("stamp-seal", "annotation-guide", "口径印章", "Stamp Seal",
    "M4 17v-4l5-2V6a3 3 0 1 1 6 0v5l5 2v4Z", "M5 21h14"),
  "warning-triangle": financeIcon("warning-triangle", "protection-risk", "风险预警", "Warning Triangle",
    "M12 3 22 20H2Z", "M12 9v4m0 3v.2"),
  "cross-badge": financeIcon("cross-badge", "protection-risk", "排除事项", "Cross Badge",
    "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0", "M9 9l6 6m0-6-6 6"),
  "bank": financeIcon("bank", "income-dividend", "金融机构", "Bank",
    "M3 9l9-6 9 6ZM3 21h18M5 18h14", "M7 12v3m5-3v3m5-3v3"),
  "calendar-year": financeIcon("calendar-year", "annotation-guide", "保单年度", "Calendar Year",
    "M4 5h16v16H4ZM4 10h16M8 3v4m8-4v4", "M8 15l3 2 5-4"),
  "calculator": financeIcon("calculator", "income-dividend", "保费测算", "Calculator",
    "M5 3h14v18H5ZM9 7h6", "M9 12h.3m5.4 0h.3M9 16h.3m5.4 0h.3"),
  "clock-compound": financeIcon("clock-compound", "income-dividend", "复利周期", "Clock Compound",
    "M20 9a9 9 0 1 0 0 6M20 4v5h-5", "M11 7v5l4 3"),
  "scale-vs": financeIcon("scale-vs", "annotation-guide", "方案权衡", "Scale Vs",
    "M12 3v17m-5 1h10M4 7l16-2", "M6 8l-3 6q3 4 6 0Zm12-2-3 6q3 4 6 0Z"),
  "globe-asset": financeIcon("globe-asset", "income-dividend", "全球资产", "Globe Asset",
    "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18", "M12 3q-8 9 0 18 8-9 0-18"),
  "lock-guaranteed": financeIcon("lock-guaranteed", "protection-risk", "保证部分", "Lock Guaranteed",
    "M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3", "M9 15l2 2 4-4"),
  "spark-bonus": financeIcon("spark-bonus", "income-dividend", "分红演示", "Spark Bonus",
    "M10 4Q9 12 3 13q6 1 7 8 1-7 7-8-6-1-7-9Z", "M18 3v6m-3-3h6"),
  "arrow-step": financeIcon("arrow-step", "income-dividend", "阶梯变化", "Arrow Step",
    "M3 20h6v-5h6v-5h6", "M4 12l9-9m-6 0h6v6"),
  "browser-window": financeIcon("browser-window", "annotation-guide", "浏览器证据", "Browser Window",
    "M3 4h18v16H3ZM3 9h18M7 6.5h.1", "M7 13h10M7 16h6"),
  "bookmark": financeIcon("bookmark", "annotation-guide", "重点标记", "Bookmark",
    "M6 3h12v18l-6-4-6 4Z", "M9 8h6m-6 4h4"),
  "percent-badge": financeIcon("percent-badge", "income-dividend", "比例口径", "Percent Badge",
    "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0", "M8 16l8-8M9 9h.1m5.9 6h.1"),
  "coins-stack": financeIcon("coins-stack", "income-dividend", "累计现金", "Coins Stack",
    "M4 7v10c0 5 16 5 16 0V7M4 7c0-5 16-5 16 0S4 12 4 7Z", "M4 12c0 5 16 5 16 0"),
  "umbrella-cover": financeIcon("umbrella-cover", "protection-risk", "保障范围", "Umbrella Cover",
    "M3 12a9 8 0 0 1 18 0Zm9-8V2", "M12 12v6a3 3 0 0 1-6 0"),
  "receipt": financeIcon("receipt", "annotation-guide", "缴费凭证", "Receipt",
    "M5 3h14v18l-4-2-3 2-3-2-4 2ZM9 7h6", "M9 11h6m-6 4h3"),
};

export const ICON_IDS = Object.keys(ICON_DEFINITIONS) as readonly VisualKitIconId[];

export const ICON_METADATA: readonly VisualKitIconMeta[] = ICON_IDS.map((id) => {
  const { render: _render, ...meta } = ICON_DEFINITIONS[id];
  return meta;
});

export const ICON_REGISTRY: Record<VisualKitIconId, VisualKitIconMeta> = Object.fromEntries(
  ICON_METADATA.map((meta) => [meta.id, meta]),
) as Record<VisualKitIconId, VisualKitIconMeta>;

export function isVisualKitIconId(value: string): value is VisualKitIconId {
  return typeof value === "string" && Object.hasOwn(ICON_DEFINITIONS, value);
}

function resolveIconId(iconId: VisualKitIconId | string): VisualKitIconId {
  return isVisualKitIconId(iconId) ? iconId : "spark";
}

function clampPositive(value: number | undefined, fallback: number, min: number): number {
  const safe = safeNumber(value, fallback);
  return safe >= min ? safe : fallback;
}

export function getIconsByCategory(category: IconCategoryId): readonly VisualKitIconMeta[] {
  return ICON_METADATA.filter((item) => item.category === category);
}

export function getIconsByDomain(domain: VisualKitDomain): readonly VisualKitIconMeta[] {
  return ICON_METADATA.filter((item) => item.domains.includes(domain));
}

export interface VisualKitIconGlyphProps {
  iconId: VisualKitIconId;
  x?: number;
  y?: number;
  size?: number;
  theme?: ThemeKit | ThemeKitId;
  /** Primary stroke color; inherits from theme.text.primary or currentColor if omitted. */
  color?: string;
  /** Secondary accent color; inherits from theme.accent.primary or color if omitted. */
  accentColor?: string;
  /** Translucent fill tint behind closed shapes. */
  softFillColor?: string;
  strokeWidth?: number;
}

/**
 * Pure SVG `<g>` glyph for embedding directly inside parent SVG overlays without nested `<svg>` quirks.
 */
export function VisualKitIconGlyph({
  iconId,
  x = 0,
  y = 0,
  size = 48,
  theme,
  color,
  accentColor,
  softFillColor,
  strokeWidth = 2.4,
}: VisualKitIconGlyphProps): React.ReactElement {
  const resolvedId = resolveIconId(iconId);
  const def = ICON_DEFINITIONS[resolvedId];
  const kit = theme ? resolveThemeKit(theme) : undefined;
  const stroke = color ?? kit?.text.primary ?? "currentColor";
  const accent = accentColor ?? kit?.accent.primary ?? stroke;
  const softFill = softFillColor ?? kit?.accent.softBg ?? "none";
  const safeX = safeNumber(x, 0);
  const safeY = safeNumber(y, 0);
  const safeSize = clampPositive(size, 48, 1);
  const safeStrokeWidth = clampPositive(strokeWidth, 2.4, 0.5);
  const scale = Math.round((safeSize / 48) * 10000) / 10000;

  return (
    <g
      data-icon-id={resolvedId}
      transform={`translate(${safeX}, ${safeY}) scale(${scale})`}
    >
      {def.render({ stroke, accent, softFill, strokeWidth: safeStrokeWidth })}
    </g>
  );
}

export interface VisualKitIconProps extends Omit<VisualKitIconGlyphProps, "x" | "y"> {
  className?: string;
  style?: React.CSSProperties;
  title?: string;
}

/**
 * Standalone transparent-background deterministic SVG icon component.
 */
export function VisualKitIcon({
  iconId,
  size = 48,
  theme,
  color,
  accentColor,
  softFillColor,
  strokeWidth = 2.4,
  className,
  style,
  title,
}: VisualKitIconProps): React.ReactElement {
  const resolvedId = resolveIconId(iconId);
  const meta = ICON_REGISTRY[resolvedId];
  const safeSize = clampPositive(size, 48, 1);
  const safeStrokeWidth = clampPositive(strokeWidth, 2.4, 0.5);
  const ariaLabel = title ?? `${meta.labelZh} (${meta.labelEn})`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={safeSize}
      height={safeSize}
      viewBox="0 0 48 48"
      fill="none"
      role="img"
      aria-label={ariaLabel}
      data-visual-kit-icon={resolvedId}
      className={className}
      style={{ background: "transparent", ...style }}
    >
      {title ? <title>{title}</title> : null}
      <VisualKitIconGlyph
        iconId={resolvedId}
        size={48}
        theme={theme}
        color={color}
        accentColor={accentColor}
        softFillColor={softFillColor}
        strokeWidth={safeStrokeWidth}
      />
    </svg>
  );
}
