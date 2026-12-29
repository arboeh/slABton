import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeConfig } from "../../src/core/config.js";
import { MODE } from "../../src/core/constants.js";
import { rotaryHeight, rotaryWidth } from "../../src/core/rotary.js";
import {
  CROSS_AXIS, LEVEL_ARM, LEVEL_ARM_ANGLE, LEVEL_ARM_SIDES, LEVEL_DIRECTIONS, LEVEL_PLACES, LEVEL_RINGS, LEVEL_VALUES, MAX_LEVELS, MIN_LEVELS,
  MIN_LEVEL_ARM_PX, PETAL_GAP_PX, PETAL_LENGTH_PX, PLACES_PER_QUARTER, RING_BAND_GAP_PX, RING_BAND_PX, RING_EDGE_PX, RING_GAP_PX, RING_PLACE_MIN_PX,
  bandPath, levelArmMinimum, levelRule, levelSign, levelSlot, levelStep, levelTurn, oppositeLevel, ringArcs, ringLayout, ringReach, rotiferaBarHeight,
  rotiferaBarWidth, rotiferaEntities, rotiferaHeight, rotiferaPad, rotiferaWidth, slotAngle,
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
    expect(level).toMatchObject({ name: null, icon: null, entity: "input_select.a", show: "text", labels: {}, icons: {} });
    expect(level.hold_action).toBeFalsy();
    expect(level).not.toHaveProperty("color");
  });

  it("says that the color of a level was removed, and drops it", () => {
    const warn = warnSpy();
    const [level] = normalizeConfig({ ...base, levels: [{ entity: "input_select.a", color: "red" }, { entity: "input_select.b" }] }).levels;
    expect(level).not.toHaveProperty("color");
    expect(warned(warn)).toContain("levels[0].color was removed in 2.0.0");
  });

  it("starts horizontal with the dial defaults of a rotaryshift and the cross arms at their default length", () => {
    const config = normalizeConfig(base);
    expect(config.orientation).toBe("horizontal");
    expect(config.start_level).toBe(0);
    expect(config.level_arm_length).toBe(config.back_arm_length);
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

  it("keeps the cross arm as long as the ring round the handle needs, and says so when it is set shorter", () => {
    const warn = warnSpy();
    const config = normalizeConfig(base);
    const least = levelArmMinimum(config);
    expect(least).toBeGreaterThanOrEqual(MIN_LEVEL_ARM_PX);
    expect(normalizeConfig({ ...base, level_arm_length: least }).level_arm_length).toBe(least);
    expect(warned(warn)).toBe("");
    expect(normalizeConfig({ ...base, level_arm_length: 10 }).level_arm_length).toBe(least);
    expect(warned(warn)).toMatch(new RegExp(`level_arm_length 10 is shorter than the minimum of ${least} px`));
  });

  it("lets a bigger handle have a shorter cross arm: its rim is already further out, so the ring needs less beyond it", () => {
    const least = (handle_size) => levelArmMinimum({ handle_size, thickness: 30 });
    expect(least(200)).toBeLessThan(least(60));
  });

  it("takes the length of the short arm along the bar for the cross arms, but never less than the ring needs", () => {
    const least = levelArmMinimum(normalizeConfig(base));
    expect(normalizeConfig({ ...base, back_arm_length: 10 }).level_arm_length).toBe(least);
    expect(normalizeConfig({ ...base, back_arm_length: least + 20 }).level_arm_length).toBe(least + 20);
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

  it(`keeps ${MAX_LEVELS} levels at most (one for each place of the ring) and says so`, () => {
    const warn = warnSpy();
    const many = Array.from({ length: MAX_LEVELS + 2 }, (_, index) => ({ entity: `input_select.s${index}` }));
    expect(normalizeConfig({ ...base, levels: many }).levels).toHaveLength(MAX_LEVELS);
    expect(warned(warn)).toMatch(new RegExp(`${MAX_LEVELS} levels at most`));
    expect(MAX_LEVELS).toBe(LEVEL_PLACES);
    expect(MAX_LEVELS).toBe(4 * PLACES_PER_QUARTER + 2);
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
    expect(own.hold_action).toMatchObject({ action: "more-info", entity: "input_select.a" });
    expect(other.hold_action).toMatchObject({ action: "toggle", entity: "light.lamp" });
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

describe("options of the level ring", () => {
  it("have defaults: stops at the ends, counter-clockwise, active level on the start arm, ring follows the handle, no values", () => {
    expect(normalizeConfig(base)).toMatchObject({
      level_wrap: false, level_direction: "rtl", level_arm_side: "start", level_ring: "follow", level_values: "hide",
    });
  });

  it("read every allowed value", () => {
    expect(normalizeConfig({ ...base, level_wrap: true }).level_wrap).toBe(true);
    for (const value of LEVEL_DIRECTIONS) expect(normalizeConfig({ ...base, level_direction: value }).level_direction).toBe(value);
    for (const value of LEVEL_ARM_SIDES) expect(normalizeConfig({ ...base, level_arm_side: value }).level_arm_side).toBe(value);
    for (const value of LEVEL_RINGS) expect(normalizeConfig({ ...base, level_ring: value }).level_ring).toBe(value);
    for (const value of LEVEL_VALUES) expect(normalizeConfig({ ...base, level_values: value }).level_values).toBe(value);
  });

  it("warn about a wrong value and take the default instead of failing", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...base, level_wrap: "yes", level_direction: "up", level_arm_side: "left", level_ring: "round", level_values: "all" });
    expect(config).toMatchObject({ level_wrap: false, level_direction: "rtl", level_arm_side: "start", level_ring: "follow", level_values: "hide" });
    const text = warned(warn);
    expect(text).toMatch(/level_wrap must be true or false/);
    expect(text).toMatch(/level_direction must be one of ltr, rtl/);
    expect(text).toMatch(/level_arm_side must be one of start, end/);
    expect(text).toMatch(/level_ring must be one of follow, fixed/);
    expect(text).toMatch(/level_values must be one of show, hide/);
  });

  it("say that the level marks of 1.x were removed, and drop them", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...base, level_dots: "icons", level_dots_side: "end" });
    expect(config).not.toHaveProperty("level_dots");
    expect(config).not.toHaveProperty("level_dots_side");
    expect(warned(warn)).toMatch(/level_dots was removed in 2\.0\.0/);
    expect(warned(warn)).toMatch(/level_dots_side was removed in 2\.0\.0/);
  });

  it("name the cross arm that carries the active level, and its angle", () => {
    expect(LEVEL_ARM.horizontal).toEqual({ start: "up", end: "down" });
    expect(LEVEL_ARM.vertical).toEqual({ start: "left", end: "right" });
    expect(LEVEL_ARM_ANGLE).toEqual({ up: 0, right: 90, down: 180, left: 270 });
    expect(levelSign("ltr")).toBe(1);
    expect(levelSign("rtl")).toBe(-1);
  });
});

