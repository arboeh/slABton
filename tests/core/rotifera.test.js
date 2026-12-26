import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeConfig } from "../../src/core/config.js";
import { MODE } from "../../src/core/constants.js";
import { rotaryHeight, rotaryWidth } from "../../src/core/rotary.js";
import {
  CROSS_AXIS, LEVELS_PER_QUARTER, LEVEL_ARM_PX, LEVEL_DOTS, LEVEL_DOTS_SIDES, LEVEL_DOT_CLEAR_PX, LEVEL_DOT_EDGE_PX, LEVEL_DOT_GAP_PX,
  LEVEL_BAND_EXTRA_PX, LEVEL_BAND_GAP_PX, LEVEL_DOT_PX, LEVEL_HALO_PX, LEVEL_ICON_PX, LEVEL_LIT_SCALE, MAX_LEVELS, MIN_LEVELS, MIN_LEVEL_ARM_PX,
  bandPath, levelDotLayout, levelMarkPx, levelStep, rotiferaHeight, rotiferaWidth,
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

  it("gives every level its own defaults: text, no labels, no icons, no name, icon or color", () => {
    const [level] = normalizeConfig({ ...base, levels: [{ entity: "input_select.a" }, { entity: "input_select.b" }] }).levels;
    expect(level).toEqual({ name: null, icon: null, color: null, entity: "input_select.a", show: "text", labels: {}, icons: {}, hold_action: undefined });
  });

  it("reads the color of a level as a CSS color, trimmed, and none for a level without one", () => {
    const warn = warnSpy();
    const [red, theme, none] = normalizeConfig({
      ...base,
      levels: [{ entity: "input_select.a", color: " red " }, { entity: "input_select.b", color: "var(--accent-color)" }, { entity: "input_select.c", color: "" }],
    }).levels;
    expect([red.color, theme.color, none.color]).toEqual(["red", "var(--accent-color)", null]);
    expect(warned(warn)).toBe("");
  });

  it("drops a color the card would not put into a style, and says so", () => {
    const warn = warnSpy();
    const levels = ["red;}", "url(http://x/y.png)", 5].map((color, index) => ({ entity: `input_select.s${index}`, color }));
    expect(normalizeConfig({ ...base, levels }).levels.map((level) => level.color)).toEqual([null, null, null]);
    for (const index of [0, 1, 2]) expect(warned(warn)).toContain(`levels[${index}].color is not accepted as a color`);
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

  it(`keeps the cross arm at ${MIN_LEVEL_ARM_PX} px or more, so the marks of the levels fit beside the bar, and says so when it is set shorter`, () => {
    const warn = warnSpy();
    expect(normalizeConfig({ ...base, level_arm_length: MIN_LEVEL_ARM_PX }).level_arm_length).toBe(MIN_LEVEL_ARM_PX);
    expect(warned(warn)).toBe("");
    expect(normalizeConfig({ ...base, level_arm_length: 10 }).level_arm_length).toBe(MIN_LEVEL_ARM_PX);
    expect(warned(warn)).toMatch(new RegExp(`level_arm_length 10 is shorter than the minimum of ${MIN_LEVEL_ARM_PX} px`));
  });

  it("follows a short back arm with the cross arm, but not below the minimum", () => {
    expect(normalizeConfig({ ...base, back_arm_length: 10 }).level_arm_length).toBe(MIN_LEVEL_ARM_PX);
    expect(normalizeConfig({ ...base, back_arm_length: 30 }).level_arm_length).toBe(30);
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

describe("level dots", () => {
  it("default to showing them and the side at the start (above, left)", () => {
    expect(normalizeConfig(base)).toMatchObject({ level_dots: "show", level_dots_side: "start" });
  });

  it("read every allowed value", () => {
    for (const value of LEVEL_DOTS) expect(normalizeConfig({ ...base, level_dots: value }).level_dots).toBe(value);
    for (const value of LEVEL_DOTS_SIDES) expect(normalizeConfig({ ...base, level_dots_side: value }).level_dots_side).toBe(value);
  });

  it("warn about a wrong value and take the default instead of failing", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...base, level_dots: "knob", level_dots_side: "left" });
    expect(config).toMatchObject({ level_dots: "show", level_dots_side: "start" });
    expect(warned(warn)).toMatch(/level_dots must be one of show, hide/);
    expect(warned(warn)).toMatch(/level_dots_side must be one of start, end/);
  });

  it("do not change the height of the card: the arc lies round the handle, the height is the dial plus the two cross arms", () => {
    const shown = normalizeConfig(base);
    const off = normalizeConfig({ ...base, level_dots: "hide" });
    expect(rotiferaHeight(shown)).toBe(rotaryHeight(shown) + 2 * shown.level_arm_length);
    expect(rotiferaHeight(off)).toBe(rotiferaHeight(shown));
  });
});

describe("levelDotLayout", () => {
  const SIZE = { handle: 140, thickness: 44, arm: 40, back: 40 };
  const rel = (angle, anchor) => Math.abs(((angle - anchor + 540) % 360) - 180);
  /** Distance in px of a mark at `angle` from the middle line of the nearest bar: the four arms stand at the anchor and every 90 degrees from it. */
  const barDistance = (layout, angle, anchor) => {
    const turned = (((angle - anchor) % 90) + 90) % 90;
    return layout.radius * Math.sin((Math.min(turned, 90 - turned) * Math.PI) / 180);
  };
  const clearOfBars = (layout, anchor, size = SIZE) => {
    const extra = Math.max(0, (size.mark ?? LEVEL_DOT_PX) - LEVEL_DOT_PX) / 2;
    return layout.angles.every((angle) => barDistance(layout, angle, anchor) >= size.thickness / 2 + LEVEL_DOT_CLEAR_PX + extra - 0.01);
  };

  // The band is a mark and its room wide (LEVEL_BAND_EXTRA_PX): half of that lies between the middle of a mark and the inner edge of the band.
  const bandHalf = (mark) => (mark + LEVEL_BAND_EXTRA_PX) / 2;

  it("puts the ring just outside the handle: the inner edge of the band keeps LEVEL_DOT_GAP_PX from its rim", () => {
    const layout = levelDotLayout(3, 90, "horizontal", "end", SIZE);
    expect(layout.radius).toBeCloseTo(70 + LEVEL_DOT_GAP_PX + bandHalf(LEVEL_DOT_PX), 5);
    expect(layout.band.inner).toBeCloseTo(70 + LEVEL_DOT_GAP_PX, 5);
    // A short cross arm lets the ring come in, but the card gives way first: the ring never lies further out than the card holds.
    const short = levelDotLayout(3, 90, "horizontal", "end", { ...SIZE, arm: 8 });
    expect(short.radius).toBeLessThan(layout.radius);
    expect(short.radius).toBeCloseTo(Math.hypot(SIZE.thickness / 2 + LEVEL_DOT_CLEAR_PX, 8 + 70 - bandHalf(LEVEL_DOT_PX)), 5);
  });

  it("keeps the band and a lit mark with its halo clear of the handle and its shadow, for dots, icons and every size of a mark", () => {
    for (const mark of [LEVEL_DOT_PX, 14, LEVEL_ICON_PX, 28, 36]) {
      for (const handle of [60, 100, 140]) {
        const size = { handle, thickness: 44, arm: 70, back: 70, mark };
        const layout = levelDotLayout(MAX_LEVELS, 90, "horizontal", "start", size);
        const litEdge = layout.radius - (mark * LEVEL_LIT_SCALE) / 2 - LEVEL_HALO_PX;
        const label = `mark ${mark}, handle ${handle}`;
        expect(layout.band.inner - handle / 2, label).toBeGreaterThanOrEqual(LEVEL_DOT_GAP_PX - 1e-9);
        expect(litEdge - handle / 2, label).toBeGreaterThanOrEqual(LEVEL_DOT_GAP_PX - 1e-9);
      }
    }
  });

  it("goes through the middle of the side: above or below a horizontal bar, left or right of a vertical one", () => {
    // Anchor at the right arm (90): above (start) the dots lie between the right arm and the top (0), below (end) up to the bottom (180); the
    // levels run from left to right on both sides.
    const up = levelDotLayout(3, 90, "horizontal", "start", SIZE).angles;
    const down = levelDotLayout(3, 90, "horizontal", "end", SIZE).angles;
    expect(up.every((angle) => angle > 0 && angle < 90)).toBe(true);
    expect(up[0]).toBeLessThan(up[1]);
    expect(down.every((angle) => angle > 90 && angle < 180)).toBe(true);
    expect(down[0]).toBeGreaterThan(down[1]);
    const right = levelDotLayout(3, 0, "vertical", "end", SIZE).angles;
    const left = levelDotLayout(3, 0, "vertical", "start", SIZE).angles;
    expect(right.every((angle) => angle > 0 && angle < 90)).toBe(true);
    expect(left.every((angle) => angle > 270 && angle < 360)).toBe(true);
  });

  it("wraps into 0 to 360 and knows the left arm as -90 and as 270", () => {
    const negative = levelDotLayout(2, -90, "horizontal", "end", SIZE).angles;
    const positive = levelDotLayout(2, 270, "horizontal", "end", SIZE).angles;
    negative.forEach((angle, index) => expect(angle).toBeCloseTo(positive[index], 9));
    expect(levelDotLayout(3, 270, "horizontal", "start", SIZE).angles.every((angle) => angle > 270 && angle < 360)).toBe(true);
  });

  it("starts just beside the bar of the arm and never lies on a bar, for every number of levels, both sides, both bars and many sizes", () => {
    const sizes = [SIZE, { ...SIZE, handle: 100, thickness: 34 }, { ...SIZE, arm: 16 }, { handle: 80, thickness: 80, arm: 24, back: 40 }, { handle: 200, thickness: 120, arm: 60, back: 60 }];
    for (const size of sizes) {
      for (let count = MIN_LEVELS; count <= MAX_LEVELS; count += 1) {
        for (const [anchor, orientation] of [[90, "horizontal"], [270, "horizontal"], [0, "vertical"], [180, "vertical"]]) {
          for (const side of LEVEL_DOTS_SIDES) {
            const layout = levelDotLayout(count, anchor, orientation, side, size);
            expect(layout.angles).toHaveLength(count);
            expect(layout.quarters).toHaveLength(count);
            expect(clearOfBars(layout, anchor, size)).toBe(true);
          }
        }
      }
    }
  });

  it(`puts the levels 1 to ${LEVELS_PER_QUARTER} in the first quarter and the rest in the second, each quarter in the way of reading`, () => {
    const layout = levelDotLayout(MAX_LEVELS, 90, "horizontal", "start", SIZE);
    // Above a horizontal bar with the long arm on the right the levels 1 to 3 start at the short arm on the left: the second quarter comes first.
    expect(layout.quarters).toEqual([1, 1, 1, 0, 0, 0]);
    expect(layout.direction).toBe(-1);
    // Anticlockwise from the right arm (90) over the arm above (0) to the left arm (270): the way from the anchor grows, up to 180 degrees.
    const along = layout.angles.map((angle) => (90 - angle + 360) % 360);
    expect(along.every((value) => value > 0 && value < 180)).toBe(true);
    expect(along.slice(0, 3).every((value) => value > 90 && value < 180)).toBe(true);
    expect(along.slice(3).every((value) => value > 0 && value < 90)).toBe(true);
    // Left to right through the whole half circle: the levels 1 2 3 from the short arm, then 4 5 6 up to the long arm.
    const x = layout.angles.map((angle) => Math.sin((angle * Math.PI) / 180));
    for (let index = 1; index < x.length; index += 1) expect(x[index]).toBeGreaterThan(x[index - 1]);
  });

  it("puts up to three levels in the quarter next to the long arm, and with the long arm on the left the levels 1 to 3 there", () => {
    expect(levelDotLayout(3, 90, "horizontal", "start", SIZE).quarters).toEqual([0, 0, 0]);
    // Long arm on the left (270), above the bar: reading from the left starts in the quarter next to the long arm.
    expect(levelDotLayout(MAX_LEVELS, 270, "horizontal", "start", SIZE).quarters).toEqual([0, 0, 0, 1, 1, 1]);
  });

  it("runs the levels in the way of reading beside a vertical bar too: top to bottom", () => {
    for (const side of LEVEL_DOTS_SIDES) {
      for (const anchor of [0, 180]) {
        const angles = levelDotLayout(MAX_LEVELS, anchor, "vertical", side, SIZE).angles;
        const y = angles.map((angle) => -Math.cos((angle * Math.PI) / 180));
        for (let index = 1; index < y.length; index += 1) expect(y[index]).toBeGreaterThan(y[index - 1]);
      }
    }
  });

  it("shares the room of the band evenly between two marks: the same gap to both ends of the band and between them", () => {
    const layout = levelDotLayout(2, 90, "horizontal", "start", SIZE);
    const [first, second] = layout.angles;
    expect(rel(second, 90)).toBeLessThan(rel(first, 90));
    expect(first).toBeLessThan(second);
    // Symmetric in the quarter (the first as far from the cross arm at the top, 0, as the second from the arm, 90).
    expect(first).toBeCloseTo(rel(second, 90), 9);
    const perDegree = (layout.radius * Math.PI) / 180;
    const bandStart = (Math.asin(layout.band.cut / layout.radius) * 180) / Math.PI;
    const gapEnd = (first - bandStart) * perDegree - layout.mark / 2;
    const gapBetween = (second - first) * perDegree - layout.mark;
    expect(gapEnd).toBeCloseTo(gapBetween, 6);
  });

  it("puts a single mark of a quarter into its middle (four levels: the fourth is alone in its quarter)", () => {
    const layout = levelDotLayout(4, 0, "vertical", "end", SIZE);
    expect(layout.quarters).toEqual([0, 0, 0, 1]);
    // The lower quarter lies between the cross arm on the right (90) and the short arm below (180).
    expect(layout.angles[3]).toBeCloseTo(135, 9);
  });

  it("has no second quarter up to three levels, and one arc per quarter that has marks", () => {
    expect(levelDotLayout(3, 90, "horizontal", "start", SIZE).arcs).toHaveLength(1);
    expect(levelDotLayout(4, 90, "horizontal", "start", SIZE).arcs).toHaveLength(2);
    expect(levelDotLayout(3, 90, "horizontal", "start", SIZE).quarters.every((quarter) => quarter === 0)).toBe(true);
  });

  it("spreads three marks evenly over their quarter, a symmetrical distance from both arms", () => {
    const { angles } = levelDotLayout(MAX_LEVELS, 90, "horizontal", "end", SIZE);
    for (const [first, last] of [[0, 2], [3, 5]]) {
      const gaps = [Math.abs(angles[first + 1] - angles[first]), Math.abs(angles[last] - angles[first + 1])];
      expect(gaps[0]).toBeGreaterThan(0);
      expect(gaps[0]).toBeCloseTo(gaps[1], 9);
    }
    // The marks nearest to the cross arm (the level 3 and the level 4) keep the same distance from it (at 180 here, below the bar).
    expect(Math.abs(rel(angles[2], 180) - rel(angles[3], 180))).toBeLessThan(1e-9);
  });

  it("spreads the two marks of a quarter evenly, not close to its outer arm", () => {
    const layout = levelDotLayout(5, 0, "vertical", "end", SIZE);
    // Clockwise from the upper arm (0) over the right arm (90) to the lower one (180): the upper quarter comes first in the way of reading, the
    // quarters hold 3 and 2 marks; the two of the lower one lie on its two ends, level 5 next to the lower (short) arm, level 4 next to the cross arm.
    expect(layout.quarters).toEqual([0, 0, 0, 1, 1]);
    expect(layout.angles[4] - layout.angles[3]).toBeGreaterThan(0);
    // They lie symmetrically in their quarter, as a lone pair does.
    expect(rel(layout.angles[3], 90)).toBeCloseTo(rel(layout.angles[4], 180), 9);
    const two = levelDotLayout(2, 0, "vertical", "end", SIZE).angles;
    expect(two[0] + two[1]).toBeCloseTo(90, 9);
    expect(layout.angles[4] - layout.angles[3]).toBeCloseTo(two[1] - two[0], 9);
  });

  it("tells each band the quarter it belongs to", () => {
    expect(levelDotLayout(3, 90, "horizontal", "start", SIZE).arcs.map((arc) => arc.quarter)).toEqual([0]);
    const layout = levelDotLayout(MAX_LEVELS, 90, "horizontal", "start", SIZE);
    expect(layout.arcs.map((arc) => arc.quarter).sort()).toEqual([0, 1]);
    // The first band is the one behind the first marks (the quarter that comes first in the way of reading).
    expect(layout.arcs[0].quarter).toBe(layout.quarters[0]);
  });

  it("draws a band behind each quarter with straight ends parallel to the arms, the band as wide as a mark and its room", () => {
    const layout = levelDotLayout(MAX_LEVELS, 90, "horizontal", "start", SIZE);
    expect(layout.arcs).toHaveLength(2);
    expect(layout.band.outer - layout.band.inner).toBeCloseTo(LEVEL_DOT_PX + LEVEL_BAND_EXTRA_PX, 9);
    expect((layout.band.outer + layout.band.inner) / 2).toBeCloseTo(layout.radius, 9);
    // The ends stand `cut` px (half the bar and a gap) from the middle line of the arm beside them, on both edges of the band.
    expect(layout.band.cut).toBe(SIZE.thickness / 2 + LEVEL_BAND_GAP_PX);
    for (const arc of layout.arcs) {
      const numbers = bandPath(layout, arc).match(/-?\d+\.\d+/g).map(Number);
      const origin = (arc.origin * Math.PI) / 180;
      const distance = (x, y) => Math.abs(x * Math.cos(origin) + y * Math.sin(origin));
      expect(distance(numbers[0], numbers[1])).toBeCloseTo(layout.band.cut + layout.band.round, 0);
      expect(distance(numbers[numbers.length - 2], numbers[numbers.length - 1])).toBeCloseTo(layout.band.cut + layout.band.round, 0);
    }
    expect(bandPath(layout, layout.arcs[0])).toMatch(/^M .* A .* L .* A .* Z$/);
    expect(layout.arcs[0].from).not.toBe(layout.arcs[0].to);
  });

  it("keeps the ends of the line off the bars, too", () => {
    const layout = levelDotLayout(MAX_LEVELS, 90, "horizontal", "start", SIZE);
    for (const arc of layout.arcs) {
      for (const angle of [arc.from, arc.to]) expect(barDistance(layout, angle, 90)).toBeGreaterThanOrEqual(SIZE.thickness / 2 + 1);
    }
  });

  it("makes room for a bigger mark: the ring lies further out, the marks keep their distance from the bars", () => {
    const dots = levelDotLayout(MAX_LEVELS, 90, "horizontal", "end", SIZE);
    const icons = levelDotLayout(MAX_LEVELS, 90, "horizontal", "end", { ...SIZE, mark: LEVEL_ICON_PX });
    expect(icons.radius).toBeGreaterThan(dots.radius);
    expect(clearOfBars(icons, 90, { ...SIZE, mark: LEVEL_ICON_PX })).toBe(true);
  });

  it("knows the size of a mark by level_dots", () => {
    expect(levelMarkPx("show")).toBe(LEVEL_DOT_PX);
    expect(levelMarkPx("icons")).toBe(LEVEL_ICON_PX);
    // Both grow with the thickness of the bar, within limits.
    expect(levelMarkPx("icons", 88)).toBe(2 * LEVEL_ICON_PX);
    expect(levelMarkPx("icons", 10)).toBeLessThan(LEVEL_ICON_PX);
    expect(levelMarkPx("show", 120)).toBeGreaterThan(LEVEL_DOT_PX);
    expect(levelMarkPx("show", 10)).toBe(LEVEL_DOT_PX);
    expect(levelMarkPx("show", 1000)).toBeLessThanOrEqual(16);
    expect(LEVEL_ICON_PX).toBeGreaterThan(LEVEL_DOT_PX);
  });

  it("keeps the second quarter inside the card along the bar when the short arm is short", () => {
    const size = { handle: 100, thickness: 60, arm: 60, back: 10 };
    const limited = levelDotLayout(MAX_LEVELS, 90, "horizontal", "start", size);
    const room = size.back + size.handle / 2 - LEVEL_DOT_EDGE_PX;
    for (const angle of limited.angles) expect(Math.abs(limited.radius * Math.sin((angle * Math.PI) / 180))).toBeLessThanOrEqual(room + 1e-6);
    // Up to three levels the short arm does not matter: there is no second quarter.
    expect(levelDotLayout(3, 90, "horizontal", "start", size).radius).toBeGreaterThan(limited.radius);
  });

  it("keeps every dot inside the card across the bar, even for a thick bar and a short cross arm", () => {
    // Where the bar itself leaves no room beside it (arm below about 16 px for a bar as thick as the handle) no layout can fit; not covered here.
    for (const size of [{ handle: 100, thickness: 100, arm: 40 }, { handle: 80, thickness: 80, arm: 24 }, { handle: 140, thickness: 140, arm: 20 }]) {
      for (let count = MIN_LEVELS; count <= MAX_LEVELS; count += 1) {
        const layout = levelDotLayout(count, 90, "horizontal", "start", size);
        const room = size.arm + size.handle / 2 - LEVEL_DOT_EDGE_PX;
        for (const angle of layout.angles) {
          // Across a horizontal bar the distance from the knob is the radius times the cosine of the angle to the top.
          expect(Math.abs(layout.radius * Math.cos((angle * Math.PI) / 180))).toBeLessThanOrEqual(room + 1e-9);
        }
      }
    }
  });

  it("grows the ring for a very thick bar so that the marks still fit between the bars", () => {
    const thick = { handle: 100, thickness: 80, arm: 60 };
    const layout = levelDotLayout(2, 90, "horizontal", "end", thick);
    expect(layout.radius).toBeGreaterThan(50 + 4);
    // The two marks keep their room along the arc (1.2 times their size between the middles).
    const [first, second] = layout.angles;
    const apart = 2 * layout.radius * Math.sin((Math.abs(first - second) * Math.PI) / 360);
    expect(apart).toBeGreaterThanOrEqual(1.2 * layout.mark - 1e-6);
  });

  it("lets a small handle pull the ring further in than a big one", () => {
    const radius = (handle) => levelDotLayout(3, 90, "horizontal", "end", { ...SIZE, handle }).radius;
    expect(radius(30)).toBeLessThan(radius(SIZE.handle));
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

describe("rotiferashift direct select", () => {
  it("reads direct_select from the rotiferashift block, on by default", () => {
    expect(normalizeConfig(base).rotary.direct_select).toBe(true);
    const warn = warnSpy();
    expect(normalizeConfig({ ...base, rotiferashift: { direct_select: false } }).rotary.direct_select).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });
});
