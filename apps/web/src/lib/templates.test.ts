import { describe, expect, it } from "vitest";
import { REGISTRY } from "@milkfish/catalog/registry";
import { StoryboardTemplateSchema } from "@milkfish/schema";
import { filterTemplates, TEMPLATE_VERTICALS } from "./templates";

const { templates } = REGISTRY;
const first = templates[0]!;

describe("template discovery", () => {
  it("provides All followed by each schema vertical in order", () => {
    expect(TEMPLATE_VERTICALS.map(item => item.value)).toEqual([
      "", ...StoryboardTemplateSchema.shape.vertical.options,
    ]);
    for (const { label } of TEMPLATE_VERTICALS) expect(label.trim()).toBeTruthy();
  });

  it("preserves registry order for blank and omitted filters", () => {
    expect(filterTemplates(templates)).toEqual(templates);
    expect(filterTemplates(templates, { vertical: "", query: "  \n " })).toEqual(templates);
  });

  it.each(StoryboardTemplateSchema.shape.vertical.options)("filters %s", vertical => {
    expect(filterTemplates(templates, { vertical })).toEqual(
      templates.filter(t => t.vertical === vertical),
    );
  });

  it.each(["id", "name", "nameZh", "description", "descriptionZh", "recommendedAspectRatio"] as const)(
    "matches %s across the registry", field => {
      for (const t of templates) {
        const query = "  " + t[field].toUpperCase() + "  ";
        expect(filterTemplates(templates, { query })).toContain(t);
      }
    },
  );

  it("includes effect IDs from every shot", () => {
    for (const t of templates)
      for (const shot of t.shots)
        expect(filterTemplates(templates, { query: shot.effectId.toUpperCase() })).toContain(t);
  });

  it("combines bilingual terms and normalizes full-width punctuation", () => {
    const query = [first.nameZh, first.recommendedAspectRatio.replace(":", "："), first.name].join("  ");
    expect(filterTemplates([first], { query, vertical: first.vertical })).toEqual([first]);
    expect(filterTemplates([first], { query: query + " ☃☃☃" })).toEqual([]);
  });

  it("requires both category and search to match without mutating the input", () => {
    const vertical = StoryboardTemplateSchema.shape.vertical.options.find(v => v !== first.vertical)!;
    const input = Object.freeze([first]);
    expect(filterTemplates(input, { vertical, query: first.id })).toEqual([]);
    expect(filterTemplates(input, { vertical: first.vertical, query: "☃☃☃" })).toEqual([]);
  });
});
