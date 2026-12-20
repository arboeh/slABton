import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULTS, MAX_TEXT_LENGTH, RESERVED_KEYS, inferMode, normalizeConfig } from "../../src/core/config.js";
import { MAX_GRADIENT_STOPS, MAX_THRESHOLDS } from "../../src/core/constants.js";
import { LOG_ZERO_SHARE } from "../../src/core/util.js";

afterEach(() => vi.restoreAllMocks());

const base = { type: "custom:slabton-card", entity: "input_select.mode" };

// Shared by the scale placement blocks below.
const valueBase = { ...base, entity: "sensor.x", mode: "value", min: 0, max: 100 };
const scaleOf = (scale, extra = {}) => normalizeConfig({ ...valueBase, ...extra, scale }).scale;
const warnSpy = () => vi.spyOn(console, "warn").mockImplementation(() => {});

describe("colors that CSS rejects (gradient points and thresholds)", () => {
  const gradientOf = (colors) => normalizeConfig({
    ...valueBase, bar: { gradient: colors.map((color, index) => ({ value: index * 50, color })) },
  }).bar_gradient;
  const thresholdsOf = (color) => normalizeConfig({ ...valueBase, thresholds: [{ from: 0, color }] }).thresholds;
  const stubCss = () => vi.stubGlobal("CSS", { supports: (property, value) => property === "color" && value !== "red 50%" });

  afterEach(() => vi.unstubAllGlobals());

  it("drops a gradient point whose color carries an addition, and says so", () => {
    stubCss();
    const warn = warnSpy();
    expect(gradientOf(["green", "red 50%", "blue"]).map((point) => point.color)).toEqual(["green", "blue"]);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.gradient\[1\]\.color "red 50%" is not a CSS color/));
  });

  it("drops the whole gradient when fewer than two points are left", () => {
    stubCss();
    const warn = warnSpy();
    expect(gradientOf(["green", "red 50%"])).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.gradient needs at least 2 points/));
  });

  it("keeps a threshold with such a color, but warns that it paints nothing", () => {
    stubCss();
    const warn = warnSpy();
    expect(thresholdsOf("red 50%")).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/thresholds\[0\]\.color "red 50%" is not a CSS color/));
  });

  it("warns about a threshold text_color CSS rejects", () => {
    stubCss();
    const warn = warnSpy();
    normalizeConfig({ ...valueBase, thresholds: [{ from: 0, color: "green", text_color: "red 50%" }] });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/thresholds\[0\]\.text_color "red 50%" is not a CSS color/));
  });

  it("stays quiet about a color CSS knows", () => {
    stubCss();
    const warn = warnSpy();
    expect(gradientOf(["green", "var(--c, red)"])).toHaveLength(2);
    expect(thresholdsOf("green")).toHaveLength(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it("lets every color pass where CSS.supports does not exist", () => {
    vi.stubGlobal("CSS", undefined);
    const warn = warnSpy();
    expect(gradientOf(["green", "red 50%"])).toHaveLength(2);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("bar.scale (log scale)", () => {
  const logConfig = (extra = {}) => ({ ...valueBase, min: 1000, max: 150000, decimals: 0, bar: { scale: "log" }, ...extra });
  const logOf = (extra) => normalizeConfig(logConfig(extra));
  const side = (entity, min, max) => ({ entity, min, max });
  const doubleConfig = (extra = {}) => ({
    mode: "value", bar: { scale: "log" }, double: { start: side("sensor.a", 1, 1000), end: side("sensor.b", 1, 1000), ...extra },
  });

  it("is linear unless the log scale is asked for", () => {
    const warn = warnSpy();
    expect(normalizeConfig(valueBase).bar_scale).toBe("linear");
    expect(normalizeConfig({ ...valueBase, bar: { scale: "linear" } }).bar_scale).toBe("linear");
    expect(warn).not.toHaveBeenCalled();
  });

  it("takes the log scale for a value bar with a min above 0", () => {
    const warn = warnSpy();
    expect(logOf().bar_scale).toBe("log");
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns about an unknown value and stays linear", () => {
    const warn = warnSpy();
    expect(logOf({ bar: { scale: "sqrt" } }).bar_scale).toBe("linear");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.scale must be one of linear, log/));
  });

  it("warns and stays linear when min is not above 0", () => {
    const warn = warnSpy();
    expect(logOf({ min: 0 }).bar_scale).toBe("linear");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.scale "log" needs a min above 0/));
  });

  it("warns and stays linear with a fill origin other than the start", () => {
    const warn = warnSpy();
    expect(logOf({ bar: { scale: "log", origin: "center" } }).bar_scale).toBe("linear");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.scale "log" cannot be combined with bar\.origin "center"/));
  });

  it("warns and stays linear in the state mode and with a stickshift", () => {
    const warn = warnSpy();
    expect(normalizeConfig({ ...base, bar: { scale: "log" } }).bar_scale).toBe("linear");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.scale "log" needs the value mode or bar\.entity/));
    const states = [{ value: "a" }, { value: "b" }];
    expect(normalizeConfig({ ...base, states, stickshift: true, bar: { scale: "log" } }).bar_scale).toBe("linear");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.scale "log" cannot be combined with stickshift/));
  });

  it("is ignored with a warning by the traverseshift", () => {
    const warn = warnSpy();
    normalizeConfig({ mode: "traverse", bar: { scale: "log" } });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.scale is not available in mode "traverse"/));
  });

  it("puts the scale ticks at the powers of ten, ends included", () => {
    const warn = warnSpy();
    const scale = logOf({ scale: { labels: "all" } }).scale;
    expect(scale.ticks).toBe(3);
    expect(scale.positions).toHaveLength(4);
    const place = (decades) => LOG_ZERO_SHARE + (1 - LOG_ZERO_SHARE) * decades;
    [place(0), place(Math.log(10) / Math.log(150)), place(Math.log(100) / Math.log(150)), 1].forEach((position, index) => {
      expect(scale.positions[index]).toBeCloseTo(position, 10);
    });
    expect(scale.labels.map((label) => [label.index, label.text])).toEqual([[0, "1000"], [1, "10000"], [2, "100000"], [3, "150000"]]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("spaces the ticks of whole decades evenly", () => {
    const scale = logOf({ min: 1, max: 100000, scale: true }).scale;
    expect(scale.ticks).toBe(5);
    scale.positions.forEach((position, index) => expect(position).toBeCloseTo(LOG_ZERO_SHARE + (1 - LOG_ZERO_SHARE) * (index / 5), 10));
  });

  it("labels only the ends in the mode ends", () => {
    const labels = logOf({ scale: { labels: true } }).scale.labels;
    expect(labels.map((label) => [label.index, label.text])).toEqual([[0, "1000"], [3, "150000"]]);
  });

  it("leaves a linear scale without positions", () => {
    expect(scaleOf(true)).not.toHaveProperty("positions");
  });

  it("ignores scale.ticks on a log bar, with a warning", () => {
    const warn = warnSpy();
    expect(logOf({ scale: { ticks: 8 } }).scale.ticks).toBe(3);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale\.ticks has no effect with bar\.scale "log"/));
  });

  it("drops a scale whose range only the entity brings, with a warning", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...base, entity: "input_number.x", mode: "value", bar: { scale: "log", min: 1 }, scale: true });
    expect(config.bar_scale).toBe("log");
    expect(config.scale).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale needs a fixed range \(set min and max\) with bar\.scale "log"/));
  });

  it("gives both sides of a double bar the log scale when their ranges start above 0", () => {
    const warn = warnSpy();
    const config = normalizeConfig(doubleConfig());
    expect(config.bar_scale).toBe("log");
    expect(config.double.start.scale).toBe("log");
    expect(config.double.end.scale).toBe("log");
    expect(warn).not.toHaveBeenCalled();
  });

  it("makes only the side that starts at 0 linear, with a warning", () => {
    const warn = warnSpy();
    const config = normalizeConfig(doubleConfig({ start: side("sensor.a", 0, 1000) }));
    expect(config.double.start).not.toHaveProperty("scale");
    expect(config.double.end.scale).toBe("log");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.start\.scale "log" needs double\.start\.min above 0/));
  });

  it("keeps the log scale of both sides when the zero point is moved", () => {
    const warn = warnSpy();
    const config = normalizeConfig(doubleConfig({ zero: 30 }));
    expect(config.double.start.scale).toBe("log");
    expect(config.double.end.scale).toBe("log");
    expect(warn).not.toHaveBeenCalled();
  });

  it("lets the scale of a side win over bar.scale, linear and log", () => {
    const warn = warnSpy();
    const own = normalizeConfig(doubleConfig({ start: { ...side("sensor.a", 1, 1000), scale: "linear" } }));
    expect(own.double.start).not.toHaveProperty("scale");
    expect(own.double.end.scale).toBe("log");
    const alone = normalizeConfig({ mode: "value", double: { start: { ...side("sensor.a", 1, 1000), scale: "log" }, end: side("sensor.b", 0, 100), zero: 40 } });
    expect(alone.double.start.scale).toBe("log");
    expect(alone.double.end).not.toHaveProperty("scale");
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns about an unknown scale of a side and keeps that side linear", () => {
    const warn = warnSpy();
    const config = normalizeConfig(doubleConfig({ end: { ...side("sensor.b", 1, 1000), scale: "sqrt" } }));
    expect(config.double.end).not.toHaveProperty("scale");
    expect(config.double.start.scale).toBe("log");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/double\.end\.scale must be one of linear, log/));
  });
});

describe("thickness and handle_size as CSS variables (config)", () => {
  const layoutOf = (extra) => normalizeConfig({ ...base, ...extra });

  it("keeps a number or a number text as a number, without a variable text", () => {
    const config = layoutOf({ thickness: 30, handle_size: "36" });
    expect(config).toMatchObject({ thickness: 30, handle_size: 36 });
    expect(config).not.toHaveProperty("thickness_css");
    expect(config).not.toHaveProperty("handle_size_css");
  });

  it("takes var(--name) as the text for the CSS and the default, or the px of its fallback, as the number", () => {
    const warn = warnSpy();
    const config = layoutOf({ thickness: "var(--bar-h, 30px)", handle_size: " var(--handle-d) " });
    expect(config).toMatchObject({ thickness: 30, thickness_css: "var(--bar-h, 30px)" });
    expect(config).toMatchObject({ handle_size: DEFAULTS.handle_size, handle_size_css: "var(--handle-d)" });
    expect(warn).not.toHaveBeenCalled();
  });

  it("limits the fallback of a variable to the range of the option", () => {
    expect(layoutOf({ handle_size: "var(--handle-d, 500px)" }).handle_size).toBe(200);
    expect(layoutOf({ handle_size: "var(--handle-d, 2px)" }).handle_size).toBe(8);
  });

  it("limits the fallback in the CSS text too, and says so", () => {
    const warn = warnSpy();
    expect(layoutOf({ handle_size: "var(--handle-d, 500px)" }).handle_size_css).toBe("var(--handle-d, 200px)");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/handle_size fallback 500px is outside 8 to 200/));
  });

  it("ignores a variable whose fallback is no px length (the calc() would be invalid) and warns", () => {
    const warn = warnSpy();
    for (const text of ["var(--x, 10)", "var(--x, 50%)", "var(--x,)"]) {
      const config = layoutOf({ thickness: text });
      expect(config.thickness, text).toBe(DEFAULTS.thickness);
      expect(config, text).not.toHaveProperty("thickness_css");
    }
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/thickness "var\(--x, 10\)": the fallback of a var\(\) must be a length in px/));
  });

  it("warns about text that is no number and no variable, and takes the default", () => {
    const warn = warnSpy();
    expect(layoutOf({ thickness: "abc" }).thickness).toBe(DEFAULTS.thickness);
    expect(layoutOf({ handle_size: "calc(2px)" }).handle_size).toBe(DEFAULTS.handle_size);
    expect(layoutOf({ thickness: "url(x)" })).not.toHaveProperty("thickness_css");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/thickness must be a number from \d+ to \d+ or var\(--name\)/));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/handle_size must be a number from 8 to 200 or var\(--name\)/));
  });
});

describe("thresholds: an entry without from after the first", () => {
  const thresholdsOf = (thresholds) => normalizeConfig({ ...valueBase, thresholds }).thresholds;

  it("warns that it starts at the bottom and moves to the front", () => {
    const warn = warnSpy();
    const list = thresholdsOf([{ from: 50, color: "red" }, { color: "green" }]);
    expect(list.map((entry) => entry.color)).toEqual(["green", "red"]);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/thresholds\[1\] has no from and starts at the bottom/));
  });

  it("stays quiet when the entry before it was dropped, so it is the first kept", () => {
    const warn = warnSpy();
    const list = thresholdsOf([{ from: 10 }, { color: "green" }]);
    expect(list.map((entry) => entry.color)).toEqual(["green"]);
    expect(warn).not.toHaveBeenCalledWith(expect.stringMatching(/starts at the bottom/));
  });

  it("stays quiet for a first entry without from", () => {
    const warn = warnSpy();
    thresholdsOf([{ color: "green" }, { from: 50, color: "red" }]);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("bar.gradient", () => {
  const green = { value: 0, color: "green" };
  const red = { value: 100, color: "red" };
  const gradientOf = (gradient, extra = {}) => normalizeConfig({ ...valueBase, ...extra, bar: { ...extra.bar, gradient } }).bar_gradient;

  it("is null without the option, for an empty list and for a bar that is not a list", () => {
    const warn = warnSpy();
    expect(normalizeConfig(valueBase).bar_gradient).toBeNull();
    expect(gradientOf([])).toBeNull();
    expect(warn).not.toHaveBeenCalled();
    expect(gradientOf({ value: 0, color: "red" })).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.gradient must be a list of \{ value, color \}/));
  });

  it("keeps value and color of each point, sorted by value", () => {
    const warn = warnSpy();
    expect(gradientOf([red, { value: "50", color: "yellow" }, green])).toEqual([green, { value: 50, color: "yellow" }, red]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("reads a signed decimal text and a negative value", () => {
    expect(gradientOf([{ value: "-10.5", color: "blue" }, red]).map((point) => point.value)).toEqual([-10.5, 100]);
  });

  it("drops a point without a usable value or color, with a warning", () => {
    const warn = warnSpy();
    const list = gradientOf([green, { value: "x", color: "blue" }, { value: 20 }, "red", { value: 30, color: "url(javascript:1)" }, red]);
    expect(list).toEqual([green, red]);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.gradient\[1\]\.value must be a number/));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.gradient\[2\] needs a color/));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.gradient\[3\] must be a map/));
  });

  it("needs two usable points", () => {
    const warn = warnSpy();
    expect(gradientOf([green])).toBeNull();
    expect(gradientOf([green, { value: "x", color: "red" }])).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.gradient needs at least 2 points/));
  });

  it(`keeps the first ${MAX_GRADIENT_STOPS} points`, () => {
    const warn = warnSpy();
    const many = Array.from({ length: MAX_GRADIENT_STOPS + 3 }, (_, index) => ({ value: index, color: "red" }));
    expect(gradientOf(many)).toHaveLength(MAX_GRADIENT_STOPS);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.gradient keeps the first 20 points/));
  });

  it("works on a card that measures a separate bar entity, but not on a plain state card", () => {
    const warn = warnSpy();
    const stateCard = { ...base };
    expect(normalizeConfig({ ...stateCard, bar: { entity: "sensor.x", gradient: [green, red] } }).bar_gradient).toEqual([green, red]);
    expect(normalizeConfig({ ...stateCard, bar: { gradient: [green, red] } }).bar_gradient).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.gradient needs the value mode or bar\.entity/));
  });

  it("cannot be combined with a stickshift", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...base, states: ["a", "b"], stickshift: true, bar: { gradient: [green, red] } });
    expect(config.bar_gradient).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.gradient cannot be combined with stickshift/));
  });

  it("drops bar_state_color and bar_track_from_fill, which color the bar from one color", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...valueBase, bar_state_color: true, bar: { gradient: [green, red] } });
    expect(config.bar_state_color).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar_state_color cannot be combined with bar\.gradient/));
    expect(normalizeConfig({ ...valueBase, bar_track_from_fill: true, bar: { gradient: [green, red] } }).bar_track_from_fill).toBe(false);
    expect(normalizeConfig({ ...valueBase, bar_track_from_fill: true }).bar_track_from_fill).toBe(true);
  });

  it("keeps thresholds for handle and text and says so", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...valueBase, thresholds: [{ from: 0, color: "blue" }], bar: { gradient: [green, red] } });
    expect(config.thresholds).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/thresholds only color the handle and the text while bar\.gradient/));
  });

  it("takes the color of the segments from the gradient and drops on_color", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...valueBase, bar: { segments: { count: 5, on_color: "orange" }, gradient: [green, red] } });
    expect(config.bar_segments).toMatchObject({ count: 5, on_color: null });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.segments\.on_color is not used while bar\.gradient/));
    expect(normalizeConfig({ ...valueBase, bar: { segments: { on_color: "orange" } } }).bar_segments.on_color).toBe("orange");
  });

  it("does not exist on a double card (each side brings its own) and warns", () => {
    const warn = warnSpy();
    const config = normalizeConfig({
      entity: "sensor.cost", mode: "value", bar: { gradient: [green, red] },
      double: { start: { entity: "sensor.cost" }, end: { entity: "sensor.energy" } },
    });
    expect(config.bar_gradient).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.gradient cannot be combined with double/));
  });
});

