var facts = job.facts,
  project = app.project,
  start = new Date().getTime();
function comp(name, w, h) {
  var c = project.items.addComp(name, w, h, 1, 20, 30);
  c.motionBlur = true;
  c.shutterAngle = 165;
  c.shutterPhase = -82;
  c.motionBlurSamplesPerFrame = 8;
  return c;
}
var main = comp("Milkfish V7", 1080, 1920);
var input = new ImportOptions(new File(job.person));
input.sequence = true;
var clip = project.importFile(input);
clip.mainSource.conformFrameRate = 30;
if (clip.duration < 19.99) throw Error("Incomplete matte");
var black = [11 / 255, 15 / 255, 23 / 255],
  white = [247 / 255, 246 / 255, 242 / 255],
  gold = [212 / 255, 175 / 255, 106 / 255],
  red = [217 / 255, 99 / 255, 95 / 255],
  silver = [0.65, 0.68, 0.73],
  slate = [0.125, 0.15, 0.19],
  ink = [0.32, 0.36, 0.42];
var cn = "HarmonyOS_Sans_SC_Bold",
  medium = "HarmonyOS_Sans_SC_Medium",
  num = "Bahnschrift";
function span(l, a, b) {
  l.inPoint = a;
  l.outPoint = b;
  return l;
}
function place(l, x, y) {
  l.position.setValue([x, y]);
  return l;
}
// The first number controls incoming influence, the second outgoing influence.
var snappyPop = [90, 14],
  heavySettle = [78, 26],
  cameraDrift = [54, 62],
  elasticDraw = [67, 42],
  softExit = [36, 56],
  strike = [12, 66];
var beat = job.beats,
  audit = [];
function key(p, t, v, curve) {
  p.setValueAtTime(t, v);
  var idx = p.nearestKeyIndex(t),
    a = [],
    b = [];
  for (var i = 0; i < p.keyInTemporalEase(idx).length; i++) {
    a.push(new KeyframeEase(0, curve[0]));
    b.push(new KeyframeEase(0, curve[1]));
  }
  p.setTemporalEaseAtKey(idx, a, b);
}
function tween(p, t, u, a, b, curve) {
  key(p, t, a, curve);
  key(p, u, b, curve);
}
function fade(l, end, duration) {
  tween(l.opacity, end - duration, end, 100, 0, softExit);
  l.outPoint = end;
}
function spatial(l, x, y, z) {
  l.threeDLayer = true;
  l.motionBlur = true;
  l.position.setValue([x, y, z]);
  return l;
}
// Record actual AE key values and ease, independently of each role's name.
function record(role, p) {
  var v = p.keyValue(1),
    w = p.keyValue(2);
  if (!(v instanceof Array)) {
    v = [v];
    w = [w];
  }
  var delta = [];
  for (var j = 0; j < v.length; j++) delta.push(Math.round(w[j] - v[j]));
  audit.push(
    [
      role,
      p.matchName,
      delta.join(","),
      Math.round(1000 * (p.keyTime(2) - p.keyTime(1))),
      Math.round(p.keyInTemporalEase(2)[0].influence),
      Math.round(p.keyOutTemporalEase(1)[0].influence),
      p.numKeys,
      Math.round(1000 * p.keyTime(1)),
      role === "stamp" ? stamp.zRotation.value : 0
    ].join("|")
  );
}
function pop(l, t, duration) {
  tween(l.scale, t, t + duration, [14, 14, 100], [100, 100, 100], snappyPop);
  l.scale.expression = "t=time-key(2).time; t<0 ? value : value*(1+0.07*Math.exp(-10*t)*Math.sin(24*t))";
}
function fx(l, name) {
  return l.property("ADBE Effect Parade").addProperty(name);
}
function box(c, name, x, y, w, h, color, r) {
  var l = c.layers.addShape();
  l.name = name;
  var g = l.property("ADBE Root Vectors Group");
  var rect = g.addProperty("ADBE Vector Shape - Rect");
  rect.property("ADBE Vector Rect Size").setValue([w, h]);
  rect.property("ADBE Vector Rect Roundness").setValue(r || 0);
  g.addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(color);
  return place(l, x + w / 2, y + h / 2);
}
function text(c, str, x, y, size, color, font, left) {
  var l = c.layers.addText(str),
    p = l.property("ADBE Text Properties").property("ADBE Text Document"),
    d = p.value;
  d.font = font || cn;
  d.fontSize = size;
  d.fillColor = color;
  d.applyFill = true;
  d.applyStroke = false;
  d.justification = ParagraphJustification.LEFT_JUSTIFY;
  p.setValue(d);
  var b = l.sourceRectAtTime(0, false);
  l.anchorPoint.setValue([b.left + (left ? 0 : b.width / 2), b.top + b.height / 2]);
  return place(l, x, y);
}
function vignette(l, w, h) {
  var m = l.Masks.addProperty("ADBE Mask Atom"),
    s = new Shape();
  s.vertices = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h]
  ];
  s.closed = true;
  m.maskShape.setValue(s);
  m.maskFeather.setValue([22, 115]);
}

