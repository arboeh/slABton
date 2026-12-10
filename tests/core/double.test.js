import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeConfig } from "../../src/core/config.js";
import { doubleGeometry, measureSide } from "../../src/core/double.js";
import { makeState } from "../helpers/mock-hass.js";

const side = (entity, extra = {}) => ({ entity, ...extra });
const base = (double, extra = {}) => ({ entity: "sensor.cost", mode: "value", double, ...extra });
const doubleOf = (double, extra) => normalizeConfig(base(double, extra)).double;
const both = (extra = {}) => ({ start: side("sensor.cost", extra.start), end: side("sensor.energy", extra.end), ...extra.block });

afterEach(() => vi.restoreAllMocks());

describe("double: config", () => {
  it("is null without the option", () => {
    expect(normalizeConfig({ entity: "sensor.cost", mode: "value" }).double).toBeNull();
  });

  it("takes the defaults", () => {
    const double = doubleOf(both());
    expect(double.zero).toBe(0.5);
    expect(double.text_position).toBe("outside");
    expect(double.text_side).toBe("start");
    expect(double.start).toMatchObject({ entity: "sensor.cost", min: 0, max: 100 });
    expect(double.end.entity).toBe("sensor.energy");
  });

  it("reads zero in percent as a fraction", () => {
    expect(doubleOf(both({ block: { zero: 30 } })).zero).toBe(0.3);
    expect(doubleOf(both({ block: { zero: "40" } })).zero).toBe(0.4);
  });

  it.each([0, 100, -5, "x", Infinity])("falls back to 50 for zero %s with a warning", (zero) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(doubleOf(both({ block: { zero } })).zero).toBe(0.5);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.zero/));
  });

  it("reads text_align and text_valign, default auto", () => {
    expect(doubleOf(both()).text_align).toBe("auto");
    expect(doubleOf(both()).text_valign).toBe("auto");
    const double = doubleOf(both({ block: { text_align: "end", text_valign: "start" } }));
    expect(double.text_align).toBe("end");
    expect(double.text_valign).toBe("start");
  });

  it("rejects an unknown text_align", () => {
    expect(() => normalizeConfig(base(both({ block: { text_align: "middle" } })))).toThrow(/text_align/);
  });

  it("ignores text_scale (removed) with a warning and no text_scale in the result", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const double = doubleOf(both({ block: { text_scale: 20 } }));
    expect(double.text_scale).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.text_scale is not a known option/));
  });

  it("reads the side options", () => {
    const double = doubleOf(both({
      start: { name: "cost", min: 1, max: 10, unit: "€", decimals: 2, color: "green", attribute: "total" },
      block: { text_position: "inside", text_side: "end" },
    }));
    expect(double.text_position).toBe("inside");
    expect(double.text_side).toBe("end");
    expect(double.start).toMatchObject({ name: "cost", min: 1, max: 10, unit: "€", decimals: 2, attribute: "total" });
    expect(double.start.color).toBeTruthy();
  });

  it("warns where the text style of a side goes when its text is a map", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const double = doubleOf(both({ end: { text: { handle_label: { font_size: 20 } } } }));
    expect(double.end.text).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.end\.text is the text of the side.*text\.double_end/));
  });

  it("falls back to the default range when max is not above min", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(doubleOf(both({ start: { min: 5, max: 5 } })).start).toMatchObject({ min: 0, max: 100 });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.start\.max/));
  });

  it("rejects an invalid attribute name and an invalid entity", () => {
    expect(() => doubleOf(both({ start: { attribute: "a b" } }))).toThrow(/attribute/);
    expect(() => doubleOf({ start: side("nope"), end: side("sensor.energy") })).toThrow();
  });

  it("warns about unknown options and ignores them", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const double = doubleOf({ ...both({ start: { bogus: 1 } }), extra: 1 });
    expect(double).not.toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.extra/));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.start\.bogus/));
  });

  it("is ignored with a warning when a side is missing or has no entity", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(doubleOf({ start: side("sensor.cost") })).toBeNull();
    expect(doubleOf({ start: side("sensor.cost"), end: { name: "x" } })).toBeNull();
    expect(doubleOf("nope")).toBeNull();
    expect(warn).toHaveBeenCalled();
  });

  it("is ignored with a warning outside the value mode", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(doubleOf(both(), { mode: "state" })).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/only available in mode "value"/));
  });

  it("strips conflicting options with a warning and forces the layout", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const config = normalizeConfig(base(both(), { scale: { show: true }, target: { entity: "input_number.g" }, handle_shape: "round" }));
    expect(config.target).toBeNull();
    expect(config.scale).toBeNull();
    expect(config.handle_shape).toBe("none");
    expect(config.handle_position).toBe("start");
  });

  it("puts the text outside or inside by text_position", () => {
    expect(normalizeConfig(base(both())).handle_text_position).toBe("outside");
    expect(normalizeConfig(base(both({ block: { text_position: "inside" } }))).handle_text_position).toBe("inside");
  });
});