describe("ringLayout", () => {
  const SIZE = { handle: 140, thickness: 44 };
  const SIZES = [SIZE, { handle: 100, thickness: 34 }, { handle: 60, thickness: 30 }, { handle: 80, thickness: 80 }, { handle: 200, thickness: 120 }];
  /** Distance in px of a place at `angle` from the middle line of the nearest arm: the four arms stand every 90 degrees. */
  const barDistance = (layout, angle) => {
    const turned = ((angle % 90) + 90) % 90;
    return layout.radius * Math.sin((Math.min(turned, 90 - turned) * Math.PI) / 180);
  };

  it("has one place for each level: two on the cross arms and two in each of the four quarters", () => {
    const { places } = ringLayout(SIZE);
    expect(places).toHaveLength(LEVEL_PLACES);
    expect(places[0]).toBe(0);
    expect(places[LEVEL_PLACES / 2]).toBe(180);
    for (const [low, high] of [[0, 90], [90, 180], [180, 270], [270, 360]]) {
      expect(places.filter((angle) => angle > low && angle < high), `${low} to ${high}`).toHaveLength(PLACES_PER_QUARTER);
    }
  });

  it("lies symmetrically: the place at an angle has a twin at the mirror image across the cross arms and across the bar", () => {
    for (const size of SIZES) {
      const { places } = ringLayout(size);
      for (let index = 1; index < LEVEL_PLACES; index += 1) expect(places[index] + places[LEVEL_PLACES - index]).toBeCloseTo(360, 9);
      // Mirrored across the bar (90 degrees): 180 - angle is a place too.
      for (const angle of places) expect(places.some((other) => Math.abs(other - ((180 - angle + 360) % 360)) < 1e-9)).toBe(true);
    }
  });

  it("goes in order clockwise from the active arm", () => {
    const { places } = ringLayout(SIZE);
    for (let index = 1; index < places.length; index += 1) expect(places[index]).toBeGreaterThan(places[index - 1]);
    expect(places.at(-1)).toBeLessThan(360);
  });

  it("keeps every place on a ring beside the bars, never on one, for many sizes", () => {
    for (const size of SIZES) {
      const layout = ringLayout(size);
      for (const [index, angle] of layout.places.entries()) {
        if (index === 0 || index === LEVEL_PLACES / 2) continue;
        expect(barDistance(layout, angle), JSON.stringify(size)).toBeGreaterThanOrEqual(layout.band.cut - 1e-9);
      }
    }
  });

  it("puts the ring just outside the handle: the inner edge of the band keeps RING_GAP_PX from its rim", () => {
    for (const size of SIZES) {
      const layout = ringLayout(size);
      expect(layout.band.inner - size.handle / 2, JSON.stringify(size)).toBeGreaterThanOrEqual(RING_GAP_PX - 1e-9);
    }
    const layout = ringLayout(SIZE);
    expect(layout.radius).toBeCloseTo(70 + RING_GAP_PX + RING_BAND_PX / 2, 9);
    expect(layout.band.outer - layout.band.inner).toBeCloseTo(RING_BAND_PX, 9);
    expect((layout.band.outer + layout.band.inner) / 2).toBeCloseTo(layout.radius, 9);
  });

  it("gives every place room along the arc: at least RING_PLACE_MIN_PX", () => {
    for (const size of SIZES) {
      const layout = ringLayout(size);
      const arc = (layout.radius * Math.PI * layout.range) / 180;
      expect(arc / PLACES_PER_QUARTER, JSON.stringify(size)).toBeGreaterThanOrEqual(RING_PLACE_MIN_PX - 1e-9);
    }
  });

  it("grows the ring for a thick bar, so that a quarter still holds two places", () => {
    expect(ringLayout({ handle: 80, thickness: 80 }).radius).toBeGreaterThan(ringLayout({ handle: 80, thickness: 30 }).radius);
  });

  it("spreads the places of a quarter evenly: the same distance to the arms and between them", () => {
    const layout = ringLayout(SIZE);
    const [first, second] = layout.places.slice(1, 3);
    expect(first - layout.start).toBeCloseTo(90 - layout.start - second, 9);
    expect(second - first).toBeCloseTo(layout.range / PLACES_PER_QUARTER, 9);
  });

  it("measures the angle of a slot from the active arm, on past a full turn", () => {
    const layout = ringLayout(SIZE);
    expect(slotAngle(layout, 0)).toBe(0);
    expect(slotAngle(layout, 1)).toBe(layout.places[1]);
    expect(slotAngle(layout, LEVEL_PLACES)).toBe(360);
    expect(slotAngle(layout, -1)).toBeCloseTo(layout.places[LEVEL_PLACES - 1] - 360, 9);
    // Continuous: the step from slot -1 to slot 0 is as long as the step from the last place to the first one.
    expect(slotAngle(layout, 0) - slotAngle(layout, -1)).toBeCloseTo(360 - layout.places[LEVEL_PLACES - 1], 9);
  });

  it("draws one band for each of the four quarters, with straight ends parallel to the arms", () => {
    const layout = ringLayout(SIZE);
    const arcs = ringArcs(layout);
    expect(arcs.map((arc) => arc.quarter)).toEqual([0, 1, 2, 3]);
    expect(arcs.map((arc) => arc.origin)).toEqual([0, 90, 180, 270]);
    expect(layout.band.cut).toBe(SIZE.thickness / 2 + RING_BAND_GAP_PX);
    for (const arc of arcs) {
      const path = bandPath(layout, arc);
      expect(path).toMatch(/^M .* A .* L .* A .* Z$/);
      const numbers = path.match(/-?\d+\.\d+/g).map(Number);
      const origin = (arc.origin * Math.PI) / 180;
      const distance = (x, y) => Math.abs(x * Math.cos(origin) + y * Math.sin(origin));
      // The ends stand `cut` px (half the bar and a gap) from the middle line of the arm they start at, on both edges of the band.
      expect(distance(numbers[0], numbers[1])).toBeCloseTo(layout.band.cut + layout.band.round, 0);
      expect(distance(numbers[numbers.length - 2], numbers[numbers.length - 1])).toBeCloseTo(layout.band.cut + layout.band.round, 0);
    }
  });
});

