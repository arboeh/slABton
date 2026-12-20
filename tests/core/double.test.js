import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeConfig } from "../../src/core/config.js";
import {
  doubleGeometry, doubleGradientLine, doubleLabelSides, gradientCss, measureSide, scaleDirection, segmentGradientCss,
} from "../../src/core/double.js";
import { makeState } from "../helpers/mock-hass.js";

const side = (entity, extra = {}) => ({ entity, ...extra });
/** The `value_text` block of `double:` as `both()` takes it (`block` is spread into the block of `double:`). */
const vt = (options) => ({ value_text: options });
const base = (double, extra = {}) => ({ entity: "sensor.cost", mode: "value", double, ...extra });
const doubleOf = (double, extra) => normalizeConfig(base(double, extra)).double;
const both = (extra = {}) => ({ start: side("sensor.cost", extra.start), end: side("sensor.energy", extra.end), ...extra.block });

afterEach(() => vi.restoreAllMocks());

describe("gradient: css over the range of a bar", () => {
  const green = { value: 0, color: "green" };
  const red = { value: 100, color: "red" };
  const stops = [green, red];

  it("puts each point at its share of the range, the color hanging on the value", () => {
    expect(gradientCss(stops, { min: 0, max: 100 }, { direction: "to right" })).toBe("linear-gradient(to right, green 0%, red 100%)");
    const mid = [green, { value: 25, color: "yellow" }, red];
    expect(gradientCss(mid, { min: 0, max: 100 }, { direction: "to top" })).toBe("linear-gradient(to top, green 0%, yellow 25%, red 100%)");
    expect(gradientCss(stops, { min: -100, max: 100 }, { direction: "to right" })).toBe("linear-gradient(to right, green 50%, red 100%)");
  });

  it("puts the points by decades on a log range", () => {
    const decades = [{ value: 1000, color: "green" }, { value: 10000, color: "yellow" }, { value: 100000, color: "red" }];
    expect(gradientCss(decades, { min: 1000, max: 100000, scale: "log" }, { direction: "to right" }))
      .toBe("linear-gradient(to right, green 5%, yellow 52.5%, red 100%)");
  });

  it("sets a point outside the range on the nearest end", () => {
    expect(gradientCss([{ value: -50, color: "blue" }, { value: 500, color: "red" }], { min: 0, max: 100 }, { direction: "to left" }))
      .toBe("linear-gradient(to left, blue 0%, red 100%)");
  });

  it("maps the range onto a part of the line (a side of double)", () => {
    expect(gradientCss(stops, { min: 0, max: 100 }, { direction: "to right", base: 0.5, span: 0.5 })).toBe("linear-gradient(to right, green 50%, red 100%)");
  });

  it("gives null without points or without a usable range", () => {
    expect(gradientCss(null, { min: 0, max: 100 }, { direction: "to right" })).toBeNull();
    expect(gradientCss([], { min: 0, max: 100 }, { direction: "to right" })).toBeNull();
    expect(gradientCss(stops, { min: 5, max: 5 }, { direction: "to right" })).toBeNull();
    expect(gradientCss(stops, { min: undefined, max: 5 }, { direction: "to right" })).toBeNull();
  });

  it("runs in the direction the values rise", () => {
    expect(scaleDirection(true, false)).toBe("to right");
    expect(scaleDirection(true, true)).toBe("to left");
    expect(scaleDirection(false, false)).toBe("to top");
    expect(scaleDirection(false, true)).toBe("to bottom");
  });
});