describe("value_text.gap", () => {
  const gapOf = (value) => normalizeConfig({ ...valueBase, value_text: { gap: value } }).handle_text_gap;

  it("takes a number within 0..40 and limits the rest without a warning", () => {
    const warn = warnSpy();
    expect([gapOf(10), gapOf(500), gapOf(-4), gapOf(undefined), gapOf("")]).toEqual([10, 40, 0, 3, 3]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns and takes 3 px for a value that is no number", () => {
    const warn = warnSpy();
    expect(gapOf("abc")).toBe(3);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/value_text\.gap must be a number from 0 to 40/));
  });
});

describe("target.placement center", () => {
  const targetOf = (target, extra = {}) => normalizeConfig({ ...valueBase, ...extra, target: { entity: "input_number.goal", ...target } }).target;

  it("accepts center as a placement without a warning", () => {
    const warn = warnSpy();
    expect(targetOf({ placement: "center" }).placement).toBe("center");
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps inside as the default and takes inside and outside as before", () => {
    const warn = warnSpy();
    expect(targetOf({}).placement).toBe("inside");
    expect(targetOf({ placement: "inside" }).placement).toBe("inside");
    expect(targetOf({ placement: "outside" }).placement).toBe("outside");
    expect(warn).not.toHaveBeenCalled();
  });

  it("rejects a placement that is none of the three and names all of them", () => {
    expect(() => targetOf({ placement: "middle" })).toThrow(/target\.placement "middle" \(allowed: inside, outside, center\)/);
  });

  it("has no side: a position that is set is dropped with a warning, no position gives no warning", () => {
    const warn = warnSpy();
    expect(targetOf({ placement: "center" }).position).toBe("start");
    expect(warn).not.toHaveBeenCalled();
    expect(targetOf({ placement: "center", position: "end" }).position).toBe("start");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/target\.position has no effect with target\.placement "center"/));
  });

  it("does not warn about a position that is invalid for the bar while centered: it has no meaning there", () => {
    const warn = warnSpy();
    targetOf({ placement: "center", position: "left" });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/has no effect/));
  });

  it("still resolves the position of the edge placements", () => {
    expect(targetOf({ placement: "inside", position: "end" }).position).toBe("end");
    expect(targetOf({ placement: "outside" }).position).toBe("start");
  });
});

describe("card frame (card_frame)", () => {
  it("keeps the frame without the option", () => {
    expect(normalizeConfig(base).card_frame).toBe(true);
    expect(normalizeConfig({ ...base, card_frame: null }).card_frame).toBe(true);
    expect(normalizeConfig({ ...base, card_frame: "" }).card_frame).toBe(true);
  });

  it("takes true and false", () => {
    const warn = warnSpy();
    expect(normalizeConfig({ ...base, card_frame: true }).card_frame).toBe(true);
    expect(normalizeConfig({ ...base, card_frame: false }).card_frame).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns about anything but a boolean and keeps the frame", () => {
    const warn = warnSpy();
    for (const value of ["no", 0, 1, {}, []]) {
      expect(normalizeConfig({ ...base, card_frame: value }).card_frame).toBe(true);
    }
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/card_frame must be true or false/));
  });
});

describe("unit marks in texts", () => {
  it("removes unit marks from bar_text and timer.info", () => {
    const config = normalizeConfig({ ...base, bar_text: "ab {value}" });
    expect(config.bar_text).toBe("ab {value}");
    const timer = normalizeConfig({ type: "custom:slabton-card", entity: "timer.t", timer: { info: "xy" } });
    expect(timer.timer.info).toBe("xy");
  });

  it("keeps a bar_text that is only marks out of the config", () => {
    expect(normalizeConfig({ ...base, bar_text: "" }).bar_text).toBeNull();
  });
});

describe("bar text placement (bar_text_align, bar_text_valign)", () => {
  const textBase = { ...base, bar_text: "Hello" };

  it("centers the text without options, like before", () => {
    const config = normalizeConfig(textBase);
    expect(config.bar_text_align).toBe("center");
    expect(config.bar_text_valign).toBe("center");
  });

  it("takes start, center and end for both axes", () => {
    for (const place of ["start", "center", "end"]) {
      const config = normalizeConfig({ ...textBase, bar_text_align: place, bar_text_valign: place });
      expect(config.bar_text_align).toBe(place);
      expect(config.bar_text_valign).toBe(place);
    }
  });

  it("rejects an unknown placement like every other enum", () => {
    expect(() => normalizeConfig({ ...textBase, bar_text_align: "left" })).toThrow(/bar_text_align/);
    expect(() => normalizeConfig({ ...textBase, bar_text_valign: "top" })).toThrow(/bar_text_valign/);
  });

  it("takes bar_text_halign as alias of bar_text_align; bar_text_align wins when both are set", () => {
    expect(normalizeConfig({ ...textBase, bar_text_halign: "end" }).bar_text_align).toBe("end");
    expect(normalizeConfig({ ...textBase, bar_text_halign: "end", bar_text_align: "start" }).bar_text_align).toBe("start");
  });
});

describe("handle text position (handle_text_position)", () => {
  const valueText = { ...valueBase, handle_content: "text" };

  it("keeps the text inside the handle without the option", () => {
    expect(normalizeConfig(valueText).handle_text_position).toBe("inside");
    expect(normalizeConfig(base).handle_text_position).toBe("inside");
  });

  it("moves the text outside for handle_content text and position, and for the value mode default", () => {
    const warn = warnSpy();
    expect(normalizeConfig({ ...valueText, value_text: { position: "outside" } }).handle_text_position).toBe("outside");
    expect(normalizeConfig({ ...valueBase, handle_content: "position", value_text: { position: "outside" } }).handle_text_position).toBe("outside");
    expect(normalizeConfig({ ...valueBase, value_text: { position: "outside" } }).handle_text_position).toBe("outside");
    expect(warn).not.toHaveBeenCalled();
  });

  it("ignores outside with a warning when the handle shows no text", () => {
    const warn = warnSpy();
    for (const handle_content of ["icon", "none"]) {
      expect(normalizeConfig({ ...valueBase, handle_content, value_text: { position: "outside" } }).handle_text_position).toBe("inside");
    }
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[0][0]).toContain("value_text.position");
  });

  it("ignores outside with a warning for the analog clock (the dial replaces the text)", () => {
    const warn = warnSpy();
    const clock = { type: "custom:slabton-card", mode: "clock", clock: { display: "analog" }, thickness: 60, handle_size: 80, handle_text_position: "outside" };
    expect(normalizeConfig(clock).handle_text_position).toBe("inside");
    expect(warn).toHaveBeenCalled();
  });

  it("rejects an unknown position", () => {
    expect(() => normalizeConfig({ ...valueText, handle_text_position: "above" })).toThrow(/handle_text_position/);
  });

  it("takes outside-fixed like outside: it needs a text in the handle, else it is ignored with a warning", () => {
    const warn = warnSpy();
    expect(normalizeConfig({ ...valueText, value_text: { position: "outside-fixed" } }).handle_text_position).toBe("outside-fixed");
    expect(warn).not.toHaveBeenCalled();
    expect(normalizeConfig({ ...valueBase, handle_content: "icon", value_text: { position: "outside-fixed" } }).handle_text_position).toBe("inside");
    expect(warn.mock.calls[0][0]).toContain("outside-fixed");
  });

  it("places a fixed text at the end by default and accepts start, center and end", () => {
    expect(normalizeConfig(valueText).handle_text_align).toBe("end");
    for (const align of ["start", "center", "end"]) {
      expect(normalizeConfig({ ...valueText, handle_text_position: "outside-fixed", handle_text_align: align }).handle_text_align).toBe(align);
    }
    expect(() => normalizeConfig({ ...valueText, handle_text_align: "middle" })).toThrow(/handle_text_align/);
  });

  it("takes the side of a text outside from handle_text_side: auto by default, start or end on request", () => {
    expect(normalizeConfig(valueText).handle_text_side).toBe("auto");
    for (const side of ["auto", "start", "end"]) {
      expect(normalizeConfig({ ...valueText, handle_text_position: "outside", handle_text_side: side }).handle_text_side).toBe(side);
    }
    expect(() => normalizeConfig({ ...valueText, handle_text_side: "top" })).toThrow(/handle_text_side/);
  });

  it("takes the air between bar and handle text from handle_text_gap: 3 by default, clamped to 0 to 40", () => {
    expect(normalizeConfig(valueText).handle_text_gap).toBe(3);
    expect(normalizeConfig({ ...valueText, handle_text_gap: 12 }).handle_text_gap).toBe(12);
    expect(normalizeConfig({ ...valueText, handle_text_gap: 99 }).handle_text_gap).toBe(40);
    expect(normalizeConfig({ ...valueText, handle_text_gap: -5 }).handle_text_gap).toBe(0);
  });

  it("warns once for an invalid handle_text_gap on a double bar and not at all for an empty one", () => {
    const warn = warnSpy();
    const double = { start: { entity: "sensor.a" }, end: { entity: "sensor.b" } };
    normalizeConfig({ entity: "sensor.x", mode: "value", value_text: { gap: "abc" }, double });
    expect(warn.mock.calls.filter(([message]) => String(message).includes("value_text.gap")).length).toBe(1);
    warn.mockClear();
    normalizeConfig({ entity: "sensor.x", mode: "value", value_text: { gap: "" }, double });
    expect(warn.mock.calls.some(([message]) => String(message).includes("value_text.gap"))).toBe(false);
  });

  it("warns that handle_text_gap does nothing on a double bar", () => {
    const warn = warnSpy();
    normalizeConfig({ entity: "sensor.x", mode: "value", handle_text_gap: 9, double: { start: { entity: "sensor.a" }, end: { entity: "sensor.b" } } });
    expect(warn.mock.calls.some(([message]) => String(message).includes("handle_text_gap"))).toBe(true);
    warn.mockRestore();
  });

  it("warns that handle_text_side does nothing while the text is inside", () => {
    const warn = warnSpy();
    normalizeConfig({ ...valueText, value_text: { side: "end" } });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("value_text.side"));
    warn.mockClear();
    normalizeConfig({ ...valueText, value_text: { position: "outside", side: "end" } });
    expect(warn).not.toHaveBeenCalled();
  });

  it("takes bar_fill_rounded as a boolean, off by default, and warns about anything else", () => {
    const warn = warnSpy();
    expect(normalizeConfig(valueBase).bar_fill_rounded).toBe(false);
    expect(normalizeConfig({ ...valueBase, bar_fill_rounded: true }).bar_fill_rounded).toBe(true);
    expect(normalizeConfig({ ...valueBase, bar_fill_rounded: false }).bar_fill_rounded).toBe(false);
    expect(warn).not.toHaveBeenCalled();
    expect(normalizeConfig({ ...valueBase, bar_fill_rounded: "yes" }).bar_fill_rounded).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("bar_fill_rounded"));
  });
});

describe("stickshift on a media player (media keys)", () => {
  const playerBase = { type: "custom:slabton-card", entity: "media_player.tv", mode: "state", stickshift: true };

  it("accepts stickshift without states: the keys come from the player at runtime, not from the config", () => {
    const warn = warnSpy();
    const config = normalizeConfig(playerBase);
    expect(config.stickshift).not.toBeNull();
    expect(config.states).toEqual([]);
    expect(config.mode).toBe("state");
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps the media keys out of the config: a state with the value of a key is an ordinary state", () => {
    const config = normalizeConfig({ ...playerBase, states: ["play", "pause"] });
    expect(config.states.map((s) => s.value)).toEqual(["play", "pause"]);
    expect(config.states.every((s) => s.momentary === undefined)).toBe(true);
  });

  it("does not take a momentary marker from the YAML", () => {
    const config = normalizeConfig({ ...playerBase, states: [{ value: "a", momentary: true }, "b"] });
    expect(config.states[0].momentary).toBeUndefined();
  });
});

describe("direction of a horizontal cover with bar.segments", () => {
  const coverBase = { type: "custom:slabton-card", entity: "cover.shutter", orientation: "horizontal", bar: { segments: 10 } };
  const directionOf = (extra = {}, bar = coverBase.bar) => {
    warnSpy();
    return normalizeConfig({ ...coverBase, ...extra, bar }).direction;
  };

  it("runs reversed when the bar shows the cover position (value mode)", () => {
    expect(directionOf()).toBe("rtl");
    expect(directionOf({ mode: "value" })).toBe("rtl");
  });

  it("keeps an explicit direction", () => {
    expect(directionOf({ direction: "ltr" })).toBe("ltr");
    expect(directionOf({ direction: "rtl" })).toBe("rtl");
  });

  it("keeps the normal direction in the state mode", () => {
    expect(directionOf({ mode: "state" })).toBe("ltr");
  });

  it("keeps the normal direction when the bar reads another entity", () => {
    expect(directionOf({}, { segments: 10, entity: "sensor.light" })).toBe("ltr");
    expect(directionOf({}, { segments: 10, entity: coverBase.entity })).toBe("ltr");
  });

  it("keeps the normal direction when the bar reads an attribute", () => {
    expect(directionOf({}, { segments: 10, attribute: "current_position" })).toBe("ltr");
  });

  it("does not turn a vertical cover or another domain", () => {
    expect(directionOf({ orientation: "vertical" })).toBe("ltr");
    expect(normalizeConfig({ ...coverBase, entity: "input_number.x", mode: "value", bar: { segments: 10 } }).direction).toBe("ltr");
  });

  it("does not turn a cover without segments", () => {
    expect(normalizeConfig({ ...coverBase, bar: {} }).direction).toBe("ltr");
  });
});

