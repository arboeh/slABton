import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeConfig } from "../../src/core/config.js";
import { MODE } from "../../src/core/constants.js";
import { rotaryHeight, rotaryWidth } from "../../src/core/rotary.js";
import {
  CROSS_AXIS, LEVEL_ARM_PX, MAX_LEVELS, MIN_LEVELS, levelStep, rotiferaHeight, rotiferaWidth,
} from "../../src/core/rotifera.js";

afterEach(() => vi.restoreAllMocks());

const warnSpy = () => vi.spyOn(console, "warn").mockImplementation(() => {});
const warned = (spy) => spy.mock.calls.map((call) => call[0]).join("\n");
const LEVELS = [
  { name: "Settings", entity: "input_select.settings" },
  { name: "Default", entity: "input_select.default" },
  { name: "Sound", entity: "select.sound" },
];
const base = { type: "custom:slabton-card", mode: "rotifera", levels: LEVELS };

describe("rotiferashift config", () => {
  it("takes the rotifera mode, needs no entity of the card and reads the levels in order", () => {
    const config = normalizeConfig(base);
    expect(config.mode).toBe(MODE.ROTIFERA);
    expect(config.entity).toBeNull();
    expect(config.levels.map((level) => level.entity)).toEqual(["input_select.settings", "input_select.default", "select.sound"]);
    expect(config.levels.map((level) => level.name)).toEqual(["Settings", "Default", "Sound"]);
  });

  it("gives every level its own defaults: text, no labels, no icons, no name or icon", () => {
    const [level] = normalizeConfig({ ...base, levels: [{ entity: "input_select.a" }, { entity: "input_select.b" }] }).levels;
    expect(level).toEqual({ name: null, icon: null, entity: "input_select.a", show: "text", labels: {}, icons: {}, hold_action: undefined });
  });

  it("starts horizontal with the dial defaults of a rotaryshift and the cross arms at their default length", () => {
    const config = normalizeConfig(base);
    expect(config.orientation).toBe("horizontal");
    expect(config.start_level).toBe(0);
    expect(config.level_arm_length).toBe(LEVEL_ARM_PX);
    expect(config.rotary).toMatchObject({ direction: "right", wrap: true, sign: "led", dial_font_size: null, arm_font_size: null, sign_color: null });
    expect(config.handle_shape).toBe("round");
  });

  it("reads the shared dial options from the rotiferashift block", () => {
    const config = normalizeConfig({ ...base, rotiferashift: { direction: "left", wrap: false, sign: "arrow", dial_font_size: 20 } });
    expect(config.rotary).toMatchObject({ direction: "left", wrap: false, sign: "arrow", dial_font_size: 20 });
  });

  it("warns about an option of the block that a level owns, and throws on a bad enum", () => {
    const warn = warnSpy();
    normalizeConfig({ ...base, rotiferashift: { labels: { A: "a" } } });
    expect(warned(warn)).toMatch(/rotiferashift\.labels is not a known option/);
    expect(() => normalizeConfig({ ...base, rotiferashift: { sign: "star" } })).toThrow(/rotiferashift\.sign/);
    expect(() => normalizeConfig({ ...base, rotiferashift: 3 })).toThrow(/rotiferashift must be a map/);
  });

  it("says once that labels, icons, show and sign of the card are not read: a level owns them", () => {
    const warn = warnSpy();
    normalizeConfig({ ...base, labels: { A: "a" }, icons: { A: "mdi:home" }, show: "icon", sign: "arrow" });
    const text = warned(warn);
    for (const key of ["labels", "icons", "show", "sign"]) expect(text).toContain(`${key} has no effect in mode "rotifera"`);
  });

  it("reads the cross arm length, within the limits of an arm", () => {
    expect(normalizeConfig({ ...base, level_arm_length: 50 }).level_arm_length).toBe(50);
    expect(normalizeConfig({ ...base, level_arm_length: 1 }).level_arm_length).toBeGreaterThanOrEqual(8);
  });
});

