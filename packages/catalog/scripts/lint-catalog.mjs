import { readFileSync } from "node:fs";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { lintCatalog } from "./catalog.mjs";

const rules = [
  /#[a-f\d]{3,8}\b|\b(?:rgba?|hsla?)\s*\(/i,
  /\b(?:fill|stroke|stopColor|stop-color|background(?:Color|-color)?|color)["']?\s*[:=]\s*\{?\s*["'`](?!(?:none|transparent|currentColor)["'`])[a-z]+["'`]/i,
  /\b(?:Math\s*\.\s*random|Date\s*\.\s*now|requestAnimationFrame|setInterval|setTimeout|dangerouslySetInnerHTML|performance\s*\.\s*now)\b|@keyframes/,
];

// Inspect both possible paint values without treating comparison strings as colors.
function checkPaint(node, file) {
  if (ts.isConditionalExpression(node)) {
    checkPaint(node.whenTrue, file);
    checkPaint(node.whenFalse, file);
  } else if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node)) {
    checkPaint(node.expression, file);
  } else if (ts.isStringLiteralLike(node) && /^[a-z]+$/i.test(node.text.trim()) &&
      !/^(none|transparent|currentColor)$/i.test(node.text.trim())) {
    const { line } = file.getLineAndCharacterOfPosition(node.getStart(file));
    throw new Error(`${file.fileName}:${line + 1} forbidden paint ${node.text}`);
  }
}

function lintPreview(path) {
  const code = readFileSync(path, "utf8");
  for (const rule of rules) {
    const match = rule.exec(code);
    if (match) throw new Error(`${path}:${code.slice(0, match.index).split("\n").length} forbidden ${match[0]}`);
  }
  const file = ts.createSourceFile(path, code, ts.ScriptTarget.Latest);
  function visit(node) {
    if ((ts.isJsxAttribute(node) || ts.isPropertyAssignment(node)) &&
        /^(fill|stroke|stopColor|stop-color|background|backgroundColor|background-color|color)$/.test(node.name.text)) {
      const value = node.initializer;
      const paint = value && ts.isJsxExpression(value) ? value.expression : value;
      if (paint) checkPaint(paint, file);
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
}
for (const file of ["OverlayArt", "RevealCards"]) {
  const path = fileURLToPath(new URL("../src/core/" + file + ".tsx", import.meta.url));
  if (existsSync(path)) lintPreview(path);
}
const { effects, palettes, templates, assets } = lintCatalog(lintPreview);
console.log("Validated semantic entries:", assets.semanticIndex.length);
console.log(`Validated ${palettes.length} palettes, ${effects.length} effects and ${templates.length} templates.`);