describe("timer.start_action and timer.end_action", () => {
  const timerBase = { ...base, entity: "timer.klima" };
  const on = { action: "perform-action", perform_action: "climate.turn_on", target: { entity_id: "climate.a" } };
  const off = { action: "perform-action", perform_action: "climate.turn_off", target: { entity_id: "climate.a" } };
  const timerOf = (timer, extra = {}) => normalizeConfig({ ...timerBase, ...extra, timer }).timer;

  it("default to no action", () => {
    expect(timerOf(undefined)).toMatchObject({ start_action: null, end_action: null });
    expect(normalizeConfig({ ...base, entity: "sensor.x" }).timer).toMatchObject({ start_action: null, end_action: null });
  });

  it("normalize both actions like the card's other actions", () => {
    const timer = timerOf({ start_action: { ...on, data: { x: 1 } }, end_action: { action: "call-service", service: "climate.turn_off", service_data: { y: 2 } } });
    expect(timer.start_action).toEqual({ action: "perform-action", perform_action: "climate.turn_on", target: { entity_id: "climate.a" }, data: { x: 1 } });
    expect(timer.end_action).toMatchObject({ action: "perform-action", perform_action: "climate.turn_off", data: { y: 2 } });
  });

  it("accept one action without the other", () => {
    expect(timerOf({ end_action: off })).toMatchObject({ start_action: null, end_action: off });
    expect(timerOf({ start_action: on })).toMatchObject({ start_action: on, end_action: null });
  });

  it("throw a readable error for a malformed action", () => {
    expect(() => timerOf({ start_action: { perform_action: "x.y" } })).toThrow(/timer\.start_action needs an "action"/);
    expect(() => timerOf({ end_action: { action: "perform-action", perform_action: "nope" } })).toThrow(/timer\.end_action\.perform_action/);
    expect(() => timerOf({ end_action: { action: "fly" } })).toThrow(/timer\.end_action\.action/);
  });

  it("warn and drop an ignored Home Assistant action", () => {
    const warn = warnSpy();
    expect(timerOf({ end_action: { action: "assist" } }).end_action).toBeNull();
    expect(warn.mock.calls.flat().join(" ")).toContain("timer.end_action.action");
  });

  it("drop action none without a warning, and unattended-unsuitable actions with one", () => {
    const warn = warnSpy();
    expect(timerOf({ end_action: { action: "none" } }).end_action).toBeNull();
    expect(warn).not.toHaveBeenCalled();
    for (const bad of [{ action: "toggle" }, { action: "more-info" }, { action: "navigate", navigation_path: "/x" }, { action: "url", url_path: "https://a.b" }]) {
      expect(timerOf({ start_action: bad }).start_action).toBeNull();
    }
    expect(warn).toHaveBeenCalledTimes(4);
    expect(warn.mock.calls[0][0]).toContain("timer.start_action must be a perform-action");
  });

  it("drop a toggle even when it names its entity (two cards would flip the device back)", () => {
    const warn = warnSpy();
    expect(timerOf({ end_action: { action: "toggle", entity: "switch.a" } }).end_action).toBeNull();
    expect(warn.mock.calls[0][0]).toContain("timer.end_action must be a perform-action");
  });

  it("warn and drop both for a countdown target, and keep the card running", () => {
    const warn = warnSpy();
    const timer = normalizeConfig({ ...base, entity: "input_datetime.fest", mode: "timer", timer: { start_action: on, end_action: off } }).timer;
    expect(timer).toMatchObject({ start_action: null, end_action: null });
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[0][0]).toContain("timer.start_action only works with a timer.* entity");
  });

  it("do not warn without an action for a countdown target", () => {
    const warn = warnSpy();
    normalizeConfig({ ...base, entity: "input_date.fest", mode: "timer" });
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("scale.labels_placement", () => {
  it("defaults to inside", () => {
    expect(scaleOf({ labels: true }).labelsPlacement).toBe("inside");
    expect(scaleOf(true).labelsPlacement).toBe("inside");
  });

  it("accepts outside together with labels, without a warning", () => {
    const warn = warnSpy();
    const scale = scaleOf({ labels: true, labels_placement: "outside" });
    expect(scale.labelsPlacement).toBe("outside");
    expect(scale.labels).toHaveLength(2);
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns about an invalid value and falls back to inside", () => {
    const warn = warnSpy();
    expect(scaleOf({ labels: true, labels_placement: "sideways" }).labelsPlacement).toBe("inside");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("scale.labels_placement");
  });

  it("warns and stays inside when outside has no labels to place", () => {
    const warn = warnSpy();
    expect(scaleOf({ labels_placement: "outside" }).labelsPlacement).toBe("inside");
    expect(scaleOf({ labels: false, labels_placement: "outside" }).labelsPlacement).toBe("inside");
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("drops the minimum bar thickness for labels outside", () => {
    warnSpy();
    expect(scaleOf({ labels: true }, { thickness: 14 }).labels).toBeNull();
    const outside = scaleOf({ labels: true, labels_placement: "outside" }, { thickness: 14 });
    expect(outside.labels).toHaveLength(2);
    expect(outside.labelsPlacement).toBe("outside");
  });

  it("is not a reason for an unknown-option warning", () => {
    const warn = warnSpy();
    scaleOf({ labels: true, labels_placement: "outside" });
    expect(warn.mock.calls.flat().join(" ")).not.toContain("not a known option");
  });
});

describe("scale.ticks_placement", () => {
  it("defaults to inside", () => {
    expect(scaleOf(true).ticksPlacement).toBe("inside");
    expect(scaleOf({ ticks: 4 }).ticksPlacement).toBe("inside");
  });

  it("accepts outside without a warning, with and without labels", () => {
    const warn = warnSpy();
    expect(scaleOf({ ticks_placement: "outside" }).ticksPlacement).toBe("outside");
    const both = scaleOf({ labels: true, ticks_placement: "outside", labels_placement: "outside" });
    expect(both.ticksPlacement).toBe("outside");
    expect(both.labelsPlacement).toBe("outside");
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps the two placements independent", () => {
    warnSpy();
    const ticksOnly = scaleOf({ labels: true, ticks_placement: "outside" });
    expect(ticksOnly.ticksPlacement).toBe("outside");
    expect(ticksOnly.labelsPlacement).toBe("inside");
    const labelsOnly = scaleOf({ labels: true, labels_placement: "outside" });
    expect(labelsOnly.ticksPlacement).toBe("inside");
    expect(labelsOnly.labelsPlacement).toBe("outside");
  });

  it("warns about an invalid value and falls back to inside", () => {
    const warn = warnSpy();
    expect(scaleOf({ ticks_placement: "sideways" }).ticksPlacement).toBe("inside");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("scale.ticks_placement");
  });

  it("is not a reason for an unknown-option warning", () => {
    const warn = warnSpy();
    scaleOf({ ticks_placement: "outside" });
    expect(warn.mock.calls.flat().join(" ")).not.toContain("not a known option");
  });

  it("accepts none together with labels, without a warning", () => {
    const warn = warnSpy();
    const scale = scaleOf({ labels: true, ticks_placement: "none" });
    expect(scale.ticksPlacement).toBe("none");
    expect(scale.labels).toHaveLength(2);
    expect(scale.ticks).toBe(10);
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns and stays inside when none has no labels to show", () => {
    const warn = warnSpy();
    expect(scaleOf({ ticks_placement: "none" }).ticksPlacement).toBe("inside");
    expect(scaleOf({ labels: false, ticks_placement: "none" }).ticksPlacement).toBe("inside");
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[0][0]).toContain("scale.ticks_placement");
  });

  it("gives one warning only when the labels were requested but rejected", () => {
    const warn = warnSpy();
    expect(scaleOf({ labels: true, ticks_placement: "none" }, { thickness: 14 }).ticksPlacement).toBe("inside");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("scale.labels");
  });

  it("keeps none for labels outside on a thin bar", () => {
    const warn = warnSpy();
    const scale = scaleOf({ labels: true, ticks_placement: "none", labels_placement: "outside" }, { thickness: 14 });
    expect(scale.ticksPlacement).toBe("none");
    expect(scale.labelsPlacement).toBe("outside");
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps the minimum bar thickness for labels inside next to ticks outside", () => {
    warnSpy();
    expect(scaleOf({ labels: true, ticks_placement: "outside" }, { thickness: 14 }).labels).toBeNull();
  });
});

describe("normalizeConfig defaults", () => {
  it("resolves a minimal config", () => {
    const c = normalizeConfig(base);
    expect(c.mode).toBe("state");
    expect(c.orientation).toBe(DEFAULTS.orientation);
    expect(c.direction).toBe("ltr");
    expect(c.handle_shape).toBe("round");
    expect(c.handle_position).toBe("flex");
    expect(c.animation).toBe("slide");
    expect(c.handle_content).toBe("icon");
    expect(c.drag).toBe(true);
    expect(c.states).toEqual([]);
    expect(c.switches).toEqual({});
  });

  it("does not mutate the input", () => {
    const raw = { ...base, thickness: 9999 };
    normalizeConfig(raw);
    expect(raw.thickness).toBe(9999);
  });
});

describe("allow_unavailable_actions", () => {
  const warnSpy = () => vi.spyOn(console, "warn").mockImplementation(() => {});

  it("defaults to false", () => {
    expect(normalizeConfig(base).allow_unavailable_actions).toBe(false);
  });

  it("keeps true in state mode without a warning", () => {
    const warn = warnSpy();
    expect(normalizeConfig({ ...base, allow_unavailable_actions: true }).allow_unavailable_actions).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });

  it("is false and warns for true in every other mode", () => {
    for (const entity of ["lock.a", "sensor.a", "counter.a", "timer.a"]) {
      const warn = warnSpy();
      expect(normalizeConfig({ entity, allow_unavailable_actions: true }).allow_unavailable_actions, entity).toBe(false);
      expect(warn, entity).toHaveBeenCalledWith(expect.stringMatching(/allow_unavailable_actions has no effect in mode/));
      warn.mockRestore();
    }
    const warn = warnSpy();
    expect(normalizeConfig({ mode: "clock", allow_unavailable_actions: true }).allow_unavailable_actions).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("warns about a non-boolean value and falls back to false", () => {
    for (const value of ["yes", 1]) {
      const warn = warnSpy();
      expect(normalizeConfig({ ...base, allow_unavailable_actions: value }).allow_unavailable_actions).toBe(false);
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/allow_unavailable_actions must be true or false/));
      warn.mockRestore();
    }
  });

  it("does not mutate the input", () => {
    const raw = { ...base, allow_unavailable_actions: "yes" };
    warnSpy();
    normalizeConfig(raw);
    expect(raw.allow_unavailable_actions).toBe("yes");
  });
});

describe("validation", () => {
  it("rejects non-objects and missing entities", () => {
    expect(() => normalizeConfig(null)).toThrow(/invalid configuration/);
    expect(() => normalizeConfig({})).toThrow(/entity is required/);
    expect(() => normalizeConfig({ entity: "nodot" })).toThrow(/domain.object_id/);
  });

  it("rejects unknown enum values with the allowed list", () => {
    expect(() => normalizeConfig({ ...base, handle_shape: "star" })).toThrow(/handle_shape "star".*round, oval, square/);
    expect(() => normalizeConfig({ ...base, mode: "banana" })).toThrow(/invalid mode/);
    expect(() => normalizeConfig({ ...base, animation: "spin" })).toThrow(/invalid animation/);
  });

  it("clamps numbers", () => {
    const c = normalizeConfig({ ...base, thickness: 9999, handle_size: -4, swipe_threshold: 5 });
    expect(c.thickness).toBe(200);
    expect(c.handle_size).toBe(8);
    expect(c.swipe_threshold).toBe(30);
  });

  it("drops unsafe colors", () => {
    const c = normalizeConfig({ ...base, bar_color: "red;}", fill_color: "var(--accent)" });
    expect(c.bar_color).toBeNull();
    expect(c.fill_color).toBe("var(--accent)");
  });

  it("requires max greater than min", () => {
    expect(() => normalizeConfig({ entity: "sensor.t", min: 10, max: 10 })).toThrow(/max must be greater/);
  });

  it("ignores thresholds in a mode without a value bar", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const c = normalizeConfig({ ...base, thresholds: [{ from: 1, color: "red" }] });
    expect(c.thresholds).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe("mode inference", () => {
  it.each([
    ["lock", "lock"],
    ["alarm_control_panel", "lock"],
    ["sensor", "value"],
    ["number", "value"],
    ["input_number", "value"],
    ["select", "state"],
    ["switch", "state"],
    ["counter", "counter"],
    ["timer", "timer"],
    ["input_datetime", "state"],
  ])("%s -> %s", (domain, mode) => {
    expect(inferMode(domain)).toBe(mode);
    expect(normalizeConfig({ entity: `${domain}.x` }).mode).toBe(mode);
  });

  it("honors an explicit mode and picks mode-specific content default", () => {
    expect(normalizeConfig({ entity: "sensor.t", mode: "state" }).mode).toBe("state");
    expect(normalizeConfig({ entity: "sensor.t" }).handle_content).toBe("text");
  });
});

describe("presets", () => {
  it("apply range, unit, icon and decimals as defaults", () => {
    const c = normalizeConfig({ entity: "sensor.t", preset: "thermometer" });
    expect(c).toMatchObject({ min: -10, max: 40, unit: "°C", icon: "mdi:thermometer", decimals: 1 });
  });

  it("can be overridden", () => {
    const c = normalizeConfig({ entity: "sensor.p", preset: "energy", max: 9000, unit: "kW" });
    expect(c).toMatchObject({ min: 0, max: 9000, unit: "kW" });
  });

  it("reject unknown presets", () => {
    expect(() => normalizeConfig({ entity: "sensor.t", preset: "x" })).toThrow(/preset/);
  });
});

describe("actions", () => {
  it("normalizes perform-action and legacy call-service", () => {
    const a = normalizeConfig({ ...base, tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.a" }, data: { brightness: 5 } } }).tap_action;
    expect(a).toEqual({ action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.a" }, data: { brightness: 5 } });
    const legacy = normalizeConfig({ ...base, tap_action: { action: "call-service", service: "light.toggle" } }).tap_action;
    expect(legacy.action).toBe("perform-action");
    expect(legacy.perform_action).toBe("light.toggle");
  });

  it("defaults the header icon to the left and validates the option", () => {
    expect(normalizeConfig(base).header_icon_position).toBe("left");
    expect(normalizeConfig({ ...base, header_icon_position: "right" }).header_icon_position).toBe("right");
    expect(() => normalizeConfig({ ...base, header_icon_position: "top" })).toThrow(/invalid header_icon_position/);
  });

  it("accepts header_icon_position none", () => {
    expect(normalizeConfig({ ...base, header_icon_position: "none" }).header_icon_position).toBe("none");
  });

  it("defaults the header alignment to start and validates the option", () => {
    expect(normalizeConfig(base).header_align).toBe("start");
    for (const align of ["start", "center", "end"]) {
      expect(normalizeConfig({ ...base, header_align: align }).header_align).toBe(align);
    }
    expect(() => normalizeConfig({ ...base, header_align: "middle" })).toThrow(/invalid header_align/);
  });

  it("ignores actions of the HA picker that the card does not implement", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const action of ["default", "assist", "fire-dom-event"]) {
      const config = normalizeConfig({ ...base, tap_action: { action } });
      expect(config.tap_action).toBeUndefined();
    }
    expect(warn).toHaveBeenCalledTimes(3);
    warn.mockRestore();
  });

  it("warns about free state values on on/off domains only", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    normalizeConfig({ entity: "switch.a", states: ["off", "Auto"] });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/Auto/);
    warn.mockClear();
    normalizeConfig({ entity: "input_select.a", states: ["off", "Auto"] });
    normalizeConfig({ entity: "switch.a", states: ["off", "on"] });
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("rejects malformed actions", () => {
    expect(() => normalizeConfig({ ...base, tap_action: { action: "explode" } })).toThrow(/tap_action.action/);
    expect(() => normalizeConfig({ ...base, tap_action: "toggle" })).toThrow(/needs an "action"/);
    expect(() => normalizeConfig({ ...base, tap_action: { action: "perform-action", perform_action: "bad" } })).toThrow(/domain.service/);
    expect(() => normalizeConfig({ ...base, tap_action: { action: "navigate", navigation_path: "//evil" } })).toThrow(/navigation_path/);
    expect(() => normalizeConfig({ ...base, tap_action: { action: "url" } })).toThrow(/url_path/);
  });

  it("keeps cycle actions and navigate paths", () => {
    expect(normalizeConfig({ ...base, hold_action: { action: "cycle_back" } }).hold_action).toEqual({ action: "cycle_back" });
    expect(normalizeConfig({ ...base, tap_action: { action: "navigate", navigation_path: "/lovelace/0" } }).tap_action.navigation_path).toBe("/lovelace/0");
  });
});

describe("states", () => {
  it("accepts strings and objects", () => {
    const c = normalizeConfig({ ...base, states: ["off", { value: "auto", icon: "mdi:auto-fix", color: "orange" }, 3] });
    expect(c.states.map((s) => s.value)).toEqual(["off", "auto", "3"]);
    expect(c.states[1]).toMatchObject({ icon: "mdi:auto-fix", color: "orange" });
  });

  it("rejects entries without a value", () => {
    expect(() => normalizeConfig({ ...base, states: [{ label: "x" }] })).toThrow(/states\[0\]/);
    expect(() => normalizeConfig({ ...base, states: "off" })).toThrow(/list/);
  });
});

describe("styles and switches", () => {
  it("prefixes short style keys and drops unsafe entries", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const c = normalizeConfig({ ...base, styles: { "bar-color": "navy", "--slabton-x": "1px", "Bad Key": "red", "handle-color": "red;" } });
    expect(c.styles).toEqual({ "--slabton-bar-color": "navy", "--slabton-x": "1px" });
  });

  it("normalizes switch slots", () => {
    const c = normalizeConfig({ ...base, switches: { start: { entity: "switch.a", icon: "mdi:power" }, end: { name: "End" } } });
    expect(c.switches.start.entity).toBe("switch.a");
    expect(c.switches.end.icon).toBe("mdi:circle-outline");
    expect(c.switches.mid).toBeUndefined();
  });

  it("rejects invalid switch entities", () => {
    expect(() => normalizeConfig({ ...base, switches: { start: { entity: "bad" } } })).toThrow(/switches.start.entity/);
  });
});

describe("bar block", () => {
  it("keeps flat options working and leaves the bar coupled to the entity", () => {
    const c = normalizeConfig({ entity: "sensor.t", min: 5, max: 50, unit: "V", decimals: 2 });
    expect(c).toMatchObject({ min: 5, max: 50, unit: "V", decimals: 2, bar_entity: null });
    expect(c.range_set).toEqual({ min: true, max: true });
  });

  it("reads range options and the entity from bar:", () => {
    const c = normalizeConfig({
      entity: "timer.sauna",
      bar: { entity: "sensor.sauna_temp", min: 20, max: 100, unit: "°C", decimals: 0, preset: "thermometer" },
    });
    expect(c).toMatchObject({ bar_entity: "sensor.sauna_temp", min: 20, max: 100, unit: "°C", decimals: 0, preset: "thermometer" });
  });

  it("lets bar: win over flat options and warns about the conflict", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const c = normalizeConfig({ entity: "sensor.t", max: 10, bar: { max: 20 } });
    expect(c.max).toBe(20);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/bar\.max/);
    warn.mockClear();
    normalizeConfig({ entity: "sensor.t", max: 20, bar: { max: 20 } });
    expect(warn).not.toHaveBeenCalled();
  });

  it("validates bar:", () => {
    expect(() => normalizeConfig({ entity: "sensor.t", bar: "x" })).toThrow(/bar must be a map/);
    expect(() => normalizeConfig({ entity: "sensor.t", bar: { entity: "nodot" } })).toThrow(/bar\.entity/);
    expect(() => normalizeConfig({ entity: "sensor.t", bar: { min: 5, max: 5 } })).toThrow(/max must be greater/);
  });
});

describe("bar.attribute", () => {
  it("reads the attribute and lets the bar measure the main entity", () => {
    const c = normalizeConfig({ entity: "climate.room", bar: { attribute: "current_temperature" } });
    expect(c).toMatchObject({ bar_attribute: "current_temperature", bar_entity: "climate.room" });
    expect(c.bar_own_attribute).toBe(true);
  });

  it("keeps a separate bar entity", () => {
    const c = normalizeConfig({ entity: "switch.a", bar: { entity: "cover.b", attribute: "current_position" } });
    expect(c).toMatchObject({ bar_attribute: "current_position", bar_entity: "cover.b" });
  });

  it("defaults to no attribute", () => {
    expect(normalizeConfig({ entity: "sensor.t" }).bar_attribute).toBeNull();
    expect(normalizeConfig({ entity: "sensor.t", bar: { attribute: "" } }).bar_attribute).toBeNull();
  });

  it("ignores an unusable attribute name with a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const attribute of ["a b", "x.y", 5, "a".repeat(65)]) {
      const c = normalizeConfig({ entity: "sensor.t", bar: { attribute } });
      expect(c).toMatchObject({ bar_attribute: null, bar_entity: null });
    }
    expect(warn).toHaveBeenCalledTimes(4);
    expect(warn.mock.calls[0][0]).toMatch(/bar\.attribute/);
  });

  it("is not accepted as a flat option", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(normalizeConfig({ entity: "sensor.t", attribute: "x" }).bar_attribute).toBeNull();
  });

  it("needs an entity (clock mode without entity ignores it)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const c = normalizeConfig({ mode: "clock", bar: { attribute: "x" } });
    expect(c.bar_attribute).toBeNull();
    expect(warn).toHaveBeenCalled();
  });

  it("works next to the lock, timer, counter and clock modes", () => {
    for (const [entity, mode] of [["lock.door", "lock"], ["timer.t", "timer"], ["counter.c", "counter"]]) {
      const c = normalizeConfig({ entity, mode, bar: { attribute: "level" } });
      expect(c).toMatchObject({ mode, bar_attribute: "level", bar_entity: entity });
    }
    const clock = normalizeConfig({ mode: "clock", bar: { entity: "cover.b", attribute: "current_position" } });
    expect(clock).toMatchObject({ bar_attribute: "current_position", bar_entity: "cover.b", entity: null });
  });

  it("marks scale labels that follow the entity range as runtime bound", () => {
    const c = normalizeConfig({ entity: "climate.room", bar: { attribute: "current_temperature" }, scale: { labels: true } });
    expect(c.scale.labels.some((label) => label.bound)).toBe(true);
    const fixed = normalizeConfig({ entity: "climate.room", bar: { attribute: "current_temperature", min: 10, max: 30 }, scale: { labels: true } });
    expect(fixed.scale.labels.some((label) => label.bound)).toBe(false);
  });
});

describe("value mode: step and drag", () => {
  it("has no step by default and accepts a positive number", () => {
    expect(normalizeConfig({ entity: "input_number.v" }).step).toBeNull();
    expect(normalizeConfig({ entity: "input_number.v", step: 5 }).step).toBe(5);
    expect(normalizeConfig({ entity: "input_number.v", step: "0.5" }).step).toBe(0.5);
  });

  it("reads the step from bar: as an alias", () => {
    expect(normalizeConfig({ entity: "input_number.v", bar: { step: 2 } }).step).toBe(2);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(normalizeConfig({ entity: "input_number.v", step: 1, bar: { step: 2 } }).step).toBe(2);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.step/));
  });

  it.each([[0], [-1], ["abc"]])("ignores the step %j with a warning", (value) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(normalizeConfig({ entity: "input_number.v", step: value }).step).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/step/));
  });

  it("does not warn about an empty step", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(normalizeConfig({ entity: "input_number.v", step: "" }).step).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it("allows dragging for input_number and number, not for sensors", () => {
    expect(normalizeConfig({ entity: "input_number.v" }).drag).toBe(true);
    expect(normalizeConfig({ entity: "number.v" }).drag).toBe(true);
    expect(normalizeConfig({ entity: "sensor.t" }).drag).toBe(false);
    expect(normalizeConfig({ entity: "sensor.t", drag: true }).drag).toBe(false);
    expect(normalizeConfig({ entity: "counter.c", mode: "value" }).drag).toBe(false);
  });

  it("switches dragging off with drag: false", () => {
    expect(normalizeConfig({ entity: "input_number.v", drag: false }).drag).toBe(false);
  });

  it("leaves drag alone in the other modes", () => {
    expect(normalizeConfig({ entity: "sensor.t", mode: "state" }).drag).toBe(true);
    expect(normalizeConfig({ entity: "lock.a" }).drag).toBe(true);
  });

  it("still shows text in the handle for value mode", () => {
    expect(normalizeConfig({ entity: "input_number.v" }).handle_content).toBe("text");
  });
});