describe("levels", () => {
  it("needs a list of at least two levels", () => {
    expect(() => normalizeConfig({ ...base, levels: undefined })).toThrow(/levels/);
    expect(() => normalizeConfig({ ...base, levels: "input_select.a" })).toThrow(/levels/);
    expect(() => normalizeConfig({ ...base, levels: [LEVELS[0]] })).toThrow(new RegExp(`at least ${MIN_LEVELS}`));
  });

  it("needs a select or input_select entity in every level", () => {
    expect(() => normalizeConfig({ ...base, levels: [LEVELS[0], {}] })).toThrow(/levels\[1\]\.entity is required/);
    expect(() => normalizeConfig({ ...base, levels: [LEVELS[0], { entity: "light.lamp" }] })).toThrow(/levels\[1\]\.entity must be a select/);
    expect(() => normalizeConfig({ ...base, levels: [LEVELS[0], { entity: "nonsense" }] })).toThrow(/levels\[1\]\.entity/);
    expect(() => normalizeConfig({ ...base, levels: [LEVELS[0], "x"] })).toThrow(/levels\[1\] must be a map/);
  });

  it("allows the same entity in several levels", () => {
    const config = normalizeConfig({ ...base, levels: [{ entity: "input_select.a", name: "One" }, { entity: "input_select.a", name: "Two" }] });
    expect(config.levels.map((level) => level.entity)).toEqual(["input_select.a", "input_select.a"]);
  });

  it(`keeps ${MAX_LEVELS} levels at most and says so`, () => {
    const warn = warnSpy();
    const many = Array.from({ length: MAX_LEVELS + 2 }, (_, index) => ({ entity: `input_select.s${index}` }));
    expect(normalizeConfig({ ...base, levels: many }).levels).toHaveLength(MAX_LEVELS);
    expect(warned(warn)).toMatch(new RegExp(`${MAX_LEVELS} levels at most`));
  });

  it("reads the texts, icons and show of a level on their own", () => {
    const [first, second] = normalizeConfig({
      ...base,
      levels: [{ entity: "input_select.a", show: "icon", labels: { On: "An" }, icons: { On: "mdi:power" }, icon: "mdi:cog" }, { entity: "input_select.b" }],
    }).levels;
    expect(first).toMatchObject({ show: "icon", labels: { On: "An" }, icons: { On: "mdi:power" }, icon: "mdi:cog" });
    expect(second).toMatchObject({ show: "text", labels: {}, icons: {} });
    expect(() => normalizeConfig({ ...base, levels: [LEVELS[0], { entity: "input_select.b", show: "wheel" }] })).toThrow(/levels\[1\]\.show/);
  });

  it("warns about an unknown option of a level and about a text map that is none", () => {
    const warn = warnSpy();
    normalizeConfig({ ...base, levels: [{ ...LEVELS[0], speed: 3, labels: ["x"] }, LEVELS[1]] });
    expect(warned(warn)).toMatch(/levels\[0\]\.speed is not a known option/);
    expect(warned(warn)).toMatch(/levels\[0\]\.labels must be a map/);
  });

  it("lets an action on an entity of a level act on the select of that level, unless it names another", () => {
    const [own, other, perform] = normalizeConfig({
      ...base,
      levels: [
        { entity: "input_select.a", hold_action: { action: "more-info" } },
        { entity: "input_select.b", hold_action: { action: "toggle", entity: "light.lamp" } },
        { entity: "input_select.c", hold_action: { action: "perform-action", perform_action: "script.reset" } },
      ],
    }).levels;
    expect(own.hold_action).toEqual({ action: "more-info", entity: "input_select.a" });
    expect(other.hold_action).toEqual({ action: "toggle", entity: "light.lamp" });
    expect(perform.hold_action).toMatchObject({ action: "perform-action", perform_action: "script.reset" });
  });
});

describe("start level", () => {
  it("takes the index of a level", () => {
    expect(normalizeConfig({ ...base, start_level: 1 }).start_level).toBe(1);
    expect(normalizeConfig({ ...base, start_level: 2 }).start_level).toBe(2);
  });

  it("warns and starts at the first level for anything that is no index of a level", () => {
    const warn = warnSpy();
    for (const value of [3, -1, 1.5, "1", true]) expect(normalizeConfig({ ...base, start_level: value }).start_level, String(value)).toBe(0);
    expect(warned(warn)).toMatch(/start_level must be a whole number from 0 to 2/);
  });
});

describe("options a rotiferashift does not read", () => {
  it("says once that the entity and the hold action of the card have no effect", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...base, entity: "input_select.x", hold_action: { action: "more-info" }, thresholds: [{ value: 1, color: "red" }] });
    expect(config.entity).toBeNull();
    const text = warned(warn);
    expect(text).toMatch(/entity has no effect in mode "rotifera"/);
    expect(text).toMatch(/hold_action has no effect in mode "rotifera"/);
    expect(text).toMatch(/thresholds has no effect in mode "rotifera"/);
  });

  it("drops a rotaryshift block too: the dial options of a rotiferashift live in rotiferashift", () => {
    const warn = warnSpy();
    normalizeConfig({ ...base, rotaryshift: { direction: "left" } });
    expect(warned(warn)).toMatch(/rotaryshift has no effect in mode "rotifera"/);
  });
});

describe("levelStep", () => {
  it("steps to the next or previous level", () => {
    expect(levelStep(1, 1, 3)).toBe(2);
    expect(levelStep(1, -1, 3)).toBe(0);
  });

  it("stops at both ends instead of wrapping", () => {
    expect(levelStep(2, 1, 3)).toBeNull();
    expect(levelStep(0, -1, 3)).toBeNull();
  });
});

describe("cross", () => {
  it("lies across the bar: up and down on a horizontal bar, left and right on a vertical one", () => {
    expect(CROSS_AXIS.horizontal).toEqual({ previous: "down", next: "up" });
    expect(CROSS_AXIS.vertical).toEqual({ previous: "left", next: "right" });
  });

  it("makes the horizontal card higher by a cross arm on each side, and not wider", () => {
    const config = normalizeConfig(base);
    expect(rotiferaWidth(config)).toBe(rotaryWidth(config));
    expect(rotiferaHeight(config)).toBe(rotaryHeight(config) + 2 * LEVEL_ARM_PX);
    expect(rotiferaHeight(config)).toBe(config.handle_size + 2 * config.level_arm_length);
  });

  it("makes the vertical card wider by a cross arm on each side, and not higher", () => {
    const config = normalizeConfig({ ...base, orientation: "vertical", level_arm_length: 40 });
    expect(rotiferaHeight(config)).toBe(rotaryHeight(config));
    expect(rotiferaWidth(config)).toBe(rotaryWidth(config) + 80);
  });
});
