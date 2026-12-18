import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeConfig } from "../../../src/core/config.js";
import { NOTICE } from "../../../src/core/constants.js";
import {
  COVER_PENDING_TIMEOUT_MS, SLOW_PENDING_TIMEOUT_MS, defaultActions, isDraggable, keepsPending, keptPendingTimeoutMs, measure, onRelease,
  pendingTimeoutMs, range, resolveStep, stepRelease, targetFraction, thresholdColor, thresholdEntry, valueAt, view,
} from "../../../src/core/modes/value.js";
import { LOG_ZERO_SHARE, UNIT_CLOSE, UNIT_OPEN } from "../../../src/core/util.js";
import { makeState } from "../../helpers/mock-hass.js";

/** A formatted value: the number plus its unit between the unit marks (the unit carries its own separating space). */
const fence = (number, unit) => `${number}${UNIT_OPEN}${unit}${UNIT_CLOSE}`;

const sensor = (extra = {}) => normalizeConfig({ entity: "sensor.t", ...extra });

describe("tiny steps and many decimals", () => {
  const input = (extra = {}) => normalizeConfig({ entity: "input_number.v", ...extra });
  const stateOf = (attributes) => makeState("input_number.v", "0", attributes);

  it("treats a step attribute below the minimum as stepless instead of throwing", () => {
    const stateObj = stateOf({ min: 0, max: 100, step: 1e-101 });
    expect(resolveStep(input(), stateObj)).toBeNull();
    expect(() => valueAt(input(), stateObj, 0.5)).not.toThrow();
    expect(valueAt(input(), stateObj, 0.5)).toBe(50);
    expect(() => stepRelease({ direction: 1, config: input(), stateObj })).not.toThrow();
  });

  it("drops a tiny step option with a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const config = input({ step: 1e-101 });
    expect(config.step).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/step/));
    expect(() => valueAt(config, stateOf({ min: 0, max: 100 }), 0.5)).not.toThrow();
    warn.mockRestore();
  });

  it("keeps steps from the minimum upwards", () => {
    expect(resolveStep(input(), stateOf({ step: 1e-9 }))).toBe(1e-9);
    expect(resolveStep(input(), stateOf({ step: 0 }))).toBeNull();
  });

  it("does not throw for a minimum with more decimals than toFixed accepts", () => {
    const stateObj = stateOf({ min: 1e-101, max: 10, step: 1 });
    expect(() => valueAt(input(), stateObj, 0.5)).not.toThrow();
    expect(valueAt(input(), stateObj, 0.5)).toBe(5);
  });
});

describe("log scale (bar.scale: log)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const share = LOG_ZERO_SHARE;
  const decade = (1 - share) * (Math.log(10) / Math.log(150));
  const logSensor = (extra = {}) => sensor({ mode: "value", bar: { scale: "log", min: 1000, max: 150000, unit: "W", decimals: 0 }, ...extra });
  const fillAt = (value, config = logSensor()) => view(config, makeState("sensor.t", String(value))).fillPos;
  const logInput = (bar = {}) => normalizeConfig({ entity: "input_number.v", mode: "value", bar: { scale: "log", min: 1, max: 100, ...bar } });
  const inputState = (value) => makeState("input_number.v", String(value), {});

  it("spreads the decades evenly over the bar", () => {
    expect(fillAt(1000)).toBeCloseTo(share, 10);
    expect(fillAt(10000)).toBeCloseTo(share + decade, 10);
    expect(fillAt(100000)).toBeCloseTo(share + 2 * decade, 10);
    expect(fillAt(150000)).toBe(1);
    expect(fillAt(10000) - fillAt(1000)).toBeCloseTo(fillAt(100000) - fillAt(10000), 10);
  });

  it("leaves the bar empty at 0, keeps a value below min in the first share and a value above max at the end", () => {
    expect(fillAt(500)).toBeCloseTo(share / 2, 10);
    expect(fillAt(0)).toBe(0);
    expect(fillAt(-20)).toBe(0);
    expect(fillAt(400000)).toBe(1);
  });

  it("shows the value text and the aria percent as usual", () => {
    const v = view(logSensor(), makeState("sensor.t", "10000"));
    expect(v.text).toBe(fence("10000", " W"));
    expect(v.positionText).toBe(String(Math.round((share + decade) * 100)));
  });

  it("measures the value of a bar entity on the log scale", () => {
    expect(measure(logSensor(), makeState("sensor.t", "10000")).frac).toBeCloseTo(share + decade, 10);
  });

  it("turns a drag position back into a value, the inverse of the fill", () => {
    const config = logInput();
    const stateObj = inputState(10);
    const middle = (1 + share) / 2;
    expect(valueAt(config, stateObj, 0)).toBe(1);
    expect(valueAt(config, stateObj, share / 2)).toBe(1);
    expect(valueAt(config, stateObj, middle)).toBe(10);
    expect(valueAt(config, stateObj, 1)).toBe(100);
    expect(view(config, inputState(10)).fillPos).toBeCloseTo(middle, 10);
  });

  it("rounds the value of a drag to the step grid", () => {
    expect(valueAt(logInput({ step: 5 }), inputState(10), (1 + share) / 2)).toBe(11);
  });

  it("puts the target mark on the log scale", () => {
    const config = logSensor();
    const target = makeState("sensor.goal", "100000");
    expect(targetFraction(config, makeState("sensor.t", "5000"), undefined, target)).toBeCloseTo(share + 2 * decade, 10);
  });

  it("moves an arrow key by 1 % of the bar, not of the range", () => {
    const up = stepRelease({ direction: 1, config: logInput(), stateObj: inputState(10) });
    expect(up.pending).toBe(10.5);
    expect(up.action.data).toEqual({ value: 10.5 });
    expect(stepRelease({ direction: -1, config: logInput(), stateObj: inputState(10) }).pending).toBe(9.5);
  });

  it("keeps the linear key step with a step set", () => {
    const up = stepRelease({ direction: 1, config: logInput({ step: 5 }), stateObj: inputState(11) });
    expect(up.pending).toBe(16);
  });

  it("falls back to the linear scale when min is not above 0", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const config = sensor({ mode: "value", bar: { scale: "log", min: 0, max: 100 } });
    expect(config.bar_scale).toBe("linear");
    expect(view(config, makeState("sensor.t", "25")).fillPos).toBe(0.25);
  });

  it("falls back to the linear scale for a range the entity brings that does not start above 0", () => {
    // No `min` / `max` in the config: the entity's 0..100 counts, and the log scale cannot carry a range that starts at 0.
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const config = normalizeConfig({ entity: "input_number.v", mode: "value", bar: { scale: "log" } });
    expect(config.bar_scale).toBe("linear");
    expect(valueAt(config, makeState("input_number.v", "5", { min: 0, max: 100 }), 0.5)).toBe(50);
  });
});