describe("step minimum", () => {
  it("ignores a step below 1e-9 with a warning and accepts the limit and small steps above it", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(normalizeConfig({ entity: "input_number.v", step: 1e-101 }).step).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/step must be a number of at least/));
    expect(normalizeConfig({ entity: "input_number.v", step: 1e-9 }).step).toBe(1e-9);
    expect(normalizeConfig({ entity: "input_number.v", step: 1e-7 }).step).toBe(1e-7);
  });
});

describe("styles values", () => {
  it("accepts finite numbers and drops NaN and Infinity with a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const c = normalizeConfig({ ...base, styles: { "scale-size": 12, "bar-opacity": Infinity, "x-nan": NaN } });
    expect(c.styles).toEqual({ "--slabton-scale-size": "12" });
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("checks the keys that override scale options like every other value", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const c = normalizeConfig({
      ...base,
      styles: { "scale-color": "red;}", "--slabton-scale-size": "url(x)", "scale-label-color": "red" },
    });
    expect(c.styles).toEqual({ "--slabton-scale-label-color": "red" });
  });
});

describe("scale labels with a bar entity", () => {
  const quiet = () => vi.spyOn(console, "warn").mockImplementation(() => {});
  const labelsOf = (config) => normalizeConfig({ ...config, scale: { labels: true } }).scale.labels;

  it("follow the range of the bar entity at runtime when it is settable and not fully configured", () => {
    const warn = quiet();
    expect(labelsOf({ entity: "sensor.x", bar: { entity: "input_number.y" } })).toEqual([
      { index: 0, text: "0.0", bound: "min" },
      { index: 10, text: "100.0", bound: "max" },
    ]);
    expect(labelsOf({ entity: "sensor.x", min: 5, bar: { entity: "number.y" } }).map((l) => l.bound)).toEqual(["min", "max"]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("keep fixed labels for a non-settable bar entity, even when the main entity is settable", () => {
    const warn = quiet();
    expect(labelsOf({ entity: "input_number.x", bar: { entity: "sensor.y" } })).toEqual([
      { index: 0, text: "0.0" },
      { index: 10, text: "100.0" },
    ]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("keep fixed labels when min and max are both configured", () => {
    expect(labelsOf({ entity: "sensor.x", min: 0, max: 50, decimals: 0, bar: { entity: "input_number.y" } })).toEqual([
      { index: 0, text: "0" },
      { index: 10, text: "50" },
    ]);
  });

  it("apply to the counter mode too, with the decimals of the bar", () => {
    const warn = quiet();
    expect(labelsOf({ entity: "counter.c", min: 0, max: 20, decimals: 0, bar: { entity: "sensor.y" } })).toEqual([
      { index: 0, text: "0" },
      { index: 10, text: "20" },
    ]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("do not change without a bar entity", () => {
    quiet();
    expect(labelsOf({ entity: "input_number.v" })).toBeNull();
    expect(labelsOf({ entity: "sensor.t", min: 0, max: 10, decimals: 0 })).toEqual([
      { index: 0, text: "0" },
      { index: 10, text: "10" },
    ]);
  });
});

describe("new modes", () => {
  it("allows the clock without an entity but nothing else", () => {
    const c = normalizeConfig({ mode: "clock" });
    expect(c.entity).toBeNull();
    expect(c.mode).toBe("clock");
    expect(() => normalizeConfig({ mode: "timer" })).toThrow(/entity is required/);
  });

  it("defaults the handle to text for counter, timer and clock", () => {
    expect(normalizeConfig({ entity: "counter.a" }).handle_content).toBe("text");
    expect(normalizeConfig({ entity: "timer.a" }).handle_content).toBe("text");
    expect(normalizeConfig({ mode: "clock" }).handle_content).toBe("text");
  });

  it("normalizes the counter block", () => {
    expect(normalizeConfig({ entity: "counter.a" }).counter).toEqual({ min: null, max: null });
    expect(normalizeConfig({ entity: "counter.a", counter: { min: 1, max: 9 } }).counter).toEqual({ min: 1, max: 9 });
    expect(() => normalizeConfig({ entity: "counter.a", counter: { min: 9, max: 1 } })).toThrow(/counter\.max/);
    expect(() => normalizeConfig({ entity: "counter.a", counter: "x" })).toThrow(/counter must be a map/);
  });

  it("normalizes the timer block with defaults", () => {
    expect(normalizeConfig({ entity: "timer.a" }).timer).toEqual({
      pulse: true, pulse_seconds: 10, info: null, time_zone: null, span: 30, start_action: null, end_action: null,
    });
    const c = normalizeConfig({
      entity: "input_datetime.t",
      mode: "timer",
      timer: { pulse: false, pulse_seconds: 0, info: "Ende {target}", time_zone: "Europe/Berlin", span: 7 },
    });
    expect(c.timer).toEqual({ pulse: false, pulse_seconds: 0, info: "Ende {target}", time_zone: "Europe/Berlin", span: 7, start_action: null, end_action: null });
  });

  it("rejects unknown time zones", () => {
    expect(() => normalizeConfig({ entity: "timer.a", timer: { time_zone: "Mars/Olympus" } })).toThrow(/timer\.time_zone/);
    expect(() => normalizeConfig({ mode: "clock", clock: { time_zone: "nope" } })).toThrow(/clock\.time_zone/);
  });

  it("normalizes the clock block with the digital display as default", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(normalizeConfig({ mode: "clock" }).clock).toEqual({
      display: "digital", face: { numbers: "none", ticks: true }, time_zone: null, hour_format: "auto", seconds: false,
    });
    expect(normalizeConfig({ entity: "sensor.t" }).clock.face).toEqual({ numbers: "none", ticks: true });
    expect(warn).not.toHaveBeenCalled();
    expect(() => normalizeConfig({ mode: "clock", clock: { hour_format: "13" } })).toThrow(/clock\.hour_format/);
    expect(() => normalizeConfig({ mode: "clock", clock: { display: "x" } })).toThrow(/clock\.display/);
  });

  it("warns about blocks of other modes", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    normalizeConfig({ entity: "timer.a", counter: { min: 1 } });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/counter: block is ignored/));
  });
});

describe("reserved keys and texts", () => {
  it("warns once per reserved key and ignores it", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const c = normalizeConfig({ ...base, shape: "circle", control: "select" });
    expect(RESERVED_KEYS).toEqual(["shape", "control"]);
    expect(warn).toHaveBeenCalledTimes(2);
    for (const key of RESERVED_KEYS) expect(c[key]).toBeUndefined();
  });

  it("keeps bar_text and warns about placeholders the mode does not know", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(normalizeConfig({ entity: "timer.a", bar_text: "noch {remaining_text}" }).bar_text).toBe("noch {remaining_text}");
    expect(warn).not.toHaveBeenCalled();
    normalizeConfig({ entity: "counter.a", bar_text: "{remaining}" });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/\{remaining\}.*counter/));
  });

  it("shortens very long texts", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(normalizeConfig({ ...base, bar_text: "x".repeat(500) }).bar_text).toHaveLength(MAX_TEXT_LENGTH);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/shortened/));
  });
});