function stroke(c, name, points, color, width, closed) {
  var l = c.layers.addShape(),
    group = l.property("ADBE Root Vectors Group"),
    path = new Shape();
  l.name = name;
  path.vertices = points;
  path.closed = !!closed;
  group.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(path);
  var line = group.addProperty("ADBE Vector Graphic - Stroke");
  line.property("ADBE Vector Stroke Color").setValue(color);
  line.property("ADBE Vector Stroke Width").setValue(width);
  line.property("ADBE Vector Stroke Line Cap").setValue(2);
  return place(l, 0, 0);
}
function draw(l, a, b) {
  var trim = l.property("ADBE Root Vectors Group").addProperty("ADBE Vector Filter - Trim");
  var p = trim.property("ADBE Vector Trim End");
  tween(p, a, b, 0, 100, elasticDraw);
  return p;
}
var bg = main.layers.addSolid(black, "Midnight", 1080, 1920, 1, 20);
var ramp = fx(bg, "ADBE Ramp");
ramp.property(1).setValue([540, 720]);
ramp.property(2).setValue([0.116, 0.142, 0.18]);
ramp.property(3).setValue([540, 1560]);
ramp.property(4).setValue(black);
ramp.property(5).setValue(2);
fx(bg, "ADBE Noise").property(1).setValue(0.65);
var cam = main.layers.addCamera("Portrait / dolly", [540, 960]);
cam.autoOrient = AutoOrientType.NO_AUTO_ORIENT;
var optics = cam.property("ADBE Camera Options Group");
optics.property("ADBE Camera Zoom").setValue(1900);
optics.property("ADBE Camera Depth of Field").setValue(1);
optics.property("ADBE Camera Aperture").setValue(38);
var focus = optics.property("ADBE Camera Focus Distance");
var moves = [
  [0, 510, 940, -2120, 1950],
  [2.85, 548, 965, -1860, 1890],
  [4.52, 540, 960, -1900, 1900],
  [5.46, 532, 954, -1838, 1838],
  [8.9, 540, 960, -1900, 1900],
  [13.7, 544, 956, -1870, 1870],
  [15.32, 540, 960, -1900, 1900],
  [beat.stamp, 540, 960, -1900, 1900],
  [beat.stamp + 1 / 30, 535, 967, -1893, 1893],
  [beat.stamp + 2 / 30, 543, 957, -1902, 1902],
  [beat.stamp + 0.1, 540, 960, -1900, 1900],
  [20, 540, 960, -1920, 1920]
];
for (var j = 0; j < moves.length; j++) {
  var m = moves[j];
  key(cam.position, m[0], [m[1], m[2], m[3]], cameraDrift);
  key(focus, m[0], m[4], cameraDrift);
}
record("camera", cam.position);

// I. Each numeral crosses a fixed baseline behind the portrait.
var title = comp("Hero / type", 1000, 480);
for (var g = 0; g < facts.hook.length; g++) {
  var x = 243 + 257 * g,
    startDigit = 0.08 + g * 0.105;
  var hero = text(title, facts.hook.charAt(g), x, 240, 475, gold, num);
  hero.motionBlur = true;
  tween(hero.position, startDigit, startDigit + 0.54, [x, 668], [x, 235], snappyPop);
  key(hero.position, startDigit + 0.73, [x, 240], heavySettle);
  box(title, "Curtain", x - 128, 28, 256, 409, white);
  hero.trackMatteType = TrackMatteType.ALPHA;
  if (!g) record("title", hero.position);
}
var giant = spatial(main.layers.add(title), 540, 475, 25);
fade(giant, 4.02, 0.56);
record("exit", giant.opacity);
var person = main.layers.add(clip);
vignette(person, 540, 715);
person.motionBlur = true;
function pose(t, y, s) {
  key(person.position, t, [540, y], cameraDrift);
  key(person.scale, t, [s, s], cameraDrift);
}
pose(0, 1008, 164);
pose(0.9, 1089, 158);
pose(3.55, 1080, 160);
pose(4.34, 825, 174);
pose(14.5, 828, 175);
pose(20, 834, 176);
var shade = main.layers.addSolid(black, "Portrait falloff", 1080, 1920, 1, 20);
shade.blendingMode = BlendingMode.MULTIPLY;
var sh = fx(shade, "ADBE Ramp");
sh.property(1).setValue([540, 1020]);
sh.property(2).setValue([1, 1, 1]);
sh.property(3).setValue([540, 1450]);
sh.property(4).setValue([0.08, 0.1, 0.14]);