describe("view", () => {
  it("maps the value onto the range", () => {
    const v = view(sensor({ min: 0, max: 200 }), makeState("sensor.t", "50"));
    expect(v.fillPos).toBe(0.25);
    expect(v.pos).toBe(0.25);
    expect(v.positionText).toBe("25");
  });

  it("clamps outside the range", () => {
    expect(view(sensor(), makeState("sensor.t", "250")).fillPos).toBe(1);
    expect(view(sensor(), makeState("sensor.t", "-5")).fillPos).toBe(0);
  });

  it("formats with the preset unit", () => {
    const v = view(sensor({ preset: "thermometer" }), makeState("sensor.t", "21.46"));
    expect(v.text).toBe(fence("21.5", "°C"));
    expect(v.ariaText).toBe("21.5°C");
    expect(v.icon).toBe("mdi:thermometer");
  });

  it("falls back to the entity unit and icon", () => {
    const v = view(sensor({ decimals: 0 }), makeState("sensor.t", "12", { unit_of_measurement: "V", icon: "mdi:sine-wave" }));
    expect(v.text).toBe(fence("12", " V"));
    expect(v.ariaText).toBe("12 V");
    expect(v.icon).toBe("mdi:sine-wave");
  });

  it("marks non-numeric and unavailable values", () => {
    for (const state of ["unavailable", "unknown", "abc", ""]) {
      const v = view(sensor(), makeState("sensor.t", state));
      expect(v.unavailable).toBe(true);
      expect(v.text).toBe("–");
    }
    expect(view(sensor(), undefined).unavailable).toBe(true);
  });

  it("keeps the fill on the value when the handle is pinned", () => {
    const v = view(sensor({ handle_position: "end" }), makeState("sensor.t", "50"));
    expect(v.pos).toBe(1);
    expect(v.fillPos).toBe(0.5);
  });
});

describe("behaviour", () => {
  it("keeps the info actions: a tap opens more-info and sets nothing", () => {
    expect(isDraggable()).toBe(false);
    expect(isDraggable(sensor(), makeState("sensor.t", "5"))).toBe(false);
    expect(defaultActions().tap_action.action).toBe("more-info");
    expect(defaultActions().double_tap_action.action).toBe("none");
  });
});

const num = (extra = {}) => normalizeConfig({ entity: "input_number.v", ...extra });
const numState = (state = "50", attrs = {}) => makeState("input_number.v", state, attrs);

describe("range", () => {
  it("takes min and max from the attributes of input_number and number", () => {
    expect(range(num(), numState("5", { min: 10, max: 20 }))).toEqual({ min: 10, max: 20 });
    const config = normalizeConfig({ entity: "number.v" });
    expect(range(config, makeState("number.v", "5", { min: -5, max: 5 }))).toEqual({ min: -5, max: 5 });
  });

  it("lets explicit config bounds win over the attributes", () => {
    expect(range(num({ min: 5 }), numState("5", { min: 10, max: 20 }))).toEqual({ min: 5, max: 20 });
    expect(range(num({ bar: { max: 80 } }), numState("5", { min: 10, max: 20 }))).toEqual({ min: 10, max: 80 });
  });

  it("falls back to the preset and then to 0..100 without attributes", () => {
    expect(range(num({ preset: "thermometer" }), numState())).toEqual({ min: -10, max: 40 });
    expect(range(num(), numState())).toEqual({ min: 0, max: 100 });
    expect(range(num({ preset: "soc" }), numState("5", { min: 10 }))).toEqual({ min: 10, max: 100 });
  });

  it("keeps the config range for sensors", () => {
    expect(range(sensor(), makeState("sensor.t", "5", { min: 10, max: 20 }))).toEqual({ min: 0, max: 100 });
  });

  it("ignores attributes that are not numbers", () => {
    expect(range(num(), numState("5", { min: "abc", max: null }))).toEqual({ min: 0, max: 100 });
  });

  it("maps the value onto the entity range", () => {
    const v = view(num(), numState("15", { min: 10, max: 20 }));
    expect(v.fillPos).toBe(0.5);
    expect(measure(num(), numState("15", { min: 10, max: 20 })).frac).toBe(0.5);
  });

  it("reports an invalid entity range and shows no fill", () => {
    const v = view(num(), numState("15", { min: 20, max: 10 }));
    expect(v.notice).toBe(NOTICE.INVALID_VALUE_RANGE);
    expect(v.fillPos).toBe(0);
    expect(view(num(), numState("15", { min: 0, max: 10 })).notice).toBeNull();
  });
});

describe("step", () => {
  it("uses the entity attribute", () => {
    expect(resolveStep(num(), numState("5", { step: 5 }))).toBe(5);
  });

  it("lets the option override the attribute", () => {
    expect(resolveStep(num({ step: 2 }), numState("5", { step: 5 }))).toBe(2);
    expect(resolveStep(num({ bar: { step: 0.5 } }), numState("5", { step: 5 }))).toBe(0.5);
  });

  it("is stepless without option and attribute, or with unusable values", () => {
    expect(resolveStep(num(), numState())).toBeNull();
    for (const step of [0, -1, "abc", null]) expect(resolveStep(num(), numState("5", { step }))).toBeNull();
  });
});