describe("scale block", () => {
  const quiet = () => vi.spyOn(console, "warn").mockImplementation(() => {});
  const scaleOf = (extra, scale) => normalizeConfig({ ...base, ...extra, scale }).scale;

  it("is off without scale: and with scale: false", () => {
    const warn = quiet();
    expect(normalizeConfig(base).scale).toBeNull();
    expect(scaleOf({}, false)).toBeNull();
    expect(scaleOf({}, null)).toBeNull();
    expect(scaleOf({}, "")).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it("is no longer reserved", () => {
    const warn = quiet();
    expect(scaleOf({}, true)).not.toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it("uses defaults for scale: true and an empty map", () => {
    const expected = { ticks: 10, position: "end", size: null, color: null, labels: null, labelsPlacement: "inside", ticksPlacement: "inside" };
    expect(scaleOf({}, true)).toEqual(expected);
    expect(scaleOf({}, {})).toEqual(expected);
  });

  it("keeps valid values", () => {
    expect(scaleOf({}, { ticks: 4, position: "center", size: 6, color: "#888" })).toEqual({
      ticks: 4, position: "center", size: 6, color: "#888", labels: null, labelsPlacement: "inside", ticksPlacement: "inside",
    });
    expect(scaleOf({}, { ticks: "20", size: "5" })).toMatchObject({ ticks: 20, size: 5 });
  });

  it("does not mutate the input", () => {
    const raw = { ...base, scale: { ticks: 4 } };
    normalizeConfig(raw);
    expect(raw.scale).toEqual({ ticks: 4 });
  });

  it("counts hours in clock mode: 24 by default, 12 for hour_format 12", () => {
    expect(normalizeConfig({ mode: "clock", scale: true }).scale.ticks).toBe(24);
    expect(normalizeConfig({ mode: "clock", scale: {}, clock: { hour_format: "24" } }).scale.ticks).toBe(24);
    expect(normalizeConfig({ mode: "clock", scale: true, clock: { hour_format: "12" } }).scale.ticks).toBe(12);
    expect(normalizeConfig({ mode: "clock", scale: true, clock: { hour_format: 12 } }).scale.ticks).toBe(12);
  });

  it("lets an explicit ticks win over the clock rule and adds no scale to a clock without scale:", () => {
    expect(normalizeConfig({ mode: "clock", scale: { ticks: 6 }, clock: { hour_format: "12" } }).scale.ticks).toBe(6);
    expect(normalizeConfig({ mode: "clock" }).scale).toBeNull();
  });

  it("uses 10 segments in every other mode", () => {
    for (const entity of ["sensor.t", "lock.a", "counter.a", "timer.a"]) {
      expect(normalizeConfig({ entity, scale: true }).scale.ticks).toBe(10);
    }
  });

  it.each([
    ["end", "horizontal", "end"],
    ["start", "horizontal", "start"],
    ["center", "horizontal", "center"],
    ["top", "horizontal", "start"],
    ["bottom", "horizontal", "end"],
    ["start", "vertical", "start"],
    ["end", "vertical", "end"],
    ["center", "vertical", "center"],
    ["left", "vertical", "start"],
    ["right", "vertical", "end"],
  ])("maps position %s on a %s bar to %s", (position, orientation, expected) => {
    expect(scaleOf({ orientation }, { position }).position).toBe(expected);
  });

  it.each([
    ["top", "vertical"], ["bottom", "vertical"], ["left", "horizontal"], ["right", "horizontal"],
    ["middle", "horizontal"], ["constructor", "horizontal"], ["__proto__", "vertical"], [5, "horizontal"],
  ])("warns about position %j on a %s bar and uses the default", (position, orientation) => {
    const warn = quiet();
    expect(scaleOf({ orientation }, { position }).position).toBe("end");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale\.position/));
  });

  it("does not warn about an empty position, ticks, size or color", () => {
    const warn = quiet();
    expect(scaleOf({}, { position: "", ticks: "", size: null, color: "", labels: "" })).toEqual({
      ticks: 10, position: "end", size: null, color: null, labels: null, labelsPlacement: "inside", ticksPlacement: "inside",
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([[0], [101], [2.5], [-1], ["abc"], ["1e1"], [true], [{}]])("warns about ticks %j and uses the default", (value) => {
    const warn = quiet();
    expect(scaleOf({}, { ticks: value }).ticks).toBe(10);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale\.ticks/));
  });

  it("accepts the limits 1 and 100 for ticks", () => {
    expect(scaleOf({}, { ticks: 1 }).ticks).toBe(1);
    expect(scaleOf({}, { ticks: 100 }).ticks).toBe(100);
  });

  it("falls back to the default ticks of the clock after an invalid value", () => {
    quiet();
    expect(normalizeConfig({ mode: "clock", scale: { ticks: 0 }, clock: { hour_format: "12" } }).scale.ticks).toBe(12);
  });

  it.each([[1], [0], ["abc"], [-4], [{}]])("warns about size %j and leaves it unset", (value) => {
    const warn = quiet();
    expect(scaleOf({}, { size: value }).size).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale\.size/));
  });

  it("limits the size to the bar thickness", () => {
    const warn = quiet();
    expect(scaleOf({ thickness: 20 }, { size: 20 }).size).toBe(20);
    expect(scaleOf({ thickness: 20 }, { size: 21 }).size).toBeNull();
    expect(scaleOf({}, { size: 2 }).size).toBe(2);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it.each([["red;}"], ["url(http://x)"], ["javascript:alert(1)"], [12]])("warns about unsafe color %j", (value) => {
    const warn = quiet();
    expect(scaleOf({}, { color: value }).color).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale\.color/));
  });

  it("accepts theme variables as color", () => {
    expect(scaleOf({}, { color: "var(--divider-color)" }).color).toBe("var(--divider-color)");
  });

  it("rejects anything but a boolean or a map", () => {
    for (const value of ["yes", 3, [], [1]]) {
      expect(() => scaleOf({}, value)).toThrow(/scale must be/);
    }
  });

  it("warns about unknown options and ignores them", () => {
    const warn = quiet();
    const scale = scaleOf({}, { ticks: 5, glow: true });
    expect(scale).toEqual({ ticks: 5, position: "end", size: null, color: null, labels: null, labelsPlacement: "inside", ticksPlacement: "inside" });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale\.glow/));
  });
});

describe("scale labels", () => {
  const quiet = () => vi.spyOn(console, "warn").mockImplementation(() => {});
  const labelsOf = (config, scale = { labels: true }) => normalizeConfig({ ...config, scale }).scale.labels;
  const texts = (labels) => labels.map((l) => `${l.index}:${l.text}`);

  it("are off by default and with labels: false", () => {
    const warn = quiet();
    expect(labelsOf({ entity: "sensor.t" }, true)).toBeNull();
    expect(labelsOf({ entity: "sensor.t" }, { labels: false })).toBeNull();
    expect(labelsOf({ mode: "clock" }, { ticks: 6 })).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it("label every sixth hour on a 24 h clock scale", () => {
    expect(texts(labelsOf({ mode: "clock" }))).toEqual(["0:0", "6:6", "12:12", "18:18", "24:24"]);
    expect(texts(labelsOf({ mode: "clock", clock: { hour_format: "24" } }))).toEqual(["0:0", "6:6", "12:12", "18:18", "24:24"]);
  });

  it("label the hours of the 24 h day on a 12 h clock scale too (12 ticks, two hours apart)", () => {
    expect(texts(labelsOf({ mode: "clock", clock: { hour_format: "12" } }))).toEqual(["0:0", "3:6", "6:12", "9:18", "12:24"]);
  });

  it("follow an explicit tick count on a clock scale", () => {
    expect(texts(labelsOf({ mode: "clock" }, { ticks: 4, labels: true }))).toEqual(["0:0", "1:6", "2:12", "3:18", "4:24"]);
    expect(texts(labelsOf({ mode: "clock" }, { ticks: 8, labels: true }))).toEqual(["0:0", "2:6", "4:12", "6:18", "8:24"]);
  });

  it("show the range limits in value mode with the decimals, without unit", () => {
    expect(texts(labelsOf({ entity: "sensor.t", preset: "thermometer" }))).toEqual(["0:-10.0", "10:40.0"]);
    expect(texts(labelsOf({ entity: "sensor.t", min: 0, max: 5000, unit: "W", decimals: 0 }, { ticks: 4, labels: true }))).toEqual(["0:0", "4:5000"]);
  });

  it("show the limits of a settable entity only when min and max are configured", () => {
    const warn = quiet();
    expect(texts(labelsOf({ entity: "input_number.v", min: 5, max: 25, decimals: 0 }))).toEqual(["0:5", "10:25"]);
    expect(labelsOf({ entity: "input_number.v" })).toBeNull();
    expect(labelsOf({ entity: "number.v", min: 5 })).toBeNull();
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale\.labels needs a fixed range/));
  });

  it("show the limits of a counter from counter: or min/max, else warn", () => {
    const warn = quiet();
    expect(texts(labelsOf({ entity: "counter.c", counter: { min: 0, max: 10 } }))).toEqual(["0:0", "10:10"]);
    expect(texts(labelsOf({ entity: "counter.c", min: 1, max: 9 }))).toEqual(["0:1", "10:9"]);
    expect(texts(labelsOf({ entity: "counter.c", min: 1, counter: { max: 7 } }))).toEqual(["0:1", "10:7"]);
    expect(labelsOf({ entity: "counter.c" })).toBeNull();
    expect(labelsOf({ entity: "counter.c", counter: { min: 0 } })).toBeNull();
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("name the configured states at the handle position of each state", () => {
    const warn = quiet();
    const states = [{ value: "Off" }, { value: "Auto", label: "Automatik" }, { value: "On" }, { value: "Idle" }];
    const config = { entity: "input_select.s", mode: "state", states };
    // 4 states on the default 10 ticks: the labels lie between ticks, exactly where the handle stops.
    expect(texts(labelsOf(config))).toEqual(["0:Off", "3.3333333333333335:Automatik", "6.666666666666667:On", "10:Idle"]);
    expect(texts(labelsOf(config, { ticks: 3, labels: true }))).toEqual(["0:Off", "1:Automatik", "2:On", "3:Idle"]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("need at least two configured states in mode state: warn and ignore", () => {
    const warn = quiet();
    expect(labelsOf({ entity: "input_select.s", mode: "state" })).toBeNull();
    expect(labelsOf({ entity: "input_select.s", mode: "state", states: [{ value: "a" }] })).toBeNull();
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale\.labels needs at least two configured states/));
  });

  it.each([["lock.a"], ["timer.a"]])("are not available for %s: warn and ignore", (entity) => {
    const warn = quiet();
    expect(labelsOf({ entity })).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale\.labels is not available in mode/));
  });

  it("report the mode before the thickness: a mode without labels never gets the thickness warning", () => {
    const warn = quiet();
    expect(labelsOf({ entity: "lock.a", thickness: 20 })).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale\.labels is not available in mode "lock"/));
  });

  it("need a bar thickness of at least 28 px", () => {
    const warn = quiet();
    expect(labelsOf({ mode: "clock", thickness: 28 })).not.toBeNull();
    expect(labelsOf({ mode: "clock", thickness: 27 })).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale\.labels needs a bar thickness of at least 28 \(is 27\)/));
  });

  it("warn about a value that is neither a boolean nor a mode", () => {
    const warn = quiet();
    for (const value of ["yes", 3, "ENDS", [], {}]) {
      expect(labelsOf({ mode: "clock" }, { labels: value }), String(value)).toBeNull();
    }
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale\.labels must be true, false or one of ends, zero, ends_zero, all/));
  });
});

