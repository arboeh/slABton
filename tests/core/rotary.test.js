import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeConfig } from "../../src/core/config.js";
import { GRID, GRID_MAX_COLUMNS, MODE } from "../../src/core/constants.js";
import {
  DIRECT_MIN_HANDLE_PX, dialHit, directCenterRadius,
  MAX_OPTIONS, dialAngle, gridOptionsForWidth, ignoredOptions, optionIcon, optionLabel, optionsOf, rotaryHeight, rotaryWidth, stepOption,
} from "../../src/core/rotary.js";

afterEach(() => vi.restoreAllMocks());

const warnSpy = () => vi.spyOn(console, "warn").mockImplementation(() => {});
const base = { type: "custom:slabton-card", mode: "rotary", entity: "input_select.scene" };

describe("rotaryshift config", () => {
  it("takes the rotary mode and reads the entity", () => {
    const config = normalizeConfig(base);
    expect(config.mode).toBe(MODE.ROTARY);
    expect(config.entity).toBe("input_select.scene");
  });

  it("says once that levels, start_level, level_arm_length and the level dots belong to the rotiferashift", () => {
    const warn = warnSpy();
    normalizeConfig({ ...base, levels: [], start_level: 1, level_arm_length: 50, level_dots: "hide", level_dots_side: "end" });
    const text = warn.mock.calls.map((call) => call[0]).join("\n");
    expect(text).toMatch(/levels has no effect in mode "rotary"/);
    expect(text).toMatch(/start_level has no effect in mode "rotary"/);
    expect(text).toMatch(/level_arm_length has no effect in mode "rotary"/);
    expect(text).toMatch(/level_dots has no effect in mode "rotary"/);
    expect(text).toMatch(/level_dots_side has no effect in mode "rotary"/);
  });

  it("needs an entity of the domain select or input_select", () => {
    expect(() => normalizeConfig({ ...base, entity: undefined })).toThrow(/entity/);
    expect(() => normalizeConfig({ ...base, entity: "light.lamp" })).toThrow(/select/);
    expect(normalizeConfig({ ...base, entity: "select.fan_mode" }).entity).toBe("select.fan_mode");
  });

  it("starts horizontal, wrapping, showing the text", () => {
    const config = normalizeConfig(base);
    expect(config.orientation).toBe("horizontal");
    expect(config.rotary).toEqual({ direction: "right", wrap: true, show: "text", sign: "led", dial_font_size: null, arm_font_size: null, sign_color: null, direct_select: true, labels: {}, icons: {} });
  });

  it("reads orientation and the rotaryshift block", () => {
    const config = normalizeConfig({
      ...base, orientation: "vertical", rotaryshift: { direction: "left", wrap: false, show: "icon", sign: "arrow", dial_font_size: null, arm_font_size: null, sign_color: null, direct_select: true, labels: { Eco: "Sparen" }, icons: { Eco: "mdi:leaf" } },
    });
    expect(config.orientation).toBe("vertical");
    expect(config.rotary).toEqual({ direction: "left", wrap: false, show: "icon", sign: "arrow", dial_font_size: null, arm_font_size: null, sign_color: null, direct_select: true, labels: { Eco: "Sparen" }, icons: { Eco: "mdi:leaf" } });
  });

  it("throws on an unknown orientation or show, and warns on the rest", () => {
    const warn = warnSpy();
    expect(() => normalizeConfig({ ...base, orientation: "diagonal" })).toThrow(/orientation/);
    expect(() => normalizeConfig({ ...base, rotaryshift: { show: "wheel" } })).toThrow(/show/);
    expect(() => normalizeConfig({ ...base, rotaryshift: { direction: "up" } })).toThrow(/direction/);
    expect(() => normalizeConfig({ ...base, rotaryshift: { sign: "star" } })).toThrow(/sign/);
    const config = normalizeConfig({ ...base, rotaryshift: { wrap: "yes", icons: ["mdi:leaf"] } });
    expect(config.rotary.wrap).toBe(true);
    expect(config.rotary.icons).toEqual({});
    expect(warn).toHaveBeenCalled();
  });

  it("drops the options of the old wheel as unknown", () => {
    const warn = warnSpy();
    normalizeConfig({ ...base, rotaryshift: { value_side: "start", max_labels: 3, knob: "icon" } });
    expect(warn.mock.calls.map((call) => call[0]).join("\n")).toMatch(/rotaryshift\.value_side[\s\S]*max_labels[\s\S]*knob/);
  });

  it("warns about an unknown option of the block and about options the mode does not read", () => {
    const warn = warnSpy();
    normalizeConfig({ ...base, rotaryshift: { speed: 3 }, thresholds: [{ value: 1, color: "red" }] });
    const text = warn.mock.calls.map((call) => call[0]).join("\n");
    expect(text).toMatch(/rotaryshift\.speed/);
    expect(text).toMatch(/thresholds/);
  });

  it("makes the handle bigger than the traverseshift does and the arms long enough for a word", () => {
    const config = normalizeConfig(base);
    expect([config.handle_size, config.thickness, config.arm_length]).toEqual([140, 44, 110]);
  });

  it("caps the thickness at the handle size", () => {
    const warn = warnSpy();
    expect(normalizeConfig({ ...base, handle_size: 20, thickness: 40 }).thickness).toBe(20);
    expect(warn).toHaveBeenCalled();
  });

  it("makes the arm against the turning direction short by default and sets it with back_arm_length", () => {
    expect(normalizeConfig(base).back_arm_length).toBe(30);
    expect(normalizeConfig({ ...base, back_arm_length: 60 }).back_arm_length).toBe(60);
    expect(rotaryWidth(normalizeConfig({ ...base, back_arm_length: 60 }))).toBe(140 + 110 + 60);
  });

  it("reads bar_length: auto by default, full on a horizontal bar, auto again (with a warning) on a vertical one", () => {
    const warn = warnSpy();
    expect(normalizeConfig(base).bar_length).toBe("auto");
    expect(normalizeConfig({ ...base, bar_length: "full" }).bar_length).toBe("full");
    expect(warn).not.toHaveBeenCalled();
    expect(normalizeConfig({ ...base, bar_length: "full", orientation: "vertical" }).bar_length).toBe("auto");
    expect(warn.mock.calls.map((call) => call[0]).join("\n")).toMatch(/bar_length/);
    expect(() => normalizeConfig({ ...base, bar_length: "wide" })).toThrow(/bar_length/);
  });

  it("keeps the width of the bar at handle and arms with bar_length: full (the card width is the CSS's)", () => {
    expect(rotaryWidth(normalizeConfig({ ...base, bar_length: "full" }))).toBe(rotaryWidth(normalizeConfig(base)));
  });

  it("reads handle_effect: flat by default, raised on request, an error for the rest", () => {
    expect(normalizeConfig(base).handle_effect).toBe("flat");
    expect(normalizeConfig({ ...base, handle_effect: "raised" }).handle_effect).toBe("raised");
    expect(() => normalizeConfig({ ...base, handle_effect: "glossy" })).toThrow(/handle_effect/);
  });

  it("reads the color of the sign, dropping an unsafe one", () => {
    warnSpy();
    expect(normalizeConfig({ ...base, rotaryshift: { sign_color: "#ff5722" } }).rotary.sign_color).toBe("#ff5722");
    expect(normalizeConfig({ ...base, rotaryshift: { sign_color: "red; x: y" } }).rotary.sign_color).toBeNull();
  });

  it("reads the text sizes of the dial and the arm, in px within limits", () => {
    const { rotary } = normalizeConfig({ ...base, rotaryshift: { dial_font_size: 16, arm_font_size: 100 } });
    expect([rotary.dial_font_size, rotary.arm_font_size]).toEqual([16, 48]);
  });

  it("reads hold_action as an action, none by default, and rejects one without an action", () => {
    expect(normalizeConfig(base).hold_action).toBeUndefined();
    const action = { action: "perform-action", perform_action: "script.reset" };
    expect(normalizeConfig({ ...base, hold_action: action }).hold_action).toMatchObject(action);
    expect(() => normalizeConfig({ ...base, hold_action: { foo: 1 } })).toThrow(/hold_action/);
  });

  it("keeps the handle round and warns on square, oval or none", () => {
    const warn = warnSpy();
    for (const shape of ["none", "square", "oval"]) expect(normalizeConfig({ ...base, handle_shape: shape }).handle_shape).toBe("round");
    expect(warn).toHaveBeenCalledTimes(3);
    warn.mockClear();
    expect(normalizeConfig({ ...base, handle_shape: "round" }).handle_shape).toBe("round");
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("rotaryshift geometry", () => {
  it("is a wide strip when horizontal and a tall one when vertical", () => {
    const horizontal = normalizeConfig(base);
    expect([rotaryWidth(horizontal), rotaryHeight(horizontal)]).toEqual([280, 140]);
    const vertical = normalizeConfig({ ...base, orientation: "vertical" });
    expect([rotaryWidth(vertical), rotaryHeight(vertical)]).toEqual([140, 280]);
  });
});

describe("options of the entity", () => {
  it("reads the options attribute, only strings", () => {
    expect(optionsOf({ attributes: { options: ["A", "B", 3, ""] } })).toEqual(["A", "B"]);
    expect(optionsOf({ attributes: {} })).toEqual([]);
    expect(optionsOf(undefined)).toEqual([]);
  });

  it("labels an option with the map, else the option itself", () => {
    expect(optionLabel("Eco", { Eco: "Sparen" })).toBe("Sparen");
    expect(optionLabel("Boost", { Eco: "Sparen" })).toBe("Boost");
    // An option named like a member of Object.prototype is no entry of the map.
    expect(optionLabel("constructor", { Eco: "Sparen" })).toBe("constructor");
    expect(optionLabel("toString")).toBe("toString");
  });
});

describe("stepOption", () => {
  const options = ["A", "B", "C"];

  it("steps forward and back", () => {
    expect(stepOption(options, "A", 1, true)).toBe("B");
    expect(stepOption(options, "C", -1, true)).toBe("B");
  });

  it("wraps at both ends", () => {
    expect(stepOption(options, "C", 1, true)).toBe("A");
    expect(stepOption(options, "A", -1, true)).toBe("C");
  });

  it("stops at the ends without wrap", () => {
    expect(stepOption(options, "C", 1, false)).toBeNull();
    expect(stepOption(options, "A", -1, false)).toBeNull();
    expect(stepOption(options, "B", 1, false)).toBe("C");
  });

  it("starts at the first or the last option when the current one is unknown", () => {
    expect(stepOption(options, "?", 1, true)).toBe("A");
    expect(stepOption(options, "?", -1, true)).toBe("C");
  });

  it("gives null for no options and for a single one that cannot move", () => {
    expect(stepOption([], "A", 1, true)).toBeNull();
    expect(stepOption(["A"], "A", 1, true)).toBeNull();
  });
});

describe("limit of options", () => {
  it("turns through 8 options at most and counts the ignored ones", () => {
    const ten = { attributes: { options: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"] } };
    expect(MAX_OPTIONS).toBe(8);
    expect(optionsOf(ten)).toEqual(["1", "2", "3", "4", "5", "6", "7", "8"]);
    expect(ignoredOptions(ten)).toBe(2);
    expect(ignoredOptions({ attributes: { options: ["A"] } })).toBe(0);
    expect(ignoredOptions(undefined)).toBe(0);
  });
});

describe("sections grid for a dial", () => {
  it("keeps the default width for a narrow bar and fixes min_columns to the columns", () => {
    const grid = gridOptionsForWidth(40);
    expect(grid.columns).toBe(GRID.vertical.columns);
    expect(grid.min_columns).toBe(grid.columns);
  });

  it("grows with the bar, never narrows, and stops at the widest grid", () => {
    let before = gridOptionsForWidth(0).columns;
    for (let width = 100; width <= 20000; width += 100) {
      const { columns, min_columns: minColumns } = gridOptionsForWidth(width);
      expect(columns).toBeGreaterThanOrEqual(before);
      expect(minColumns).toBe(columns);
      before = columns;
    }
    expect(before).toBe(GRID_MAX_COLUMNS);
  });
});

describe("icon of an option and the angle of the sign", () => {
  it("reads the icon from the map, else none", () => {
    expect(optionIcon("Eco", { Eco: "mdi:leaf" })).toBe("mdi:leaf");
    expect(optionIcon("Boost", { Eco: "mdi:leaf" })).toBeNull();
    expect(optionIcon("constructor", { Eco: "mdi:leaf" })).toBeNull();
    expect(optionIcon("toString")).toBeNull();
    expect(optionIcon("Boost")).toBeNull();
  });

  it("spreads the options evenly round the full circle, none for one option or an unknown one", () => {
    expect(dialAngle(0, 4)).toBe(0);
    expect(dialAngle(3, 4)).toBe(270);
    expect(dialAngle(1, 3)).toBe(120);
    expect(dialAngle(7, 8)).toBe(315);
    expect(dialAngle(0, 1)).toBe(0);
    expect(dialAngle(-1, 4)).toBe(0);
  });
});

describe("direct select: config and geometry", () => {
  it("is on by default, can be switched off, and warns on anything but a bool", () => {
    expect(normalizeConfig(base).rotary.direct_select).toBe(true);
    expect(normalizeConfig({ ...base, rotaryshift: { direct_select: false } }).rotary.direct_select).toBe(false);
    const warn = warnSpy();
    expect(normalizeConfig({ ...base, rotaryshift: { direct_select: "no" } }).rotary.direct_select).toBe(true);
    expect(warn.mock.calls.map((call) => call[0]).join("\n")).toMatch(/rotaryshift\.direct_select/);
  });

  it("needs a handle of 80 px and keeps a middle of at least 44 px across", () => {
    expect(DIRECT_MIN_HANDLE_PX).toBe(80);
    expect(directCenterRadius(80)).toBe(22);
    expect(directCenterRadius(200)).toBe(36);
  });

  const face = { size: 140, count: 4, spin: 1, turn: 180 };

  it("gives no mark for the middle", () => {
    expect(dialHit({ ...face, dx: 0, dy: 0 })).toBeNull();
    expect(dialHit({ ...face, dx: 0, dy: -25 })).toBeNull();
  });

  it("gives the mark whose sector holds the point, with the turn of the face and the spin", () => {
    expect(dialHit({ ...face, dx: 0, dy: -55 })).toBe(2);
    expect(dialHit({ ...face, dx: 55, dy: 0 })).toBe(1);
    expect(dialHit({ ...face, dx: 0, dy: 55 })).toBe(0);
    expect(dialHit({ ...face, dx: -55, dy: 0 })).toBe(3);
    expect(dialHit({ ...face, dx: 30, dy: -50 })).toBe(2);
    expect(dialHit({ ...face, spin: -1, turn: -180, dx: 55, dy: 0 })).toBe(3);
    expect(dialHit({ ...face, turn: 180 + 720, dx: 0, dy: -55 })).toBe(2);
  });

  it("has no mark on a dial without options", () => {
    expect(dialHit({ ...face, count: 0, dx: 0, dy: -55 })).toBeNull();
  });
});