describe("gradient: one color per segment", () => {
  const edge = (index) => `calc(${index} * var(--slabton-seg-pitch) - var(--slabton-seg-gapx) / 2)`;

  it("takes the color at the middle of each segment and cuts at the gaps", () => {
    const css = segmentGradientCss([{ value: 0, color: "green" }, { value: 100, color: "red" }], { min: 0, max: 100 }, { direction: "to right", count: 2 });
    const first = "color-mix(in srgb, green 75%, red)";
    const second = "color-mix(in srgb, green 25%, red)";
    expect(css).toBe(`linear-gradient(to right, ${first} 0, ${first} ${edge(1)}, ${second} ${edge(1)}, ${second} 100%)`);
  });

  it("uses a point's own color where a segment's middle lies on it, and the end colors outside the points", () => {
    const stops = [{ value: 20, color: "blue" }, { value: 50, color: "yellow" }, { value: 80, color: "red" }];
    const css = segmentGradientCss(stops, { min: 0, max: 100 }, { direction: "to top", count: 3 });
    expect(css).toContain("blue 0, blue ");
    expect(css).toContain(" yellow calc(");
    expect(css).toContain("red calc(2 * var(--slabton-seg-pitch)");
    expect(css.endsWith("red 100%)")).toBe(true);
  });

  it("gives null without points, a usable range or segments", () => {
    const stops = [{ value: 0, color: "green" }, { value: 100, color: "red" }];
    expect(segmentGradientCss(null, { min: 0, max: 100 }, { direction: "to right", count: 4 })).toBeNull();
    expect(segmentGradientCss(stops, { min: 1, max: 1 }, { direction: "to right", count: 4 })).toBeNull();
    expect(segmentGradientCss(stops, { min: 0, max: 100 }, { direction: "to right", count: 0 })).toBeNull();
  });
});

describe("gradient: the two sides of double", () => {
  const stops = [{ value: 0, color: "green" }, { value: 100, color: "red" }];
  const range = { min: 0, max: 100 };

  it("runs from the zero point to the outer end of each half, in the coordinates of the whole bar", () => {
    const geometry = doubleGeometry(0.5, 0.4, 0.6, true, false);
    const start = doubleGradientLine(geometry.start, true);
    const end = doubleGradientLine(geometry.end, true);
    expect(start).toEqual({ direction: "to left", base: 0.5, span: 0.5 });
    expect(end).toEqual({ direction: "to right", base: 0.5, span: 0.5 });
    expect(gradientCss(stops, range, start)).toBe("linear-gradient(to left, green 50%, red 100%)");
    expect(gradientCss(stops, range, end)).toBe("linear-gradient(to right, green 50%, red 100%)");
  });

  it("follows a zero point that is not in the middle and a vertical bar", () => {
    const geometry = doubleGeometry(0.25, 0.5, 0.5, false, false);
    // Vertical, not reversed: the start side grows from the zero point towards the bottom of the bar (physical fractions from the top).
    expect(doubleGradientLine(geometry.start, false)).toEqual({ direction: "to bottom", base: 0.75, span: 0.25 });
    // The end side grows towards the top: its line starts at the bottom, a quarter of the bar away from the zero point.
    expect(doubleGradientLine(geometry.end, false)).toEqual({ direction: "to top", base: 0.25, span: 0.75 });
  });

  it("mirrors with direction rtl", () => {
    const geometry = doubleGeometry(0.5, 0.4, 0.6, true, true);
    expect(doubleGradientLine(geometry.start, true).direction).toBe("to right");
    expect(doubleGradientLine(geometry.end, true).direction).toBe("to left");
  });
});