describe("scale label modes (scale.labels)", () => {
  const quiet = () => vi.spyOn(console, "warn").mockImplementation(() => {});
  const labelsOf = (config, labels, scale = {}) => normalizeConfig({ ...config, scale: { labels, ...scale } }).scale.labels;
  const texts = (labels) => labels.map((l) => `${l.index}:${l.text}`);
  const signed = { entity: "sensor.t", min: -10, max: 30, decimals: 0 };

  it("treats true like ends and takes ends without a warning", () => {
    const warn = quiet();
    expect(texts(labelsOf(signed, true))).toEqual(["0:-10", "10:30"]);
    expect(texts(labelsOf(signed, "ends"))).toEqual(["0:-10", "10:30"]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("zero: only the label of the value 0, at its place between the ticks, marked as zero", () => {
    const warn = quiet();
    expect(labelsOf(signed, "zero")).toEqual([{ index: 2.5, text: "0", zero: true }]);
    expect(labelsOf({ ...signed, min: -50, max: 50 }, "zero")).toEqual([{ index: 5, text: "0", zero: true }]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("ends_zero: both ends and the zero label in the order of the scale", () => {
    const warn = quiet();
    expect(labelsOf(signed, "ends_zero")).toEqual([
      { index: 0, text: "-10" }, { index: 2.5, text: "0", zero: true }, { index: 10, text: "30" },
    ]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("drops an end label that lies less than half a tick from the zero label", () => {
    quiet();
    const low = labelsOf({ ...signed, min: -1, max: 100 }, "ends_zero");
    expect(low.map((l) => l.text)).toEqual(["0", "100"]);
    const high = labelsOf({ ...signed, min: -100, max: 1 }, "ends_zero");
    expect(high.map((l) => l.text)).toEqual(["-100", "0"]);
  });

  it("keeps the end label at 0 of a range that starts or ends there (no zero mark in the mode all)", () => {
    quiet();
    const labels = labelsOf({ entity: "sensor.t", min: 0, max: 100, decimals: 0 }, "all", { ticks: 2 });
    expect(labels).toEqual([{ index: 0, text: "0" }, { index: 1, text: "50", optional: true }, { index: 2, text: "100" }]);
  });

  it("without 0 in the range: zero is ignored with a warning, ends_zero shows the ends only", () => {
    const warn = quiet();
    expect(labelsOf({ ...signed, min: 0, max: 100 }, "zero")).toBeNull();
    expect(texts(labelsOf({ ...signed, min: 0, max: 100 }, "ends_zero"))).toEqual(["0:0", "10:100"]);
    expect(texts(labelsOf({ ...signed, min: 5, max: 100 }, "ends_zero"))).toEqual(["0:5", "10:100"]);
    expect(warn).toHaveBeenCalledTimes(3);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale\.labels "zero" needs a range from below to above 0/));
  });

  it("all: a label at every tick with the decimals of the bar, the tick at 0 marked as zero", () => {
    const warn = quiet();
    const labels = labelsOf({ ...signed, min: -50, max: 50 }, "all", { ticks: 4 });
    expect(texts(labels)).toEqual(["0:-50", "1:-25", "2:0", "3:25", "4:50"]);
    expect(labels.filter((l) => l.zero).map((l) => l.index)).toEqual([2]);
    expect(texts(labelsOf({ entity: "sensor.t", min: 0, max: 1, decimals: 1 }, "all", { ticks: 2 }))).toEqual(["0:0.0", "1:0.5", "2:1.0"]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("all: writes every tick, only the ends and the zero tick are fixed (the card thins the rest to the room it has)", () => {
    quiet();
    const base100 = { entity: "sensor.t", min: 0, max: 100, decimals: 0 };
    const labels = labelsOf(base100, "all", { ticks: 40 });
    expect(labels).toHaveLength(41);
    expect(labels.filter((l) => !l.optional).map((l) => l.index)).toEqual([0, 40]);
    const signedAll = labelsOf({ ...base100, min: -50, max: 50 }, "all", { ticks: 100 });
    expect(signedAll.find((l) => l.index === 50)).toMatchObject({ zero: true });
    expect(signedAll.find((l) => l.index === 50).optional).toBeUndefined();
  });

  it("clock and state labels ignore the mode, except zero (no zero point): warn and off", () => {
    const warn = quiet();
    const clock = texts(labelsOf({ mode: "clock" }, true));
    for (const labels of ["ends", "ends_zero", "all"]) expect(texts(labelsOf({ mode: "clock" }, labels))).toEqual(clock);
    const states = [{ value: "a" }, { value: "b" }];
    const state = { entity: "input_select.s", mode: "state", states };
    for (const labels of ["ends", "ends_zero", "all"]) expect(texts(labelsOf(state, labels))).toEqual(["0:a", "10:b"]);
    expect(warn).not.toHaveBeenCalled();
    expect(labelsOf({ mode: "clock" }, "zero")).toBeNull();
    expect(labelsOf(state, "zero")).toBeNull();
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale\.labels "zero" has no zero point in mode "clock"/));
  });

  it("marks the labels of a range the entity brings as bound, the zero label and the ticks included", () => {
    const warn = quiet();
    const config = { entity: "sensor.x", bar: { entity: "input_number.y" } };
    expect(labelsOf(config, "zero")).toEqual([{ index: 0, text: "0", zero: true, bound: "zero" }]);
    expect(labelsOf(config, "ends_zero").map((l) => l.bound)).toEqual(["min", "zero", "max"]);
    const all = labelsOf(config, "all", { ticks: 4 });
    expect(all.map((l) => l.bound)).toEqual(["min", "tick", "tick", "tick", "max"]);
    expect(all.filter((l) => l.bound === "tick").map((l) => l.tick)).toEqual([1, 2, 3]);
    expect(all.some((l) => l.zero)).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });

  it("requested labels with a mode count as requested for the tick placement warning", () => {
    const warn = quiet();
    const scale = normalizeConfig({ ...signed, scale: { labels: "zero", ticks_placement: "none" } }).scale;
    expect(scale.ticksPlacement).toBe("none");
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("analog clock", () => {
  const quiet = () => vi.spyOn(console, "warn").mockImplementation(() => {});
  const clockOf = (extra = {}, clock = {}) => normalizeConfig({ mode: "clock", ...extra, clock: { display: "analog", ...clock } }).clock;

  it("is accepted with the dial defaults", () => {
    const warn = quiet();
    expect(clockOf({}, { hour_format: 12, seconds: true, time_zone: "UTC" })).toEqual({
      display: "analog", face: { numbers: "none", ticks: true }, time_zone: "UTC", hour_format: "12", seconds: true,
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps the face options", () => {
    quiet();
    expect(clockOf({ handle_size: 80 }, { face: { numbers: "all", ticks: false } }).face).toEqual({ numbers: "all", ticks: false });
    expect(clockOf({ handle_size: 48 }, { face: { numbers: "quarters" } }).face).toEqual({ numbers: "quarters", ticks: true });
  });

  it("accepts the minimum handle size and falls back to digital below it, with a warning", () => {
    const warn = quiet();
    expect(clockOf({ handle_size: 32 }).display).toBe("analog");
    expect(warn).not.toHaveBeenCalled();
    expect(clockOf({ handle_size: 31 }).display).toBe("digital");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/analog.*handle_size 31 is below the minimum of 32.*digital/));
  });

  it("falls back to digital when the handle does not show text", () => {
    const warn = quiet();
    for (const handle_content of ["icon", "position", "none"]) {
      expect(clockOf({ handle_content }).display).toBe("digital");
    }
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/handle_content is "icon"/));
  });

  it("resets the face to the defaults after a fallback", () => {
    quiet();
    expect(clockOf({ handle_size: 20 }, { face: { numbers: "all", ticks: false } }).face).toEqual({ numbers: "none", ticks: true });
  });

  it("steps the numbers down for a small handle, one warning per step", () => {
    const warn = quiet();
    expect(clockOf({ handle_size: 72 }, { face: { numbers: "all" } }).face.numbers).toBe("all");
    expect(warn).not.toHaveBeenCalled();
    expect(clockOf({ handle_size: 71 }, { face: { numbers: "all" } }).face.numbers).toBe("quarters");
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockClear();
    expect(clockOf({ handle_size: 47 }, { face: { numbers: "all" } }).face.numbers).toBe("none");
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockClear();
    expect(clockOf({ handle_size: 47 }, { face: { numbers: "quarters" } }).face.numbers).toBe("none");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/clock\.face\.numbers "quarters" needs a handle_size of at least 48/));
  });

  it("rejects an unknown numbers level and a face that is not a map", () => {
    expect(() => clockOf({}, { face: { numbers: "some" } })).toThrow(/clock\.face\.numbers "some".*none, quarters, all/);
    expect(() => clockOf({}, { face: "all" })).toThrow(/clock\.face must be a map/);
  });

  it("warns when face.ticks is not a boolean and keeps the default", () => {
    const warn = quiet();
    expect(clockOf({}, { face: { ticks: "false" } }).face.ticks).toBe(true);
    expect(clockOf({}, { face: { ticks: 0 } }).face.ticks).toBe(true);
    expect(clockOf({}, { face: { ticks: false } }).face.ticks).toBe(false);
    expect(clockOf({}, { face: { ticks: true } }).face.ticks).toBe(true);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/clock\.face\.ticks must be true or false/));
  });

  it("warns about unknown face options and ignores them", () => {
    const warn = quiet();
    expect(clockOf({}, { face: { glow: true } }).face).toEqual({ numbers: "none", ticks: true });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/clock\.face\.glow/));
  });

  it("warns about a face on a digital clock and ignores it", () => {
    const warn = quiet();
    const c = normalizeConfig({ mode: "clock", clock: { face: { numbers: "all" } } }).clock;
    expect(c.display).toBe("digital");
    expect(c.face).toEqual({ numbers: "none", ticks: true });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/clock\.face is only used with clock\.display "analog"/));
  });

  it("does not mutate the shared defaults", () => {
    const first = normalizeConfig({ entity: "sensor.t" }).clock;
    first.face.numbers = "all";
    expect(normalizeConfig({ entity: "sensor.t" }).clock.face.numbers).toBe("none");
  });
});

describe("text block", () => {
  const empty = {
    header: { font_size: null, color: null, font_weight: null, icon_color: null },
    info: { font_size: null, color: null },
    scale: { font_size: null, color: null },
    value: { font_size: null, color: null, font_weight: null, opacity: null },
    start: { font_size: null, color: null, font_weight: null, opacity: null },
    end: { font_size: null, color: null, font_weight: null, opacity: null },
    label_start: { font_size: null, color: null, font_weight: null, opacity: null },
    label_end: { font_size: null, color: null, font_weight: null, opacity: null },
  };

  it("defaults every value to null without text:", () => {
    expect(normalizeConfig(base).text).toEqual(empty);
    expect(normalizeConfig({ ...base, text: {} }).text).toEqual(empty);
  });

  it("keeps valid values per area", () => {
    const c = normalizeConfig({
      ...base,
      text: {
        header: { font_size: 16, color: "#ff9800", font_weight: 700, icon_color: "#2196f3" },
        info: { font_size: 11, color: "grey" },
        scale: { font_size: 9, color: "#888" },
        value: { font_size: 11, color: "teal", font_weight: 500, opacity: 0.7 },
        start: { font_size: 20, opacity: "var(--opacity-xs)" },
        end: { font_size: 12, color: "red", font_weight: "bold" },
      },
    });
    expect(c.text).toEqual({
      header: { font_size: 16, color: "#ff9800", font_weight: "700", icon_color: "#2196f3" },
      info: { font_size: 11, color: "grey" },
      scale: { font_size: 9, color: "#888" },
      value: { font_size: 11, color: "teal", font_weight: "500", opacity: "0.7" },
      start: { font_size: 20, color: null, font_weight: null, opacity: "var(--opacity-xs)" },
      end: { font_size: 12, color: "red", font_weight: "bold", opacity: null },
      label_start: { font_size: null, color: null, font_weight: null, opacity: null },
      label_end: { font_size: null, color: null, font_weight: null, opacity: null },
    });
  });

  it.each([[0, "0"], [1, "1"], [0.35, "0.35"], ["0.5", "0.5"], ["var(--opacity-xs)", "var(--opacity-xs)"]])("keeps opacity %j as CSS text", (value, css) => {
    expect(normalizeConfig({ ...base, text: { value: { opacity: value } } }).text.value.opacity).toBe(css);
  });

  it.each([[1.5], [-0.1], ["half"], ["50%"], ["calc(1 - 0.5)"], [{}], [true]])("ignores opacity %j with a warning", (value) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(normalizeConfig({ ...base, text: { end: { opacity: value } } }).text.end.opacity).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/text\.end\.opacity/));
  });

  it("does not mutate the input", () => {
    const raw = { ...base, text: { header: { font_size: 16 } } };
    normalizeConfig(raw);
    expect(raw.text).toEqual({ header: { font_size: 16 } });
  });

  it("treats cleared values as not set without a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const c = normalizeConfig({ ...base, text: { header: { font_size: "", color: null }, value: null } });
    expect(c.text).toEqual(empty);
    expect(warn).not.toHaveBeenCalled();
  });

  it("rejects text and areas that are not maps", () => {
    expect(() => normalizeConfig({ ...base, text: "big" })).toThrow(/text must be a map/);
    expect(() => normalizeConfig({ ...base, text: [] })).toThrow(/text must be a map/);
    expect(() => normalizeConfig({ ...base, text: { header: 16 } })).toThrow(/text\.header must be a map/);
  });

  it("warns about unknown areas and keys and ignores them", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const c = normalizeConfig({ ...base, text: { footer: { color: "red" }, info: { weight: 700, color: "red" } } });
    expect(c.text.footer).toBeUndefined();
    expect(c.text.info).toEqual({ font_size: null, color: "red" });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/text\.footer/));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/text\.info\.weight/));
  });

  it("rejects icon_color outside the header", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const c = normalizeConfig({ ...base, text: { info: { icon_color: "red" } } });
    expect(c.text.info).toEqual({ font_size: null, color: null });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/text\.info\.icon_color/));
  });

  it.each([["abc"], [0], [-3], [7], [49], [NaN], [{}], [true], ["0x10"], ["1e1"], ["-12"], ["12px"]])("ignores font_size %j with a warning", (value) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const c = normalizeConfig({ ...base, text: { header: { font_size: value, color: "red" } } });
    expect(c.text.header).toEqual({ font_size: null, color: "red", font_weight: null, icon_color: null });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/text\.header\.font_size/));
  });

  it.each([[700, "700"], ["600", "600"], [" 700 ", "700"], [1, "1"], [1000, "1000"], ["bold", "bold"], ["Bolder", "Bolder"], ["var(--font-weight-l)", "var(--font-weight-l)"], ["var(--w, 700)", "var(--w, 700)"]])(
    "keeps font_weight %j as CSS text",
    (value, css) => {
      expect(normalizeConfig({ ...base, text: { header: { font_weight: value } } }).text.header.font_weight).toBe(css);
    },
  );

  it.each([[0], [1001], [-5], [0.5], ["heavy"], ["0x10"], ["700px"], ["bold 700"], ["inherit"], ["calc(1 + 1)"], ["var(--w;)"], ["abc;"], ["url(http://x)"], [{}], [true]])("ignores font_weight %j with a warning", (value) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(normalizeConfig({ ...base, text: { header: { font_weight: value } } }).text.header.font_weight).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/text\.header\.font_weight/));
  });

  it("rejects font_weight outside the header", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(normalizeConfig({ ...base, text: { info: { font_weight: 700 } } }).text.info).toEqual({ font_size: null, color: null });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/text\.info\.font_weight/));
  });

  it("accepts the limits 8 and 48", () => {
    const c = normalizeConfig({ ...base, text: { info: { font_size: 8 }, value: { font_size: 48 } } });
    expect(c.text.info.font_size).toBe(8);
    expect(c.text.value.font_size).toBe(48);
  });

  it.each([["red;}"], ["url(http://x)"], ["javascript:alert(1)"], ["red\"x"], [12]])(
    "ignores unsafe color %j with a warning",
    (value) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const c = normalizeConfig({ ...base, text: { header: { color: value, icon_color: value, font_size: 20 } } });
      expect(c.text.header).toEqual({ font_size: 20, color: null, font_weight: null, icon_color: null });
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/text\.header\.color/));
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/text\.header\.icon_color/));
    },
  );
});

describe("bar.charging_entity", () => {
  const sensor = { ...base, entity: "sensor.soc", mode: "value" };
  const chargingOf = (bar, extra = {}) => normalizeConfig({ ...sensor, ...extra, bar }).bar_charging_entity;

  it("is null without the option, in every mode, and raises no warning", () => {
    const warn = warnSpy();
    expect(normalizeConfig(sensor).bar_charging_entity).toBeNull();
    expect(normalizeConfig(base).bar_charging_entity).toBeNull();
    expect(normalizeConfig({ ...sensor, bar: { origin: "center" } }).bar_charging_entity).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps a valid entity in the value mode without a warning", () => {
    const warn = warnSpy();
    expect(chargingOf({ charging_entity: "binary_sensor.battery_charging" })).toBe("binary_sensor.battery_charging");
    expect(chargingOf({ charging_entity: "sensor.phone_battery_state" })).toBe("sensor.phone_battery_state");
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps it for a bar that measures a separate entity, whatever the mode of the card is", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...base, bar: { entity: "sensor.soc", charging_entity: "binary_sensor.charging" } });
    expect(config.mode).toBe("state");
    expect(config.bar_charging_entity).toBe("binary_sensor.charging");
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps it for a settable attribute bar (the light brightness is a value bar in the value mode)", () => {
    const warn = warnSpy();
    const config = normalizeConfig({
      type: "custom:slabton-card", entity: "light.lamp", mode: "value", bar: { attribute: "brightness", charging_entity: "binary_sensor.c" },
    });
    expect(config.bar_charging_entity).toBe("binary_sensor.c");
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([[undefined], [null], [""]])("treats %j as not set, without a warning", (value) => {
    const warn = warnSpy();
    expect(chargingOf({ charging_entity: value })).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([["charging"], ["binary_sensor."], [".charging"], ["Binary_Sensor.Charging"], ["binary sensor.charging"], ["a.b.c"], [5], [true], [false], [{}], [["a.b"]]])(
    "ignores the unusable value %j with a warning",
    (value) => {
      const warn = warnSpy();
      expect(chargingOf({ charging_entity: value })).toBeNull();
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.charging_entity must look like "domain\.object_id"/));
    },
  );

  it("warns and ignores it in a mode without a value bar", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...base, bar: { charging_entity: "binary_sensor.charging" } });
    expect(config.mode).toBe("state");
    expect(config.bar_charging_entity).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.charging_entity needs the value mode or bar\.entity and was ignored/));
    for (const mode of ["lock", "counter", "timer"]) {
      expect(normalizeConfig({ ...base, mode, bar: { charging_entity: "binary_sensor.charging" } }).bar_charging_entity, mode).toBeNull();
    }
  });

  it("warns and ignores it together with a stickshift", () => {
    const warn = warnSpy();
    const config = normalizeConfig({
      ...base, states: ["off", "auto"], stickshift: true, bar: { entity: "sensor.soc", charging_entity: "binary_sensor.charging" },
    });
    expect(config.stickshift).not.toBeNull();
    expect(config.bar_charging_entity).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.charging_entity cannot be combined with stickshift and was ignored/));
  });

  it("leaves the other bar options as they are", () => {
    const warn = warnSpy();
    const config = normalizeConfig({
      ...sensor, bar: { charging_entity: "binary_sensor.charging", origin: "center", segments: 4 },
    });
    expect(config.bar_charging_entity).toBe("binary_sensor.charging");
    expect(config.bar_origin).toBe("center");
    expect(config.bar_segments).toMatchObject({ count: 4 });
    expect(warn).not.toHaveBeenCalled();
  });

  it("does not mutate the input", () => {
    const raw = { ...sensor, bar: { charging_entity: "binary_sensor.charging" } };
    normalizeConfig(raw);
    expect(raw.bar).toEqual({ charging_entity: "binary_sensor.charging" });
  });
});

