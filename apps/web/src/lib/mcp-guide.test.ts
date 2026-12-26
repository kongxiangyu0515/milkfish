import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "../app/api/mcp/route";
import { GET as registry } from "../app/registry.json/route";
import { McpConnectModal } from "../components/McpConnectModal";
import { Connect } from "../components/Shared";
import { I18nProvider } from "./i18n";
import { buildGuide, checkMcpHealth, mcpTools, stdioConfig, writingPrompt, type McpTool } from "./mcp-guide";
import { mcpMessages } from "./messages-mcp";

const origin = "https://studio.example.org:8443";
const chinese = /[\p{Script=Han}\u3000-\u303f\uff00-\uffef]/u;
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("MCP setup and zero-config guide", () => {
  it.each([
    ["claude", "milkfish-claude-desktop-config.json"],
    ["cursor", "mcp.json"],
    ["orca", "milkfish-orca-mcp.json"],
    ["other", "milkfish-mcp-config.json"],
  ] as const)("builds %s JSON from the current origin", (tool, filename) => {
    for (const base of [origin, "http://workbench.example.org:4123"]) {
      const guide = buildGuide(tool, base, "zh");
      expect(guide.filename).toBe(filename);
      expect(guide.text).toBe(guide.content);
      const url = base + "/api/mcp";
      expect(JSON.parse(guide.content)).toEqual({
        mcpServers: { milkfish: tool === "cursor" ? { url } : { type: "http", url } },
      });
    }
  });

  it("packages the Jianying prompt and all instructions in a Markdown guide", () => {
    const guide = buildGuide("jianying", origin, "zh");
    expect(guide.filename).toBe("milkfish-jianying-workflow-guide.md");
    expect(guide.text).toBe(writingPrompt(origin, "zh"));
    expect(guide.text).toContain(origin + "/llms.txt");
    expect(guide.text).toContain("[花字: 名称 | MF-TY-###]");
    expect(guide.content).toContain(guide.text);
    guide.instructions.forEach(step => expect(guide.content).toContain(step));
    expect(JSON.parse(stdioConfig("zh")).mcpServers.milkfish).toEqual({
      command: "npm", args: ["--prefix", "<你的本地仓库绝对路径>", "run", "--silent", "mcp:stdio"],
    });
  });

  it("keeps five three-step workflows and the full dictionary bilingual", () => {
    expect(Object.keys(mcpTools)).toHaveLength(5);
    for (const [zh, en] of Object.entries(mcpMessages)) {
      expect(zh).not.toMatch(/(?:花字|动效|分镜|剪映|贴纸|套餐|体检|配置)\s*[·/|]?\s*(?:Text|Motion|Storyboard|Jianying|Sticker|Template|Check|Config)\b/i);
      expect(en.trim()).not.toBe("");
      expect(en).not.toMatch(chinese);
    }
    for (const id of Object.keys(mcpTools) as McpTool[]) {
      const zh = buildGuide(id, origin, "zh");
      const en = buildGuide(id, origin, "en");
      expect(zh.instructions).toHaveLength(3);
      expect(zh.instructions.every(step => chinese.test(step))).toBe(true);
      expect(en.instructions).toHaveLength(3);
      expect(JSON.stringify(en)).not.toMatch(chinese);
    }
    expect(stdioConfig("en")).not.toMatch(chinese);
  });
});

describe("same-origin connection check", () => {
  it("checks all three live route handlers in order with a fresh timeout per step", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const request = vi.fn<typeof fetch>(async (path, options) => {
      const req = new Request(origin + path, options);
      if (path === "/registry.json?v=2") return registry(req);
      return options?.method === "POST" ? POST(req) : GET(req);
    });
    expect(await checkMcpHealth(request)).toEqual({
      status: "green", reason: "ready", ms: expect.any(Number), tools: 10, assets: 1012, templates: 15,
    });
    expect(request.mock.calls.map(([path, init]) => [path, init?.method])).toEqual([
      ["/api/mcp", "GET"], ["/api/mcp", "POST"], ["/registry.json?v=2", "GET"],
    ]);
    expect(timeout.mock.calls.filter(([ms]) => ms === 4000)).toHaveLength(3);
    for (const [, init] of request.mock.calls) {
      expect(init?.mode).toBe("same-origin");
      expect(init?.signal).toBeInstanceOf(AbortSignal);
    }
    const post = request.mock.calls[1]![1]!;
    expect(new Headers(post.headers).get("accept")).toBe("application/json, text/event-stream");
    expect(JSON.parse(String(post.body))).toEqual({ jsonrpc: "2.0", id: 1, method: "tools/list" });
  });

  it.each([[10, "index"], [0, "tools"]] as const)("degrades for missing data with %i tools", async (n, reason) => {
    const request = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ name: "milkfish" }))
      .mockResolvedValueOnce(Response.json({ result: { tools: Array(n).fill({}) } }))
      .mockResolvedValueOnce(Response.json({ assets: { semanticIndex: [1] } }));
    expect(await checkMcpHealth(request)).toMatchObject({ status: "yellow", reason, tools: n, assets: 0 });
  });

  it.each([
    new Response(null, { status: 500 }), Response.json({ name: "other" }), new Response("not JSON"),
  ])("rejects a missing or invalid service without exposing technical errors", async response => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(response);
    expect(await checkMcpHealth(request)).toEqual({ status: "red", reason: "connection" });
    expect(request).toHaveBeenCalledOnce();
  });

  it.each(["TimeoutError", "AbortError", "TypeError"])("handles %s during discovery", async name => {
    const request = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ name: "milkfish" }))
      .mockRejectedValueOnce(new DOMException("private error details", name));
    expect(await checkMcpHealth(request)).toEqual({
      status: "red", reason: name === "TypeError" ? "connection" : "timeout",
    });
  });
});

describe("MCP modal SSR", () => {
  it.each(["zh", "en"] as const)("renders %s with collapsed developer tools", lang => {
    const render = (component: typeof McpConnectModal) => renderToStaticMarkup(
      createElement(I18nProvider, { initialLang: lang, children: createElement(component, { close: vi.fn() }) }),
    );
    const html = render(McpConnectModal);
    expect(html).toBe(render(Connect));
    expect(html).toContain('data-testid="mcp-health-check"');
    expect(html.match(/data-tool=/g)).toHaveLength(5);
    expect(html).toContain('<details class="mcpDevDetails">');
    expect(html).not.toMatch(/<details[^>]*\bopen\b/);
    for (const value of ["/api/mcp", "/llms.txt", "/registry.json?v=2", "/spec/{id}.md", "npm run mcp:stdio", "MILKFISH_ALLOWED_ORIGINS"]) {
      expect(html).toContain(value);
    }
    if (lang === "en") {
      expect(html).not.toMatch(chinese);
      expect(html).toContain("Open Script Recipes");
    } else {
      expect(html).toContain("让 AI 直接帮你选效果、排分镜");
      expect(html).toContain("去分镜篮导剪映草稿");
      expect(html).not.toContain("Copy Config");
    }
    vi.stubGlobal("window", { location: { origin } });
    expect(render(Connect)).toContain(origin + "/api/mcp");
  });
});