describe("valueAt", () => {
  const attrs = { min: 0, max: 100, step: 5 };

  it("rounds to the step", () => {
    expect(valueAt(num(), numState("0", attrs), 0.5)).toBe(50);
    expect(valueAt(num(), numState("0", attrs), 0.53)).toBe(55);
    expect(valueAt(num(), numState("0", attrs), 0.52)).toBe(50);
  });

  it("counts steps from the minimum", () => {
    expect(valueAt(num(), numState("0", { min: 3, max: 23, step: 5 }), 0.3)).toBe(8);
  });

  it("rounds to the decimals of the step without float noise", () => {
    expect(valueAt(num(), numState("0", { min: 0, max: 1, step: 0.1 }), 0.33)).toBe(0.3);
    expect(valueAt(num(), numState("0", { min: 0, max: 1, step: 0.1 }), 0.7)).toBe(0.7);
    expect(valueAt(num(), numState("0", { min: 0, max: 5, step: 0.5 }), 0.37)).toBe(2);
  });

  it("stays on the grid when the maximum is not a multiple of the step", () => {
    const state = numState("0", { min: 0, max: 10, step: 3 });
    expect(valueAt(num(), state, 1)).toBe(9);
    expect(valueAt(num(), state, 0)).toBe(0);
  });

  it("rounds a stepless value to the decimals only", () => {
    expect(valueAt(num({ decimals: 0 }), numState(), 0.333)).toBe(33);
    expect(valueAt(num({ decimals: 1 }), numState(), 0.3333)).toBe(33.3);
  });
});

describe("dragging", () => {
  it("is allowed for input_number and number only", () => {
    expect(isDraggable(num(), numState())).toBe(true);
    expect(isDraggable(normalizeConfig({ entity: "number.v" }), makeState("number.v", "5"))).toBe(true);
    expect(isDraggable(sensor(), makeState("sensor.t", "5"))).toBe(false);
    expect(isDraggable(normalizeConfig({ entity: "sensor.t", mode: "value", drag: true }), makeState("sensor.t", "5"))).toBe(false);
    expect(isDraggable(normalizeConfig({ entity: "counter.c", mode: "value" }), makeState("counter.c", "5"))).toBe(false);
  });

  it("respects drag: false, availability, handle position, range and a separate bar entity", () => {
    expect(isDraggable(num({ drag: false }), numState())).toBe(false);
    expect(isDraggable(num(), numState("unavailable"))).toBe(false);
    expect(isDraggable(num(), numState("unknown"))).toBe(false);
    expect(isDraggable(num(), undefined)).toBe(false);
    expect(isDraggable(num({ handle_position: "end" }), numState())).toBe(false);
    expect(isDraggable(num(), numState("5", { min: 20, max: 10 }))).toBe(false);
    expect(isDraggable(num({ bar: { entity: "sensor.other" } }), numState())).toBe(false);
  });
});

describe("onRelease", () => {
  const attrs = { min: 0, max: 100, step: 5 };

  it("calls input_number.set_value with the snapped value", () => {
    const result = onRelease({ frac: 0.5, config: num(), stateObj: numState("20", attrs) });
    expect(result).toEqual({
      action: {
        action: "perform-action",
        perform_action: "input_number.set_value",
        target: { entity_id: "input_number.v" },
        data: { value: 50 },
      },
      pending: 50,
    });
  });

  it("calls number.set_value for number entities", () => {
    const result = onRelease({
      frac: 1,
      config: normalizeConfig({ entity: "number.v" }),
      stateObj: makeState("number.v", "20", attrs),
    });
    expect(result.action.perform_action).toBe("number.set_value");
    expect(result.action.target).toEqual({ entity_id: "number.v" });
    expect(result.action.data).toEqual({ value: 100 });
  });

  it("leaves a value off the grid alone when the drag ends where it started", () => {
    const off = numState("52", attrs);
    expect(onRelease({ frac: 0.5, startPos: 0.52, config: num(), stateObj: off })).toBeNull();
    expect(onRelease({ frac: 0.52, startPos: 0.52, config: num(), stateObj: off })).toBeNull();
    expect(onRelease({ frac: 0.7, startPos: 0.52, config: num(), stateObj: off }).pending).toBe(70);
  });

  it("rounds a fractional step with a negative minimum without float noise", () => {
    const stateObj = numState("0", { min: -1, max: 1, step: 0.1 });
    expect(valueAt(num(), stateObj, 0.65)).toBe(0.3);
    expect(valueAt(num(), stateObj, 0.35)).toBe(-0.3);
  });

  it("copes with a step larger than the range and with an exponent step", () => {
    expect(valueAt(num(), numState("0", { min: 0, max: 10, step: 50 }), 1)).toBe(0);
    const tiny = numState("0", { min: 0, max: 0.000001, step: 1e-7 });
    expect(valueAt(num({ decimals: 7 }), tiny, 0.5)).toBe(5e-7);
  });

  it("clamps to the range", () => {
    expect(onRelease({ frac: 1, config: num(), stateObj: numState("20", attrs) }).pending).toBe(100);
    expect(onRelease({ frac: 0, config: num(), stateObj: numState("20", attrs) }).pending).toBe(0);
  });

  it("sends nothing when the value is unchanged", () => {
    expect(onRelease({ frac: 0.5, config: num(), stateObj: numState("50", attrs) })).toBeNull();
    expect(onRelease({ frac: 0.51, config: num(), stateObj: numState("50", attrs) })).toBeNull();
  });

  it("compares with the pending value first", () => {
    expect(onRelease({ frac: 0.5, config: num(), stateObj: numState("20", attrs), pending: 50 })).toBeNull();
    expect(onRelease({ frac: 0.2, config: num(), stateObj: numState("20", attrs), pending: 50 }).pending).toBe(20);
  });

  it("sends nothing when the entity cannot be dragged", () => {
    expect(onRelease({ frac: 0.5, config: num({ drag: false }), stateObj: numState("20", attrs) })).toBeNull();
    expect(onRelease({ frac: 0.5, config: sensor(), stateObj: makeState("sensor.t", "20") })).toBeNull();
    expect(onRelease({ frac: 0.5, config: num(), stateObj: numState("unavailable", attrs) })).toBeNull();
  });
});