describe("double: gradient of a side (config)", () => {
  const points = [{ value: 100, color: "red" }, { value: 0, color: "green" }];

  it("is null without the option and sorted by value with it", () => {
    expect(doubleOf(both()).start.gradient).toBeNull();
    expect(doubleOf(both({ start: { gradient: points } })).start.gradient.map((point) => point.color)).toEqual(["green", "red"]);
    expect(doubleOf(both({ start: { gradient: points } })).end.gradient).toBeNull();
  });

  it("warns about an unusable list like the one of a single bar", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(doubleOf(both({ end: { gradient: [{ value: 0, color: "green" }] } })).end.gradient).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.end\.gradient needs at least 2 points/));
  });

  it("is a known option of a side", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    doubleOf(both({ start: { gradient: points } }));
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns that bar_track_from_fill tints the track from the color of a side, not from its gradient", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const config = normalizeConfig(base(both({ start: { gradient: points } }), { bar_track_from_fill: true }));
    expect(config.bar_track_from_fill).toBe(true);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar_track_from_fill tints the track from the color of double\.start, not from its gradient/));
    expect(warn).not.toHaveBeenCalledWith(expect.stringMatching(/color of double\.end/));
  });

  it("stays quiet about bar_track_from_fill without a gradient on the sides", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    normalizeConfig(base(both(), { bar_track_from_fill: true }));
    expect(warn).not.toHaveBeenCalled();
  });

  it("takes over the bar from thresholds and color, and says so", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const double = doubleOf(both({ start: { gradient: points, color: "blue", thresholds: [{ from: 0, color: "red", text_color: "white" }] } }));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.start\.thresholds only colors the text while double\.start\.gradient paints the bar/));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.start\.color is not used while double\.start\.gradient paints the bar/));
    expect(double.start.thresholds).toHaveLength(1);
  });
});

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

  it("reads value_text.align and value_text.valign, default auto", () => {
    expect(doubleOf(both()).text_align).toBe("auto");
    expect(doubleOf(both()).text_valign).toBe("auto");
    const double = doubleOf(both({ block: vt({ align: "end", valign: "start" }) }));
    expect(double.text_align).toBe("end");
    expect(double.text_valign).toBe("start");
  });

  it("rejects an unknown value_text.align", () => {
    expect(() => normalizeConfig(base(both({ block: vt({ align: "middle" }) })))).toThrow(/double\.value_text\.align/);
  });

  it("warns about the text options of 1.5.0 that value_text replaced and ignores them", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const double = doubleOf(both({ block: { text_position: "inside", text_gap: 20 }, start: { text_align: "end", text: "{value}" } }));
    expect(double.text_position).toBe("outside");
    expect(double.text_gap).toBe(3);
    expect(double.start.text_align).toBeNull();
    expect(double.start.text).toBeNull();
    for (const key of ["double.text_position", "double.text_gap", "double.start.text_align", "double.start.text"]) {
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`${key.replaceAll(".", "\\.")} is not a known option`)));
    }
  });

  it("warns about an unknown option of value_text and a value_text that is no map", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    doubleOf(both({ block: vt({ bogus: 1 }), start: { value_text: "x" } }));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.value_text\.bogus is not a known option/));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.start\.value_text must be a map/));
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
      block: vt({ position: "inside", side: "end" }),
    }));
    expect(double.text_position).toBe("inside");
    expect(double.text_side).toBe("end");
    expect(double.start).toMatchObject({ name: "cost", min: 1, max: 10, unit: "€", decimals: 2, attribute: "total" });
    expect(double.start.color).toBeTruthy();
  });

  it("reads the template of a side from value_text.template", () => {
    const double = doubleOf(both({ end: { value_text: { template: "{name}: {value}" } } }));
    expect(double.end.text).toBe("{name}: {value}");
    expect(double.start.text).toBeNull();
  });

  it("warns about a placeholder the value mode does not know in the template of a side", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    doubleOf(both({ end: { value_text: { template: "{remaining}" } } }));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.end\.value_text\.template/));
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

  it("puts the text outside or inside by value_text.position", () => {
    expect(normalizeConfig(base(both())).handle_text_position).toBe("outside");
    expect(normalizeConfig(base(both({ block: vt({ position: "inside" }) }))).handle_text_position).toBe("inside");
  });

  it("ignores the single-bar placement of the text on a double card with a hint, but keeps the text in the bar", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const config = normalizeConfig(base(both(), { value_text: { position: "outside-fixed", gap: 9, template: "{value}" } }));
    expect(config.handle_text_position).toBe("outside");
    expect(config.handle_text_gap).toBe(3);
    expect(config.bar_text).toBe("{value}");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/value_text\.position does not work with double: use double\.value_text\.position/));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/value_text\.gap does not work with double/));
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
    const double = doubleOf(both({
      block: vt({ gap: 10, baseline: "center" }), end: { value_text: { align: "end" } }, start: { value_text: { align: "start" } },
    }));
    expect(double.text_gap).toBe(10);
    expect(double.text_baseline).toBe("center");
    expect(double.start.text_align).toBe("start");
    expect(double.end.text_align).toBe("end");
  });

  it("limits the gap", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(doubleOf(both({ block: vt({ gap: 500 }) })).text_gap).toBe(40);
    expect(doubleOf(both({ block: vt({ gap: -4 }) })).text_gap).toBe(0);
    expect(warn).not.toHaveBeenCalled();
  });

  it("leaves the gap of a side unset by default, so it takes the one of the block", () => {
    const double = doubleOf(both({ block: vt({ gap: 10 }) }));
    expect(double.start).not.toHaveProperty("text_gap");
    expect(double.end).not.toHaveProperty("text_gap");
    for (const empty of [null, ""]) expect(doubleOf(both({ start: { value_text: { gap: empty } } })).start, String(empty)).not.toHaveProperty("text_gap");
  });

  it("reads the gap of each side on its own, and keeps the one of the block", () => {
    const double = doubleOf(both({ block: vt({ gap: 10 }), start: { value_text: { gap: 20 } }, end: { value_text: { gap: 0 } } }));
    expect(double.text_gap).toBe(10);
    expect(double.start.text_gap).toBe(20);
    expect(double.end.text_gap).toBe(0);
  });

  it("limits the gap of a side to 0..40 without a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const double = doubleOf(both({ start: { value_text: { gap: 500 } }, end: { value_text: { gap: -4 } } }));
    expect(double.start.text_gap).toBe(40);
    expect(double.end.text_gap).toBe(0);
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns and takes the gap of the block for a side gap that is no number", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const double = doubleOf(both({ block: vt({ gap: 10 }), start: { value_text: { gap: "abc" } } }));
    expect(double.start).not.toHaveProperty("text_gap");
    expect(double.text_gap).toBe(10);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.start\.value_text\.gap must be a number from 0 to 40/));
  });

  it("warns and takes 3 px for a block gap that is no number", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(doubleOf(both({ block: vt({ gap: "abc" }) })).text_gap).toBe(3);
    for (const odd of [true, false, [], "  "]) expect(doubleOf(both({ block: vt({ gap: odd }) })).text_gap).toBe(3);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.value_text\.gap must be a number from 0 to 40/));
  });

  it("rejects an unknown baseline mode and side align", () => {
    expect(() => doubleOf(both({ block: vt({ baseline: "top" }) }))).toThrow(/double\.value_text\.baseline/);
    expect(() => doubleOf(both({ start: { value_text: { align: "middle" } } }))).toThrow(/double\.start\.value_text\.align/);
  });
});

