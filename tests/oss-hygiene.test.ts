import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ALLOWED_TRACKED_HEAVY_ASSETS,
  HEAVY_ASSET_EXTENSIONS,
  detectPathViolations,
  detectPrivacyViolations,
  findTrackedPrivacyViolations,
  findTrackedHeavyAssets,
  isAllowListedHeavyAsset,
  isHeavyAssetPath,
  validateTemplateIndex,
} from "../scripts/check-oss-hygiene.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const schema = JSON.parse(
  readFileSync(join(ROOT, "schemas", "templates.schema.json"), "utf8"),
);
const example = JSON.parse(
  readFileSync(join(ROOT, "templates", "templates.example.json"), "utf8"),
);

type Any = Record<string, any>;

/** Return a copy of `example` with the first template transformed by `fn`. */
function mutateFirst(fn: (t: Any) => Any) {
  return {
    ...example,
    templates: example.templates.map((t: Any, i: number) => (i === 0 ? fn(t) : t)),
  };
}

describe("tracked text privacy", () => {
  it.each([
    "person+work@gmail.com", "name@outlook.com", "name@163.com",
    "C:\\Users\\demo", "d:\\\\Users\\\\fixture", "E:/users/test", "/Users/guest/docs",
    "sk-" + "a".repeat(20), "ghp_" + "b".repeat(20), "sk-proj-" + "x".repeat(24),
  ])("reports a category without echoing the match (%#)", (sample) => {
    const issues = detectPrivacyViolations(sample);
    expect(issues).toHaveLength(1);
    expect(issues.join(" ")).not.toContain(sample);
  });

  it("allows package scopes, reserved examples and relative paths", () => {
    expect(detectPrivacyViolations("@milkfish/schema user@example.org docs/users-guide")).toEqual([]);
  });

  it("skips the root lockfile, this fixture and binary audio", () => {
    expect(findTrackedPrivacyViolations([
      "package-lock.json", "tests/oss-hygiene.test.ts", "assets/sfx/pop.wav",
    ])).toEqual([]);
  });
});

describe("heavy asset detection", () => {
  it.each(["zip", "rar", "7z", "tar", "gz", "psd", "ai", "prproj"])("blocks .%s", (ext) => {
    expect(isHeavyAssetPath("archive." + ext.toUpperCase())).toBe(true);
  });

  it("flags every forbidden extension case-insensitively", () => {
    for (const ext of HEAVY_ASSET_EXTENSIONS) {
      expect(isHeavyAssetPath(`dir/name${ext}`)).toBe(true);
      expect(isHeavyAssetPath(`dir/NAME${ext.toUpperCase()}`)).toBe(true);
    }
    expect(isHeavyAssetPath("dir/notes.md")).toBe(false);
    expect(isHeavyAssetPath("dir/readme.txt")).toBe(false);
    expect(isHeavyAssetPath("dir/schema.json")).toBe(false);
  });

  it("P1-1: includes .aepx in the heavy-asset extension list", () => {
    expect(HEAVY_ASSET_EXTENSIONS).toContain(".aepx");
    expect(isHeavyAssetPath("templates/foo.aepx")).toBe(true);
    expect(isHeavyAssetPath("templates/foo.AEPX")).toBe(true);
    expect(findTrackedHeavyAssets(["templates/foo.aepx"])).toHaveLength(1);
  });
});

