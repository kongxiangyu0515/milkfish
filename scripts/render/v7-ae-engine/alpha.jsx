// Changes only the bound copy. Do not recurse into precomps or disable a matte.
var spec = job.alpha;
var hidden = {};
if (spec.hide) {
  for (var h = 0; h < spec.hide.length; h++) {
    if (spec.hide[h] > target.numLayers) throw Error("Unknown background layer");
    hidden[spec.hide[h]] = true;
  }
}
for (var idx = 1; idx <= target.numLayers; idx++) {
  var bg = target.layer(idx);
  var auto = /^(bg|background|背景|底色|背景层|背景色)([ _-]*\d+)?$/i.test(bg.name);
  if (spec.hide ? !hidden[idx] : !auto) continue;
  if (bg.isTrackMatte || bg.nullLayer || bg.adjustmentLayer || !(bg instanceof AVLayer))
    throw Error("Unsafe background " + bg.name);
  var wasLocked = bg.locked;
  bg.locked = false;
  bg.enabled = false;
  bg.locked = wasLocked;
  row("hidden:" + target.id + ":" + idx, bg.name, bg.enabled, "hidden", false);
}

// Optional Mixkit 737 layout. Keep the authored animation, easing, masks and parenting.
if (spec.urban) {
  if (target.id !== 2144890188 || target.numLayers !== 5 ||
      target.layer(2).source.name !== "Animated_Text_29") throw Error("Expected original Urban layout");
  var title = target.layer(2), brand = target.layer(3), risk = target.layer(1);
  if (!slots["text:2144889430:2"] || !slots["text:1542:6"] || !slots["text:1542:8"] ||
      !slots["text:1542:10"] || !slots["text:2144889943:3"] || slots["text:2144889943:3"].kind !== "risk")
    throw Error("Urban requires all five text bindings including disclosure");
  var ink = [0.045, 0.1, 0.16, 1], brass = [0.63, 0.43, 0.18, 1];
  var controls = title.source.layer(1).property("ADBE Effect Parade");
  controls.property("Color_01").property(1).setValue(ink);
  controls.property("Color_02").property(1).setValue(ink);
  controls.property("Line_Color").property(1).setValue(brass);
  title.startTime = 1.84;
  // In this edit MOV frame zero is at 5s. Clear the 225 heading for the separate 555 cue.
  title.opacity.setValuesAtTimes([6.24, 6.64, 9.12, 9.52], [100, 0, 0, 100]);
  title.position.setValue([540, 1450]);
  title.scale.setValue([46, 46]);
  var heading = title.source.layer(8), pivot = heading.anchorPoint.value;
  pivot[1] += 34;
  heading.anchorPoint.setValue(pivot);
  // The Lato reveal matte clips the top stroke of the taller CJK glyphs at rest.
  var reveal = title.source.layer(7), mattePivot = reveal.anchorPoint.value;
  mattePivot[1] += 110;
  reveal.anchorPoint.setValue(mattePivot);
  brand.position.setValue([540, 150]);
  brand.scale.setValue([136, 136]);
  brand.property("ADBE Effect Parade").property("ADBE Fill").property("ADBE Fill-0002").setValue(ink);
  risk.position.setValue([540, 1740]);
  risk.scale.setValue([92, 92]);
  // Remove the swipe-up CTA, fit the actual disclosure within the 1024px nested comp.
  risk.source.layer(1).enabled = false;
  risk.source.layer(2).enabled = false;
  var copy = risk.source.layer(3);
  var box = copy.sourceRectAtTime(5, false);
  var fit = Math.min(100, (risk.source.width - 64) * 100 / box.width);
  copy.scale.setValue([fit, fit]);
  if (copy.sourceRectAtTime(5, false).width * fit / 100 > risk.source.width - 60)
    throw Error("Disclosure overflow");
  var digits = title.source.layer(10);
  digits.scale.setValue([76, 76]);
}
// AE 18 ships the same AVI preset under localized names. Fail closed on modified presets.
var queue = p.renderQueue;
while (queue.numItems) queue.item(1).remove();
var task = queue.items.add(target);
task.timeSpanStart = 0;
task.timeSpanDuration = target.duration;
var moduleOut = task.outputModule(1), presets = moduleOut.templates, preset;
for (var n = 0; n < presets.length; n++)
  if (/^(Lossless with Alpha|使用 Alpha 无损耗)$/i.test(presets[n])) preset = presets[n];
if (!preset) throw Error("No Lossless with Alpha preset");
moduleOut.applyTemplate(preset);
moduleOut = task.outputModule(1);
var settings = moduleOut.getSettings(GetSettingsFormat.STRING);
if (settings.Format !== "AVI" || settings.Channels !== "RGB + Alpha" ||
    settings.Color !== "Premultiplied (Matted)") throw Error("Unexpected alpha preset format");
moduleOut.file = new File(spec.file);
row("alpha:" + target.id, preset, settings.Color, "render", false);
