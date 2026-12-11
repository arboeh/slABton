import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeConfig } from "../../src/core/config.js";
import { buildVars } from "../../src/ui/styles.js";

afterEach(() => vi.restoreAllMocks());

const valueBase = { type: "custom:slabton-card", entity: "sensor.x", mode: "value", min: 0, max: 100 };
const cardOf = (extra) => normalizeConfig({ ...valueBase, ...extra });
const warnSpy = () => vi.spyOn(console, "warn").mockImplementation(() => {});
const doubleBlock = (extra = {}) => ({ start: { entity: "sensor.a" }, end: { entity: "sensor.b" }, ...extra });

describe("value_text: the block of a single bar", () => {
  it("has the defaults of the old keys without the block", () => {
    const warn = warnSpy();
    const config = cardOf({});
    expect(config).toMatchObject({
      handle_text_position: "inside", handle_text_align: "end", handle_text_side: "auto", handle_text_gap: 3,
      bar_text: null, bar_text_align: "center", bar_text_valign: "center", handle_text_actions: null,
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it("reads every option", () => {
    const warn = warnSpy();
    const config = cardOf({
      value_text: { position: "outside-fixed", align: "start", valign: "end", side: "end", gap: 8, template: "{value}" },
    });
    expect(config).toMatchObject({
      handle_text_position: "outside-fixed", handle_text_align: "start", handle_text_side: "end", handle_text_gap: 8,
      bar_text: "{value}", bar_text_align: "start", bar_text_valign: "end",
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it("lets align place the text in the bar and the fixed text outside, each with its own default", () => {
    expect(cardOf({ value_text: { template: "{value}" } })).toMatchObject({ bar_text_align: "center", handle_text_align: "end" });
    expect(cardOf({ value_text: { align: "center" } })).toMatchObject({ bar_text_align: "center", handle_text_align: "center" });
  });

  it("reads the actions of the text outside the bar", () => {
    const warn = warnSpy();
    const config = cardOf({ value_text: { position: "outside", tap_action: { action: "more-info" }, hold_action: { action: "none" } } });
    expect(config.handle_text_actions).toEqual({ tap: { action: "more-info" } });
    expect(warn).not.toHaveBeenCalled();
  });

  it("drops the actions with a warning while the text stands in the handle", () => {
    const warn = warnSpy();
    expect(cardOf({ value_text: { tap_action: { action: "more-info" } } }).handle_text_actions).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/value_text\.tap_action only works with value_text\.position "outside"/));
  });

  it("warns that side has no effect while the text stands in the handle", () => {
    const warn = warnSpy();
    cardOf({ value_text: { side: "end" } });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/value_text\.side only works with value_text\.position "outside"/));
  });

  it("rejects an unknown value and names the key", () => {
    expect(() => cardOf({ value_text: { position: "below" } })).toThrow(/value_text\.position/);
    expect(() => cardOf({ value_text: { align: "middle" } })).toThrow(/value_text\.align/);
  });

  it("warns about an unknown option and about a block that is no map", () => {
    const warn = warnSpy();
    cardOf({ value_text: { bogus: 1 } });
    cardOf({ value_text: "x" });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/value_text\.bogus is not a known option/));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/value_text must be a map/));
  });
});