describe("exact-path allowlist (P0-1)", () => {
  it("allow-lists exactly the four runtime SFX cue paths", () => {
    expect(ALLOWED_TRACKED_HEAVY_ASSETS).toEqual([
      "assets/sfx/ding.wav",
      "assets/sfx/impact-boom.wav",
      "assets/sfx/pop.wav",
      "assets/sfx/whoosh.wav",
    ]);
    expect(isAllowListedHeavyAsset("assets/sfx/ding.wav")).toBe(true);
    expect(isAllowListedHeavyAsset("assets/sfx/impact-boom.wav")).toBe(true);
    expect(isAllowListedHeavyAsset("assets/sfx/pop.wav")).toBe(true);
    expect(isAllowListedHeavyAsset("assets/sfx/whoosh.wav")).toBe(true);
  });

  it("does NOT allow-list a directory prefix (no assets/sfx/ bypass)", () => {
    expect(isAllowListedHeavyAsset("assets/sfx/commercial-template.aep")).toBe(false);
    expect(isAllowListedHeavyAsset("assets/sfx/preview.mp4")).toBe(false);
    expect(isAllowListedHeavyAsset("assets/sfx/stolen-font.ttf")).toBe(false);
    expect(isAllowListedHeavyAsset("assets/sfx/bgm.mp3")).toBe(false);
    expect(isAllowListedHeavyAsset("assets/sfx/sub/extra.wav")).toBe(false);
    expect(isAllowListedHeavyAsset("assets/sfx/extra.wav")).toBe(false);
  });

  it("flags heavy assets dropped under assets/sfx/", () => {
    const violations = findTrackedHeavyAssets([
      "assets/sfx/commercial-template.aep",
      "assets/sfx/preview.mp4",
      "assets/sfx/stolen-font.ttf",
      "assets/sfx/sub/extra.wav",
      "assets/sfx/bgm.mp3",
    ]);
    expect(violations).toHaveLength(5);
  });
});

describe("path traversal protection", () => {
  it("accepts clean relative forward-slash paths", () => {
    expect(detectPathViolations("finance/cards/cards.aep")).toEqual([]);
    expect(detectPathViolations("news/highlight/preview.mp4")).toEqual([]);
  });

  it("rejects absolute drive, UNC, and unix paths", () => {
    expect(detectPathViolations("D:\\milkfish-templates\\x.aep")).not.toEqual([]);
    expect(detectPathViolations("C:/templates/x.aep")).not.toEqual([]);
    expect(detectPathViolations("/absolute/x.aep")).not.toEqual([]);
    expect(detectPathViolations("\\\\server\\share\\x.aep")).not.toEqual([]);
  });

  it("P1-2: rejects Windows drive-relative paths without a slash", () => {
    expect(detectPathViolations("C:foo.aep")).not.toEqual([]);
    expect(detectPathViolations("Z:secret/x.aep")).not.toEqual([]);
  });

  it("P1-2: rejects dot segments, consecutive slashes, and whitespace", () => {
    expect(detectPathViolations("finance/./x.aep")).not.toEqual([]);
    expect(detectPathViolations("finance//cards/x.aep")).not.toEqual([]);
    expect(detectPathViolations("finance/cards/x.aep ")).not.toEqual([]);
    expect(detectPathViolations(" finance/cards/x.aep")).not.toEqual([]);
  });

  it("rejects backslashes and dot-dot traversal", () => {
    expect(detectPathViolations("finance\\cards\\x.aep")).not.toEqual([]);
    expect(detectPathViolations("../secret/x.aep")).not.toEqual([]);
    expect(detectPathViolations("finance/../../etc/x.aep")).not.toEqual([]);
  });

  it("rejects empty or non-string paths", () => {
    expect(detectPathViolations("")).not.toEqual([]);
    expect(detectPathViolations(undefined as unknown as string)).not.toEqual([]);
  });
});

