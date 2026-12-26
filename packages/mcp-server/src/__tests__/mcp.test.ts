import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { REGISTRY as r, REGISTRY_V1 } from "@milkfish/catalog/registry";
import {
  compileStoryboard, expandStoryboardTemplate, exportStoryboardByFormat,
  STORYBOARD_EXPORT_FORMATS, type StoryboardExportFormat, type StoryboardSpec,
} from "@milkfish/schema";
import * as api from "../index";

const { spec: s, adapters } = r.effects[0]!;
const template = r.templates[0]!;
const p = r.palettes[0]!;
const input = {
  paletteId: p.id,
  aspectRatio: s.defaultAspectRatio,
  shots: [
    {
      shotId: "shot-01",
      effectId: s.id,
      startMs: 0,
      endMs: s.timing.defaultDurationMs,
    },
  ],
};
const url = "https://example.org/api/mcp";
async function rpc(method: string, params: object = {}) {
  const response = await api.handleMcpHttpRequest(
    new Request(url, {
      method: "POST",
      headers: {
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
    r,
  );
  expect(response.headers.get("access-control-allow-origin")).toBe("*");
  expect(response.status).toBe(200);
  const message = await response.json();
  expect(message.error).toBeUndefined();
  return message.result;
}
function expectedExport(board: StoryboardSpec, format: StoryboardExportFormat) {
  const compiled = compileStoryboard(board, r);
  return {
    ...exportStoryboardByFormat(compiled, format),
    shotCount: board.shots.length,
    totalDurationMs: compiled.totalDurationMs,
  };
}

describe("export_storyboard", () => {
  const first = { ...input.shots[0]!, params: s.defaultParams };
  const startMs = first.endMs + 500;
  const second = { ...first, shotId: "second", startMs, endMs: startMs + first.endMs };
  const storyboard = { ...input, title: "Custom board", fps: 30, shots: [first, second] };
  const options = {
    title: "Template export", paletteId: p.id, aspectRatio: template.recommendedAspectRatio,
    fps: 24, targetTool: "remotion" as const,
  };
  const call = (args: object) => rpc("tools/call", { name: "export_storyboard", arguments: args });
  for (const [source, args, board] of [
    ["storyboard", { storyboard }, storyboard],
    ["templateId", { templateId: template.id, ...options }, expandStoryboardTemplate(template, r, options)],
  ] as const) {
    it("returns FCPXML 1.9 markers and XML metadata from " + source, async () => {
      const response = await call({ ...args, format: "fcpxml" });
      expect(response.isError).toBeFalsy();
      expect(response.structuredContent).toMatchObject({
        format: "fcpxml", extension: ".fcpxml", mimeType: "application/xml",
        shotCount: board.shots.length, totalDurationMs: board.shots.at(-1)!.endMs,
      });
      expect(response.structuredContent.content).toContain('<fcpxml version="1.9">');
      expect(response.structuredContent.content).toContain("<marker ");
      expect(JSON.parse(response.content[0].text)).toEqual(response.structuredContent);
    });

    it.each(STORYBOARD_EXPORT_FORMATS)("exports %s from " + source, async format => {
      const response = await call({ ...args, format });
      expect(response.isError).toBeFalsy();
      const expected = expectedExport(board, format);
      expect(response.structuredContent).toEqual(expected);
      expect(JSON.parse(response.content[0].text)).toEqual(expected);
      expect(expected.content.length).toBeGreaterThan(0);
    });
  }

  const withShot = (changes: object) => ({ storyboard: { ...storyboard, shots: [{ ...first, ...changes }] } });
  it.each([
    ["neither source", {}, /exactly one/i],
    ["both sources", { storyboard, templateId: template.id }, /exactly one/i],
    ["misplaced override", { storyboard, fps: 24 }, /templateId/i],
    ["unsupported format", { storyboard, format: "invalid" }, /format/i],
    ["unknown template", { templateId: "missing-template" }, /template/i],
    ["unknown palette", { templateId: template.id, paletteId: "missing-palette" }, /palette/i],
    ["unknown effect", withShot({ effectId: "missing-effect" }), /effect/i],
    ["unknown shot palette", withShot({ paletteOverrideId: "missing-palette" }), /palette/i],
    ["unknown parameter", withShot({ params: { unexpectedField: true } }), /parameter/i],
    ["invalid parameter", withShot({ params: { [Object.keys(s.defaultParams)[0]!]: null } }), /parameter/i],
    ["overlap", { storyboard: { ...storyboard, shots: [first, { ...first, shotId: "overlap" }] } }, /single-track/i],
    ["reverse order", { storyboard: { ...storyboard, shots: [second, first] } }, /single-track/i],
  ] as const)("rejects %s", async (_, args, message) => {
    const response = await call({ format: "srt", ...args });
    expect(response.isError).toBe(true);
    expect(response.content[0].text).toMatch(message);
    expect(response.structuredContent).toBeUndefined();
  });
});

describe("Registry tools", () => {
  it("lists every registered item and derives category counts from its effects", () => {
    expect(api.searchEffects(r).map(e => e.id)).toEqual(r.effects.map(e => e.spec.id));
    expect(api.listPalettes(r)).toEqual(r.palettes);
    expect(api.listStoryboardTemplates(r).map(t => t.id)).toEqual(r.templates.map(t => t.id));
    for (const { id, effectCount } of api.listCategories(r)) {
      expect(api.searchEffects(r, { category: id })).toHaveLength(effectCount);
    }
  });
  it("filters effects and categories", () => {
    expect(api.listCategories(r)).toEqual(r.categories);
    expect(
      api.searchEffects(r, {
        category: s.category,
        aspectRatio: s.defaultAspectRatio,
        keyword: s.nameZh,
        stretchMode: s.timing.stretchMode,
        tag: s.tags[0],
      }),
    ).toContainEqual(expect.objectContaining({ id: s.id }));
    expect(api.searchEffects(r, { keyword: "missing preset !@#" })).toEqual([]);
    expect(
      api.getEffectSpec(r, { id: s.id, targetTool: "remotion" }).adapters,
    ).toEqual({ remotion: adapters.remotion });
    expect(() => api.getEffectSpec(r, { id: "" })).toThrow();
  });
  it("resolves palettes and validates boards", () => {
    expect(api.listPalettes(r, { mode: p.mode })).toEqual(
      r.palettes.filter((x) => x.mode === p.mode),
    );
    expect(api.getPalette(r, { id: p.id })).toEqual(p);
    expect(api.compileStoryboardTool(r, input).totalDurationMs).toBe(
      s.timing.defaultDurationMs,
    );
    expect(() =>
      api.compileStoryboardTool(r, { ...input, paletteId: "" }),
    ).toThrow();
  });
});
describe("MCP Origin policy", () => {
  beforeEach(() => {
    vi.stubEnv("MILKFISH_ALLOWED_ORIGINS", undefined);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  function send(
    method: string,
    origin?: string,
    extra: Record<string, string> = {},
  ) {
    const headers = new Headers(extra);
    if (origin !== undefined) headers.set("Origin", origin);
    if (method === "OPTIONS" && !headers.has("Access-Control-Request-Method"))
      headers.set("Access-Control-Request-Method", "POST");
    return api.handleMcpHttpRequest(new Request(url, { method, headers }), r);
  }

  async function denied(response: Response) {
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: expect.any(String) });
    response.headers.forEach((_, key) =>
      expect(key).not.toMatch(/^access-control-/i),
    );
  }

  it("keeps clients without Origin working", async () => {
    expect((await send("GET")).status).toBe(200);
    expect((await send("OPTIONS")).status).toBe(204);
  });

  it.each([
    "https://example.org",
    "http://localhost:3000",
    "http://127.0.0.1:5173",
    "https://[::1]:9443",
  ])("accepts %s and its preflight", async (origin) => {
    const response = await send("GET", origin);
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe(origin);
    const preflight = await send("OPTIONS", origin, {
      "Access-Control-Request-Method": "DELETE",
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe(origin);
    expect(preflight.headers.get("access-control-allow-methods")).toBe(
      "GET, POST, OPTIONS",
    );
    expect(preflight.headers.get("vary")).toContain("Origin");
    const del = await send("DELETE", origin);
    expect(del.status).toBe(405);
    expect(del.headers.get("allow")).toBe(
      preflight.headers.get("access-control-allow-methods"),
    );
  });

  it("uses the deployment's Host and forwarded protocol for POST", async () => {
    const headers = {
      host: "preview.vercel.app:8443",
      "x-forwarded-proto": "https",
    };
    const origin = "https://preview.vercel.app:8443";
    const response = await api.handleMcpHttpRequest(
      new Request("http://internal:3000/api/mcp", {
        method: "POST",
        headers: {
          ...headers,
          origin,
          accept: "application/json, text/event-stream",
          "content-type": "application/json",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      }),
      r,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe(origin);
    await denied(await send("GET", "http://preview.vercel.app:8443", headers));
    await denied(await send("GET", "https://example.org", headers));
    await denied(await send("GET", "https://other.vercel.app:8443", headers));
  });

  it("matches complete configured origins and ignores invalid entries", async () => {
    vi.stubEnv(
      "MILKFISH_ALLOWED_ORIGINS",
      "*, https://first.test , ,invalid, https://second.test:444/, https://bad.test/path",
    );
    expect((await send("GET", "https://first.test")).status).toBe(200);
    expect((await send("OPTIONS", "https://second.test:444")).status).toBe(204);
    await denied(await send("OPTIONS", "https://second.test"));
    await denied(await send("GET", "https://bad.test"));
    await denied(await send("GET", "https://first.test.evil.test"));
  });

  it.each(["GET", "POST", "DELETE", "OPTIONS"])(
    "rejects disallowed %s before dispatch",
    async (method) => {
      await denied(await send(method, "https://untrusted.test"));
    },
  );

  it.each([
    "",
    "null",
    "not a URL",
    "http://example.org",
    "https://example.org:8443",
    "https://example.org/",
    "https://example.org?x",
    "https://example.org#x",
    "https://user@example.org",
    "https://example.org, https://another.test",
    "http://localhost.evil.test",
    "http://127.1",
    "http://localhost:99999",
    "ftp://localhost",
  ])("denies malformed or nonmatching origin %j", async (origin) => {
    await denied(await send("OPTIONS", origin));
  });
});

describe("Canonical AI index", () => {
  it("includes both interfaces and every registry entry with its metadata", () => {
    const text = api.renderLlmsTxt(r, "https://example.org/");
    expect(text).toContain("Supported export formats include " + STORYBOARD_EXPORT_FORMATS.join(", ") + ".");
    expect(text).toMatch(/Supported export formats include .*\bfcpxml\b/);
    const lines = text.split("\n");
    for (const title of ["Interfaces", "Categories", "Palettes", "Effects"])
      expect(lines).toContain("## " + title);
    expect(text).toContain("(https://example.org/api/mcp)");
    expect(text).toContain("(https://example.org/registry.json)");
    expect(text).toContain("(https://example.org/registry.json?v=2)");
    for (const t of r.templates) {
      expect(text).toContain(t.id);
      expect(text).toContain(t.descriptionZh);
    }
    for (const c of r.categories) {
      const line = lines.find((l) => l.startsWith("- " + c.id + " ·"));
      for (const part of [
        c.name,
        c.nameZh,
        "effectCount=" + c.effectCount,
        c.description,
      ])
        expect(line).toContain(part);
    }
    for (const palette of r.palettes) {
      const line = lines.find((l) => l.startsWith("- " + palette.id + " ·"));
      for (const part of [
        palette.name,
        palette.nameZh,
        "mode=" + palette.mode,
        JSON.stringify(palette.tokens),
      ])
        expect(line).toContain(part);
    }
    for (const { spec } of r.effects) {
      const line = lines.find((l) =>
        l.startsWith(
          "- [" + spec.id + "](https://example.org/spec/" + spec.id + ".md)",
        ),
      );
      for (const part of [
        spec.name,
        spec.nameZh,
        "category=" + spec.category,
        "defaultDurationMs=" + spec.timing.defaultDurationMs,
        "stretchMode=" + spec.timing.stretchMode,
        spec.summary,
      ])
        expect(line).toContain(part);
    }
  });
  it("uses the same index with relative links for the MCP resource", async () => {
    const index = api.renderLlmsTxt(r);
    expect(index).toMatch(/Supported export formats include .*\bfcpxml\b/);
    expect(index).toContain("(/spec/" + s.id + ".md)");
    expect(index).toContain("(/registry.json)");
    expect(index).toContain("(/api/mcp)");
    expect(
      (await rpc("resources/read", { uri: "milkfish://llms.txt" })).contents[0]
        .text,
    ).toBe(index);
  });
});

describe("Stateless HTTP", () => {
  it("supports CORS, discovery and initialization", async () => {
    expect(
      (
        await api.handleMcpHttpRequest(
          new Request(url, { method: "OPTIONS" }),
          r,
        )
      ).status,
    ).toBe(204);
    expect((await api.handleMcpHttpRequest(new Request(url), r)).status).toBe(
      200,
    );
    expect(
      (
        await rpc("initialize", {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "test", version: "1" },
        })
      ).serverInfo.name,
    ).toBe("milkfish");
  });
  it("invokes all tools", async () => {
    const plan = { settings: { title: "测试", aspectRatio: "16:9" as const, fps: 30, paletteId: p.id },
      beats: [{ id: "intro", startMs: 0, endMs: 2400, text: "看懂数据", intent: "hook" as const }] };
    const cases = [
      ["plan_storyboard_from_script", plan, api.planningExtension.run(plan, r)],
      ["list_categories", {}, r.categories],
      [
        "search_effects",
        { keyword: s.id },
        api.searchEffects(r, { keyword: s.id }),
      ],
      ["get_effect_spec", { id: s.id }, r.effects[0]],
      ["list_palettes", {}, r.palettes],
      ["get_palette", { id: p.id }, p],
      ["compile_storyboard", input, api.compileStoryboardTool(r, input)],
      ["list_storyboard_templates", {}, api.listStoryboardTemplates(r)],
      ["compile_template_storyboard", { templateId: template.id }, {
        template,
        compiled: compileStoryboard(expandStoryboardTemplate(template, r), r),
      }],
      ["export_storyboard", { templateId: template.id, format: "srt" },
        expectedExport(expandStoryboardTemplate(template, r), "srt")],
    ] as const;
    const listed = (await rpc("tools/list")).tools as { name: string }[];
    expect(listed.map(tool => tool.name).sort()).toEqual(cases.map(([name]) => name).sort());
    for (const [name, args, expected] of cases) {
      const result = await rpc("tools/call", { name, arguments: args });
      expect(result.isError).toBeFalsy();
      expect(JSON.parse(result.content[0].text)).toEqual(expected);
    }
    expect(
      (await rpc("tools/call", { name: "get_palette", arguments: { id: "!" } }))
        .isError,
    ).toBe(true);
  });
  it("reads static and templated resources", async () => {
    for (const uri of [
      "milkfish://registry",
      "milkfish://llms.txt",
      "milkfish://effect/" + s.id,
    ]) {
      expect((await rpc("resources/read", { uri })).contents[0].text).toContain(
        s.id,
      );
    }
  });
});

describe("Template tools and versioned resources", () => {
  it("serves strict v1 and full v2 snapshots", async () => {
    for (const [uri, snapshot] of [
      ["milkfish://registry", REGISTRY_V1],
      ["milkfish://registry/v2", r],
    ] as const) {
      const { contents } = await rpc("resources/read", { uri });
      expect(JSON.parse(contents[0].text)).toStrictEqual(snapshot);
    }
    expect(api.listStoryboardTemplates(REGISTRY_V1)).toEqual([]);
  });

  it("returns canonical Markdown for both resource templates", async () => {
    for (const name of ["effect", "spec"]) {
      const uri = "milkfish://" + name + "/" + s.id;
      const { contents } = await rpc("resources/read", { uri });
      expect(contents[0]).toEqual({
        uri, mimeType: "text/markdown",
        text: api.renderEffectMarkdown(r.effects[0]!, r.palettes),
      });
    }
  });

  it("publishes the complete template catalog through both discovery paths", async () => {
    const read = async (uri: string) =>
      JSON.parse((await rpc("resources/read", { uri })).contents[0].text);
    expect(await read("milkfish://registry")).not.toHaveProperty("templates");
    const snapshot = await read("milkfish://registry/v2");
    expect(snapshot.templates).toEqual(r.templates);
    const result = await rpc("tools/call", { name: "list_storyboard_templates", arguments: {} });
    expect(result.structuredContent.items).toEqual(r.templates.map(({ shots, ...info }) => ({
      ...info, effectIds: shots.map((shot) => shot.effectId), shotCount: shots.length,
    })));
  });

  it.each(r.templates)("filters and compiles $id with overrides", async (t) => {
    const { shots, ...info } = t;
    const list = await rpc("tools/call", {
      name: "list_storyboard_templates",
      arguments: { vertical: t.vertical, keyword: t.nameZh },
    });
    expect(list.structuredContent.items).toEqual([{
      ...info, shotCount: shots.length, effectIds: shots.map((x) => x.effectId),
    }]);
    expect(api.listStoryboardTemplates(r, { keyword: "no match !" })).toEqual([]);
    const options = {
      title: "Custom", fps: 25, aspectRatio: t.recommendedAspectRatio,
      paletteId: p.id, targetTool: "remotion" as const,
      shotOverrides: [{ index: 0, notes: "Override", paletteOverrideId: p.id }],
    };
    const response = await rpc("tools/call", {
      name: "compile_template_storyboard",
      arguments: { templateId: t.id, ...options },
    });
    expect(response.structuredContent).toEqual({
      template: t,
      compiled: compileStoryboard(expandStoryboardTemplate(t, r, options), r),
    });
  });

  it.each([
    { templateId: "!" },
    { paletteId: "!" },
    { fps: 0 },
    { aspectRatio: "2:3" },
    { shotOverrides: [{ index: template.shots.length }] },
    { shotOverrides: [{ index: 0 }, { index: 0 }] },
    { shotOverrides: [{ index: 0, durationMs: 1 }] },
    { shotOverrides: [{ index: 0, paletteOverrideId: "!" }] },
    { shotOverrides: [{ index: 0, params: [] }] },
  ])("rejects invalid template input %j", async (invalid) => {
    const response = await rpc("tools/call", {
      name: "compile_template_storyboard",
      arguments: { templateId: template.id, ...invalid },
    });
    expect(response.isError).toBe(true);
    expect(response.content[0].text).toBeTruthy();
  });
});

describe("V2 asset discovery and planning over HTTP MCP", () => {
  const call = (name: string, args: object) => rpc("tools/call", { name, arguments: args });
  it("returns domain-specific groups and searchable assets without changing old queries", async () => {
    for (const domain of ["effects", "typography", "stickers", "palettes", "recipes"]) {
      const groups = (await call("list_categories", { domain })).structuredContent.items;
      const group = groups.find((g: { count: number }) => g.count > 0);
      const matches = (await call("search_effects", { domain, group: group.id })).structuredContent.items;
      expect(matches).toHaveLength(group.count);
      expect(matches.length).toBeGreaterThan(0);
    }
  });
  it("compiles the insurance fixture through HTTP and exports all four beats", async () => {
    const { insuranceExample, parseAnnotatedScript } = await import("@milkfish/planner");
    const args = { settings: { title: "模拟口播", paletteId: p.id, fps: 30, aspectRatio: "9:16" },
      recipeId: "insurance-talk", beats: parseAnnotatedScript(insuranceExample) };
    const result = await call("plan_storyboard_from_script", args);
    expect(result.isError).toBeFalsy();
    const storyboard = result.structuredContent;
    expect(storyboard.shots).toHaveLength(4);
    expect(storyboard.shots[1].overlay.text).toBe("6.49%");
    const exported = await call("export_storyboard", { storyboard, format: "jianying-json" });
    expect(exported.structuredContent.content).toContain("波动可回撤");
    expect(exported.structuredContent.content).toContain("impact-boom");
    expect(exported.structuredContent.content).toContain("pip-br");
  });
  it("passes the planned board directly to export_storyboard", async () => {
    const response = await call("plan_storyboard_from_script", {
      settings: { title: "对比", paletteId: p.id, fps: 30, aspectRatio: "16:9" },
      beats: [{ id: "proof", intent: "evidence", startMs: 0, endMs: 3200, text: "甲:12，乙:18" }],
    });
    expect(response.isError).toBeFalsy();
    const storyboard = response.structuredContent;
    expect(storyboard.shots[0].params.series[1].value).toBe(18);
    const exported = await call("export_storyboard", { storyboard, format: "jianying-json" });
    expect(exported.structuredContent.content).toContain("ink-ring");
  });
});