describe("level steps", () => {
  it("steps to the next or previous level", () => {
    expect(levelStep(1, 1, 3)).toBe(2);
    expect(levelStep(1, -1, 3)).toBe(0);
  });

  it("stops at both ends without wrap", () => {
    expect(levelStep(2, 1, 3)).toBeNull();
    expect(levelStep(0, -1, 3)).toBeNull();
    expect(levelStep(2, 1, 3, false)).toBeNull();
  });

  it("goes on round with wrap: the first level follows the last, the last precedes the first", () => {
    expect(levelStep(2, 1, 3, true)).toBe(0);
    expect(levelStep(0, -1, 3, true)).toBe(2);
    expect(levelStep(1, 1, 3, true)).toBe(2);
  });

  it("turns the ring by the places between two levels, always the way of the step", () => {
    expect(levelTurn(1, 2, 1)).toBe(1);
    expect(levelTurn(2, 1, -1)).toBe(-1);
    // Round the end: the next one after the last of three runs over the seven empty places.
    expect(levelTurn(2, 0, 1)).toBe(8);
    expect(levelTurn(0, 2, -1)).toBe(-8);
    expect(levelTurn(1, 1, 1)).toBe(0);
    // Every step leaves the target level on the active arm: the ring turns by the distance of the two places, modulo a full turn.
    for (const [from, to, delta] of [[0, 1, 1], [9, 0, 1], [0, 9, -1], [4, 3, -1]]) {
      expect((((levelTurn(from, to, delta) - (to - from)) % LEVEL_PLACES) + LEVEL_PLACES) % LEVEL_PLACES).toBe(0);
    }
  });

  it("knows the level half a ring away, which stands on the other cross arm, and none when that place is empty", () => {
    expect(oppositeLevel(0, 6)).toBe(5);
    expect(oppositeLevel(3, 10)).toBe(8);
    expect(oppositeLevel(8, 10)).toBe(3);
    expect(oppositeLevel(0, 3)).toBeNull();
    expect(oppositeLevel(2, 3)).toBeNull();
  });

  it("counts the place of a level from the active one", () => {
    expect(levelSlot(3, 3)).toBe(0);
    expect(levelSlot(4, 3)).toBe(1);
    expect(levelSlot(2, 3)).toBe(LEVEL_PLACES - 1);
    expect(levelSlot(8, 3)).toBe(5);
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
    expect(rotiferaHeight(config)).toBe(rotaryHeight(config) + 2 * config.level_arm_length);
    expect(rotiferaHeight(config)).toBe(config.handle_size + 2 * config.level_arm_length);
    expect(rotiferaBarHeight(config)).toBe(rotiferaHeight(config));
  });

  it("makes the vertical card wider by a cross arm on each side, and not higher", () => {
    const config = normalizeConfig({ ...base, orientation: "vertical", level_arm_length: 40 });
    expect(rotiferaHeight(config)).toBe(rotaryHeight(config));
    expect(rotiferaWidth(config)).toBe(rotaryWidth(config) + 80);
    expect(rotiferaBarWidth(config)).toBe(rotiferaWidth(config));
  });
});