// II. A hinged sheet. A second copy of the actual type is viewed under a moving circular matte.
var paper = comp("Transcript", 850, 376);
box(paper, "Letterpress", 10, 8, 830, 360, white, 14);
box(paper, "Divider", 42, 86, 766, 1, silver);
box(paper, "Index", 46, 46, 36, 4, red, 2);
text(paper, "口播摘录", 103, 48, 27, ink, medium, true);
text(paper, "市场上很多产品", 48, 174, 48, black, cn, true);
text(paper, facts.market, 629, 174, 49, black);
var mark = stroke(
  paper,
  "Felt tip",
  [
    [517, 202],
    [575, 198],
    [656, 196],
    [740, 190],
    [729, 198],
    [576, 207]
  ],
  gold,
  18
);
mark.opacity.setValue(48);
record("marker", draw(mark, beat.pen - 0.19, beat.pen + 0.27));
text(paper, "提领到一半", 48, 295, 35, ink, medium, true);
text(paper, facts.broken, 259, 295, 39, red, cn, true);
var documentCard = comp("Evidence", 960, 470);
place(documentCard.layers.add(paper), 480, 235);
var lensX = 684,
  lensY = 221,
  magnify = 1.24;
function follow(l, zoom) {
  var t = beat.focus;
  l.motionBlur = true;
  var offset = zoom ? magnify - 1 : -1,
    factor = -offset;
  function pos(x, y) {
    return zoom ? [480 + (480 - x) * offset, 235 + (235 - y) * offset] : [x, y];
  }
  tween(l.position, t - 0.76, t, pos(735, 282), pos(lensX, lensY), heavySettle);
  l.position.setSpatialTangentsAtKey(1, [0, 0, 0], [0, -69 * factor, 0]);
  l.position.setSpatialTangentsAtKey(2, [26 * factor, -18 * factor, 0], [0, 0, 0]);
  l.inPoint = t - 0.76;
  tween(l.opacity, t - 0.76, t - 0.43, 0, 100, cameraDrift);
}
var ring = comp("Lens", 360, 360);
var handle = stroke(
  ring,
  "Handle",
  [
    [281, 281],
    [333, 333]
  ],
  slate,
  22
);
stroke(
  ring,
  "Inset",
  [
    [282, 282],
    [328, 328]
  ],
  silver,
  3
);
box(ring, "Graphite", 31, 31, 298, 298, slate, 149);
box(ring, "Brass", 35, 35, 290, 290, gold, 145);
box(ring, "Bezel", 37, 37, 286, 286, white, 143);
var bezel = documentCard.layers.add(ring);
follow(bezel, false);
record("lens", bezel.position);
var detail = documentCard.layers.add(paper);
detail.scale.setValue([124, 124]);
follow(detail, true);
var circle = box(documentCard, "Optical aperture", 0, 0, 276, 276, white, 138);
follow(circle, false);
detail.trackMatteType = TrackMatteType.ALPHA;
var doc = spatial(span(main.layers.add(documentCard), 3.89, 6.55), 540, 1094, 0);
tween(doc.xRotation, 3.89, 4.46, 79, -2, heavySettle);
key(doc.xRotation, 4.67, 0, heavySettle);
tween(doc.opacity, 3.89, 4.08, 0, 100, snappyPop);
tween(doc.zRotation, 3.89, 4.61, -5, 0, heavySettle);
fade(doc, 6.55, 0.48);
record("document", doc.xRotation);
var insert = comp("Product / excerpt", 850, 336);
box(insert, "Paper", 10, 8, 830, 320, white, 14);
box(insert, "Index", 46, 46, 36, 4, gold, 2);
text(insert, "口播摘录", 103, 48, 27, ink, medium, true);
box(insert, "Rule", 42, 86, 766, 1, silver);
text(insert, facts.product, 46, 173, 61, black, cn, true);
text(insert, "轻松实现", 631, 173, 53, black);
text(insert, "产品口径以正式保单为准", 46, 271, 28, ink, medium, true);
var note = spatial(span(main.layers.add(insert), 6.18, 8.94), 540, 1085, 0);
tween(note.yRotation, 6.18, 6.61, -69, 0, heavySettle);
tween(note.opacity, 6.18, 6.47, 0, 100, snappyPop);
fade(note, 8.94, 0.5);
record("insert", note.yRotation);

