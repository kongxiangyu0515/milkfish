/**
 * OSS hygiene guard for the Milkfish repository.
 *
 * Enforces three invariants at the repository root:
 *   1. No heavy binary assets (.aep/.aet/.aepx/video/audio/font) are tracked by
 *      git. Only the four synthesized SFX cues are legitimate runtime source
 *      assets and are allow-listed by EXACT path (never by directory prefix).
 *   2. templates/templates.example.json strictly validates against
 *      schemas/templates.schema.json, including the locked layout/easing
 *      constraints, strict typing, and path-traversal protection.
 *   3. Tracked text contains no private identifiers, home paths or API keys.
 *
 * Exit code 0 on success, 1 on any violation. All logic is exported so the
 * Vitest suite (tests/oss-hygiene.test.ts) can unit-test it without forking.
 */

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

/** File extensions that must never be tracked by git (case-insensitive). */
export const HEAVY_ASSET_EXTENSIONS = [
  ".aep", ".aet", ".aepx", // After Effects project / template / extended project
  ".mov", ".mp4", ".mkv", ".m4v", ".webm", ".avi", ".wmv", // video
  ".wav", ".mp3", ".m4a", ".aac", ".flac", ".pcm", ".ogg", ".opus", ".wma", // audio
  ".zip", ".rar", ".7z", ".tar", ".gz", ".psd", ".ai", ".prproj",
  ".ttf", ".otf", ".woff", ".woff2", ".eot", // fonts
];

/**
 * Exact tracked paths that are legitimate runtime source assets.
 * The four synthesized SFX cues are the ONLY allowed heavy-asset paths;
 * a directory prefix would let any .aep/.mp4/.ttf dropped into assets/sfx/
 * bypass the guard, so we match by exact string equality instead.
 */
export const ALLOWED_TRACKED_HEAVY_ASSETS = [
  "assets/sfx/ding.wav",
  "assets/sfx/impact-boom.wav",
  "assets/sfx/pop.wav",
  "assets/sfx/whoosh.wav",
];

/** Video extensions accepted for the previewVideoRelativePath field. */
const PREVIEW_VIDEO_EXTENSIONS = [".mp4", ".mov", ".mkv", ".m4v", ".webm", ".avi"];

// Path-safety matchers.
const WINDOWS_DRIVE_RE = /^[a-zA-Z]:/; // any drive-letter prefix, incl. C:foo.aep
const ABSOLUTE_UNIX_RE = /^\//;
const UNC_RE = /^\\\\/;
const BACKSLASH_RE = /\\/;
const TRAVERSAL_RE = /(^|\/)\.\.(\/|$)/;
const DOT_SEGMENT_RE = /(^|\/)\.(\/|$)/;
const CONSECUTIVE_SLASH_RE = /\/{2,}/;
const LEADING_TRAILING_WS_RE = /^\s|\s$/;

/** Lowercase a path without tripping on non-ASCII characters. */
function extOf(filePath) {
  const lower = filePath.toLowerCase();
  const idx = lower.lastIndexOf(".");
  if (idx < 0) return "";
  return lower.slice(idx);
}

/** True when a tracked path carries a forbidden heavy-asset extension. */
export function isHeavyAssetPath(filePath) {
  const ext = extOf(filePath);
  return HEAVY_ASSET_EXTENSIONS.includes(ext);
}

/** True when a tracked path is an allow-listed runtime source asset (exact match). */
export function isAllowListedHeavyAsset(filePath) {
  return ALLOWED_TRACKED_HEAVY_ASSETS.includes(filePath);
}

/**
 * Validate a single relative path (aepRelativePath / previewVideoRelativePath).
 * Returns an array of human-readable violation strings (empty when valid).
 */