describe("room round the bar for the ring", () => {
  it("needs none at the default sizes: the cross arms are as long as the ring needs", () => {
    for (const orientation of ["horizontal", "vertical"]) {
      expect(rotiferaPad(normalizeConfig({ ...base, orientation })), orientation).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    }
  });

  it("makes the card higher and wider by the petals with level_values: show, as far as the arms do not reach", () => {
    const config = normalizeConfig({ ...base, level_values: "show" });
    const reach = ringReach(ringLayout({ handle: config.handle_size, thickness: config.thickness }), "show");
    expect(reach).toBe(ringLayout({ handle: config.handle_size, thickness: config.thickness }).band.outer + RING_EDGE_PX + PETAL_GAP_PX + PETAL_LENGTH_PX);
    // Across the bar the card reaches `arm + handle / 2` from the middle of the handle, along it the arm of that side and half the handle.
    const across = reach - (config.level_arm_length + config.handle_size / 2);
    expect(rotiferaPad(config)).toEqual({ top: across, right: 0, bottom: across, left: reach - (config.back_arm_length + config.handle_size / 2) });
    expect(rotiferaHeight(config)).toBe(rotiferaBarHeight(config) + 2 * across);
    expect(rotiferaWidth(config)).toBe(rotiferaBarWidth(config) + rotiferaPad(config).left);
  });

  it("puts the room of a vertical bar on the sides that are short: the end beside the short arm, and across the bar", () => {
    const config = normalizeConfig({ ...base, orientation: "vertical", level_values: "show" });
    const pad = rotiferaPad(config);
    expect(pad.top).toBe(0);
    expect(pad.bottom).toBeGreaterThan(0);
    expect(pad.left).toBe(pad.right);
    expect(pad.left).toBeGreaterThan(0);
  });

  it("grows the ring reach by the petal only with level_values: show", () => {
    const layout = ringLayout({ handle: 140, thickness: 44 });
    expect(ringReach(layout, "hide")).toBe(layout.band.outer + RING_EDGE_PX);
    expect(ringReach(layout, "show")).toBeGreaterThan(ringReach(layout, "hide"));
  });
});