// III. Keep the page anchored. The pointer switches rows, then the corresponding line draws.
var page = span(box(main, "Porcelain", 0, 0, 1080, 1920, white), 8.48, 15.25);
tween(page.position, 8.48, 8.94, [1630, 960], [540, 960], heavySettle);
tween(page.position, 14.66, 15.2, [540, 960], [-550, 960], softExit);
record("page", page.position);
var plan = comp("Comparison", 900, 1150);
text(plan, "口播口径   /   结构示意", 28, 68, 29, ink, medium, true);
text(plan, "交费与提领", 24, 158, 76, black, cn, true);
box(plan, "Ring", 679, 20, 190, 190, gold, 95);
box(plan, "Inset", 682, 23, 184, 184, [1, 1, 1], 92);
var face = plan.layers.add(clip);
place(face, 774, 167);
face.scale.setValue([40, 40]);
box(plan, "Round", 682, 23, 184, 184, white, 92);
face.trackMatteType = TrackMatteType.ALPHA;
box(plan, "Border", 22, 264, 856, 441, [0.86, 0.86, 0.84], 17);
box(plan, "Chart", 23, 265, 854, 439, [1, 1, 1], 16);
text(plan, "交费方式", 68, 324, 28, ink, medium, true);
text(plan, "提领方式", 663, 324, 28, ink, medium, true);
for (var i = 0; i < 2; i++) {
  var t = i ? beat.second : beat.first,
    label = facts.plans[i].label,
    code = facts.plans[i].code,
    y = 452 + i * 159,
    tone = i ? slate : [0.67, 0.49, 0.19];
  box(plan, "Rule", 68, y - 79, 762, 1, [0.88, 0.88, 0.87]);
  text(plan, label, 68, y, 43, black, cn, true);
  var line = stroke(
    plan,
    "Structure / " + label,
    [
      [0, 0],
      [120, 0],
      [286, -59],
      [356, -59]
    ],
    tone,
    6
  );
  place(line, 250, y + 30);
  var geometry = line.property("ADBE Root Vectors Group").property(1).property("ADBE Vector Shape");
  var path = geometry.value;
  path.inTangents = [
    [0, 0],
    [-50, 0],
    [-95, 0],
    [-40, 0]
  ];
  path.outTangents = [
    [40, 0],
    [95, 0],
    [40, 0],
    [0, 0]
  ];
  geometry.setValue(path);
  var end = i ? beat.lineB : beat.lineA;
  draw(line, t + 0.05, end);
  var dot = box(plan, "Endpoint", 596, y - 39, 20, 20, tone, 10);
  tween(dot.scale, end - 0.12, end + 0.07, [0, 0], [100, 100], snappyPop);
  var amount = text(plan, code, 729, y, 68, tone, num);
  tween(amount.opacity, end - 0.23, end, 0, 100, snappyPop);
  var chip = comp(label, 842, 134);
  box(chip, "Hairline", 0, 0, 842, 134, silver, 15);
  box(chip, "Paper", 1, 1, 840, 132, white, 14);
  var active = box(chip, "Selected", 0, 0, 842, 134, black, 15);
  tween(active.opacity, t, t + 0.24, 0, 100, snappyPop);
  var caption = text(chip, label, 48, 67, 47, ink, cn, true);
  var selected = text(chip, label, 48, 67, 47, white, cn, true);
  tween(selected.opacity, t, t + 0.21, 0, 100, snappyPop);
  var codeText = text(chip, code + " 提领", 675, 67, 49, gold);
  tween(codeText.opacity, t, t + 0.26, 0, 100, heavySettle);
  var row = span(plan.layers.add(chip), 8.81, 15.2);
  var baseline = 843 + i * 158;
  place(row, 450, baseline);
  tween(row.position, t, t + 0.34, [450, baseline], [461, baseline], heavySettle);
  if (!i) {
    record("row", row.position);
    tween(row.opacity, beat.second, beat.second + 0.48, 100, 55, softExit);
    tween(row.position, beat.second, beat.second + 0.34, [461, baseline], [450, baseline], heavySettle);
  }
}
var pointer = comp("Pointer", 110, 120);
var arrow = stroke(
  pointer,
  "Click pointer",
  [
    [11, 9],
    [17, 90],
    [37, 70],
    [56, 105],
    [73, 95],
    [54, 62],
    [84, 60]
  ],
  white,
  7,
  true
);
arrow
  .property("ADBE Root Vectors Group")
  .addProperty("ADBE Vector Graphic - Fill")
  .property("ADBE Vector Fill Color")
  .setValue(black);