describe("value_text: the flat keys of 1.4.x", () => {
  it.each([
    ["handle_text_position", "outside", { handle_text_position: "outside" }, "position"],
    ["handle_text_align", "start", { handle_text_align: "start" }, "align"],
    ["handle_text_side", "end", { handle_text_side: "end" }, "side"],
    ["handle_text_gap", 12, { handle_text_gap: 12 }, "gap"],
    ["bar_text_align", "end", { bar_text_align: "end" }, "align"],
    ["bar_text_halign", "end", { bar_text_halign: "end" }, "align"],
    ["bar_text_valign", "start", { bar_text_valign: "start" }, "valign"],
  ])("%s still works and gets a hint for value_text.%s", (key, _value, extra, option) => {
    const warn = warnSpy();
    const config = cardOf({ ...extra, ...(key === "handle_text_side" || key === "handle_text_gap" ? { handle_text_position: "outside" } : {}) });
    expect(config).toBeTruthy();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`${key} is replaced by value_text\\.${option}`)));
  });

  it("maps the old keys to the same result as value_text", () => {
    warnSpy();
    const old = cardOf({ handle_text_position: "outside-fixed", handle_text_align: "center", handle_text_side: "end", handle_text_gap: 9 });
    const now = cardOf({ value_text: { position: "outside-fixed", align: "center", side: "end", gap: 9 } });
    for (const key of ["handle_text_position", "handle_text_align", "handle_text_side", "handle_text_gap"]) expect(old[key]).toBe(now[key]);
  });

  it("keeps bar_text as a plain alias of value_text.template without a hint", () => {
    const warn = warnSpy();
    expect(cardOf({ bar_text: "{value}" }).bar_text).toBe("{value}");
    expect(warn).not.toHaveBeenCalled();
  });

  it("reads the actions of the text under the old key names", () => {
    warnSpy();
    const config = cardOf({ handle_text_position: "outside", handle_text_tap_action: { action: "more-info" } });
    expect(config.handle_text_actions).toEqual({ tap: { action: "more-info" } });
  });

  it("lets the new key win and names the old key in the error message", () => {
    warnSpy();
    expect(cardOf({ handle_text_gap: 12, value_text: { gap: 5 } }).handle_text_gap).toBe(5);
    expect(() => cardOf({ handle_text_position: "below" })).toThrow(/handle_text_position/);
  });
});

describe("text: the areas", () => {
  it("has the areas header, value, start, end, label_start, label_end, info and scale, and none of the old ones", () => {
    expect(Object.keys(cardOf({}).text)).toEqual(["header", "value", "start", "end", "label_start", "label_end", "info", "scale"]);
  });

  it("reads text.value", () => {
    const warn = warnSpy();
    const { value } = cardOf({ text: { value: { font_size: 20, color: "red", font_weight: 700, opacity: 0.5 } } }).text;
    expect(value).toEqual({ font_size: 20, color: "red", font_weight: "700", opacity: "0.5" });
    expect(warn).not.toHaveBeenCalled();
  });

  it("folds the areas of 1.4.x into text.value with a hint: value first, then handle_label, button, bar", () => {
    const warn = warnSpy();
    const { text } = cardOf({
      text: {
        bar: { font_size: 12, color: "blue" },
        button: { font_size: 14 },
        handle_label: { font_size: 18, font_weight: 700 },
        value: { color: "red" },
      },
    });
    expect(text.value).toEqual({ font_size: 18, color: "red", font_weight: "700", opacity: null });
    expect(text.bar).toBeUndefined();
    for (const area of ["bar", "button", "handle_label"]) {
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`text\\.${area} is replaced by text\\.value`)));
    }
  });

  it("does not know text.double_start and text.double_end any more", () => {
    const warn = warnSpy();
    const { text } = cardOf({ text: { double_start: { font_size: 20 } } });
    expect(text.double_start).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/text\.double_start is not a known area/));
  });

  it("reads text.start and text.end", () => {
    const { text } = cardOf({ text: { start: { font_size: 20 }, end: { color: "green" } } });
    expect(text.start.font_size).toBe(20);
    expect(text.end.color).toBe("green");
  });
});

describe("text: the variables", () => {
  it("sets the variables of the bar text, the handle text and the text beside the bar with text.value", () => {
    const vars = buildVars(cardOf({ text: { value: { font_size: 20, color: "red", font_weight: 700, opacity: 0.5 } } }));
    expect(vars).toMatchObject({
      "--slabton-bar-text-size": "20px",
      "--slabton-button-size": "20px",
      "--slabton-bar-text-color": "red",
      "--slabton-button-color": "red",
      "--slabton-handle-label-color": "red",
      "--slabton-handle-label-weight": "700",
      "--slabton-handle-label-opacity": "0.5",
    });
  });

  it("sets the variables of the sides only on a double card", () => {
    const single = buildVars(cardOf({ text: { start: { font_size: 20 } } }));
    expect(single).not.toHaveProperty("--slabton-double-start-size");
    const double = buildVars(cardOf({ double: doubleBlock(), text: { start: { font_size: 20 }, end: { color: "green" } } }));
    expect(double["--slabton-double-start-size"]).toBe("20px");
    expect(double["--slabton-double-end-color"]).toBe("green");
  });
});