export function detectPathViolations(relativePath) {
  const violations = [];
  if (typeof relativePath !== "string" || relativePath.trim().length === 0) {
    return ["path is empty or not a string"];
  }
  if (WINDOWS_DRIVE_RE.test(relativePath)) {
    violations.push(`contains a Windows drive path: ${relativePath}`);
  }
  if (UNC_RE.test(relativePath)) {
    violations.push(`contains a UNC path: ${relativePath}`);
  }
  if (ABSOLUTE_UNIX_RE.test(relativePath)) {
    violations.push(`is an absolute path (starts with /): ${relativePath}`);
  }
  if (BACKSLASH_RE.test(relativePath)) {
    violations.push(`uses backslashes instead of forward slashes: ${relativePath}`);
  }
  if (TRAVERSAL_RE.test(relativePath)) {
    violations.push(`contains '..' path traversal: ${relativePath}`);
  }
  if (DOT_SEGMENT_RE.test(relativePath)) {
    violations.push(`contains a '.' path segment: ${relativePath}`);
  }
  if (CONSECUTIVE_SLASH_RE.test(relativePath)) {
    violations.push(`contains consecutive slashes: ${relativePath}`);
  }
  if (LEADING_TRAILING_WS_RE.test(relativePath)) {
    violations.push(`has leading or trailing whitespace: ${relativePath}`);
  }
  return violations;
}

function pushErrors(errors, prefix, list) {
  for (const item of list) errors.push(`${prefix}: ${item}`);
}

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireKeys(obj, keys, label, errors) {
  for (const key of keys) {
    if (!(key in obj)) errors.push(`${label} is missing required field "${key}"`);
  }
}

/** Enforce `additionalProperties: false` for an object whose allowed keys are exactly `allowed`. */
function rejectUnknownKeys(obj, allowed, label, errors) {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) {
      errors.push(`${label} has unknown field "${key}"`);
    }
  }
}

/** Validate a required non-empty string field, optionally against a schema pattern. */
function checkStringField(obj, key, label, errors, pattern) {
  const value = obj[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    errors.push(`${label}.${key} must be a non-empty string`);
    return;
  }
  if (pattern && !new RegExp(pattern).test(value)) {
    errors.push(`${label}.${key} "${value}" does not match pattern ${pattern}`);
  }
}

function validateLocalized(value, label, errors) {
  if (!isPlainObject(value)) {
    errors.push(`${label} must be an object with { zh, en }`);
    return;
  }
  rejectUnknownKeys(value, ["zh", "en"], label, errors);
  requireKeys(value, ["zh", "en"], label, errors);
  if (typeof value.zh !== "string" || value.zh.trim().length === 0) {
    errors.push(`${label}.zh must be a non-empty string`);
  }
  if (typeof value.en !== "string" || value.en.trim().length === 0) {
    errors.push(`${label}.en must be a non-empty string`);
  }
}

/**
 * Validate the example template index against the schema's structure and
 * constraints. Schema-driven where possible (required keys, enum values,
 * patterns, and const values are read from the schema document).
 */
