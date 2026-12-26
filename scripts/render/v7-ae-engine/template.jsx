// ES3 compatible. Use stable project item IDs and 1-based layer/property indices.
var p = app.open(new File(job.template));
if (!p) throw Error("Cannot open template");
var rows = [],
  seen = {},
  slots = job.slots || {};
function row(id, name, value, type, editable, font) {
  var v = slots[id];
  rows.push(
    [id, encodeURIComponent(name), encodeURIComponent(String(value)), type, editable ? "yes" : "no", encodeURIComponent(font || "")].join(
      "|"
    )
  );
  if (v && !editable) throw Error("Read-only or animated slot " + id);
  if (v) seen[id] = true;
  return v;
}
function bindText(prop, id, name, layer) {
  var isText = prop.propertyValueType === PropertyValueType.TEXT_DOCUMENT;
  var media = prop.canSetAlternateSource === true;
  var scalar = prop.propertyValueType === PropertyValueType.OneD;
  var val = prop.name, kind = "control";
  if (isText) {
    val = prop.value.text;
    kind = "text";
  } else if (media) {
    kind = "media";
  } else if (scalar) {
    val = prop.value;
    kind = "number";
  }
  var v = row(
    id,
    name,
    val,
    kind,
    (media || isText || scalar) && !prop.expressionEnabled && !prop.numKeys,
    isText ? prop.value.font : ""
  );
  if (!v) return;
  var locked = layer.locked;
  layer.locked = false;
  if (media && v.kind === "footage") {
    prop.setAlternateSource(p.importFile(new ImportOptions(new File(v.file))));
  } else if (isText && v.kind !== "footage") {
    var doc = prop.value;
    doc.text = v.text;
    if (v.font) doc.font = v.font;
    prop.setValue(doc);
    if (prop.value.text !== v.text) throw Error("Readback failed " + id);
    if (v.font && (prop.value.font !== v.font || !prop.value.fontLocation ||
        !new File(prop.value.fontLocation).exists)) throw Error("Font unavailable " + v.font + " " + id);
  } else if (scalar && v.kind === "text" && !v.font && /^[+-]?[0-9]+(\.[0-9]+)?$/.test(v.text)) {
    // Never strip a percentage or infer a multiplier for a template control.
    prop.setValue(Number(v.text));
    if (prop.value !== Number(v.text)) throw Error("Number readback failed " + id);
  } else throw Error("Type mismatch " + id);
  layer.locked = locked;
}
function walk(group, id, name, layer) {
  for (var j = 1; j <= group.numProperties; j++) {
    var prop = group.property(j),
      path = id + j;
    if (prop.propertyType === PropertyType.PROPERTY) bindText(prop, path, name + "/" + prop.name, layer);
    else walk(prop, path + ".", name + "/" + prop.name, layer);
  }
}
var count = p.numItems, target;
for (var i = 1; i <= count; i++) {
  var item = p.item(i);
  if (item instanceof FootageItem) {
    var file = item.file;
    var v = row("media:" + item.id, item.name, file ? file.fsName : "", "media", !!file);
    if (v) item.replace(new File(v.file));
  } else if (item instanceof CompItem) {
    if (job.alpha && item.name === job.alpha.comp) {
      if (target) throw Error("Ambiguous composition " + item.name);
      target = item;
    }
    row("comp:" + item.id, item.name, item.duration, "composition", false);
    if (job.gallery) {
      var sources = [];
      for (var n = 1; n <= item.numLayers; n++) {
        var src = item.layer(n).source;
        if (src) sources.push(src.id);
      }
      row("info:" + item.id, item.name,
        [item.width, item.height, item.frameRate, item.displayStartTime].concat(sources).join(","), "info", false);
    }
    for (var k = 1; k <= item.motionGraphicsTemplateControllerCount; k++) {
      row(
        "controller:" + item.id + ":" + k,
        item.name,
        item.getMotionGraphicsTemplateControllerName(k),
        "controller",
        false
      );
    }
    for (var l = 1; l <= item.numLayers; l++) {
      var layer = item.layer(l),
        name = item.name + "/" + layer.name,
        ref = item.id + ":" + l;
      if (layer instanceof TextLayer)
        bindText(
          layer.property("ADBE Text Properties").property("ADBE Text Document"),
          "text:" + ref,
          name,
          layer
        );
      var group = layer.property("ADBE Layer Overrides");
      if (group) walk(group, "essential:" + ref + ":", name, layer);
    }
  }
}
for (var key in slots) if (slots.hasOwnProperty(key) && !seen[key]) throw Error("Unknown slot " + key);
if (job.alpha) {
  if (!target || !job.output) throw Error("Missing alpha composition or output");
  /* ALPHA */
}
if (job.output) p.save(new File(job.output));
return rows.join("\n");