describe("bar_state_color", () => {
  it("defaults to false", () => {
    expect(normalizeConfig(base).bar_state_color).toBe(false);
  });

  it("is on only for the boolean true", () => {
    expect(normalizeConfig({ ...base, bar_state_color: true }).bar_state_color).toBe(true);
    for (const value of [false, "true", 1, null, "yes"]) {
      expect(normalizeConfig({ ...base, bar_state_color: value }).bar_state_color).toBe(false);
    }
  });

  it("raises no warning in value mode", () => {
    const warn = warnSpy();
    expect(normalizeConfig({ ...valueBase, bar_state_color: true }).bar_state_color).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("switch states and handle zones", () => {
  it("normalizes switch states (value, icon, color, label)", () => {
    const c = normalizeConfig({
      ...base,
      switches: { start: { entity: "sensor.m", states: [{ value: "auto", icon: "mdi:robot", color: "green", label: "Auto" }, "off"] } },
    });
    expect(c.switches.start.states).toEqual([
      { value: "auto", label: "Auto", icon: "mdi:robot", text: null, color: "green" },
      { value: "off", label: null, icon: null, text: null, color: null },
    ]);
  });

  it("defaults switch states to an empty list and rejects an entry without value", () => {
    expect(normalizeConfig({ ...base, switches: { end: {} } }).switches.end.states).toEqual([]);
    expect(() => normalizeConfig({ ...base, switches: { end: { states: [{ icon: "mdi:x" }] } } })).toThrow(/needs a "value"/);
  });

  it("normalizes handle zones with actions, entity and states", () => {
    const c = normalizeConfig({
      ...base,
      handle_zones: { end: { entity: "sensor.m", icon: "mdi:cog", states: ["auto"], hold_action: { action: "toggle" } } },
    });
    expect(c.handle_zones.end.entity).toBe("sensor.m");
    expect(c.handle_zones.end.hold_action).toEqual({ action: "toggle" });
    expect(c.handle_zones.start).toBeUndefined();
  });

  it("keeps old configs unchanged and rejects bad handle zones", () => {
    expect(normalizeConfig(base).handle_zones).toEqual({});
    expect(() => normalizeConfig({ ...base, handle_zones: [] })).toThrow(/handle_zones must be a map/);
    expect(() => normalizeConfig({ ...base, handle_zones: { mid: "x" } })).toThrow(/handle_zones.mid/);
    expect(() => normalizeConfig({ ...base, handle_zones: { mid: { entity: "bad" } } })).toThrow(/handle_zones.mid.entity/);
  });
});

describe("state colors", () => {
  it("drops an unsafe color in switch states and handle zones", () => {
    const c = normalizeConfig({
      ...base,
      switches: { end: { states: [{ value: "a", color: "red;" }] } },
      handle_zones: { end: { states: [{ value: "a", color: "url(x)" }] } },
    });
    expect(c.switches.end.states[0].color).toBeNull();
    expect(c.handle_zones.end.states[0].color).toBeNull();
  });
});

describe("bar.segments", () => {
  const sensor = { ...base, entity: "sensor.x", mode: "value" };
  const segmentsOf = (segments, extra = {}) => normalizeConfig({ ...sensor, ...extra, bar: { segments } }).bar_segments;

  it("is off without the option, so existing cards stay as they are", () => {
    expect(normalizeConfig(sensor).bar_segments).toBeNull();
    expect(normalizeConfig({ ...sensor, bar: { max: 50 } }).bar_segments).toBeNull();
    expect(segmentsOf(false)).toBeNull();
    expect(segmentsOf(null)).toBeNull();
  });

  it("takes defaults for true and for an empty map (a block with only segments is allowed)", () => {
    const defaults = { count: 10, gap: 3, on_color: null, off_color: null };
    expect(segmentsOf(true)).toEqual(defaults);
    expect(segmentsOf({})).toEqual(defaults);
    const c = normalizeConfig({ ...sensor, bar: { segments: true } });
    expect(c.bar_entity).toBeNull();
    expect(c.bar_attribute).toBeNull();
  });

  it("reads the short form as the segment count", () => {
    expect(segmentsOf(8)).toMatchObject({ count: 8, gap: 3 });
    expect(segmentsOf("12")).toMatchObject({ count: 12 });
  });

  it("reads count, gap and both colors from a map", () => {
    expect(segmentsOf({ count: 20, gap: 1.5, on_color: "#2196f3", off_color: "var(--disabled-color, grey)" })).toEqual({
      count: 20, gap: 1.5, on_color: "#2196f3", off_color: "var(--disabled-color, grey)",
    });
    expect(segmentsOf({ gap: 0 }).gap).toBe(0);
  });

  it("accepts the limits 2 and 50 and warns about everything outside them", () => {
    const warn = warnSpy();
    expect(segmentsOf({ count: 2 }).count).toBe(2);
    expect(segmentsOf({ count: 50 }).count).toBe(50);
    expect(warn).not.toHaveBeenCalled();
    for (const count of [1, 0, 51, 2.5, -3, "x", "1e1"]) {
      warn.mockClear();
      expect(segmentsOf({ count }).count, String(count)).toBe(10);
      expect(warn, String(count)).toHaveBeenCalledWith(expect.stringContaining("bar.segments.count"));
    }
  });

  it("warns about a gap outside 0 to 20 and takes the default", () => {
    const warn = warnSpy();
    expect(segmentsOf({ gap: 20 }).gap).toBe(20);
    expect(warn).not.toHaveBeenCalled();
    for (const gap of [-1, 21, "wide"]) {
      warn.mockClear();
      expect(segmentsOf({ gap }).gap, String(gap)).toBe(3);
      expect(warn, String(gap)).toHaveBeenCalledWith(expect.stringContaining("bar.segments.gap"));
    }
  });

  it("drops an unsafe color with a warning", () => {
    const warn = warnSpy();
    const segments = segmentsOf({ on_color: "red;", off_color: "url(x)" });
    expect(segments).toMatchObject({ on_color: null, off_color: null });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("bar.segments.on_color"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("bar.segments.off_color"));
  });

  it("warns about an unknown option and keeps the rest", () => {
    const warn = warnSpy();
    expect(segmentsOf({ count: 5, rounded: true })).toMatchObject({ count: 5 });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("bar.segments.rounded"));
  });

  it("ignores a value that is neither true, a number nor a map", () => {
    const warn = warnSpy();
    for (const value of ["many", [3], 1, 99]) {
      warn.mockClear();
      expect(segmentsOf(value), JSON.stringify(value)).toBeNull();
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("bar.segments must be"));
    }
  });

  it("works next to a bar attribute and a range", () => {
    const c = normalizeConfig({
      ...base, entity: "climate.x", bar: { attribute: "current_temperature", unit: "°C", segments: 5 },
    });
    expect(c).toMatchObject({ bar_attribute: "current_temperature", unit: "°C" });
    expect(c.bar_segments).toMatchObject({ count: 5 });
  });

  it("does not combine with a stickshift and warns", () => {
    const warn = warnSpy();
    const c = normalizeConfig({
      ...base, stickshift: true, states: ["a", "b", "c"], bar: { segments: 6 },
    });
    expect(c.stickshift).not.toBeNull();
    expect(c.bar_segments).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("cannot be combined with stickshift"));
  });

  describe("shutter direction", () => {
    const cover = { ...base, entity: "cover.x", bar: { segments: true } };

    it("runs a horizontal cover reversed (closed grey from the left, open at 100 % on the left)", () => {
      expect(normalizeConfig({ ...cover, orientation: "horizontal" }).direction).toBe("rtl");
    });

    it("keeps a vertical cover as it is", () => {
      expect(normalizeConfig({ ...cover, orientation: "vertical" }).direction).toBe("ltr");
    });

    it("keeps an explicit direction, also ltr", () => {
      expect(normalizeConfig({ ...cover, orientation: "horizontal", direction: "ltr" }).direction).toBe("ltr");
      expect(normalizeConfig({ ...cover, orientation: "horizontal", direction: "rtl" }).direction).toBe("rtl");
    });

    it("leaves other domains and covers without segments alone", () => {
      expect(normalizeConfig({ ...sensor, bar: { segments: true } }).direction).toBe("ltr");
      expect(normalizeConfig({ ...base, entity: "cover.x" }).direction).toBe("ltr");
    });

    it("does not reverse when the segments were dropped (stickshift)", () => {
      warnSpy();
      const c = normalizeConfig({ ...cover, stickshift: true, states: ["a", "b", "c"], orientation: "horizontal" });
      expect(c.bar_segments).toBeNull();
      expect(c.direction).toBe("ltr");
    });
  });

  it("does not change the input", () => {
    const raw = { ...sensor, bar: { segments: { count: 4 } } };
    const copy = JSON.stringify(raw);
    normalizeConfig(raw);
    expect(JSON.stringify(raw)).toBe(copy);
  });
});

describe("min / max of a settable attribute", () => {
  const lightBase = { type: "custom:slabton-card", entity: "light.lamp", mode: "value" };
  const rangeOf = (extra) => {
    const { min, max } = normalizeConfig({ ...lightBase, ...extra });
    return { min, max };
  };

  it("keeps a range inside 0..100 without a warning", () => {
    const warn = warnSpy();
    expect(rangeOf({ bar: { attribute: "brightness", min: 10, max: 90 } })).toEqual({ min: 10, max: 90 });
    expect(warn).not.toHaveBeenCalled();
  });

  it("limits max above 100 with a warning that names the key and the value", () => {
    const warn = warnSpy();
    expect(rangeOf({ bar: { attribute: "brightness", max: 500 } })).toEqual({ min: 0, max: 100 });
    const text = warn.mock.calls.flat().join(" ");
    expect(text).toContain("max 500");
    expect(text).toContain("limited to 100");
  });

  it("limits a negative min, also as flat option, for a player", () => {
    const warn = warnSpy();
    expect(rangeOf({ entity: "media_player.tv", min: -20, bar: { attribute: "volume_level" } })).toEqual({ min: 0, max: 100 });
    expect(warn.mock.calls.flat().join(" ")).toContain("min -20");
  });

  it("still refuses max <= min after the limit", () => {
    warnSpy();
    expect(() => normalizeConfig({ ...lightBase, bar: { attribute: "brightness", min: 150, max: 200 } })).toThrow(/max must be greater than min/);
  });

  it("ignores a preset on a settable attribute with a warning and keeps 0..100", () => {
    for (const preset of ["energy", "thermometer"]) {
      const warn = warnSpy();
      for (const extra of [{ bar: { attribute: "brightness", preset } }, { entity: "media_player.tv", bar: { attribute: "volume_level", preset } }, { preset, bar: { attribute: "brightness" } }]) {
        const config = normalizeConfig({ ...lightBase, ...extra });
        expect(config).toMatchObject({ min: 0, max: 100, unit: "%" });
      }
      expect(warn.mock.calls.flat().join(" ")).toContain(`preset ${preset} has no effect`);
    }
  });

  it("leaves other entities alone (no limit, no warning)", () => {
    const warn = warnSpy();
    expect(rangeOf({ entity: "sensor.x", min: -50, max: 500 })).toEqual({ min: -50, max: 500 });
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("bar.origin", () => {
  const originOf = (origin, extra = {}) => normalizeConfig({ ...valueBase, ...extra, bar: { origin } }).bar_origin;

  it("defaults to min", () => {
    expect(normalizeConfig(valueBase).bar_origin).toBe("min");
    expect(originOf(undefined)).toBe("min");
    expect(originOf("")).toBe("min");
  });

  it("takes min, center and a number (also as text)", () => {
    expect(originOf("min")).toBe("min");
    expect(originOf("center")).toBe("center");
    expect(originOf(0)).toBe(0);
    expect(originOf(-12.5)).toBe(-12.5);
    expect(originOf("21")).toBe(21);
  });

  it("warns about an unusable value and keeps min", () => {
    const warn = warnSpy();
    expect(originOf("middle")).toBe("min");
    expect(originOf(true)).toBe("min");
    expect(warn.mock.calls.flat().join(" ")).toContain("bar.origin");
  });

  it("takes a negative number typed as text (the editor field is a text field)", () => {
    expect(originOf("-20")).toBe(-20);
    expect(originOf("-12.5")).toBe(-12.5);
    expect(originOf(" 3.5 ")).toBe(3.5);
  });

  it("ignores keywords in any case and with spaces around them", () => {
    expect(originOf("Center")).toBe("center");
    expect(originOf(" center ")).toBe("center");
    expect(originOf("MIN")).toBe("min");
  });

  it("rejects exponents, hex and non-finite numbers with a warning", () => {
    const warn = warnSpy();
    for (const bad of ["1e3", "0x10", Infinity, NaN, "Infinity", "--5"]) expect(originOf(bad), String(bad)).toBe("min");
    expect(warn).toHaveBeenCalledTimes(6);
  });

  it("is ignored with a warning next to a stickshift", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...base, stickshift: true, states: ["a", "b", "c"], bar: { origin: "center" } });
    expect(config.bar_origin).toBe("min");
    expect(warn.mock.calls.flat().join(" ")).toContain("bar.origin cannot be combined with stickshift");
  });

  it("is accepted with bar.attribute on the main entity in the state mode", () => {
    const config = normalizeConfig({ ...base, entity: "climate.a", bar: { attribute: "current_temperature", origin: "center" } });
    expect(config.bar_origin).toBe("center");
  });

  it("also works on a separate bar entity of another mode", () => {
    expect(normalizeConfig({ ...base, bar: { entity: "sensor.x", origin: "center" } }).bar_origin).toBe("center");
  });

  it("is ignored with a warning without a value bar", () => {
    const warn = warnSpy();
    expect(normalizeConfig({ ...base, bar: { origin: "center" } }).bar_origin).toBe("min");
    expect(warn.mock.calls.flat().join(" ")).toContain("bar.origin needs the value mode");
  });
});

describe("settable attribute (light brightness, player volume)", () => {
  const lightCard = (extra = {}, bar = { attribute: "brightness" }) => normalizeConfig({ entity: "light.lamp", mode: "value", bar, ...extra });

  it("turns a light with mode value and bar.attribute into a percent bar the card can drag", () => {
    expect(lightCard()).toMatchObject({
      mode: "value", settable_attribute: "brightness", bar_attribute: "brightness", bar_own_attribute: true, bar_entity: null,
      min: 0, max: 100, step: 1, unit: "%", decimals: 0, drag: true,
    });
  });

  it("does the same for the volume of a media player", () => {
    expect(normalizeConfig({ entity: "media_player.tv", mode: "value", bar: { attribute: "volume_level" } })).toMatchObject({
      settable_attribute: "volume_level", bar_entity: null, min: 0, max: 100, step: 1, unit: "%", drag: true,
    });
  });

  it("lets explicit options override the percent defaults", () => {
    expect(lightCard({ step: 5, drag: false }, { attribute: "brightness", unit: "x", min: 10 })).toMatchObject({
      step: 5, drag: false, unit: "x", min: 10, max: 100,
    });
  });

  it("does not switch a light or player in the state mode (no automatic mode change)", () => {
    expect(inferMode("light")).toBe("state");
    expect(inferMode("media_player")).toBe("state");
    expect(normalizeConfig({ entity: "light.lamp", bar: { attribute: "brightness" } })).toMatchObject({
      mode: "state", settable_attribute: null, bar_entity: "light.lamp", step: null,
    });
  });

  it("leaves attributes and domains outside the table alone", () => {
    expect(lightCard({}, { attribute: "color_temp" })).toMatchObject({ settable_attribute: null, drag: false, bar_entity: "light.lamp" });
    expect(normalizeConfig({ entity: "light.lamp", mode: "value" })).toMatchObject({ settable_attribute: null, drag: false });
    expect(normalizeConfig({ entity: "sensor.x", mode: "value", bar: { attribute: "brightness" } })).toMatchObject({ settable_attribute: null, drag: false });
  });

  it("does not set the attribute of a separate bar.entity", () => {
    expect(normalizeConfig({ entity: "light.lamp", mode: "value", bar: { entity: "light.other", attribute: "brightness" } })).toMatchObject({
      settable_attribute: null, drag: false, bar_entity: "light.other",
    });
  });

  it("keeps a scale with labels on the percent range", () => {
    expect(lightCard({ scale: { labels: true } }).scale.labels).toEqual([{ index: 0, text: "0" }, { index: 10, text: "100" }]);
  });

  it("does not change the other value cards (no step default)", () => {
    expect(normalizeConfig({ entity: "sensor.x" })).toMatchObject({ settable_attribute: null, step: null });
    expect(normalizeConfig({ entity: "number.x" }).step).toBeNull();
    expect(normalizeConfig({ entity: "cover.x" })).toMatchObject({ settable_attribute: null, step: null, unit: "%" });
  });
});

describe("handle_shape none (bar without a visible handle)", () => {
  const noneBase = { ...valueBase, handle_shape: "none" };

  it("accepts none and turns the drag off: a display only", () => {
    const warn = warnSpy();
    const config = normalizeConfig(noneBase);
    expect(config.handle_shape).toBe("none");
    expect(config.drag).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps the drag option of a round handle", () => {
    expect(normalizeConfig({ ...valueBase, handle_shape: "round", entity: "input_number.v" }).drag).toBe(true);
  });

  it("is ignored with a stickshift: the points need the handle", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...base, mode: "state", handle_shape: "none", stickshift: true, states: ["off", "on"] });
    expect(config.handle_shape).toBe("round");
    expect(config.stickshift).not.toBeNull();
    expect(warn.mock.calls.some((call) => call[0].includes("handle_shape"))).toBe(true);
  });

  it("is ignored with handle_position switch: the switches sit under the handle", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...noneBase, handle_position: "switch" });
    expect(config.handle_shape).toBe("round");
    expect(warn.mock.calls.some((call) => call[0].includes("handle_shape"))).toBe(true);
  });

  it("stays out of the stickshift point shapes: a point must be visible", () => {
    expect(() => normalizeConfig({ ...base, mode: "state", stickshift: { shape: "none" }, states: ["off", "on"] })).toThrow("stickshift.shape");
  });
});

