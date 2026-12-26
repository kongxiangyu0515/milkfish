import {
  McpServer,
  ResourceTemplate,
} from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  AssetDomainSchema, checkParamKeys,
  AspectRatioSchema,
  compileStoryboard,
  exportStoryboardByFormat,
  StoryboardExportFormatSchema,
  StoryboardSpecSchema,
  StretchModeSchema,
  StoryboardShotSchema,
  StoryboardTemplateSchema,
  normalizeRegistrySnapshot,
  projectRegistryV1,
  TargetToolIdSchema,
  type RegistrySnapshot,
} from "@milkfish/schema";
import { planningExtension } from "./planning";
import * as tools from "./tools";

function result(value: object) {
  const structuredContent: Record<string, unknown> = Array.isArray(value)
    ? { items: value }
    : { ...value };
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value) }],
    structuredContent,
  };
}

export function createMilkfishMcpServer(snapshot: RegistrySnapshot) {
  const registry = snapshot.schemaVersion === "2.0.0"
    ? snapshot
    : normalizeRegistrySnapshot(snapshot);
  const server = new McpServer({
    name: "milkfish",
    version: snapshot.schemaVersion,
  });
  const id = z.string().min(1);
  const targetTool = TargetToolIdSchema.optional();
  const templateOptions = {
    title: z.string().optional(),
    aspectRatio: AspectRatioSchema.optional(),
    fps: z.number().positive().optional(),
    paletteId: id.optional(),
    targetTool,
  };
  server.registerTool(
    "list_categories",
    {
      description: tools.toolDescriptions.list_categories,
      inputSchema: { domain: AssetDomainSchema.optional() },
    },
    async ({ domain }) => result(domain ? tools.listGroups(registry, domain) : tools.listCategories(registry)),
  );
  server.registerTool(
    "search_effects",
    {
      description: tools.toolDescriptions.search_effects,
      inputSchema: {
        domain: AssetDomainSchema.optional(), group: id.optional(),
        category: id.optional(),
        keyword: z.string().optional(),
        tag: id.optional(),
        aspectRatio: AspectRatioSchema.optional(),
        stretchMode: StretchModeSchema.optional(),
      },
    },
    async ({ domain = "effects", ...filters }) => result(tools.searchAssets(registry, domain, filters)),
  );
  server.registerTool(
    "get_effect_spec",
    {
      description: tools.toolDescriptions.get_effect_spec,
      inputSchema: { id, targetTool },
    },
    async (input) => result(tools.getEffectSpec(registry, input)),
  );
  server.registerTool(
    "list_palettes",
    {
      description: tools.toolDescriptions.list_palettes,
      inputSchema: { mode: z.enum(["light", "dark", "wireframe"]).optional() },
    },
    async (input) => result(tools.listPalettes(registry, input)),
  );
  server.registerTool(
    "get_palette",
    {
      description: tools.toolDescriptions.get_palette,
      inputSchema: { id },
    },
    async (input) => result(tools.getPalette(registry, input)),
  );
  server.registerTool(
    "compile_storyboard",
    {
      description: tools.toolDescriptions.compile_storyboard,
      inputSchema: {
        title: z.string().optional(),
        aspectRatio: AspectRatioSchema.optional(),
        fps: z.number().positive().optional(),
        paletteId: id,
        targetTool,
        shots: z.array(StoryboardShotSchema).min(1),
      },
    },
    async (input) => result(tools.compileStoryboardTool(registry, input)),
  );

  server.registerTool(
    "list_storyboard_templates",
    {
      description: tools.toolDescriptions.list_storyboard_templates,
      inputSchema: {
        vertical: StoryboardTemplateSchema.shape.vertical.optional(),
        keyword: z.string().optional(),
      },
    },
    async (input) => result(tools.listStoryboardTemplates(registry, input)),
  );
  server.registerTool(
    "compile_template_storyboard",
    {
      description: tools.toolDescriptions.compile_template_storyboard,
      inputSchema: {
        templateId: id,
        ...templateOptions,
        shotOverrides: z.array(z.object({
          index: z.number().int().nonnegative(),
          durationMs: z.number().positive().optional(),
          paletteOverrideId: id.optional(),
          params: z.record(z.unknown()).optional(),
          notes: z.string().optional(),
        }).strict()).optional(),
      },
    },
    async (input) => result(tools.compileTemplateStoryboard(registry, input)),
  );
  server.registerTool(
    "export_storyboard",
    {
      description: tools.toolDescriptions.export_storyboard,
      inputSchema: {
        format: StoryboardExportFormatSchema,
        storyboard: StoryboardSpecSchema.optional(),
        templateId: id.optional(),
        ...templateOptions,
      },
    },
    async ({ format, storyboard, templateId, ...options }) => {
      if ((storyboard === undefined) === (templateId === undefined))
        throw Error("Provide exactly one of storyboard or templateId.");
      if (storyboard && Object.keys(options).length)
        throw Error("Place storyboard settings inside storyboard. Top-level overrides require templateId.");
      const compiled = storyboard
        ? compileStoryboard(storyboard, registry)
        : tools.compileTemplateStoryboard(registry, { templateId: templateId!, ...options }).compiled;

      // Registry snapshots contain defaults but not the per-effect Zod schemas.
      if (compiled.storyboard.shots.some(shot => shot.params)) {
        const { getParamsSchema } = await import("@milkfish/catalog/params");
        for (const [index, shot] of compiled.resolvedShots.entries()) {
          if (!compiled.storyboard.shots[index]?.params) continue;
          const effect = getParamsSchema(shot.effect.id);
          if (!effect) throw Error("Unknown effect " + shot.effect.id);
          const parsed = effect.safeParse(shot.mergedParams);
          if (!parsed.success) {
            const issue = parsed.error.issues[0]!;
            throw Error([shot.shotId, "Invalid parameter", issue.path.join("."), issue.message].join(" "));
          }
          checkParamKeys(shot.mergedParams, parsed.data, shot.shotId);
        }
      }
      return result({
        ...exportStoryboardByFormat(compiled, format),
        shotCount: compiled.resolvedShots.length,
        totalDurationMs: compiled.totalDurationMs,
      });
    },
  );

  server.registerTool(planningExtension.name, {
    description: tools.toolDescriptions.plan_storyboard_from_script,
    inputSchema: planningExtension.inputSchema,
  }, async input => result(planningExtension.run(input, registry)));

  for (const [name, path, data] of [
    ["registry", "milkfish://registry", projectRegistryV1(registry)],
    ["registry-v2", "milkfish://registry/v2", registry],
  ] as const) {
    server.registerResource(
      name,
      path,
      { mimeType: "application/json" },
      async (uri) => ({
        contents: [
          { uri: uri.href, mimeType: "application/json", text: JSON.stringify(data) },
        ],
      }),
    );
  }
  server.registerResource(
    "llms",
    "milkfish://llms.txt",
    { mimeType: "text/plain" },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "text/plain",
          text: tools.renderLlmsTxt(registry),
        },
      ],
    }),
  );
  for (const name of ["effect", "spec"]) {
    server.registerResource(
      name,
      new ResourceTemplate("milkfish://" + name + "/{id}", {
        list: async () => ({
          resources: registry.effects.map(({ spec }) => ({
            uri: "milkfish://" + name + "/" + spec.id,
            name: spec.name,
            mimeType: "text/markdown",
          })),
        }),
      }),
      { mimeType: "text/markdown" },
      async (uri, vars) => {
        const entry = registry.effects.find((e) => e.spec.id === vars.id);
        if (!entry) throw Error("Unknown effect");
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "text/markdown",
              text: tools.renderEffectMarkdown(entry, registry.palettes),
            },
          ],
        };
      },
    );
  }
  return server;
}
