import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import { REGISTRY, REGISTRY_V1 } from "@milkfish/catalog/registry";
import {
  compileStoryboard, expandStoryboardTemplate, exportStoryboardFcpxml,
  RegistrySnapshotV1Schema, RegistrySnapshotV2Schema,
} from "@milkfish/schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

describe("Milkfish MCP over child-process stdio", () => {
  const client = new Client({ name: "milkfish-stdio-test", version: "1.0.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      createRequire(import.meta.url).resolve("tsx/cli"),
      fileURLToPath(new URL("../stdio.ts", import.meta.url)),
    ],
  });

  beforeAll(async () => {
    await client.connect(transport);
    expect(transport.pid).toBeGreaterThan(0);
  }, 30_000);

  afterAll(async () => {
    try {
      await client.close();
    } finally {
      // Also shut down the child if initialization failed before the client attached.
      await transport.close();
    }
  }, 10_000);

  async function read(uri: string) {
    const { contents } = await client.readResource({ uri });
    expect(contents).toHaveLength(1);
    const resource = contents[0]!;
    expect(resource.uri).toBe(uri);
    if (!("text" in resource)) throw new Error("Expected text from " + uri);
    return resource.text;
  }

  it("discovers the complete tool contract", async () => {
    const { tools } = await client.listTools();
    expect(tools.map(tool => tool.name).sort()).toEqual([
      "compile_storyboard", "compile_template_storyboard", "export_storyboard",
      "get_effect_spec", "get_palette", "list_categories", "list_palettes",
      "list_storyboard_templates", "plan_storyboard_from_script", "search_effects",
    ]);
  });

  it("lists static resources and both Markdown aliases for every effect", async () => {
    const { resources } = await client.listResources();
    expect(resources.map(resource => resource.uri)).toEqual(expect.arrayContaining([
      "milkfish://registry", "milkfish://registry/v2", "milkfish://llms.txt",
      ...REGISTRY.effects.flatMap(({ spec }) => [
        "milkfish://effect/" + spec.id, "milkfish://spec/" + spec.id,
      ]),
    ]));
  });

  it("serves a strict v1 projection and the complete v2 registry", async () => {
    const v1 = JSON.parse(await read("milkfish://registry"));
    expect(v1.schemaVersion).toBe("1.0.0");
    expect(v1).not.toHaveProperty("templates");
    expect(RegistrySnapshotV1Schema.parse(v1)).toEqual(REGISTRY_V1);
    const v2 = RegistrySnapshotV2Schema.parse(JSON.parse(await read("milkfish://registry/v2")));
    expect(v2.schemaVersion).toBe("2.0.0");
    expect(v2.templates.length).toBeGreaterThan(0);
    expect(v2).toEqual(REGISTRY);
  });

  it("advertises FCPXML export and returns identical effect and spec Markdown", async () => {
    const index = await read("milkfish://llms.txt");
    expect(index).toContain("export_storyboard");
    expect(index).toContain("fcpxml");
    const id = REGISTRY.effects[0]!.spec.id;
    const effect = await read("milkfish://effect/" + id);
    expect(effect).toContain(id);
    expect(await read("milkfish://spec/" + id)).toBe(effect);
  });

  it("exports a discovered v2 template as a complete FCPXML 1.9 document", async () => {
    const registry = RegistrySnapshotV2Schema.parse(JSON.parse(await read("milkfish://registry/v2")));
    const template = registry.templates.find(t => t.vertical === "general" && t.recommendedAspectRatio === "9:16")
      ?? registry.templates[0]!;
    const compiled = compileStoryboard(expandStoryboardTemplate(template, registry), registry);
    const result = await client.callTool({
      name: "export_storyboard", arguments: { templateId: template.id, format: "fcpxml" },
    });
    expect(result.isError).not.toBe(true);
    expect(result.structuredContent).toMatchObject({
      format: "fcpxml", extension: ".fcpxml", mimeType: "application/xml",
      shotCount: template.shots.length, totalDurationMs: compiled.totalDurationMs,
    });
    const xml = CallToolResultSchema.parse(result).structuredContent?.content;
    expect(xml).toBe(exportStoryboardFcpxml(compiled));
    expect(xml).toMatch(/^<\?xml version="1\.0" encoding="UTF-8"\?>/);
    expect(xml).toContain('<fcpxml version="1.9">');
    expect(xml).toContain("<marker ");
    expect(xml).toMatch(/<\/fcpxml>\s*$/);
  }, 20_000);

  it.each(["neither", "both"])("rejects %s export sources and keeps the session alive", async mode => {
    const template = REGISTRY.templates[0]!;
    const sources = mode === "both"
      ? { templateId: template.id, storyboard: expandStoryboardTemplate(template, REGISTRY) }
      : {};
    const result = await client.callTool({
      name: "export_storyboard", arguments: { format: "fcpxml", ...sources },
    });
    expect(result.isError).toBe(true);
    expect(result.content).toMatchObject([{ type: "text", text: expect.stringMatching(/exactly one/i) }]);
    await client.ping();
  });
});