export function validateTemplateIndex(data, schema) {
  const errors = [];
  if (!isPlainObject(data)) {
    return ["template index must be a JSON object"];
  }

  const schemaDefs = schema?.$defs ?? {};
  const templateSchema = schemaDefs.template ?? {};
  const slotSchema = schemaDefs.slot ?? {};
  const constraintsSchema = schemaDefs.constraints ?? {};

  // Top-level required keys and schemaVersion.
  rejectUnknownKeys(data, ["schemaVersion", "templatesRoot", "templates"], "template index", errors);
  requireKeys(data, ["schemaVersion", "templatesRoot", "templates"], "template index", errors);
  const expectedVersion = schema?.properties?.schemaVersion?.const;
  if (typeof data.schemaVersion !== "string" || (expectedVersion !== undefined && data.schemaVersion !== expectedVersion)) {
    errors.push(`schemaVersion must be the string "${expectedVersion}"`);
  }

  // templatesRoot placeholder (no absolute path may be committed).
  const rootRequired = schema?.properties?.templatesRoot?.required ?? [
    "placeholder", "descriptionZh", "descriptionEn",
  ];
  const root = data.templatesRoot;
  if (!isPlainObject(root)) {
    errors.push("templatesRoot must be an object with { placeholder, descriptionZh, descriptionEn }");
  } else {
    rejectUnknownKeys(root, rootRequired, "templatesRoot", errors);
    requireKeys(root, rootRequired, "templatesRoot", errors);
    const expectedPlaceholder = schema?.properties?.templatesRoot?.properties?.placeholder?.const;
    if (expectedPlaceholder !== undefined && root.placeholder !== expectedPlaceholder) {
      errors.push(
        `templatesRoot.placeholder must be "${expectedPlaceholder}" (never a real absolute path)`,
      );
    }
    checkStringField(root, "descriptionZh", "templatesRoot", errors);
    checkStringField(root, "descriptionEn", "templatesRoot", errors);
  }

  if (!Array.isArray(data.templates) || data.templates.length === 0) {
    errors.push("templates must be a non-empty array");
    return errors;
  }

  const templateRequired = templateSchema.required ?? [];
  const idPattern = templateSchema.properties?.id?.pattern;
  const codePattern = templateSchema.properties?.code?.pattern;
  const aspectRatioEnum = templateSchema.properties?.aspectRatio?.enum ?? [];
  const slotRequired = slotSchema.required ?? [];
  const slotIdPattern = slotSchema.properties?.id?.pattern;
  const slotTypeEnum = slotSchema.properties?.type?.enum ?? [];
  const constraintKeys = constraintsSchema.properties ?? {};
  const constraintRequired = constraintsSchema.required ?? [];

  const seenIds = new Set();
  const seenCodes = new Set();

  data.templates.forEach((template, i) => {
    const label = `templates[${i}]`;
    if (!isPlainObject(template)) {
      errors.push(`${label} must be an object`);
      return;
    }
    rejectUnknownKeys(template, templateRequired, label, errors);
    requireKeys(template, templateRequired, label, errors);

    checkStringField(template, "id", label, errors, idPattern);
    checkStringField(template, "code", label, errors, codePattern);
    checkStringField(template, "compName", label, errors);
    checkStringField(template, "license", label, errors);
    if (typeof template.id === "string") {
      if (seenIds.has(template.id)) errors.push(`${label}.id "${template.id}" is duplicated`);
      seenIds.add(template.id);
    }
    if (typeof template.code === "string") {
      if (seenCodes.has(template.code)) errors.push(`${label}.code "${template.code}" is duplicated`);
      seenCodes.add(template.code);
    }

    validateLocalized(template.name, `${label}.name`, errors);

    // Path safety on the two external-asset references.
    pushErrors(errors, `${label}.aepRelativePath`, detectPathViolations(template.aepRelativePath));
    pushErrors(errors, `${label}.previewVideoRelativePath`, detectPathViolations(template.previewVideoRelativePath));
    if (
      typeof template.aepRelativePath === "string" &&
      extOf(template.aepRelativePath) !== ".aep"
    ) {
      errors.push(`${label}.aepRelativePath must point at a .aep file`);
    }
    if (
      typeof template.previewVideoRelativePath === "string" &&
      !PREVIEW_VIDEO_EXTENSIONS.includes(extOf(template.previewVideoRelativePath))
    ) {
      errors.push(`${label}.previewVideoRelativePath must point at a short preview video`);
    }

    if (typeof template.aspectRatio !== "string" || !aspectRatioEnum.includes(template.aspectRatio)) {
      errors.push(`${label}.aspectRatio "${template.aspectRatio}" is not one of ${aspectRatioEnum.join(", ")}`);
    }
    if (typeof template.durationSec !== "number" || !(template.durationSec > 0)) {
      errors.push(`${label}.durationSec must be a positive number`);
    }

    if (!Array.isArray(template.sceneTags) || template.sceneTags.length === 0) {
      errors.push(`${label}.sceneTags must be a non-empty array`);
    } else {
      template.sceneTags.forEach((tag, j) => validateLocalized(tag, `${label}.sceneTags[${j}]`, errors));
    }

    if (!Array.isArray(template.allowedBrandPalettes) || template.allowedBrandPalettes.length === 0) {
      errors.push(`${label}.allowedBrandPalettes must be a non-empty array`);
    } else {
      template.allowedBrandPalettes.forEach((p, j) => {
        if (typeof p !== "string" || p.trim().length === 0) {
          errors.push(`${label}.allowedBrandPalettes[${j}] must be a non-empty string`);
        }
      });
    }

    if (!Array.isArray(template.slots) || template.slots.length === 0) {
      errors.push(`${label}.slots must be a non-empty array`);
    } else {
      template.slots.forEach((slot, j) => {
        const slotLabel = `${label}.slots[${j}]`;
        if (!isPlainObject(slot)) {
          errors.push(`${slotLabel} must be an object`);
          return;
        }
        rejectUnknownKeys(slot, slotRequired, slotLabel, errors);
        requireKeys(slot, slotRequired, slotLabel, errors);
        checkStringField(slot, "id", slotLabel, errors, slotIdPattern);
        checkStringField(slot, "layerName", slotLabel, errors);
        if (!slotTypeEnum.includes(slot.type)) {
          errors.push(`${slotLabel}.type "${slot.type}" is not one of ${slotTypeEnum.join(", ")}`);
        }
        if (typeof slot.maxChars !== "number" || !Number.isInteger(slot.maxChars) || slot.maxChars < 1) {
          errors.push(`${slotLabel}.maxChars must be an integer >= 1`);
        }
        if (typeof slot.required !== "boolean") {
          errors.push(`${slotLabel}.required must be a boolean`);
        }
        validateLocalized(slot.label, `${slotLabel}.label`, errors);
      });
    }

    // Locked constraints: layout, easing, and edit scope must all be true.
    const constraints = template.constraints;
    if (!isPlainObject(constraints)) {
      errors.push(`${label}.constraints must be an object with all three locks set to true`);
    } else {
      rejectUnknownKeys(constraints, constraintRequired, `${label}.constraints`, errors);
      requireKeys(constraints, constraintRequired, `${label}.constraints`, errors);
      for (const key of Object.keys(constraintKeys)) {
        if (constraintKeys[key]?.const === true && constraints[key] !== true) {
          errors.push(`${label}.constraints.${key} must be true (locked)`);
        }
      }
    }
  });

  return errors;
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

/** List tracked files, NUL-separated to avoid quote-escaping of non-ASCII paths. */
function trackedFiles(root = ROOT) {
  return execFileSync("git", ["-c", "core.quotepath=false", "ls-files", "-z"], {
    cwd: root,
    maxBuffer: 16 * 1024 * 1024,
    encoding: "utf8",
  })
    .split("\0")
    .filter(Boolean);
}

/** Check tracked files for heavy assets. Returns violation strings. */
export function findTrackedHeavyAssets(files) {
  const violations = [];
  for (const file of files) {
    if (isHeavyAssetPath(file) && !isAllowListedHeavyAsset(file)) {
      violations.push(`tracked heavy asset must not be committed: ${file}`);
    }
  }
  return violations;
}

// Keep the retired account stem out of source and diagnostic output.
const privateStem = "af449f99537faf40fe3d9803814a5c75b852241dc604d82901a0ef68ee6a2841";
const privacyRules = [
  ["personal email", /@(?!example\.(?:com|net|org)\b)[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b/i],
  ["local user directory", /(?:[a-z]:[\\/]+users[\\/]+|\/users\/)[^\\/\s"'<>]+/i],
  ["API key", /(?:sk-|ghp_)[a-z0-9_-]{20,}/i],
];

export function detectPrivacyViolations(text) {
  const issues = privacyRules.filter(([, pattern]) => pattern.test(text)).map(([label]) => label);
  for (const [stem] of text.matchAll(/(?<![a-z])[a-z]{11}(?![a-z])/gi)) {
    if (createHash("sha256").update(stem.toLowerCase()).digest("hex") === privateStem) {
      issues.push("private account");
      break;
    }
  }
  return issues;
}

export function findTrackedPrivacyViolations(files, root = ROOT) {
  const issues = [];
  for (const file of files) {
    if (file === "package-lock.json" || file === "tests/oss-hygiene.test.ts") continue;
    const bytes = readFileSync(join(root, file));
    if (bytes.includes(0)) continue;
    pushErrors(issues, file, detectPrivacyViolations(bytes.toString("utf8")));
  }
  return issues;
}

/** Main entry point when run directly. */
export function main({ root = ROOT } = {}) {
  const schemaPath = join(root, "schemas", "templates.schema.json");
  const examplePath = join(root, "templates", "templates.example.json");

  const schema = readJson(schemaPath);
  const example = readJson(examplePath);

  const schemaErrors = validateTemplateIndex(example, schema);
  const files = trackedFiles(root);
  const allErrors = [
    ...schemaErrors,
    ...findTrackedHeavyAssets(files),
    ...findTrackedPrivacyViolations(files, root),
  ];

  if (allErrors.length > 0) {
    console.error("check:oss-hygiene FAILED");
    for (const err of allErrors) console.error(`  - ${err}`);
    return false;
  }

  console.log(
    `check:oss-hygiene PASSED (${example.templates.length} templates valid, ${files.length} tracked paths, 0 violations)`,
  );
  return true;
}

// Run when invoked directly (node scripts/check-oss-hygiene.mjs).
const isMain =
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  process.exit(main() ? 0 : 1);
}
