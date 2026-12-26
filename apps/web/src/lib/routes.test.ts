import { expect, it } from "vitest";
import { REGISTRY, REGISTRY_V1 } from "@milkfish/catalog/registry";
import { STORYBOARD_EXPORT_FORMATS } from "@milkfish/schema";
import { renderEffectMarkdown, renderLlmsTxt } from "@milkfish/mcp-server";
import { GET as registry } from "../app/registry.json/route";
import { GET as spec } from "../app/spec/[id]/route";
import { POST } from "../app/api/mcp/route";
import { GET as index } from "../app/llms.txt/route";

const origin = "https://example.org";
it.each(["", "?v=1", "?v=2", "?v=3"])("projects /registry.json%s", async (query) => {
  const response = registry(new Request(origin + "/registry.json" + query));
  expect(response.headers.get("access-control-allow-origin")).toBe("*");
  expect(await response.json()).toStrictEqual(query === "?v=2" ? REGISTRY : REGISTRY_V1);
});

it("uses the canonical index with both registry links", async () => {
  const response = index(new Request(origin + "/llms.txt"));
  expect(await response.text()).toBe(renderLlmsTxt(REGISTRY, origin));
});

it("documents every live MCP tool and storyboard export format in /llms.txt", async () => {
  const text = await index(new Request(origin + "/llms.txt")).text();
  const response = await POST(new Request(origin + "/api/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  }));
  const tools: { name: string }[] = (await response.json()).result.tools;
  const section = text.split("## MCP tools\n")[1]!.split("\n## ")[0]!;
  const documented = Array.from(section.matchAll(/^- (\w+) /gm), match => match[1]);
  expect(documented).toContain("export_storyboard");
  expect(documented.sort()).toEqual(tools.map(tool => tool.name).sort());
  for (const format of STORYBOARD_EXPORT_FORMATS) expect(section).toContain(format);
});

it.each(REGISTRY.effects)("serves both Markdown URLs for $spec.id", async (entry) => {
  const expected = renderEffectMarkdown(entry, REGISTRY.palettes);
  for (const id of [entry.spec.id, entry.spec.id + ".md"]) {
    const response = await spec(new Request(origin + "/spec/" + id), {
      params: Promise.resolve({ id }),
    });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(expected);
  }
});

it("keeps v1 strict and lists every v2 template over HTTP and MCP", async () => {
  const v1 = await registry(new Request(origin + "/registry.json")).json();
  expect(v1).not.toHaveProperty("templates");
  const v2 = await registry(new Request(origin + "/registry.json?v=2")).json();
  const text = await index(new Request(origin + "/llms.txt")).text();
  const response = await POST(new Request(origin + "/api/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "tools/call",
      params: { name: "list_storyboard_templates", arguments: {} },
    }),
  }));
  expect(response.status).toBe(200);
  const { items } = (await response.json()).result.structuredContent;
  expect(items).toHaveLength(REGISTRY.templates.length);
  for (const [i, t] of REGISTRY.templates.entries()) {
    expect(items[i].id).toBe(t.id);
    expect(v2.templates[i]).toEqual(t);
    expect(text).toContain(t.id);
  }
});