describe("double: measureSide", () => {
  const stats = (extra = {}) => ({ min: 0, max: 10, decimals: null, unit: null, color: null, thresholds: [], ...extra });

  it("gives the fraction within the range and the formatted text", () => {
    const result = measureSide(stats(), makeState("sensor.cost", "2.5", { unit_of_measurement: "€" }), 1);
    expect(result).toMatchObject({ valid: true, value: 2.5, frac: 0.25 });
    expect(result.text).toContain("2.5");
    expect(result.text).toContain("€");
  });

  it("clamps the fraction to 0..1", () => {
    expect(measureSide(stats(), makeState("sensor.cost", "99")).frac).toBe(1);
    expect(measureSide(stats(), makeState("sensor.cost", "-4")).frac).toBe(0);
  });

  it("reads an attribute, as number or text", () => {
    const side = stats({ attribute: "total" });
    expect(measureSide(side, makeState("sensor.cost", "1", { total: 5 })).frac).toBe(0.5);
    expect(measureSide(side, makeState("sensor.cost", "1", { total: "7.5" })).frac).toBe(0.75);
    expect(measureSide(side, makeState("sensor.cost", "1", {})).valid).toBe(false);
    expect(measureSide(side, makeState("sensor.cost", "1", { total: " " })).valid).toBe(false);
  });

  it("gives an empty bar and a dash for an unreadable value", () => {
    for (const state of ["unavailable", "unknown", "abc"]) {
      expect(measureSide(stats(), makeState("sensor.cost", state))).toMatchObject({ valid: false, frac: 0, text: "–" });
    }
    expect(measureSide(stats(), undefined)).toMatchObject({ valid: false, frac: 0 });
  });

  it("takes the colors of the threshold entry that holds, else the side color", () => {
    const thresholds = [{ from: 0, color: "green", textColor: "lime" }, { from: 5, color: "red", textColor: "pink" }];
    const side = stats({ thresholds, color: "blue" });
    expect(measureSide(side, makeState("sensor.cost", "2"))).toMatchObject({ color: "green", textColor: "lime" });
    expect(measureSide(side, makeState("sensor.cost", "7"))).toMatchObject({ color: "red", textColor: "pink" });
    expect(measureSide(stats({ color: "blue" }), makeState("sensor.cost", "7"))).toMatchObject({ color: "blue", textColor: null });
  });

  it("uses its own decimals before the card's", () => {
    expect(measureSide(stats({ decimals: 2 }), makeState("sensor.cost", "1.234"), 0).text).toContain("1.23");
    expect(measureSide(stats(), makeState("sensor.cost", "1.234"), 0).text).toContain("1");
  });
});

describe("double: doubleGeometry", () => {
  it("lets each side grow from the zero point over its own half", () => {
    const g = doubleGeometry(0.4, 0.5, 0.5, true, false);
    expect(g.zero).toBeCloseTo(0.4);
    expect(g.start.lo).toBeCloseTo(0.2);
    expect(g.start.hi).toBeCloseTo(0.4);
    expect(g.end.lo).toBeCloseTo(0.4);
    expect(g.end.hi).toBeCloseTo(0.7);
    expect([g.start.from, g.start.to]).toEqual([0, 0.4]);
    expect([g.end.from, g.end.to]).toEqual([0.4, 1]);
  });

  it("puts the outer edges on the physical ends", () => {
    const g = doubleGeometry(0.5, 1, 1, true, false);
    expect(g.start.edge).toBe("lo");
    expect(g.end.edge).toBe("hi");
  });

  it("mirrors for rtl", () => {
    const g = doubleGeometry(0.4, 1, 0, true, true);
    expect(g.zero).toBeCloseTo(0.6);
    expect(g.start.lo).toBeCloseTo(0.6);
    expect(g.start.hi).toBeCloseTo(1);
    expect(g.start.edge).toBe("hi");
    expect(g.end.edge).toBe("lo");
  });

  it("puts the start at the bottom when vertical", () => {
    const g = doubleGeometry(0.5, 1, 1, false, false);
    expect(g.start.edge).toBe("hi");
    expect(g.end.edge).toBe("lo");
    expect(g.zero).toBeCloseTo(0.5);
  });
});