describe("target (read-only second value on the bar)", () => {
  const targetOf = (target, extra = {}) => normalizeConfig({ ...valueBase, ...extra, target }).target;

  it("is null without the option", () => {
    expect(normalizeConfig(valueBase).target).toBeNull();
    expect(targetOf(false)).toBeNull();
  });

  it("takes entity, attribute, color and size", () => {
    expect(targetOf({ entity: "input_number.goal" })).toEqual({
      entity: "input_number.goal", attribute: null, placement: "inside", position: "start", color: null, size: null,
    });
    expect(targetOf({ entity: "climate.room", attribute: "temperature", color: "red", size: 18 })).toEqual({
      entity: "climate.room", attribute: "temperature", placement: "inside", position: "start", color: "red", size: 18,
    });
  });

  it("limits the size and drops an unsafe color with a warning", () => {
    const warn = warnSpy();
    expect(targetOf({ entity: "input_number.goal", size: 500 }).size).toBeLessThanOrEqual(60);
    expect(targetOf({ entity: "input_number.goal", color: "red; background: url(x)" }).color).toBeNull();
    expect(warn.mock.calls.some((call) => call[0].includes("target.color"))).toBe(true);
  });

  it("warns and gives null without an entity", () => {
    const warn = warnSpy();
    expect(targetOf({ attribute: "temperature" })).toBeNull();
    expect(warn.mock.calls[0][0]).toContain("target");
  });

  it("rejects an entity that is no entity id", () => {
    expect(() => targetOf({ entity: "goal" })).toThrow("target.entity");
  });

  it("rejects a value that is no map", () => {
    expect(() => targetOf("input_number.goal")).toThrow("target");
  });

  it("warns about unknown options", () => {
    const warn = warnSpy();
    targetOf({ entity: "input_number.goal", shape: "x" });
    expect(warn.mock.calls.some((call) => call[0].includes("target.shape"))).toBe(true);
  });

  it("is ignored outside the value mode", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...base, mode: "state", target: { entity: "input_number.goal" } });
    expect(config.target).toBeNull();
    expect(warn.mock.calls.some((call) => call[0].includes("target"))).toBe(true);
  });
});

describe("target placement and position (edge tick like the scale)", () => {
  const targetOf = (target, extra = {}) => normalizeConfig({ ...valueBase, ...extra, target }).target;
  const goal = { entity: "input_number.goal" };

  it("defaults to inside, on the start side without a scale", () => {
    expect(targetOf(goal)).toMatchObject({ placement: "inside", position: "start" });
  });

  it("stands opposite the scale: the default scale position is end, so the mark takes the start side", () => {
    expect(targetOf(goal, { scale: true }).position).toBe("start");
    expect(targetOf(goal, { scale: { position: "end" } }).position).toBe("start");
    expect(targetOf(goal, { scale: { position: "start" } }).position).toBe("end");
    expect(targetOf(goal, { scale: { position: "center" } }).position).toBe("start");
  });

  it("takes placement outside and an explicit side over the scale", () => {
    expect(targetOf({ ...goal, placement: "outside", position: "end" })).toMatchObject({ placement: "outside", position: "end" });
    expect(targetOf({ ...goal, position: "end" }, { scale: { position: "start" } }).position).toBe("end");
  });

  it("accepts top/bottom on a horizontal and left/right on a vertical bar", () => {
    expect(targetOf({ ...goal, position: "bottom" }).position).toBe("end");
    expect(targetOf({ ...goal, position: "right" }, { orientation: "vertical" }).position).toBe("end");
    expect(targetOf({ ...goal, position: "left" }, { orientation: "vertical" }).position).toBe("start");
  });

  it("warns about a side that does not fit the orientation and falls back to the default", () => {
    const warn = warnSpy();
    expect(targetOf({ ...goal, position: "left" }).position).toBe("start");
    expect(warn.mock.calls.some((call) => call[0].includes("target.position"))).toBe(true);
  });

  it("rejects an unknown placement", () => {
    expect(() => targetOf({ ...goal, placement: "above" })).toThrow("target.placement");
  });
});

describe("actions on the handle text outside the bar", () => {
  const outside = { ...valueBase, handle_content: "text", value_text: { position: "outside" } };
  const textActionsOf = (extra) => normalizeConfig({ ...outside, value_text: { position: "outside", ...extra } }).handle_text_actions;
  const more = { action: "more-info" };

  it("is null without one of the three keys and gives no warning", () => {
    const warn = warnSpy();
    expect(textActionsOf({})).toBeNull();
    expect(normalizeConfig({ ...valueBase }).handle_text_actions).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps the tap, double tap and hold action of the text, only those that are set", () => {
    const actions = textActionsOf({
      tap_action: more,
      hold_action: { action: "navigate", navigation_path: "/lovelace/klima" },
    });
    expect(actions).toEqual({
      tap: { action: "more-info" },
      hold: { action: "navigate", navigation_path: "/lovelace/klima" },
    });
    expect(actions.double_tap).toBeUndefined();
  });

  it("takes a double tap action alone", () => {
    expect(textActionsOf({ double_tap_action: { action: "toggle" } })).toEqual({ double_tap: { action: "toggle" } });
  });

  it("works with outside-fixed, too", () => {
    expect(textActionsOf({ position: "outside-fixed", tap_action: more })).toEqual({ tap: more });
  });

  it("counts the action none as not set", () => {
    const warn = warnSpy();
    expect(textActionsOf({ tap_action: { action: "none" } })).toBeNull();
    expect(textActionsOf({ tap_action: { action: "none" }, hold_action: more })).toEqual({ hold: more });
    expect(warn).not.toHaveBeenCalled();
  });

  it("checks an action like tap_action and names the key in the error", () => {
    expect(() => textActionsOf({ tap_action: { action: "fly" } })).toThrow(/value_text\.tap_action\.action "fly"/);
    expect(() => textActionsOf({ hold_action: { action: "navigate", navigation_path: "x" } })).toThrow(/value_text\.hold_action\.navigation_path/);
    expect(() => textActionsOf({ double_tap_action: "toggle" })).toThrow(/value_text\.double_tap_action needs an "action"/);
  });

  it("warns and gives null while the text stays inside the handle", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...valueBase, handle_content: "text", value_text: { tap_action: more, hold_action: more } });
    expect(config.handle_text_actions).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/value_text\.tap_action, value_text\.hold_action/);
    expect(warn.mock.calls[0][0]).toMatch(/"outside" or "outside-fixed"/);
  });

  it("warns, too, when the text fell back to inside (no text in the handle)", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...valueBase, handle_content: "icon", value_text: { position: "outside", tap_action: more } });
    expect(config.handle_text_position).toBe("inside");
    expect(config.handle_text_actions).toBeNull();
    expect(warn.mock.calls.some((call) => /value_text\.tap_action/.test(call[0]))).toBe(true);
  });

  it("does not warn about an action none while the text is inside", () => {
    const warn = warnSpy();
    normalizeConfig({ ...valueBase, handle_content: "text", value_text: { tap_action: { action: "none" } } });
    expect(warn).not.toHaveBeenCalled();
  });

  it("does not change the other actions of the card", () => {
    const config = normalizeConfig({ ...outside, value_text: { position: "outside", tap_action: more } });
    expect(config.tap_action).toBeUndefined();
    expect(config.hold_action).toBeUndefined();
  });

  it("does not change the input", () => {
    const raw = { ...outside, value_text: { position: "outside", tap_action: { ...more } } };
    const copy = JSON.parse(JSON.stringify(raw));
    normalizeConfig(raw);
    expect(raw).toEqual(copy);
  });
});

describe("thresholds", () => {
  const thresholdsOf = (thresholds, extra = {}) => normalizeConfig({ ...valueBase, ...extra, thresholds }).thresholds;
  const stops = [{ from: 0, color: "green" }, { from: 2000, color: "yellow" }, { from: 4000, color: "red" }];

  it("is no longer a reserved key", () => {
    expect(RESERVED_KEYS).not.toContain("thresholds");
    const warn = warnSpy();
    expect(thresholdsOf(stops)).toHaveLength(3);
    expect(warn).not.toHaveBeenCalled();
  });

  it("is null without the option and for an empty list", () => {
    expect(normalizeConfig(valueBase).thresholds).toBeNull();
    expect(thresholdsOf([])).toBeNull();
  });

  it("sorts by from and lets the first entry start at the bottom", () => {
    const sorted = thresholdsOf([{ from: 4000, color: "red" }, { color: "green" }, { from: 2000, color: "yellow" }]);
    expect(sorted).toEqual([{ from: null, color: "green" }, { from: 2000, color: "yellow" }, { from: 4000, color: "red" }]);
  });

  it("takes negative numbers and signed texts as from", () => {
    const parsed = thresholdsOf([{ from: -10, color: "blue" }, { from: "-5.5", color: "teal" }, { from: "20", color: "red" }]);
    expect(parsed.map((entry) => entry.from)).toEqual([-10, -5.5, 20]);
  });

  it("drops an entry that is not a map, has no color, an unsafe color or a from that is no number, with a warning each", () => {
    const warn = warnSpy();
    const parsed = thresholdsOf(["red", { from: 1 }, { from: 2, color: "url(javascript:x)" }, { from: "abc", color: "red" }, { from: 3, color: "blue" }]);
    expect(parsed).toEqual([{ from: 3, color: "blue" }]);
    expect(warn).toHaveBeenCalledTimes(4);
  });

  it("reads text_color per entry and allows an entry with text_color only", () => {
    const warn = warnSpy();
    const parsed = thresholdsOf([{ from: 0, color: "green", text_color: "darkgreen" }, { from: 5, text_color: "red" }]);
    expect(parsed).toEqual([{ from: 0, color: "green", textColor: "darkgreen" }, { from: 5, color: null, textColor: "red" }]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("drops the whole entry when color is set but unsafe, even with a valid text_color", () => {
    const warn = warnSpy();
    const parsed = thresholdsOf([{ from: 0, color: "green" }, { from: 5, color: "url(javascript:x)", text_color: "red" }]);
    expect(parsed).toEqual([{ from: 0, color: "green" }]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("drops an unsafe text_color but keeps the entry with a color, and drops one with neither", () => {
    const warn = warnSpy();
    const parsed = thresholdsOf([{ from: 0, color: "green", text_color: "url(javascript:x)" }, { from: 5, text_color: "url(javascript:x)" }]);
    expect(parsed).toEqual([{ from: 0, color: "green" }]);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("keeps only one entry without from", () => {
    const warn = warnSpy();
    const parsed = thresholdsOf([{ color: "green" }, { color: "red" }, { from: 5, color: "blue" }]);
    expect(parsed).toEqual([{ from: null, color: "green" }, { from: 5, color: "blue" }]);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/thresholds\[1\].*only one entry/));
  });

  it("keeps the first 20 entries", () => {
    const warn = warnSpy();
    const many = Array.from({ length: 25 }, (_, index) => ({ from: index, color: "red" }));
    expect(thresholdsOf(many)).toHaveLength(MAX_THRESHOLDS);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/first 20 entries/));
  });

  it("warns and gives null when it is not a list", () => {
    const warn = warnSpy();
    expect(thresholdsOf({ from: 0, color: "red" })).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/thresholds must be a list/));
  });

  it("needs the value mode or bar.entity", () => {
    const warn = warnSpy();
    expect(normalizeConfig({ ...base, thresholds: stops }).thresholds).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/thresholds needs the value mode or bar.entity/));
    expect(normalizeConfig({ ...base, bar: { entity: "sensor.power" }, thresholds: stops }).thresholds).toHaveLength(3);
  });

  it("is dropped with a stickshift", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...base, stickshift: {}, thresholds: stops });
    expect(config.thresholds).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/thresholds cannot be combined with stickshift/));
  });

  it("does not change the input", () => {
    const raw = { ...valueBase, thresholds: [{ from: 4000, color: "red" }, { from: 0, color: "green" }] };
    const copy = JSON.parse(JSON.stringify(raw));
    normalizeConfig(raw);
    expect(raw).toEqual(copy);
  });
});

describe("bar_track_from_fill", () => {
  it("is false by default and true when set", () => {
    expect(normalizeConfig(valueBase).bar_track_from_fill).toBe(false);
    expect(normalizeConfig({ ...valueBase, bar_track_from_fill: true }).bar_track_from_fill).toBe(true);
  });

  it("warns about anything but a boolean and gives false", () => {
    const warn = warnSpy();
    expect(normalizeConfig({ ...valueBase, bar_track_from_fill: "yes" }).bar_track_from_fill).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar_track_from_fill must be true or false/));
  });

  it("gives way to bar_color and bar_state_color with a warning", () => {
    const warn = warnSpy();
    expect(normalizeConfig({ ...valueBase, bar_track_from_fill: true, bar_color: "#eee" }).bar_track_from_fill).toBe(false);
    expect(normalizeConfig({ ...valueBase, bar_track_from_fill: true, bar_state_color: true }).bar_track_from_fill).toBe(false);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("gives way to a bar color set in styles (both spellings) with a warning", () => {
    const warn = warnSpy();
    expect(normalizeConfig({ ...valueBase, bar_track_from_fill: true, styles: { "bar-color": "#333" } }).bar_track_from_fill).toBe(false);
    expect(normalizeConfig({ ...valueBase, bar_track_from_fill: true, styles: { "--slabton-bar-color": "#333" } }).bar_track_from_fill).toBe(false);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("stays on next to styles without a bar color", () => {
    const warn = warnSpy();
    expect(normalizeConfig({ ...valueBase, bar_track_from_fill: true, styles: { "fill-color": "red" } }).bar_track_from_fill).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });

  it("is not switched off by a bar_color that is unusable and dropped anyway", () => {
    warnSpy();
    const config = normalizeConfig({ ...valueBase, bar_track_from_fill: true, bar_color: "url(x)" });
    expect(config.bar_color).toBeNull();
    expect(config.bar_track_from_fill).toBe(true);
  });
});

describe("styles handle-text-size", () => {
  const sizeOf = (value) => normalizeConfig({ ...valueBase, styles: { "handle-text-size": value } }).styles["--slabton-handle-text-size"];

  it("takes a bare number as px and keeps a value with a unit", () => {
    expect(sizeOf(24)).toBe("24px");
    expect(sizeOf("24")).toBe("24px");
    expect(sizeOf("1.5em")).toBe("1.5em");
    expect(sizeOf("24px")).toBe("24px");
  });

  it("leaves a bare number of other variables as it was", () => {
    expect(normalizeConfig({ ...valueBase, styles: { "switch-size": 32 } }).styles["--slabton-switch-size"]).toBe("32");
  });
});

describe("scale label texts without a negative zero", () => {
  it("writes 0 instead of -0 for a small negative value of the mode all", () => {
    const labels = normalizeConfig({ entity: "sensor.x", mode: "value", min: -0.3, max: 9.7, decimals: 0, scale: { ticks: 10, labels: "all" } }).scale.labels;
    expect(labels.map((label) => label.text)).not.toContain("-0");
    expect(labels[0].text).toBe("0");
  });
});
