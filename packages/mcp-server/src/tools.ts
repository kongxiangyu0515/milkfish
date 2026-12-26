import {
  effectGroup, groupsFor, type AssetDomain,
  STORYBOARD_EXPORT_FORMATS,
  compileStoryboard,
  expandStoryboardTemplate,
  type ExpandTemplateOptions,
  type StoryboardTemplate,
  type RegistrySnapshot,
  type StoryboardSpec,
  type EffectRegistryEntry,
  type PaletteSpec,
  type TargetToolId,
} from "@milkfish/schema";

export const toolDescriptions = {
  plan_storyboard_from_script: "Plan timed beats into a StoryboardSpec. Supply settings and beats with id, startMs, endMs, intent and text. Default evidence-first: compare/evidence use A:12,B:18, summary uses three comma-separated items, list uses 3–5 items, explain uses 3–4 steps. For insurance-talk, use impact (annotation is a short title), metric (one rate or year), overview (annotation 指标=数值|指标=数值), analogy (概念=比喻=风险|概念=比喻=风险). Optional sfxHint and layoutMode. Explicit binding overrides a recipe.",
  list_categories: "List legacy preset categories, or supply domain for creator groups and counts.",
  search_effects: "Search effects or supply domain and group for assets. Aspect ratio, stretch mode and legacy category only apply to effects.",
  get_effect_spec: "Read full motion beats, timing, parameters and editor recipes by effect ID.",
  list_palettes: "List semantic palettes and their tokens by optional mode.",
  get_palette: "Resolve a semantic palette ID to all color tokens.",
  compile_storyboard: "Validate timed shots in milliseconds and return resolved phases, MCP prompt and Markdown brief. Defaults to 16:9 at 30 fps.",
  list_storyboard_templates: "Browse storyboard templates by vertical or bilingual keyword.",
  compile_template_storyboard: "Expand a template with optional zero-based shot overrides and compile its AI brief.",
  export_storyboard: "Export a single-track storyboard. Supply format and exactly one of storyboard or templateId. Only templates accept top-level title, paletteId, aspectRatio, fps and targetTool.",
} as const;

export const listCategories = (registry: RegistrySnapshot) =>
  registry.categories;

export function searchEffects(
  registry: RegistrySnapshot,
  filters: {
    category?: string;
    group?: string;
    keyword?: string;
    tag?: string;
    aspectRatio?: StoryboardSpec["aspectRatio"];
    stretchMode?: "hold" | "scale" | "loop";
  } = {},
) {
  const { category, keyword, tag, aspectRatio, stretchMode } = filters;
  return registry.effects
    .map((e) => e.spec)
    .filter(
      (s) =>
        (!filters.group || filters.group === effectGroup(s)) &&
        (!category || category === s.category) &&
        (!tag || s.tags.includes(tag)) &&
        (!aspectRatio || s.supportedAspectRatios.includes(aspectRatio)) &&
        (!stretchMode || stretchMode === s.timing.stretchMode) &&
        (!keyword ||
          [
            s.id,
            s.name,
            s.nameZh,
            s.summary,
            s.summaryZh,
            ...s.tags,
            ...s.useCases,
          ]
            .join(" ")
            .toLowerCase()
            .includes(keyword.trim().toLowerCase())),
    )
    .map(
      ({
        id,
        name,
        nameZh,
        category,
        summary,
        timing: { defaultDurationMs, stretchMode },
        tags,
      }) => ({
        id,
        name,
        nameZh,
        category,
        summary,
        defaultDurationMs,
        stretchMode,
        tags,
      }),
    );
}

export function searchAssets(registry: RegistrySnapshot, domain: AssetDomain,
  filters: NonNullable<Parameters<typeof searchEffects>[1]> = {}) {
  if (domain === "effects") return searchEffects(registry, filters);
  const assets = registry.schemaVersion === "2.0.0" ? registry.assets : undefined;
  const items = domain === "palettes" ? registry.palettes : assets?.[domain] ?? [];
  return items.filter(item =>
    (!filters.group || ("mode" in item ? item.mode : item.group) === filters.group) &&
    (!filters.tag || item.tags.includes(filters.tag)) &&
    (!filters.keyword || [item.id, item.nameZh, item.descriptionZh, ...item.tags,
      ...("name" in item ? [item.name, item.description] : [])]
      .join(" ").toLowerCase().includes(filters.keyword.trim().toLowerCase())));
}

export function listGroups(registry: RegistrySnapshot, domain: AssetDomain) {
  return groupsFor(domain).map(group => ({
    ...group, count: searchAssets(registry, domain, { group: group.id }).length,
  }));
}

export function getEffectSpec(
  registry: RegistrySnapshot,
  { id, targetTool }: { id: string; targetTool?: TargetToolId },
) {
  const entry = registry.effects.find((e) => e.spec.id === id);
  if (!entry) throw Error("Unknown effect: " + id);
  return {
    ...entry,
    adapters: targetTool
      ? { [targetTool]: entry.adapters[targetTool] }
      : entry.adapters,
  };
}

