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

  it("reads text_scale in percent, default 50", () => {
    expect(doubleOf(both()).text_scale).toBe(0.5);
    expect(doubleOf(both({ block: { text_scale: 20 } })).text_scale).toBe(0.2);
    expect(doubleOf(both({ block: { text_scale: 100 } })).text_scale).toBe(1);
  });

  it.each([0, 5, 101, "x"])("falls back to 50 for text_scale %s with a warning", (text_scale) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(doubleOf(both({ block: { text_scale } })).text_scale).toBe(0.5);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.text_scale/));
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

  it("scales the text with the length, the longest bar keeps full size", () => {
    const g = doubleGeometry(0.5, 1, 0.2, true, false);
    expect(g.start.scale).toBe(1);
    expect(g.end.scale).toBeGreaterThanOrEqual(0.5);
    expect(g.end.scale).toBeLessThan(1);
  });

  it("takes the smallest size from the minimum scale, in proportion to the length", () => {
    const g = doubleGeometry(0.5, 1, 0.5, true, false, 0.2);
    expect(g.start.scale).toBe(1);
    expect(g.end.scale).toBeCloseTo(0.2 + 0.8 * (0.25 / 0.5));
    expect(doubleGeometry(0.5, 1, 0, true, false, 0.2).end.scale).toBeCloseTo(0.2);
    expect(doubleGeometry(0.5, 1, 0.1, true, false, 1).end.scale).toBe(1);
  });

  it("gives full size when both bars are empty", () => {
    const g = doubleGeometry(0.5, 0, 0, true, false);
    expect(g.start.scale).toBe(1);
    expect(g.end.scale).toBe(1);
  });
});
