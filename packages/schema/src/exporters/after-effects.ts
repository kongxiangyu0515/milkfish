import type { CompiledStoryboard } from "../storyboard";
import { validateSingleTrackTimeline } from "../sequence";
import { mapOverlay } from "./mapping";
import { canvasSizes, scriptLiteral, shotMarkers } from "./shared";

// AE replaces a marker at the same time. Combine coincident beats and cuts.
function markerStatements(property: string, markers: ReturnType<typeof shotMarkers>) {
  const grouped = new Map<number, string[]>();
  for (const { at, label } of markers) {
    const labels = grouped.get(at) ?? [];
    labels.push(label);
    grouped.set(at, labels);
  }
  return Array.from(grouped, ([at, labels]) =>
    `    ${property}.setValueAtTime(${at}, new MarkerValue(${scriptLiteral(labels.join("\n"))}));`);
}

export function exportStoryboardAfterEffectsJsx(compiled: CompiledStoryboard): string {
  validateSingleTrackTimeline(compiled);
  const { storyboard: { title, aspectRatio, fps }, totalDurationMs, resolvedShots } = compiled;
  const { width, height } = canvasSizes[aspectRatio];
  const duration = totalDurationMs / 1000;
  if (!duration) return "// Empty storyboard has no composition span.\n";
  const lines = [
    "(function () {",
    '  app.beginUndoGroup("Milkfish Storyboard");',
    "  try {",
    "    if (!app.project) app.newProject();",
    `    var comp = app.project.items.addComp(${scriptLiteral(title)}, ${width}, ${height}, 1, ${duration}, ${fps});`,
    "    var layer;",
  ];
  const compMarkers: ReturnType<typeof shotMarkers> = [];
  for (const [index, shot] of resolvedShots.entries()) {
    const markers = shotMarkers(shot, index);
    compMarkers.push(...markers);
    const recipe = shot.adapterRecipe?.tool === "after-effects" ? shot.adapterRecipe : shot.afterEffectsRecipe;
    const comment = [
      shot.palette.id + " " + JSON.stringify(shot.palette.tokens),
      shot.beatId && JSON.stringify(shot.mergedParams), JSON.stringify(mapOverlay(shot, "ae")), shot.notes, recipe?.summary ?? shot.effect.aiDescription,
      ...(recipe?.steps ?? []), recipe && JSON.stringify(recipe.keyParameters),
    ].filter(Boolean).join("\n");
    const color = [1, 3, 5].map(i => parseInt(shot.palette.tokens.bg.slice(i, i + 2), 16) / 255);
    lines.push(
      `    layer = comp.layers.addSolid(${scriptLiteral(color)}, ${scriptLiteral(markers[0]!.label)}, ${width}, ${height}, 1, ${duration});`,
      "    layer.guideLayer = true;",
      `    layer.inPoint = ${shot.startMs / 1000};`,
      `    layer.outPoint = ${shot.endMs / 1000};`,
      `    layer.comment = ${scriptLiteral(comment)};`,
      ...markerStatements('layer.property("ADBE Marker")', markers),
    );
  }
  lines.push(...markerStatements("comp.markerProperty", compMarkers),
    "  } finally {", "    app.endUndoGroup();", "  }", "}());", "");
  return lines.join("\n");
}