describe("double: label_text (a second text of a side beside the bar)", () => {
  const lt = (options) => ({ label_text: options });

  it("is off by default: no label, no label options, the value text stays beside the bar", () => {
    const double = doubleOf(both());
    expect(double.start).not.toHaveProperty("label");
    expect(double.end).not.toHaveProperty("label");
    expect(double).not.toHaveProperty("label_gap");
    expect(double.text_position).toBe("outside");
    expect(doubleLabelSides(double)).toEqual([]);
  });

  it("gives only the side with label_text a label, with the name as default text, and puts the value text into the bar", () => {
    const double = doubleOf(both({ start: lt({}) }));
    expect(double.start.label).toEqual({ text: "{name}", side: "start", align: null, gap: null });
    expect(double.end).not.toHaveProperty("label");
    expect(double.text_position).toBe("inside");
  });

  it("gives both sides a label with double.label_text and reads its block options", () => {
    const double = doubleOf(both({ block: lt({ side: "end", align: "start", gap: 7 }) }));
    expect(double.start.label).toMatchObject({ text: "{name}", side: "end" });
    expect(double.end.label).toMatchObject({ text: "{name}", side: "end" });
    expect([double.label_align, double.label_gap]).toEqual(["start", 7]);
  });

  it("takes auto and the default gap for the block options it does not get", () => {
    const double = doubleOf(both({ block: lt({}) }));
    expect([double.label_align, double.label_gap]).toEqual(["auto", 3]);
  });

  it("reads template, side, align and gap of a side, which win over the block", () => {
    const double = doubleOf(both({
      block: lt({ side: "start", gap: 5 }),
      start: lt({ template: "{name}: {value}", side: "end", align: "end", gap: 12 }),
    }));
    expect(double.start.label).toEqual({ text: "{name}: {value}", side: "end", align: "end", gap: 12 });
    expect(double.end.label).toEqual({ text: "{name}", side: "start", align: null, gap: null });
  });

  it("keeps an explicit value_text.position, and then puts the labels on the other side of the bar", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const double = doubleOf(both({ start: lt({}), block: vt({ position: "outside" }) }));
    expect(double.text_position).toBe("outside");
    expect(double.start.label.side).toBe("end");
    expect(warn).not.toHaveBeenCalled();
    expect(doubleOf(both({ start: lt({}), block: vt({ position: "outside", side: "end" }) })).start.label.side).toBe("start");
  });

  it("warns when a label and the value text beside the bar stand on the same side of the same half", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    doubleOf(both({ start: lt({ side: "start" }), block: vt({ position: "outside" }) }));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.start: the label and the value text both stand beside the bar/));
    warn.mockClear();
    doubleOf(both({ start: lt({ side: "start" }), block: vt({ position: "inside" }) }));
    expect(warn).not.toHaveBeenCalled();
  });

  it("lists the sides of the bar that have a label, without repeats", () => {
    expect(doubleLabelSides(doubleOf(both({ start: lt({ side: "end" }), end: lt({ side: "end" }) })))).toEqual(["end"]);
    expect(doubleLabelSides(doubleOf(both({ start: lt({ side: "end" }), end: lt({ side: "start" }) })))).toEqual(["start", "end"]);
    expect(doubleLabelSides(doubleOf(both({ end: lt({}) })))).toEqual(["start"]);
  });

  it("limits the gap of a label to 0..40 and warns about one that is no number", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const double = doubleOf(both({ start: lt({ gap: 500 }), end: lt({ gap: -4 }) }));
    expect(double.start.label.gap).toBe(40);
    expect(double.end.label.gap).toBe(0);
    expect(warn).not.toHaveBeenCalled();
    expect(doubleOf(both({ start: lt({ gap: "abc" }) })).start.label.gap).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.start\.label_text\.gap must be a number from 0 to 40/));
  });

  it("warns about label_text.valign and ignores it (a label has no place across the bar)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(doubleOf(both({ block: lt({ valign: "end" }) })).label_align).toBe("auto");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.label_text\.valign/));
    warn.mockRestore();
  });

  it("rejects an unknown side or align", () => {
    expect(() => doubleOf(both({ block: lt({ side: "middle" }) }))).toThrow(/double\.label_text\.side/);
    expect(() => doubleOf(both({ start: lt({ align: "middle" }) }))).toThrow(/double\.start\.label_text\.align/);
  });

  it("warns about an unknown option and a label_text that is no map", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    doubleOf(both({ block: lt({ bogus: 1 }), end: lt({ bogus: 1 }) }));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.label_text\.bogus is not a known option/));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.end\.label_text\.bogus is not a known option/));
    const double = doubleOf(both({ start: { label_text: "x" } }));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.start\.label_text must be a map/));
    expect(double.start).not.toHaveProperty("label");
  });

  it("warns about a placeholder the value mode does not know in the template of a label", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    doubleOf(both({ start: lt({ template: "{remaining}" }) }));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.start\.label_text\.template/));
  });

  it("leaves the text of the value text inside the bar of the card", () => {
    expect(normalizeConfig(base(both({ start: lt({}) }))).handle_text_position).toBe("inside");
    expect(normalizeConfig(base(both({ start: lt({}), block: vt({ position: "outside" }) }))).handle_text_position).toBe("outside");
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

describe("double: scale of each side (linear | log)", () => {
  const logRange = { min: 1, max: 1000 };
  const barLog = { bar: { scale: "log" } };
  const quietWarn = () => vi.spyOn(console, "warn").mockImplementation(() => {});

  it("is a known option of a side and has no key while it is not set", () => {
    const warn = quietWarn();
    const double = doubleOf(both({ start: { ...logRange, scale: "log" } }));
    expect(double.start.scale).toBe("log");
    expect(double.end).not.toHaveProperty("scale");
    expect(warn).not.toHaveBeenCalled();
  });

  it("lets one side run log and the other linear", () => {
    const warn = quietWarn();
    const double = doubleOf(both({ start: { ...logRange, scale: "log" }, end: { min: 0, max: 50, scale: "linear" } }));
    expect(double.start.scale).toBe("log");
    expect(double.end).not.toHaveProperty("scale");
    expect(warn).not.toHaveBeenCalled();
  });

  it("takes bar.scale for a side without its own value", () => {
    const warn = quietWarn();
    const double = doubleOf(both({ start: logRange, end: { min: 10, max: 5000 } }), barLog);
    expect([double.start.scale, double.end.scale]).toEqual(["log", "log"]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("lets the value of a side win over bar.scale", () => {
    quietWarn();
    const double = doubleOf(both({ start: logRange, end: { ...logRange, scale: "linear" } }), barLog);
    expect(double.start.scale).toBe("log");
    expect(double.end).not.toHaveProperty("scale");
  });

  it("warns about a side with log and no min above 0, and makes only this side linear", () => {
    const warn = quietWarn();
    const double = doubleOf(both({ start: { scale: "log" }, end: { ...logRange, scale: "log" } }));
    expect(double.start).not.toHaveProperty("scale");
    expect(double.end.scale).toBe("log");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.start\.scale "log" needs double\.start\.min above 0 \(is 0\)/));
  });

  it("warns once for the side that bar.scale cannot carry, not for both", () => {
    const warn = quietWarn();
    const double = doubleOf(both({ end: logRange }), barLog);
    expect(double.start).not.toHaveProperty("scale");
    expect(double.end.scale).toBe("log");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.start\.scale/));
  });

  it("warns about an unknown value and takes linear for it, even next to bar.scale log", () => {
    const warn = quietWarn();
    const double = doubleOf(both({ start: { ...logRange, scale: "sqrt" } }), barLog);
    expect(double.start).not.toHaveProperty("scale");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.start\.scale must be one of linear, log/));
  });

  it("keeps log with a moved zero point", () => {
    const warn = quietWarn();
    const config = normalizeConfig(base(both({ block: { zero: 30 }, start: { ...logRange, scale: "log" }, end: { ...logRange, scale: "log" } })));
    expect(config.double.zero).toBe(0.3);
    expect([config.double.start.scale, config.double.end.scale]).toEqual(["log", "log"]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("does not mutate the input", () => {
    const raw = base(both({ start: { ...logRange, scale: "log" } }), barLog);
    const copy = JSON.parse(JSON.stringify(raw));
    normalizeConfig(raw);
    expect(raw).toEqual(copy);
  });

  describe("measure and geometry", () => {
    const mid = Math.sqrt(1000);
    const logSide = { min: 1, max: 1000, scale: "log", decimals: null, unit: null, color: null, thresholds: [] };
    const linearSide = { ...logSide, scale: undefined };

    it("maps a log side by decades with the share for 0..min, and a linear side the usual way", () => {
      const at = (side, value) => measureSide(side, makeState("sensor.cost", String(value))).frac;
      expect(at(logSide, 0)).toBe(0);
      expect(at(logSide, 1)).toBeCloseTo(0.05, 6);
      expect(at(logSide, mid)).toBeCloseTo(0.525, 6);
      expect(at(logSide, 1000)).toBeCloseTo(1, 6);
      expect(at(logSide, 5000)).toBeCloseTo(1, 6);
      expect(at(linearSide, mid)).toBeCloseTo((mid - 1) / 999, 6);
    });

    it("lays the sides out from a moved zero point, whatever their scales are", () => {
      const startFrac = measureSide(logSide, makeState("sensor.cost", String(mid))).frac;
      const endFrac = measureSide(linearSide, makeState("sensor.energy", "500.5")).frac;
      const geometry = doubleGeometry(0.3, startFrac, endFrac, true, false);
      expect(geometry.start.lo).toBeCloseTo(0.3 - 0.525 * 0.3, 6);
      expect(geometry.start.hi).toBeCloseTo(0.3, 6);
      expect(geometry.end.lo).toBeCloseTo(0.3, 6);
      expect(geometry.end.hi).toBeCloseTo(0.3 + 0.5 * 0.7, 6);
    });

    it("puts the gradient points of a log side by decades on its half", () => {
      const stops = [{ value: 1, color: "green" }, { value: 1000, color: "red" }];
      const line = doubleGradientLine(doubleGeometry(0.5, 0.4, 0.6, true, false).start, true);
      expect(gradientCss(stops, logSide, line)).toBe("linear-gradient(to left, green 52.5%, red 100%)");
    });

    it("gives the empty side with the value 0 and the full one at max, on both ends of a moved zero point", () => {
      const geometry = doubleGeometry(0.7, 0, 1, true, false);
      expect(geometry.start.hi - geometry.start.lo).toBe(0);
      expect(geometry.end.hi).toBeCloseTo(1, 6);
    });
  });
});