describe("rotiferashift ring_width", () => {
  it("is 26 px unless the block sets it, clamped to 26..48", () => {
    const warn = warnSpy();
    const bandOf = (rotiferashift) => normalizeConfig({ ...base, rotiferashift }).ring_band;
    expect(normalizeConfig(base).ring_band).toBe(RING_BAND_PX);
    expect(bandOf({ ring_width: 34 })).toBe(34);
    expect(bandOf({ ring_width: 10 })).toBe(RING_BAND_PX);
    expect(bandOf({ ring_width: 90 })).toBe(48);
    expect(warn).not.toHaveBeenCalled();
  });

  it("needs longer cross arms for a wider ring", () => {
    const wide = normalizeConfig({ ...base, rotiferashift: { ring_width: 48 } });
    expect(wide.level_arm_length).toBeGreaterThan(normalizeConfig(base).level_arm_length);
  });
});

describe("rotiferashift direct select", () => {
  it("reads direct_select from the rotiferashift block, on by default", () => {
    expect(normalizeConfig(base).rotary.direct_select).toBe(true);
    const warn = warnSpy();
    expect(normalizeConfig({ ...base, rotiferashift: { direct_select: false } }).rotary.direct_select).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("rotiferashift rules of a level (states)", () => {
  const SETTINGS = "input_select.settings";
  const withRules = (states) => normalizeConfig({ ...base, levels: [{ ...LEVELS[0], states }, LEVELS[1], LEVELS[2]] });
  const stateOf = (entity, state) => ({ [entity]: { entity_id: entity, state, attributes: {} } });

  it("gives every level a list of rules, empty without states", () => {
    expect(normalizeConfig(base).levels.map((level) => level.states)).toEqual([[], [], []]);
  });

  it("reads color, icon and animation of a rule, and knows no badge on a ring place", () => {
    const warn = warnSpy();
    const [rule] = withRules([{ value: "Beta", color: "red", icon: "mdi:alert", animation: "blink", badge: true }]).levels[0].states;
    expect(rule).toMatchObject({ entity: null, value: "Beta", color: "red", icon: "mdi:alert", animation: "blink", badge: false });
    expect(warned(warn)).toContain("levels[0].states[0].badge is not a known option");
  });

  it("judges a rule without an entity by the select of its level, for a value and for a from", () => {
    const config = withRules([{ value: "Beta", color: "red" }, { from: 5, color: "orange" }]);
    const level = config.levels[0];
    expect(levelRule(level, stateOf(SETTINGS, "Beta"))).toMatchObject({ color: "red" });
    expect(levelRule(level, stateOf(SETTINGS, "7"))).toMatchObject({ color: "orange" });
    expect(levelRule(level, stateOf(SETTINGS, "Alpha"))).toBeNull();
    expect(levelRule(level, {})).toBeNull();
    expect(levelRule(config.levels[1], stateOf(SETTINGS, "Beta"))).toBeNull();
  });

  it("lets a rule read another entity", () => {
    const level = withRules([{ entity: "binary_sensor.door", value: "on", color: "red" }]).levels[0];
    expect(levelRule(level, { ...stateOf(SETTINGS, "Alpha"), ...stateOf("binary_sensor.door", "on") })).toMatchObject({ color: "red" });
    expect(levelRule(level, { ...stateOf(SETTINGS, "Beta"), ...stateOf("binary_sensor.door", "off") })).toBeNull();
  });

  it("watches the select of each level and the entities of the rules, once each", () => {
    const config = withRules([{ entity: "binary_sensor.door", value: "on", color: "red" }, { entity: "select.sound", value: "Mid", icon: "mdi:x" }]);
    expect(rotiferaEntities(config).sort()).toEqual(["binary_sensor.door", "input_select.default", "input_select.settings", "select.sound"]);
  });

  it("refuses a rule that has neither value nor from", () => {
    expect(() => withRules([{ color: "red" }])).toThrow(/levels\[0\]\.states\[0\] needs exactly one of value and from/);
  });
});