export function listPalettes(
  registry: RegistrySnapshot,
  { mode }: { mode?: PaletteSpec["mode"] } = {},
) {
  return registry.palettes.filter((p) => !mode || mode === p.mode);
}

export function getPalette(registry: RegistrySnapshot, { id }: { id: string }) {
  const palette = registry.palettes.find((p) => p.id === id);
  if (!palette) throw Error("Unknown palette: " + id);
  return palette;
}

export function compileStoryboardTool(
  registry: RegistrySnapshot,
  input: Partial<StoryboardSpec> & Pick<StoryboardSpec, "shots" | "paletteId">,
) {
  return compileStoryboard(
    {
      ...input,
      title: input.title ?? "Milkfish",
      aspectRatio: input.aspectRatio ?? "16:9",
      fps: input.fps ?? 30,
    },
    registry,
  );
}

function templates(registry: RegistrySnapshot) {
  return registry.schemaVersion === "2.0.0" ? registry.templates : [];
}

export function listStoryboardTemplates(
  registry: RegistrySnapshot,
  { vertical, keyword }: { vertical?: StoryboardTemplate["vertical"]; keyword?: string } = {},
) {
  const query = keyword?.trim().toLowerCase();
  return templates(registry)
    .map(({ shots, ...info }) => ({
      ...info,
      shotCount: shots.length,
      effectIds: shots.map((shot) => shot.effectId),
    }))
    .filter((t) =>
      (!vertical || t.vertical === vertical) &&
      (!query || [t.id, t.name, t.nameZh, t.vertical, t.description, t.descriptionZh, ...t.effectIds]
        .join(" ").toLowerCase().includes(query)),
    );
}

export function compileTemplateStoryboard(
  registry: RegistrySnapshot,
  { templateId, ...options }: Omit<ExpandTemplateOptions, "existingBoard" | "mode"> & { templateId: string },
) {
  const template = templates(registry).find((t) => t.id === templateId);
  if (!template) throw Error("Unknown storyboard template: " + templateId);
  const board = expandStoryboardTemplate(template, registry, { ...options, mode: "replace" });
  return { template, compiled: compileStoryboard(board, registry) };
}

export function renderEffectMarkdown(
  { spec, adapters }: EffectRegistryEntry,
  palettes: PaletteSpec[],
) {
  const json = (value: unknown) =>
    ["~~~json", JSON.stringify(value, null, 2), "~~~"].join("\n");
  return [
    "# " + spec.name + " · " + spec.nameZh,
    spec.summaryZh,
    spec.aiDescription,
    "## Motion beats",
    ...spec.motionBeats.map(
      (b) =>
        b.atPercent +
        "% · " +
        b.phase +
        " — " +
        b.description +
        " (" +
        b.easing +
        ")",
    ),
    "## Motion IR",
    json(spec),
    "## Editor recipes",
    json(adapters),
    "## Semantic palettes",
    json(palettes),
  ].join("\n\n");
}

export function renderLlmsTxt(registry: RegistrySnapshot, baseUrl = "") {
  const root = baseUrl.replace(/\/+$/, "");
  return [
    "# Milkfish",
    "> Deterministic motion presets. Use milliseconds and semantic palette tokens.",
    "",
    "## Interfaces",
    `- [Streamable HTTP MCP](${root}/api/mcp)`,
    `- [Registry v1](${root}/registry.json)`,
    `- [Registry v2 with templates](${root}/registry.json?v=2)`,
    "",
    "## MCP tools",
    ...Object.entries(toolDescriptions).map(([name, description]) => `- ${name} — ${description}`),
    "",
    "Supported export formats include " + STORYBOARD_EXPORT_FORMATS.join(", ") + ".",
    "",
    "## Templates",
    ...listStoryboardTemplates(registry).map(
      (t) =>
        `- ${t.id} · ${t.name} / ${t.nameZh} · ${t.vertical} · ${t.shotCount} shots · ${t.recommendedAspectRatio} · ${t.recommendedPaletteId} — ${t.description} / ${t.descriptionZh}`,
    ),
    "",
    "## Creator groups",
    ...(registry.schemaVersion === "2.0.0" ? registry.assets?.taxonomy ?? [] : []).map(g =>
      "- " + g.domain + "/" + g.id + " · " + g.nameZh + " — " + g.descriptionZh),
    "",
    "## Categories",
    ...registry.categories.map(
      (c) =>
        `- ${c.id} · ${c.name} / ${c.nameZh} · effectCount=${c.effectCount} — ${c.description}`,
    ),
    "",
    "## Palettes",
    ...registry.palettes.map(
      (p) =>
        `- ${p.id} · ${p.name} / ${p.nameZh} · mode=${p.mode} · tokens=${JSON.stringify(p.tokens)}`,
    ),
    "",
    "## Effects",
    ...registry.effects.map(
      ({ spec: s }) =>
        `- [${s.id}](${root}/spec/${s.id}.md) · ${s.name} / ${s.nameZh} · category=${s.category} · defaultDurationMs=${s.timing.defaultDurationMs} · stretchMode=${s.timing.stretchMode} — ${s.summary}`,
    ),
  ].join("\n");
}