describe("double: without the card's own entity", () => {
  it("needs no entity and takes the value mode", () => {
    const config = normalizeConfig({ double: { start: side("sensor.a"), end: side("sensor.b") } });
    expect(config.entity).toBeNull();
    expect(config.mode).toBe("value");
    expect(config.double.start.entity).toBe("sensor.a");
  });

  it("still needs an entity without double", () => {
    expect(() => normalizeConfig({ mode: "value" })).toThrow(/entity is required/);
  });
});

describe("double: text placement options", () => {
  it("takes the defaults: gap 3 px, baseline, no own align per side", () => {
    const double = doubleOf(both());
    expect(double.text_gap).toBe(3);
    expect(double.text_baseline).toBe("baseline");
    expect(double.start.text_align).toBeNull();
    expect(double.end.text_align).toBeNull();
  });

  it("reads the gap, the baseline mode and the align of a side", () => {
    const double = doubleOf(both({ block: { text_gap: 10, text_baseline: "center" }, end: { text_align: "end" }, start: { text_align: "start" } }));
    expect(double.text_gap).toBe(10);
    expect(double.text_baseline).toBe("center");
    expect(double.start.text_align).toBe("start");
    expect(double.end.text_align).toBe("end");
  });

  it("limits the gap", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(doubleOf(both({ block: { text_gap: 500 } })).text_gap).toBe(40);
    expect(doubleOf(both({ block: { text_gap: -4 } })).text_gap).toBe(0);
    expect(warn).not.toHaveBeenCalled();
  });

  it("leaves the gap of a side unset by default, so it takes the one of the block", () => {
    const double = doubleOf(both({ block: { text_gap: 10 } }));
    expect(double.start).not.toHaveProperty("text_gap");
    expect(double.end).not.toHaveProperty("text_gap");
    for (const empty of [null, ""]) expect(doubleOf(both({ start: { text_gap: empty } })).start, String(empty)).not.toHaveProperty("text_gap");
  });

  it("reads the gap of each side on its own, and keeps the one of the block", () => {
    const double = doubleOf(both({ block: { text_gap: 10 }, start: { text_gap: 20 }, end: { text_gap: 0 } }));
    expect(double.text_gap).toBe(10);
    expect(double.start.text_gap).toBe(20);
    expect(double.end.text_gap).toBe(0);
  });

  it("limits the gap of a side to 0..40 without a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const double = doubleOf(both({ start: { text_gap: 500 }, end: { text_gap: -4 } }));
    expect(double.start.text_gap).toBe(40);
    expect(double.end.text_gap).toBe(0);
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns and takes the gap of the block for a side gap that is no number", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const double = doubleOf(both({ block: { text_gap: 10 }, start: { text_gap: "abc" } }));
    expect(double.start).not.toHaveProperty("text_gap");
    expect(double.text_gap).toBe(10);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.start\.text_gap must be a number from 0 to 40/));
  });

  it("warns and takes 3 px for a block gap that is no number", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(doubleOf(both({ block: { text_gap: "abc" } })).text_gap).toBe(3);
    for (const odd of [true, false, [], "  "]) expect(doubleOf(both({ block: { text_gap: odd } })).text_gap).toBe(3);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.text_gap must be a number from 0 to 40/));
  });

  it("rejects an unknown baseline mode and side align", () => {
    expect(() => doubleOf(both({ block: { text_baseline: "top" } }))).toThrow(/text_baseline/);
    expect(() => doubleOf(both({ start: { text_align: "middle" } }))).toThrow(/double\.start\.text_align/);
  });
});

describe("double: an unusable block without the card's own entity", () => {
  it.each([
    ["a missing side", { start: side("sensor.a") }],
    ["an empty block", {}],
  ])("still throws that the entity is required (%s)", (_name, block) => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(() => normalizeConfig({ mode: "value", double: block })).toThrow(/entity is required/);
  });

  it("throws for another mode than value (the block is ignored then)", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(() => normalizeConfig({ mode: "state", double: { start: side("sensor.a"), end: side("sensor.b") } })).toThrow(/entity is required/);
  });
});
