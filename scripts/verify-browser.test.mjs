import assert from "node:assert/strict";
import test from "node:test";
import { makeSharedBoard, validateMobileLayout, validateExportSuiteRows } from "./verify-browser.mjs";

const shot = { shotId: "original", effectId: "fixture-effect", startMs: 250, endMs: 1000,
  notes: "保留备注", params: { scale: 2 } };
const source = { title: "源分镜", paletteId: "fixture-palette", fps: 30, aspectRatio: "16:9", shots: [shot] };

test("a one-shot share fixture adds a unique contiguous shot with the same duration", () => {
  const shared = makeSharedBoard(source);
  assert.equal(shared.shots.length, 2);
  const [first, second] = shared.shots;
  assert.deepEqual(first, shot);
  assert.ok(second.shotId && second.shotId !== shot.shotId);
  assert.deepEqual(second, { ...shot, shotId: second.shotId, startMs: 1000, endMs: 1750 });
});

test("a multi-shot share fixture has distinct title and count but keeps source IDs and settings", () => {
  const board = { ...source, shots: [shot, { ...shot, shotId: "next", startMs: 1000, endMs: 1750 }] };
  const before = structuredClone(board);
  const shared = makeSharedBoard(board);
  assert.notEqual(shared.title, board.title);
  assert.deepEqual(shared, { ...source, title: shared.title });
  assert.deepEqual(board, before);
});

test("an empty draft cannot seed a valid share check", () => {
  assert.throws(() => makeSharedBoard({ ...source, shots: [] }), /saved shot/);
});

const extensions = [".srt", ".tsx", ".json", ".css", ".js", ".jsx", ".fcpxml"];
const rows = extensions.map(ext => ({ actions: ["复制", "下载 " + ext] }));

test("accepts all seven enabled export pairs in any order", () => {
  assert.equal(validateExportSuiteRows(rows.toReversed()), true);
});

for (const ext of extensions) {
  test("rejects a missing " + ext + " row", () => {
    const missing = rows.filter(row => !row.actions.includes("下载 " + ext));
    assert.equal(validateExportSuiteRows(missing), false);
  });
}

test("rejects duplicate downloads even when the row count is unchanged", () => {
  assert.equal(validateExportSuiteRows([...rows, rows.at(-1)]), false);
  assert.equal(validateExportSuiteRows(rows.with(-2, rows.at(-1))), false);
  assert.equal(validateExportSuiteRows(rows.with(-1, rows.at(-2))), false);
});

for (const [index, ext] of extensions.entries()) {
  for (const action of ["复制", "下载 " + ext]) {
    test("rejects disabled " + action + " in " + ext, () => {
      const actions = rows[index].actions.filter(label => label !== action);
      assert.equal(validateExportSuiteRows(rows.with(index, { actions })), false);
    });
  }
}

test("rejects malformed or extra FCPXML actions", () => {
  for (const actions of [["复制", ["下载 .fcpxml"]], ["复制", "下载 .xml"], ["复制", "下载 .fcpxml", "复制"]])
    assert.equal(validateExportSuiteRows(rows.with(-1, { actions })), false);
});

test("rejects unrelated actions and unsupported extensions", () => {
  for (const actions of [["分享", "下载 .js"], ["复制", "下载 .js.map"], ["复制", "下载 .txt"]]) {
    assert.equal(validateExportSuiteRows(rows.with(-2, { actions })), false);
  }
});

const card = { left: 26.5, right: 364, selectLeft: 26.5, selectRight: 364, visible: true };
const layout = { innerWidth: 390, innerHeight: 844, scrollWidth: 390, cards: [card] };

test("accepts full-width controls and one pixel of page rounding", () => {
  assert.ok(validateMobileLayout(layout));
  assert.ok(validateMobileLayout({ ...layout, scrollWidth: 391,
    cards: [card, { ...card, selectRight: 363.5 }] }));
});

for (const [reason, patch] of Object.entries({
  width: { innerWidth: 389 }, height: { innerHeight: 845 },
  overflow: { scrollWidth: 392 }, missing: { scrollWidth: undefined },
  empty: { cards: [] }, absent: { cards: null }, missingSelect: { cards: [null] },
})) {
  test("rejects invalid mobile layout: " + reason, () => {
    assert.equal(validateMobileLayout({ ...layout, ...patch }), false);
  });
}

for (const [reason, patch] of Object.entries({
  clipped: { selectRight: 365 }, leftOverflow: { selectLeft: 25 },
  viewportRight: { right: 391, selectRight: 391 },
  viewportLeft: { left: -1, selectLeft: -1 },
  narrow: { selectRight: 180 }, shifted: { selectLeft: 30 },
  collapsed: { left: 364, selectLeft: 364 }, hidden: { visible: false },
  invalid: { selectRight: NaN }, malformed: { left: "26" },
})) {
  test("rejects a bad palette even after a valid card: " + reason, () => {
    assert.equal(validateMobileLayout({ ...layout, cards: [card, { ...card, ...patch }] }), false);
  });
}
