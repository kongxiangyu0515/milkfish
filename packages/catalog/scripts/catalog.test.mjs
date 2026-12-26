import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

test("lintCatalog rejects insufficient primary ink contrast on either background", async t => {
  const root = mkdtempSync(join(import.meta.dirname, "contrast-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const script = join(root, "scripts/catalog.mjs");
  cpSync(join(import.meta.dirname, "catalog.mjs"), script);
  const dir = join(root, "src/palettes");
  cpSync(join(import.meta.dirname, "../src/palettes"), dir, { recursive: true });
  const { lintCatalog } = await import(pathToFileURL(script).href);
  const { palettes } = lintCatalog();
  const fixture = { ...palettes[0], id: "contrast-test" };
  const file = join(dir, "contrast-test.json");
  function setColors(overrides) {
    const tokens = { ...fixture.tokens, inkPrimary: "#FFFFFF", bg: "#767676", surface: "#767676", ...overrides };
    writeFileSync(file, JSON.stringify({ ...fixture, tokens }));
  }
  // White on #767676 passes at 4.54:1, while #777777 fails at 4.48:1.
  setColors({});
  assert.doesNotThrow(() => lintCatalog());
  for (const key of ["surface", "bg"]) {
    setColors({ [key]: "#777777" });
    assert.throws(() => lintCatalog(), new RegExp(`contrast-test: inkPrimary vs ${key} contrast`));
  }
});

test("build empty and scaffolded catalogs and reject invalid previews", t => {
  const root = mkdtempSync(join(import.meta.dirname, "smoke-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const cwd = join(root, "packages/catalog");
  for (const name of ["catalog", "new-effect", "lint-catalog", "build-registry"]) {
    cpSync(join(import.meta.dirname, name + ".mjs"), join(cwd, "scripts", name + ".mjs"));
  }
  for (const name of ["src/core", "src/palettes", "tsconfig.json"]) {
    cpSync(join(import.meta.dirname, "..", name), join(cwd, name), { recursive: true });
  }
  cpSync(join(import.meta.dirname, "../../../tsconfig.base.json"), join(root, "tsconfig.base.json"));
  function run(args, error) {
    const result = spawnSync(process.execPath, args, { cwd, encoding: "utf8" });
    if (error) {
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, error);
    } else assert.equal(result.status, 0, result.stderr + result.stdout);
  }
  const build = ["scripts/build-registry.mjs"];
  const lint = ["scripts/lint-catalog.mjs"];
  const create = ["scripts/new-effect.mjs", "--category", "overlays", "--id", "test-slide",
    "--name", "Test Slide", "--name-zh", "滑入"];
  const snapshot = () => JSON.parse(readFileSync(join(cwd, "src/generated/registry.json"), "utf8"));
  run(build);
  assert.equal(snapshot().effects.length, 0);
  assert.deepEqual(snapshot().templates, []);
  run(create);
  run(create, /EEXIST/);
  run(build);
  assert.equal(snapshot().effects[0].spec.nameZh, "滑入");
  assert.deepEqual(readdirSync(join(cwd, "src/generated")).sort(), ["effect-map.ts", "params.ts", "registry.json", "registry.ts"]);
  assert.equal(existsSync(join(root, "apps/web/public")), false);
  run(lint);
  run([join(import.meta.dirname, "../../../node_modules/typescript/bin/tsc")]);
  for (const code of ['fill="red"', 'stroke={"#fff"}', 'Math.random()', 'background: "royalblue"', '@keyframes',
    '<rect fill={active ? tokens.bg : "red"} />']) {
    writeFileSync(join(cwd, "src/effects/overlays/test-slide/Preview.tsx"), code);
    run(lint, /forbidden/);
  }
});

test("template lint and build validate references, timing and merged effect params", async t => {
  const root = mkdtempSync(join(import.meta.dirname, "templates-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const path of ["scripts/catalog.mjs", "scripts/build-registry.mjs", "src/palettes",
    "src/effects/overlays/proof-loupe"]) {
    cpSync(join(import.meta.dirname, "..", path), join(root, path), { recursive: true });
  }
  const specPath = join(root, "src/effects/overlays/proof-loupe/spec.json");
  const spec = JSON.parse(readFileSync(specPath, "utf8"));
  writeFileSync(specPath, JSON.stringify({ ...spec, supportedAspectRatios: [spec.defaultAspectRatio] }));
  const { lintCatalog, snapshot, schema } = await import(pathToFileURL(join(root, "scripts/catalog.mjs")).href);
  const dir = join(root, "src/templates");
  mkdirSync(dir);
  const shot = { effectId: spec.id, params: { zoom: 2 } };
  const template = {
    id: "demo", name: "Demo", nameZh: "示例", vertical: "general", description: "Test", descriptionZh: "测试",
    recommendedAspectRatio: spec.defaultAspectRatio, recommendedPaletteId: "ai-monochrome", shots: [shot],
  };
  const write = patch => writeFileSync(join(dir, "demo.json"), JSON.stringify({ ...template, ...patch }));
  write({});
  writeFileSync(join(dir, "demo-a.json"), JSON.stringify({ ...template, id: "demo-a", vertical: "product-spec" }));
  assert.deepEqual(lintCatalog().templates.map(t => t.id), ["demo", "demo-a"]);
  await import(pathToFileURL(join(root, "scripts/build-registry.mjs")).href);
  const { tsImport } = await import("tsx/esm/api");
  const generated = await tsImport(pathToFileURL(join(root, "src/generated/registry.ts")).href, import.meta.url);
  assert.deepEqual(generated.getTemplateById("demo"), template);
  assert.equal(generated.getTemplateById("demo-a").vertical, "product-comparison");
  assert.equal(generated.REGISTRY.schemaVersion, "2.0.0");
  assert.equal(generated.REGISTRY_V1.schemaVersion, "1.0.0");
  assert.ok(!("templates" in generated.REGISTRY_V1));
  schema.RegistrySnapshotV1Schema.parse(generated.REGISTRY_V1);
  write({ vertical: "talking-head", shots: [
    { ...shot, fallbackEffectId: "unused" },
    { ...shot, effectId: "absent", fallbackEffectId: spec.id },
  ] });
  assert.deepEqual(lintCatalog().templates[0], { ...template, shots: [shot, shot] });
  for (const [patch, error] of [
    [{ id: "wrong" }, /filename/],
    [{ vertical: "unknown" }, /vertical/],
    [{ recommendedPaletteId: "missing" }, /palette/i],
    [{ recommendedAspectRatio: "1:1" }, /support/],
    [{ shots: [{ effectId: "absent" }] }, /effect/i],
    [{ shots: [{ effectId: "absent", fallbackEffectId: "missing" }] }, /effect/i],
    [{ shots: [{ ...shot, durationMs: 1 }] }, /duration/],
    [{ shots: [{ ...shot, durationMs: 99999 }] }, /duration/],
    [{ shots: [shot, { ...shot, params: { zoom: 4 } }] }, /shot-02.*invalid params/],
  ]) {
    write(patch);
    assert.throws(() => snapshot(), error);
    assert.throws(() => lintCatalog(), error);
  }
});