describe("stepRelease", () => {
  const attrs = { min: 0, max: 100, step: 5 };

  it("moves one step up and down", () => {
    expect(stepRelease({ direction: 1, config: num(), stateObj: numState("50", attrs) }).pending).toBe(55);
    expect(stepRelease({ direction: -1, config: num(), stateObj: numState("50", attrs) }).pending).toBe(45);
    expect(stepRelease({ direction: 1, config: num(), stateObj: numState("50", attrs) }).action.data).toEqual({ value: 55 });
  });

  it("moves 1 % of the range without a step, at least one decimal unit", () => {
    expect(stepRelease({ direction: 1, config: num(), stateObj: numState("50", { min: 0, max: 100 }) }).pending).toBe(51);
    expect(stepRelease({ direction: -1, config: num(), stateObj: numState("500", { min: 0, max: 1000 }) }).pending).toBe(490);
    expect(stepRelease({ direction: 1, config: num({ decimals: 0 }), stateObj: numState("5", { min: 0, max: 10 }) }).pending).toBe(6);
  });

  it("stops at the bounds", () => {
    expect(stepRelease({ direction: 1, config: num(), stateObj: numState("100", attrs) })).toBeNull();
    expect(stepRelease({ direction: -1, config: num(), stateObj: numState("0", attrs) })).toBeNull();
  });

  it("continues from the pending value", () => {
    expect(stepRelease({ direction: 1, config: num(), stateObj: numState("50", attrs), pending: 55 }).pending).toBe(60);
  });

  it("does nothing when the entity cannot be dragged", () => {
    expect(stepRelease({ direction: 1, config: num({ drag: false }), stateObj: numState("50", attrs) })).toBeNull();
    expect(stepRelease({ direction: 1, config: sensor(), stateObj: makeState("sensor.t", "50") })).toBeNull();
  });
});

describe("live value", () => {
  const attrs = { min: 0, max: 100, step: 5 };

  it("shows the pending value instead of the state", () => {
    const v = view(num({ decimals: 0 }), numState("20", attrs), 50);
    expect(v.text).toBe("50");
    expect(v.fillPos).toBe(0.5);
  });

  it("shows the value under the finger while dragging", () => {
    const v = view(num({ decimals: 0 }), numState("20", attrs), undefined, { dragPos: 0.53 });
    expect(v.text).toBe("55");
  });

  it("ignores the drag position when the entity cannot be dragged", () => {
    expect(view(sensor({ decimals: 0 }), makeState("sensor.t", "20"), undefined, { dragPos: 0.9 }).text).toBe("20");
  });
});

describe("bar attribute", () => {
  const climate = (state = "heat", attributes = {}) => makeState("climate.room", state, attributes);
  const cfg = (bar = {}) => normalizeConfig({ entity: "climate.room", bar: { attribute: "current_temperature", ...bar } });

  it("measures the attribute instead of the state", () => {
    const m = measure(cfg({ min: 10, max: 30 }), climate("heat", { current_temperature: 20 }), undefined, "current_temperature");
    expect(m).toMatchObject({ valid: true, frac: 0.5, value: 20 });
  });

  it("accepts a decimal text", () => {
    const m = measure(cfg({ min: 0, max: 100 }), climate("heat", { current_temperature: "21.5" }), undefined, "current_temperature");
    expect(m.value).toBe(21.5);
  });

  it("is invalid when the attribute is missing, empty or not a number", () => {
    for (const attributes of [{}, { current_temperature: null }, { current_temperature: "" }, { current_temperature: "warm" }, { current_temperature: [] }]) {
      expect(measure(cfg(), climate("heat", attributes), undefined, "current_temperature")).toMatchObject({ valid: false, frac: 0, text: "–" });
    }
  });

  it("is invalid while the entity is unavailable", () => {
    const m = measure(cfg(), climate("unavailable", { current_temperature: 20 }), undefined, "current_temperature");
    expect(m.valid).toBe(false);
  });

  it("still reads the state without an attribute", () => {
    expect(measure(sensor(), makeState("sensor.t", "42")).value).toBe(42);
  });

  it("takes the range from the config, then min_temp / max_temp, then min / max, then 0..100", () => {
    const attrs = { min_temp: 7, max_temp: 35, min: 1, max: 2 };
    expect(range(cfg(), climate("heat", attrs), "current_temperature")).toEqual({ min: 7, max: 35 });
    expect(range(cfg({ min: 12 }), climate("heat", attrs), "current_temperature")).toEqual({ min: 12, max: 35 });
    expect(range(cfg(), climate("heat", { min: 1, max: 2 }), "current_temperature")).toEqual({ min: 1, max: 2 });
    expect(range(cfg(), climate("heat", {}), "current_temperature")).toEqual({ min: 0, max: 100 });
    expect(range(cfg({ min: 12, max: 20 }), climate("heat", attrs), "current_temperature")).toEqual({ min: 12, max: 20 });
  });

  it("ignores min_temp / max_temp without an attribute", () => {
    expect(range(sensor(), makeState("sensor.t", "5", { min_temp: 1, max_temp: 9 }))).toEqual({ min: 0, max: 100 });
  });

  it("uses bar.unit before the unit of the entity", () => {
    const state = makeState("sensor.t", "0", { level: 50, unit_of_measurement: "W" });
    const m = measure(normalizeConfig({ entity: "sensor.t", bar: { attribute: "level", decimals: 0 } }), state, undefined, "level");
    expect(m.text).toBe(fence("50", " W"));
    const own = measure(normalizeConfig({ entity: "sensor.t", bar: { attribute: "level", unit: "%", decimals: 0 } }), state, undefined, "level");
    expect(own.text).toBe(fence("50", "%"));
  });

  it("is never draggable", () => {
    const config = normalizeConfig({ entity: "number.v", bar: { attribute: "level" } });
    expect(isDraggable(config, makeState("number.v", "5", { min: 0, max: 10 }))).toBe(false);
  });
});

