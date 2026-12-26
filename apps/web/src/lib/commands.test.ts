import { afterEach, describe, expect, it, vi } from "vitest";
import { REGISTRY } from "@milkfish/catalog/registry";
import { commandNavigation, commandShortcut, searchCommands } from "./commands";

describe("command search", () => {
  it("discovers every registry entry by ID and localized name", () => {
    const entries = searchCommands(" ");
    expect(entries.map(({ item }) => item)).toEqual([
      ...REGISTRY.effects.map((e) => e.spec), ...REGISTRY.palettes, ...REGISTRY.templates,
    ]);
    for (const command of entries) {
      const { id, name, nameZh } = command.item;
      expect(searchCommands(id.toUpperCase().replaceAll("-", " "))[0]).toBe(command);
      expect(searchCommands(name)).toContain(command);
      expect(searchCommands(nameZh)).toContain(command);
    }
  });

  it("matches sparse characters in order and handles no results", () => {
    const name = REGISTRY.templates[0]!.id;
    const sparse = [...name].filter((_, i) => i % 2 === 0).join("");
    expect(searchCommands(sparse).map((c) => c.item.id)).toContain(name);
    expect(searchCommands("☃☃☃")).toEqual([]);
  });

  it("wraps, selects and dismisses even after an empty search", () => {
    expect(commandNavigation("ArrowDown", 2, 3)).toBe(0);
    expect(commandNavigation("ArrowUp", 0, 3)).toBe(2);
    expect(commandNavigation("ArrowDown", 0, 3)).toBe(1);
    expect(commandNavigation("Enter", 1, 3)).toBe("choose");
    expect(commandNavigation("Enter", 0, 0)).toBeUndefined();
    expect(commandNavigation("ArrowUp", 0, 0)).toBeUndefined();
    expect(commandNavigation("Escape", 0, 0)).toBe("close");
    expect(commandNavigation("ArrowRight", 0, 3)).toBeUndefined();
  });
});

describe("command shortcut scope", () => {
  class Target extends EventTarget {
    constructor(public tag: string, public isContentEditable = false) { super(); }
    closest(selector: string) { return selector.split(", ").includes(this.tag); }
  }
  const event = {
    key: "/", target: new Target("button"), ctrlKey: false, metaKey: false,
    altKey: false, shiftKey: false, repeat: false, defaultPrevented: false, isComposing: false,
  };
  function setup() {
    vi.stubGlobal("Element", Target);
    vi.stubGlobal("HTMLElement", Target);
  }
  afterEach(() => { vi.unstubAllGlobals(); });

  it("allows bare slash, control K and command K only", () => {
    setup();
    expect(commandShortcut(event)).toBe(true);
    expect(commandShortcut({ ...event, key: "K", ctrlKey: true })).toBe(true);
    expect(commandShortcut({ ...event, key: "k", metaKey: true })).toBe(true);
    expect(commandShortcut({ ...event, key: "k" })).toBe(false);
    for (const flag of ["ctrlKey", "metaKey", "altKey", "shiftKey", "repeat", "defaultPrevented", "isComposing"])
      expect(commandShortcut({ ...event, [flag]: true })).toBe(false);
  });

  it.each(["input", "textarea", "select", "[role=textbox]", "dialog", "editable", "range", "scrubber"])(
    "does not take over %s", (tag) => {
      setup();
      const target = Object.assign(new Target(
        ["range", "scrubber"].includes(tag) ? "input" : tag, tag === "editable",
      ), { type: "range", dataset: { timelineScrubber: String(tag === "scrubber") } });
      expect(commandShortcut({ ...event, target })).toBe(false);
      expect(commandShortcut({ ...event, target, key: "k", metaKey: true })).toBe(false);
    },
  );
});