var cursor = span(plan.layers.add(pointer), 8.83, 13.53);
cursor.anchorPoint.setValue([11, 9]);
cursor.motionBlur = true;
tween(cursor.position, 8.83, beat.first, [850, 1087], [317, 843], heavySettle);
cursor.position.setSpatialTangentsAtKey(1, [0, 0, 0], [-281, 0, 0]);
cursor.position.setSpatialTangentsAtKey(2, [33, 88, 0], [0, 0, 0]);
key(cursor.position, 10.83, [304, 836], cameraDrift);
key(cursor.position, beat.second, [317, 1001], heavySettle);
cursor.position.setSpatialTangentsAtKey(3, [0, 0, 0], [-62, 48, 0]);
cursor.position.setSpatialTangentsAtKey(4, [-16, -38, 0], [0, 0, 0]);
key(cursor.position, 12.46, [331, 1004], cameraDrift);
function click(t, y) {
  tween(cursor.scale, t - 0.07, t, [92, 92], [68, 68], heavySettle);
  key(cursor.scale, t + 0.14, [97, 97], snappyPop);
  key(cursor.scale, t + 0.26, [92, 92], heavySettle);
  var l = plan.layers.addShape(),
    group = l.property("ADBE Root Vectors Group");
  l.name = "Click ripple";
  group
    .addProperty("ADBE Vector Shape - Ellipse")
    .property("ADBE Vector Ellipse Size")
    .setValue([140, 140]);
  var outline = group.addProperty("ADBE Vector Graphic - Stroke");
  outline.property("ADBE Vector Stroke Color").setValue(gold);
  outline.property("ADBE Vector Stroke Width").setValue(5);
  span(place(l, 317, y), t, t + 0.5);
  tween(l.scale, t, t + 0.5, [9, 9], [100, 100], heavySettle);
  fade(l, t + 0.5, 0.5);
}
click(beat.first, 843);
click(beat.second, 1001);
record("cursor", cursor.position);
record("press", cursor.scale);
fade(cursor, 13.53, 0.52);
var layout = spatial(span(main.layers.add(plan), 8.68, 15.2), 540, 826, 0);
tween(layout.opacity, 8.68, 9.02, 0, 100, heavySettle);
tween(layout.position, 14.66, 15.2, [540, 826, 0], [-550, 826, 0], softExit);