describe("settable attributes", () => {
  const light = (extra = {}) => normalizeConfig({ entity: "light.lamp", mode: "value", bar: { attribute: "brightness" }, ...extra });
  const player = (extra = {}) => normalizeConfig({ entity: "media_player.tv", mode: "value", bar: { attribute: "volume_level" }, ...extra });
  const lamp = (state = "on", attributes = {}) => makeState("light.lamp", state, { supported_color_modes: ["brightness"], ...attributes });
  const tv = (state = "playing", attributes = {}) => makeState("media_player.tv", state, { supported_features: 4, ...attributes });

  describe("light brightness", () => {
    it("shows 0..255 as whole percent", () => {
      expect(view(light(), lamp("on", { brightness: 255 })).text).toBe(fence("100", "%"));
      expect(view(light(), lamp("on", { brightness: 153 })).text).toBe(fence("60", "%"));
      expect(view(light(), lamp("on", { brightness: 153 })).ariaText).toBe("60%");
      expect(view(light(), lamp("on", { brightness: 153 })).fillPos).toBeCloseTo(0.6);
      expect(view(light(), lamp("on", { brightness: 153 })).pos).toBeCloseTo(0.6);
    });

    it("never shows 0 % for a light that is on", () => {
      expect(view(light(), lamp("on", { brightness: 1 })).text).toBe(fence("1", "%"));
    });

    it("shows an empty bar for a light that is off (brightness null or missing)", () => {
      for (const attributes of [{ brightness: null }, {}]) {
        const v = view(light(), lamp("off", attributes));
        expect(v).toMatchObject({ text: fence("0", "%"), fillPos: 0, unavailable: false });
      }
    });

    it("is unusable while unavailable or unknown", () => {
      for (const state of ["unavailable", "unknown"]) expect(view(light(), lamp(state, { brightness: 100 })).unavailable).toBe(true);
      expect(view(light(), undefined).unavailable).toBe(true);
    });

    it("shows a dash without blocking the card when an active light reports no brightness", () => {
      const onoff = lamp("on", { brightness: null, supported_color_modes: ["onoff"] });
      expect(view(light(), onoff)).toMatchObject({ text: "–", fillPos: 0, unavailable: false });
      expect(view(light(), lamp("on", { brightness: null }))).toMatchObject({ text: "–", unavailable: false });
    });

    it("cannot be dragged without a readable brightness unless the light is off", () => {
      expect(isDraggable(light(), lamp("on", { brightness: null }))).toBe(false);
      expect(isDraggable(light(), lamp("off", { brightness: null }))).toBe(true);
    });

    it("keeps a pending brightness until the light reports it", () => {
      expect(keepsPending(light(), lamp("on", { brightness: 255 }), 50)).toBe(true);
      expect(keepsPending(light(), lamp("on", { brightness: null }), 50)).toBe(true);
      expect(keepsPending(light(), lamp("on", { brightness: 128 }), 50)).toBe(false);
      expect(keepsPending(light(), lamp("off", { brightness: null }), 0)).toBe(false);
      expect(keepsPending(light(), lamp("on", { brightness: 255 }), undefined)).toBe(false);
    });

    it("counts a value next to the held one as reached once the entity moved from its origin", () => {
      const origin = lamp("on", { brightness: 128 }); // 50 %
      expect(keepsPending(light(), lamp("on", { brightness: 130 }), 51, origin)).toBe(false); // 51 % reported
      expect(keepsPending(light(), lamp("on", { brightness: 125 }), 49, origin)).toBe(false); // 49 %
      expect(keepsPending(light(), lamp("on", { brightness: 140 }), 51, origin)).toBe(true); // 55 %: too far
      // 50 % reported for 51 asked, origin 49 %: still short of the target, so the value is held until the timeout
      expect(keepsPending(light(), lamp("on", { brightness: 128 }), 51, lamp("on", { brightness: 125 }))).toBe(true);
    });

    it("keeps the target while a report lies between the origin and the target", () => {
      const origin = lamp("on", { brightness: 128 }); // 50 %
      expect(keepsPending(light(), lamp("on", { brightness: 151 }), 60, origin)).toBe(true); // 59 %: next to 60, but on the way
      expect(keepsPending(light(), lamp("on", { brightness: 153 }), 60, origin)).toBe(false); // 60 %: exact
      expect(keepsPending(light(), lamp("on", { brightness: 155 }), 60, origin)).toBe(false); // 61 %: beyond, within the tolerance
    });

    it("keeps the target of a move downwards while a report lies between", () => {
      const origin = lamp("on", { brightness: 153 }); // 60 %
      expect(keepsPending(light(), lamp("on", { brightness: 130 }), 50, origin)).toBe(true); // 51 %: on the way
      expect(keepsPending(light(), lamp("on", { brightness: 128 }), 50, origin)).toBe(false); // 50 %: exact
    });

    it("treats a target equal to the origin as reached when the entity reports the value", () => {
      const origin = lamp("on", { brightness: 128 }); // 50 %
      expect(keepsPending(light(), lamp("on", { brightness: 128 }), 50, origin)).toBe(false);
      expect(keepsPending(light(), lamp("on", { brightness: 130 }), 50, origin)).toBe(false); // 51 %: within the tolerance
    });

    it("holds the target when the origin differs from the base (50 -> 51, report 40, then 50)", () => {
      const origin = lamp("on", { brightness: 128 }); // 50 %
      expect(keepsPending(light(), lamp("on", { brightness: 102 }), 51, origin)).toBe(true); // 40 %
      expect(keepsPending(light(), lamp("on", { brightness: 128 }), 51, origin)).toBe(true); // 50 %: the old value
    });

    it("falls back to the tolerance alone without an origin", () => {
      expect(keepsPending(light(), lamp("on", { brightness: 130 }), 51)).toBe(false);
      expect(keepsPending(light(), lamp("on", { brightness: 140 }), 51)).toBe(true);
    });

    it("keeps a one percent arrow key step until the entity left its origin", () => {
      const origin = lamp("on", { brightness: 128 }); // 50 %
      // An unrelated update that still reports the old value is within the tolerance of 51, but has not moved.
      expect(keepsPending(light(), lamp("on", { brightness: 128, friendly_name: "x" }), 51, origin)).toBe(true);
      expect(keepsPending(light(), lamp("on", { brightness: 130 }), 51, origin)).toBe(false);
    });

    it("keeps an intermediate value that is far from the held one (Zigbee transition)", () => {
      const origin = lamp("on", { brightness: 255 });
      expect(keepsPending(light(), lamp("on", { brightness: 200 }), 20, origin)).toBe(true);
    });

    it("calls light.turn_off instead of turn_on with brightness_pct 0 at zero percent", () => {
      const result = onRelease({ frac: 0, startPos: 0.6, config: light(), stateObj: lamp("on", { brightness: 153 }) });
      expect(result).toEqual({
        action: { action: "perform-action", perform_action: "light.turn_off", target: { entity_id: "light.lamp" }, data: {} },
        pending: 0,
      });
      expect(stepRelease({ direction: -1, config: light(), stateObj: lamp("on", { brightness: 3 }) }).action.perform_action).toBe("light.turn_off");
    });

    it("keeps light.turn_on with brightness_pct above zero", () => {
      expect(onRelease({ frac: 0.01, startPos: 0.6, config: light(), stateObj: lamp("on", { brightness: 153 }) }).action.perform_action).toBe("light.turn_on");
    });

    it("keeps the running timer when a pending value stays", () => {
      expect(keptPendingTimeoutMs(light())).toBeNull();
      expect(keptPendingTimeoutMs(sensor())).toBeUndefined();
    });

    it("uses the bulb icon unless the config or the entity sets one", () => {
      expect(view(light(), lamp("on", { brightness: 10 })).icon).toBe("mdi:lightbulb");
      expect(view(light({ icon: "mdi:ceiling-light" }), lamp("on", { brightness: 10 })).icon).toBe("mdi:ceiling-light");
      expect(view(light(), lamp("on", { brightness: 10, icon: "mdi:lamp" })).icon).toBe("mdi:lamp");
    });

    it("sets brightness_pct with light.turn_on on release", () => {
      const result = onRelease({ frac: 0.3, startPos: 0.6, config: light(), stateObj: lamp("on", { brightness: 153 }) });
      expect(result).toEqual({
        action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.lamp" }, data: { brightness_pct: 30 } },
        pending: 30,
      });
    });

    it("switches an off light on with a drag", () => {
      const stateObj = lamp("off", { brightness: null });
      expect(isDraggable(light(), stateObj)).toBe(true);
      expect(onRelease({ frac: 0.5, startPos: 0, config: light(), stateObj }).action.data).toEqual({ brightness_pct: 50 });
    });

    it("does nothing when the drag ends on the shown value", () => {
      expect(onRelease({ frac: 0.6, config: light(), stateObj: lamp("on", { brightness: 153 }) })).toBeNull();
      expect(onRelease({ frac: 0, config: light(), stateObj: lamp("off", { brightness: null }) })).toBeNull();
    });

    it("keeps the percent stable on the way brightness -> percent -> brightness_pct", () => {
      // Home Assistant stores round(255 * pct / 100); reading that back must give the same percent.
      for (let percent = 1; percent <= 100; percent += 1) {
        const brightness = Math.round((255 * percent) / 100);
        expect(view(light(), lamp("on", { brightness })).text, `${percent}`).toBe(fence(`${percent}`, "%"));
      }
    });

    it("moves one percent with the arrow keys, also from off", () => {
      expect(stepRelease({ direction: 1, config: light(), stateObj: lamp("on", { brightness: 153 }) }).action.data).toEqual({ brightness_pct: 61 });
      expect(stepRelease({ direction: -1, config: light(), stateObj: lamp("on", { brightness: 153 }) }).pending).toBe(59);
      expect(stepRelease({ direction: 1, config: light(), stateObj: lamp("off", { brightness: null }) }).pending).toBe(1);
      expect(stepRelease({ direction: -1, config: light(), stateObj: lamp("off", { brightness: null }) })).toBeNull();
      expect(stepRelease({ direction: 1, config: light(), stateObj: lamp("on", { brightness: 255 }) })).toBeNull();
    });

    it("steps from the optimistic value while a command is pending", () => {
      expect(stepRelease({ direction: 1, config: light(), stateObj: lamp("on", { brightness: 153 }), pending: 80 }).pending).toBe(81);
    });

    it("shows the pending value and the value under the finger", () => {
      expect(view(light(), lamp("on", { brightness: 153 }), 20).text).toBe(fence("20", "%"));
      expect(view(light(), lamp("on", { brightness: 153 }), undefined, { dragPos: 0.42 }).text).toBe(fence("42", "%"));
    });

    it("cannot be dragged without a dimming color mode", () => {
      expect(isDraggable(light(), lamp("on", { brightness: null, supported_color_modes: ["onoff"] }))).toBe(false);
      expect(isDraggable(light(), makeState("light.lamp", "on", {}))).toBe(false);
      expect(onRelease({ frac: 0.2, config: light(), stateObj: lamp("on", { supported_color_modes: ["onoff"] }) })).toBeNull();
    });

    it("cannot be dragged while unavailable, without drag, or with a pinned handle", () => {
      expect(isDraggable(light(), lamp("unavailable"))).toBe(false);
      expect(isDraggable(light({ drag: false }), lamp("on", { brightness: 10 }))).toBe(false);
      expect(isDraggable(light({ handle_position: "end" }), lamp("on", { brightness: 10 }))).toBe(false);
    });

    it("waits as long as a cover for the answer", () => {
      expect(pendingTimeoutMs(light())).toBe(SLOW_PENDING_TIMEOUT_MS);
      expect(SLOW_PENDING_TIMEOUT_MS).toBe(COVER_PENDING_TIMEOUT_MS);
    });
  });

  describe("media player volume", () => {
    it("shows 0..1 as whole percent", () => {
      expect(view(player(), tv("playing", { volume_level: 0.6 })).text).toBe(fence("60", "%"));
      expect(view(player(), tv("playing", { volume_level: 0.6 })).fillPos).toBeCloseTo(0.6);
      expect(view(player(), tv("paused", { volume_level: 0 })).text).toBe(fence("0", "%"));
    });

    it("shows an empty bar for a player that is off", () => {
      expect(view(player(), tv("off"))).toMatchObject({ text: fence("0", "%"), fillPos: 0, unavailable: false });
    });

    it("is unusable while unavailable", () => {
      expect(view(player(), tv("unavailable", { volume_level: 0.5 })).unavailable).toBe(true);
      expect(view(player(), tv("idle", { volume_level: 0.4 })).unavailable).toBe(false);
      expect(view(player(), tv("standby", { volume_level: 0.4 })).unavailable).toBe(false);
    });

    it("shows a dash without blocking the card when an active player reports no volume, and cannot be dragged", () => {
      expect(view(player(), tv("playing"))).toMatchObject({ text: "–", fillPos: 0, unavailable: false });
      expect(isDraggable(player(), tv("idle"))).toBe(false);
      expect(isDraggable(player(), tv("idle", { volume_level: 0.4 }))).toBe(true);
    });

    it("sets volume_level with media_player.volume_set on release", () => {
      const result = onRelease({ frac: 0.35, startPos: 0.6, config: player(), stateObj: tv("playing", { volume_level: 0.6 }) });
      expect(result).toEqual({
        action: {
          action: "perform-action", perform_action: "media_player.volume_set", target: { entity_id: "media_player.tv" }, data: { volume_level: 0.35 },
        },
        pending: 35,
      });
    });

    it("moves one percent with the arrow keys", () => {
      expect(stepRelease({ direction: 1, config: player(), stateObj: tv("playing", { volume_level: 0.6 }) }).action.data).toEqual({ volume_level: 0.61 });
    });

    it("cannot be dragged while the player is off", () => {
      expect(isDraggable(player(), tv("off"))).toBe(false);
      expect(onRelease({ frac: 0.5, config: player(), stateObj: tv("off") })).toBeNull();
      expect(stepRelease({ direction: 1, config: player(), stateObj: tv("off") })).toBeNull();
    });

    it("cannot be dragged without the volume_set feature", () => {
      expect(isDraggable(player(), tv("playing", { volume_level: 0.5, supported_features: 1 }))).toBe(false);
      expect(isDraggable(player(), tv("playing", { volume_level: 0.5, supported_features: 4 | 1 }))).toBe(true);
      expect(isDraggable(player(), makeState("media_player.tv", "playing", { volume_level: 0.5 }))).toBe(false);
    });

    it("waits as long as a cover for the answer", () => {
      expect(pendingTimeoutMs(player())).toBe(SLOW_PENDING_TIMEOUT_MS);
    });

    it("counts the coarse step next to the held value as reached (step 0.05: 53 -> 55)", () => {
      const origin = tv("playing", { volume_level: 0.5 });
      expect(keepsPending(player(), tv("playing", { volume_level: 0.55 }), 53, origin)).toBe(false);
      expect(keepsPending(player(), tv("playing", { volume_level: 0.5 }), 53, origin)).toBe(true);
      expect(keepsPending(player(), tv("playing", { volume_level: 0.7 }), 53, origin)).toBe(true);
    });

    it("keeps the target while a report lies between the origin and the target (60 asked from 50)", () => {
      const origin = tv("playing", { volume_level: 0.5 });
      expect(keepsPending(player(), tv("playing", { volume_level: 0.55 }), 60, origin)).toBe(true); // within 5, but on the way
      expect(keepsPending(player(), tv("playing", { volume_level: 0.6 }), 60, origin)).toBe(false);
      expect(keepsPending(player(), tv("playing", { volume_level: 0.62 }), 60, origin)).toBe(false); // overshoot
    });

    it("never calls turn_off at zero percent", () => {
      const result = onRelease({ frac: 0, startPos: 0.6, config: player(), stateObj: tv("playing", { volume_level: 0.6 }) });
      expect(result.action).toMatchObject({ perform_action: "media_player.volume_set", data: { volume_level: 0 } });
    });
  });

  describe("actions", () => {
    it("toggles on tap and opens more-info on hold", () => {
      expect(defaultActions(light(), lamp())).toEqual({
        tap_action: { action: "perform-action", perform_action: "light.toggle", target: { entity_id: "light.lamp" } },
        double_tap_action: { action: "none" },
        hold_action: { action: "more-info" },
      });
      expect(defaultActions(player(), tv("playing", { supported_features: 4 | 128 | 256 })).tap_action).toEqual({
        action: "perform-action", perform_action: "media_player.toggle", target: { entity_id: "media_player.tv" },
      });
    });

    it("lets a player without power control play and pause, else opens more-info", () => {
      const playPause = { action: "perform-action", perform_action: "media_player.media_play_pause", target: { entity_id: "media_player.tv" } };
      expect(defaultActions(player(), tv("playing", { supported_features: 4 | 1 })).tap_action).toEqual(playPause);
      expect(defaultActions(player(), tv("playing", { supported_features: 4 | 16384 })).tap_action).toEqual(playPause);
      expect(defaultActions(player(), tv("playing", { supported_features: 4 | 128 | 1 })).tap_action).toEqual(playPause);
      expect(defaultActions(player(), tv("playing", { supported_features: 4 | 128 })).tap_action).toEqual({ action: "more-info" });
      expect(defaultActions(player(), tv("playing", { supported_features: 4 })).tap_action).toEqual({ action: "more-info" });
    });

    it("switches an off player on with a tap when it can turn on but not off", () => {
      const turnOn = { action: "perform-action", perform_action: "media_player.turn_on", target: { entity_id: "media_player.tv" } };
      expect(defaultActions(player(), tv("off", { supported_features: 4 | 128 })).tap_action).toEqual(turnOn);
      // Only while off: a running player without turn off still opens more-info; unavailable never turns on.
      expect(defaultActions(player(), tv("unavailable", { supported_features: 4 | 128 })).tap_action).toEqual({ action: "more-info" });
      // Play / pause wins over turn on only while the player is on; an off player with both bits turns on.
      expect(defaultActions(player(), tv("off", { supported_features: 4 | 128 | 1 })).tap_action).toEqual(turnOn);
      // Turn on and turn off: toggle, also while off.
      expect(defaultActions(player(), tv("off", { supported_features: 4 | 128 | 256 })).tap_action.perform_action).toBe("media_player.toggle");
    });
  });

  describe("no change for other cards", () => {
    it("keeps a light in the state mode, also with bar.attribute", () => {
      const config = normalizeConfig({ entity: "light.lamp", bar: { attribute: "brightness" } });
      expect(config).toMatchObject({ mode: "state", settable_attribute: null, bar_entity: "light.lamp", bar_attribute: "brightness" });
      expect(pendingTimeoutMs(config)).toBeUndefined();
    });

    it("keeps a value card on an unknown attribute read-only and its default actions", () => {
      const config = normalizeConfig({ entity: "light.lamp", mode: "value", bar: { attribute: "color_temp" } });
      expect(config).toMatchObject({ settable_attribute: null, drag: false });
      expect(pendingTimeoutMs(config)).toBeUndefined();
      expect(defaultActions(config, lamp()).tap_action).toEqual({ action: "more-info" });
    });

    it("does not set an attribute of a separate bar.entity", () => {
      const config = normalizeConfig({ entity: "switch.x", mode: "value", bar: { entity: "light.lamp", attribute: "brightness" } });
      expect(config.settable_attribute).toBeNull();
      expect(isDraggable(config, makeState("switch.x", "on"))).toBe(false);
    });
  });
});

