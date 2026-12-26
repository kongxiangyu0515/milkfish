import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { AeStudio, AeStatus, SlotFields } from "../components/AeStudio";
import { applyCues, narration, verified, type Binding, type Slot } from "./ae";

const slots: Slot[] = [
  { id: "text:1:2", type: "text", editable: true, name: "A", value: "Title" },
  { id: "essential:1:1:3", type: "number", editable: true, name: "B", value: "1" },
  { id: "controller:1:2", type: "controller", editable: false, name: "C", value: "Label" },
];
afterEach(() => vi.unstubAllGlobals());

it.each(["zh", "en"] as const)("localizes the panel and fallback with storage disabled (%s)", lang => {
  vi.stubGlobal("window", { get localStorage() { throw Error("Privacy mode"); } });
  const html = renderToStaticMarkup(createElement(AeStudio, { lang, currentScript: () => "" })) +
    renderToStaticMarkup(createElement(AeStatus, { lang, health: { available: false, aerender: false } })) +
    renderToStaticMarkup(createElement(AeStatus, { lang, health: { available: true, aerender: true, version: "18.4.1" } })) +
    renderToStaticMarkup(createElement(SlotFields, {
      lang, slots: slots.map(s => ({ ...s, name: "1", value: "2" })), cues: ["12"], values: {}, change: vi.fn(),
    }));
  const visible = html.replace(/<[^>]*>/g, "");
  if (lang === "en") {
    expect(visible).toContain("browser mode");
    expect(visible).toContain("Source cue");
    expect(visible).not.toMatch(/\p{Script=Han}/u);
  } else {
    expect(visible).toContain("浏览器模式");
    expect(visible).toContain("核对原句");
    expect(visible.replace(/AE|V7/g, "")).not.toMatch(/[a-z]/i);
  }
});

it("applies narration only to editable text, edits numeric controls and warns on stripped negation", () => {
  const cues = narration("1\r\n00:00:00,000 --> 00:00:01,000\r\n不保证收益\r\n\r\n2\r\n00:00:01,000 --> 00:00:02,000\r\n12");
  expect(cues).toEqual(["不保证收益", "12"]);
  let values: Record<string, Binding> = applyCues(slots, cues);
  expect(Object.keys(values)).toEqual(["text:1:2"]);
  const fields = () => SlotFields({ lang: "zh", slots, cues, values, change: next => { values = next; } });
  function edit(tag: "input" | "select", index: number, value: string) {
    const handlers: ((event: { target: { value: string } }) => void)[] = [];
    function visit(node: React.ReactNode) {
      React.Children.forEach(node, child => {
        if (React.isValidElement<{ children?: React.ReactNode; onChange?: typeof handlers[number] }>(child)) {
          if (child.type === tag && child.props.onChange) handlers.push(child.props.onChange);
          visit(child.props.children);
        }
      });
    }
    visit(fields());
    handlers[index]!({ target: { value } });
  }
  edit("select", 1, "1");
  expect(values["essential:1:1:3"]).toEqual({ kind: "number", text: "12", cue: 1 });
  expect(Object.values(values).every(b => verified(cues, b))).toBe(true);
  edit("input", 0, "保证收益");
  expect(renderToStaticMarkup(fields())).toContain('role="alert"');
  edit("input", 0, "");
  expect(renderToStaticMarkup(fields())).not.toContain('role="alert"');
  expect(values["text:1:2"]).toBeUndefined();
  expect(renderToStaticMarkup(fields())).toContain("只读");
});