// IV. Lateral counterforce, badge rebound and a perpendicular seal strike.
for (var side = 0; side < 2; side++) {
  var card = comp(side ? "Policy" : "Market", 406, 428);
  box(card, "Edge", 0, 0, 406, 428, side ? gold : ink, 18);
  box(card, "Glass", 1, 1, 404, 426, side ? black : slate, 17);
  text(card, side ? facts.product : "市场很多产品", 36, 58, 37, white, cn, true);
  box(card, "Rule", 36, 106, 333, 1, ink);
  text(card, side ? facts.plans[0].label : facts.hook + " 提领", 44, 173, 48, white, cn, true);
  text(card, side ? facts.start : facts.market, 44, 248, 36, side ? white : red, medium, true);
  text(card, side ? "每年领取" : "中途" + facts.broken + "风险", 44, 332, 30, silver, medium, true);
  if (side) {
    text(card, "总保费的", 44, 373, 30, silver, medium, true);
    var pct = text(card, facts.rate, 288, 349, 103, gold, num);
    pct.inPoint = 17.77;
    tween(pct.scale, 17.77, 18.03, [48, 48], [100, 100], snappyPop);
    pct.scale.expression =
      "t=time-key(2).time; t<0 ? value : value*(1+0.055*Math.exp(-8*t)*Math.sin(19*t))";
  }
  var startCard = 15.05 + side * 0.35;
  var item = spatial(span(main.layers.add(card), startCard, 20), 540, 1100, 0);
  if (!side) {
    tween(item.position, startCard, 15.55, [155, 1100, 0], [320, 1100, 0], heavySettle);
    key(item.position, beat.vs, [320, 1100, 0], heavySettle);
    key(item.position, beat.vs + 0.067, [314, 1100, 0], snappyPop);
    key(item.position, beat.vs + 0.2, [320, 1100, 0], heavySettle);
  } else {
    tween(item.position, startCard, beat.vs, [1340, 1100, 0], [760, 1100, 0], heavySettle);
    key(item.position, beat.vs + 0.067, [754, 1100, 0], snappyPop);
    key(item.position, beat.vs + 0.2, [760, 1100, 0], heavySettle);
  }
  tween(item.opacity, startCard, startCard + 0.24, 0, 100, snappyPop);
  fade(item, 20, 0.57);
  record(side ? "right" : "left", item.position);
}
var versus = comp("VS", 116, 116);
box(versus, "Frame", 8, 8, 100, 100, gold, 50);
box(versus, "Disc", 10, 10, 96, 96, black, 48);
text(versus, "VS", 58, 58, 37, gold, num);
var badge = spatial(span(main.layers.add(versus), beat.vs, 20), 540, 1097, -35);
pop(badge, beat.vs, 0.16);
tween(badge.zRotation, beat.vs, beat.vs + 0.19, -14, 0, snappyPop);
fade(badge, 20, 0.55);
record("badge", badge.scale);
var seal = comp("Seal", 226, 98);
box(seal, "Red ink", 6, 6, 214, 86, red, 7);
box(seal, "Keyline", 10, 10, 206, 78, white, 5);
box(seal, "Imprint", 12, 12, 202, 74, red, 4);
text(seal, facts.stamp, 113, 49, 42, white);
var stamp = spatial(span(main.layers.add(seal), beat.stamp - 0.3, 20), 842, 872, -48);
stamp.zRotation.setValue(-12);
tween(stamp.position, beat.stamp - 0.3, beat.stamp, [842, 872, -961], [842, 872, -48], strike);
tween(stamp.opacity, beat.stamp - 0.3, beat.stamp - 0.09, 0, 100, snappyPop);
pop(stamp, beat.stamp - 0.3, 0.12);
fade(stamp, 20, 0.53);
record("stamp", stamp.position);

// Four equal editorial chapters, each advancing at its own speech beats.
var chapters = [
  [0, 1.68, 2.8, 3.9],
  [3.9, 4.55, 6.34, 8.7],
  [8.7, beat.first, beat.second, 15],
  [15, beat.vs, beat.stamp, 20]
];
for (var k = 0; k < chapters.length; k++) {
  var a = chapters[k],
    edge = 117 + k * 216;
  box(main, "Track " + k, edge, 185, 198, 4, ink, 2).opacity.setValue(67);
  var bar = box(main, "Chapter " + k, edge, 184, 198, 6, gold, 3);
  place(bar, edge, 187);
  bar.anchorPoint.setValue([-99, 0]);
  tween(bar.scale, a[0], a[0] + 0.32, [0, 100], [27, 100], snappyPop);
  key(bar.scale, a[1], [51, 100], cameraDrift);
  key(bar.scale, a[2], [84, 100], elasticDraw);
  key(bar.scale, a[3] - 0.12, [100, 100], heavySettle);
  record("chapter" + k, bar.scale);
}
for (var q = 0; q < job.captions.length; q++) {
  var cue = job.captions[q];
  function subtitle(a, b, color) {
    return span(text(main, cue[2], 540, 1414, 55, color), a, b);
  }
  if (q === 5 || q === 8) {
    subtitle(cue[0], cue[1], white);
    var dark = subtitle(cue[0], cue[1], black);
    var boundary = page.duplicate();
    boundary.moveToBeginning();
    dark.trackMatteType = TrackMatteType.ALPHA;
  } else subtitle(cue[0], cue[1], q === 6 || q === 7 ? black : white);
}
text(main, job.disclaimer, 540, 1504, 23, [0.49, 0.51, 0.55], medium);
var curtain = span(box(main, "Close", 0, 0, 1080, 1920, black), 19.45, 20);
tween(curtain.opacity, 19.45, 20, 0, 100, softExit);
project.save(new File(job.output));
return "AE " + app.version + " build_ms=" + (new Date().getTime() - start) + "\n" + audit.join("\n");