describe("thresholds", () => {
  const stops = [{ from: 0, color: "green" }, { from: 2000, color: "yellow" }, { from: 4000, color: "red" }];
  const power = (extra = {}) => sensor({ mode: "value", min: 0, max: 12000, thresholds: stops, ...extra });
  const colorAt = (state, extra) => view(power(extra), makeState("sensor.t", String(state))).color;

  it("picks the entry whose range holds the value", () => {
    expect(colorAt(500)).toBe("green");
    expect(colorAt(2500)).toBe("yellow");
    expect(colorAt(9000)).toBe("red");
  });

  it("starts an entry at its from (inclusive) and ends it before the next one", () => {
    expect(colorAt(1999.9)).toBe("green");
    expect(colorAt(2000)).toBe("yellow");
    expect(colorAt(4000)).toBe("red");
  });

  it("takes the last color above the range and no color below the first from", () => {
    expect(colorAt(50000)).toBe("red");
    expect(colorAt(-5)).toBeNull();
  });

  it("colors from the bottom when the first entry has no from", () => {
    const color = view(power({ thresholds: [{ color: "blue" }, { from: 10, color: "red" }] }), makeState("sensor.t", "-300")).color;
    expect(color).toBe("blue");
  });

  it("has no color for an unreadable or unavailable value, and without thresholds", () => {
    expect(colorAt("unavailable")).toBeNull();
    expect(colorAt("abc")).toBeNull();
    expect(view(power({ thresholds: undefined }), makeState("sensor.t", "500")).color).toBeNull();
  });

  it("follows the dragged value", () => {
    const config = normalizeConfig({ entity: "input_number.v", min: 0, max: 100, thresholds: [{ from: 0, color: "green" }, { from: 50, color: "red" }] });
    const stateObj = makeState("input_number.v", "10", { min: 0, max: 100 });
    expect(view(config, stateObj).color).toBe("green");
    expect(view(config, stateObj, undefined, { dragPos: 0.8 }).color).toBe("red");
  });

  it("view carries the text color of the entry that holds the value", () => {
    const config = normalizeConfig({ entity: "input_number.v", min: 0, max: 100, thresholds: [{ from: 0, color: "green", text_color: "darkgreen" }, { from: 50, color: "red" }] });
    expect(view(config, makeState("input_number.v", "10", { min: 0, max: 100 })).textColor).toBe("darkgreen");
    expect(view(config, makeState("input_number.v", "70", { min: 0, max: 100 })).textColor).toBe("darkgreen");
    expect(view(config, makeState("input_number.v", "unavailable", { min: 0, max: 100 })).textColor).toBeNull();
  });

  it("thresholdEntry gives the colors that hold at the value", () => {
    expect(thresholdEntry(null, 5)).toBeNull();
    expect(thresholdEntry(stops, -1)).toBeNull();
    expect(thresholdEntry(stops, 0)).toEqual({ color: "green", textColor: null });
    expect(thresholdEntry(stops, 4000)).toEqual({ color: "red", textColor: null });
    expect(thresholdEntry(stops, Number.NaN)).toBeNull();
  });

  it("carries each color field on from the step before when an entry leaves it out", () => {
    const mixed = [
      { from: 0, color: "green", textColor: "white" },
      { from: 20, color: null, textColor: "red" },
      { from: 50, color: "blue", textColor: null },
    ];
    expect(thresholdEntry(mixed, 10)).toEqual({ color: "green", textColor: "white" });
    expect(thresholdEntry(mixed, 30)).toEqual({ color: "green", textColor: "red" });
    expect(thresholdEntry(mixed, 60)).toEqual({ color: "blue", textColor: "red" });
    expect(thresholdColor(mixed, 30)).toBe("green");
  });

  it("thresholdColor reads a plain list", () => {
    expect(thresholdColor(null, 5)).toBeNull();
    expect(thresholdColor([], 5)).toBeNull();
    expect(thresholdColor(stops, Number.NaN)).toBeNull();
    expect(thresholdColor(stops, 3000)).toBe("yellow");
  });
});