describe("schema validation of templates.example.json", () => {
  it("passes the committed example against the committed schema", () => {
    expect(validateTemplateIndex(example, schema)).toEqual([]);
  });

  it("rejects a wrong schemaVersion", () => {
    const errors = validateTemplateIndex({ ...example, schemaVersion: "0.9" }, schema);
    expect(errors.some((e) => e.includes("schemaVersion"))).toBe(true);
  });

  it("rejects unlocked layout or easing constraints", () => {
    const unlocked = mutateFirst((t) => ({
      ...t,
      constraints: { ...t.constraints, lockEasing: false },
    }));
    const errors = validateTemplateIndex(unlocked, schema);
    expect(errors.some((e) => e.includes("constraints.lockEasing"))).toBe(true);
  });

  it("P0-2: rejects constraints that are null or false", () => {
    for (const bad of [null, false, "locked", 42, ["lockLayout"]]) {
      const errors = validateTemplateIndex(
        mutateFirst((t) => ({ ...t, constraints: bad })),
        schema,
      );
      expect(errors.some((e) => e.includes("constraints"))).toBe(true);
    }
  });

  it("P0-2: rejects templatesRoot that is a string or null", () => {
    for (const bad of ["D:\\real-path", null, false, 42]) {
      const errors = validateTemplateIndex({ ...example, templatesRoot: bad }, schema);
      expect(errors.some((e) => e.includes("templatesRoot"))).toBe(true);
    }
  });

  it("P0-2: rejects a non-object template element", () => {
    const errors = validateTemplateIndex(
      { ...example, templates: [null, ...example.templates.slice(1)] },
      schema,
    );
    expect(errors.some((e) => e.includes("templates[0] must be an object"))).toBe(true);
  });

  it("P1-3: rejects unknown template fields (additionalProperties)", () => {
    const errors = validateTemplateIndex(
      mutateFirst((t) => ({ ...t, hackedField: true })),
      schema,
    );
    expect(errors.some((e) => e.includes("hackedField"))).toBe(true);
  });

  it("P1-3: rejects invalid slot.id format", () => {
    const errors = validateTemplateIndex(
      mutateFirst((t) => ({
        ...t,
        slots: [{ ...t.slots[0], id: "INVALID SLOT ID!!!" }],
      })),
      schema,
    );
    expect(errors.some((e) => e.includes("slots[0].id") && e.includes("pattern"))).toBe(true);
  });

  it("P1-3: rejects non-string template.id and non-string code", () => {
    const idErrors = validateTemplateIndex(
      mutateFirst((t) => ({ ...t, id: 12345 })),
      schema,
    );
    expect(idErrors.some((e) => e.includes(".id must be a non-empty string"))).toBe(true);

    const codeErrors = validateTemplateIndex(
      mutateFirst((t) => ({ ...t, code: 999 })),
      schema,
    );
    expect(codeErrors.some((e) => e.includes(".code must be a non-empty string"))).toBe(true);
  });

  it("P1-3: rejects duplicate template id and code", () => {
    const errors = validateTemplateIndex(
      { ...example, templates: [...example.templates, example.templates[0]] },
      schema,
    );
    expect(errors.some((e) => e.includes("duplicated"))).toBe(true);
  });

  it("P1-3: rejects empty compName / license / slot.layerName", () => {
    const compErrors = validateTemplateIndex(
      mutateFirst((t) => ({ ...t, compName: "" })),
      schema,
    );
    expect(compErrors.some((e) => e.includes(".compName must be a non-empty string"))).toBe(true);

    const licenseErrors = validateTemplateIndex(
      mutateFirst((t) => ({ ...t, license: "  " })),
      schema,
    );
    expect(licenseErrors.some((e) => e.includes(".license must be a non-empty string"))).toBe(true);

    const layerErrors = validateTemplateIndex(
      mutateFirst((t) => ({
        ...t,
        slots: [{ ...t.slots[0], layerName: "" }],
      })),
      schema,
    );
    expect(layerErrors.some((e) => e.includes(".layerName must be a non-empty string"))).toBe(true);
  });

  it("rejects a traversal path inside a template", () => {
    const bad = mutateFirst((t) => ({ ...t, aepRelativePath: "../outside/x.aep" }));
    const errors = validateTemplateIndex(bad, schema);
    expect(errors.some((e) => e.includes("aepRelativePath") && e.includes("traversal"))).toBe(true);
  });

  it("rejects a missing required template field", () => {
    const missing = {
      ...example,
      templates: example.templates.map((t: Any, i: number) => {
        if (i !== 0) return t;
        const { code, ...rest } = t;
        return rest;
      }),
    };
    const errors = validateTemplateIndex(missing, schema);
    expect(errors.some((e) => e.includes('missing required field "code"'))).toBe(true);
  });
});

describe("tracked heavy asset scan", () => {
  it("flags un-allow-listed heavy assets and ignores SFX cues", () => {
    const files = [
      "assets/sfx/ding.wav",
      "outputs/render/final.mp4",
      "templates/secret/foo.aep",
      "docs/README.md",
    ];
    const violations = findTrackedHeavyAssets(files);
    expect(violations).toHaveLength(2);
    expect(violations.join(" ")).toContain("final.mp4");
    expect(violations.join(" ")).toContain("foo.aep");
    expect(violations.join(" ")).not.toContain("ding.wav");
  });
});

describe("P1-4: README.en.md single highlight entry", () => {
  it("has exactly one heavy-asset isolation highlight bullet", () => {
    const readme = readFileSync(join(ROOT, "README.en.md"), "utf8");
    const matches = readme.match(/- \*\*Code \/ heavy-asset/g);
    expect(matches).toHaveLength(1);
  });
});
