import type { Lang } from "./i18n";
import { mcpMessages } from "./messages-mcp";

export function tMcp(zh: string, lang: Lang) {
  return lang === "zh" ? zh : mcpMessages[zh] ?? zh;
}

export const mcpTools = {
  jianying: {
    title: "剪映", hint: "最省心 · 无需配代码",
    filename: "milkfish-jianying-workflow-guide.md",
    steps: [
      "在工作台挑选花字或动效，加入分镜篮。",
      "在分镜篮选择「导出剪映混合双轨草稿」。",
      "按导出提示在剪映中打开草稿，继续剪辑和配音。",
    ],
  },
  claude: {
    title: "Claude Desktop", hint: "桌面聊天 · 推荐新手",
    filename: "milkfish-claude-desktop-config.json",
    steps: [
      "在 Claude Desktop 的设置中打开「开发者」，选择「编辑配置」。",
      "将配置合并到 claude_desktop_config.json。若仅支持本地命令，请用下方高级配置里的本地模板并填写仓库路径。",
      "重启 Claude，试着说「帮我给这段口播配分镜」。",
    ],
  },
  cursor: {
    title: "Cursor", hint: "编辑器内直接调用", filename: "mcp.json",
    steps: [
      "打开 Cursor 设置，在工具与集成中新增 MCP 服务。",
      "粘贴配置，或将下载的内容合并到项目的 .cursor/mcp.json。",
      "状态灯变绿后，在对话中让助手调用 milkfish 选效。",
    ],
  },
  orca: {
    title: "Orca", hint: "多代理工作台原生接入", filename: "milkfish-orca-mcp.json",
    steps: [
      "打开 Orca 设置，在 MCP 服务器中添加自定义服务。",
      "选择远程连接地址（HTTP），粘贴服务地址或导入配置。",
      "刷新工具列表，试试搜索效果、按口播稿自动排分镜。",
    ],
  },
  other: {
    title: "其他 AI 工具", hint: "通用标准接口 · 免密钥", filename: "milkfish-mcp-config.json",
    steps: [
      "在工具设置中添加服务，选择远程连接地址（HTTP）。",
      "粘贴下方服务地址，无需登录或密钥。",
      "如果工具不支持 MCP，请把下方的索引链接或内容发给助手。",
    ],
  },
} as const;

export type McpTool = keyof typeof mcpTools;

export function writingPrompt(origin: string, lang: Lang) {
  return [
    tMcp("请阅读资产索引和第二版注册表，为下面的口播稿逐句选效。", lang),
    origin + "/llms.txt",
    origin + "/registry.json?v=2",
    tMcp("若链接无法访问，请先向我索取索引内容。保留原文，只用可核实的名称和编号，不要编造。", lang),
    tMcp("在重点句后按 [花字: 名称 | MF-TY-###] 标注，再列出分镜、建议时长和剪映操作。", lang),
    tMcp("口播稿（在这里粘贴）", lang),
  ].join("\n");
}

function config(milkfish: object) {
  return JSON.stringify({ mcpServers: { milkfish } }, null, 2);
}

export function stdioConfig(lang: Lang) {
  return config({
    command: "npm",
    args: ["--prefix", "<" + tMcp("你的本地仓库绝对路径", lang) + ">", "run", "--silent", "mcp:stdio"],
  });
}

export function buildGuide(tool: McpTool, origin: string, lang: Lang) {
  const { filename, steps } = mcpTools[tool];
  const instructions = steps.map(step => tMcp(step, lang));
  const url = origin + "/api/mcp";
  const text = tool === "jianying" ? writingPrompt(origin, lang)
    : config(tool === "cursor" ? { url } : { type: "http", url });
  const content = tool === "jianying"
    ? ["# " + tMcp("剪映协同速查卡", lang), "", ...instructions.map((step, i) => (i + 1) + ". " + step), "", text].join("\n")
    : text;
  return { filename, instructions, text, content };
}

export function downloadGuide({ filename, content }: ReturnType<typeof buildGuide>) {
  const mime = filename.endsWith(".md") ? "text/markdown" : "application/json";
  const anchor = document.createElement("a");
  const url = URL.createObjectURL(new Blob([content], { type: mime + ";charset=utf-8" }));
  try {
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export type McpHealth =
  | { status: "red"; reason: "timeout" | "connection" }
  | { status: "green" | "yellow"; reason: "ready" | "tools" | "index";
      ms: number; tools: number; assets: number; templates: number };

function count(items: unknown) {
  return Array.isArray(items) ? items.length : 0;
}

export async function checkMcpHealth(request = fetch): Promise<McpHealth> {
  async function read(path: string, init?: RequestInit) {
    const response = await request(path, {
      method: "GET", mode: "same-origin", cache: "no-store",
      signal: AbortSignal.timeout(4000), ...init,
    });
    if (response.status !== 200) throw new Error();
    return response.json();
  }

  try {
    const start = performance.now();
    const server = await read("/api/mcp");
    if (server?.name !== "milkfish") return { status: "red", reason: "connection" };
    const ms = Math.round(performance.now() - start);
    const rpc = await read("/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    if (rpc?.error) return { status: "red", reason: "connection" };
    const tools = count(rpc?.result?.tools);
    const registry = await read("/registry.json?v=2");
    // semanticIndex overlaps the effect, typography and sticker collections.
    const domains = [registry?.effects, registry?.palettes, registry?.assets?.typography,
      registry?.assets?.stickers, registry?.assets?.recipes].map(count);
    const assets = domains.reduce((total, size) => total + size, 0);
    const templates = count(registry?.templates);
    const reason = tools < 10 ? "tools"
      : domains.includes(0) || assets < 1012 || templates < 15 ? "index" : "ready";
    return { status: reason === "ready" ? "green" : "yellow", reason, ms, tools, assets, templates };
  } catch (error) {
    const timeout = error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name);
    return { status: "red", reason: timeout ? "timeout" : "connection" };
  }
}
