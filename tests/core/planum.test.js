import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { normalizeConfig } from "../../src/core/config.js";
import { halfRingGeometry } from "../../src/core/ring.js";
import {
  FAN_GAP_DEG, FAN_INNER, FAN_OUTER, ITEM_PLACES, MAX_PLANUM_LEVELS, STATUS, expectedStatus, fanPath, itemActions, itemRule, itemSubject, itemView,
  levelBadge, levelIcon, placeAngles, planumEntities, planumOptions, planumPad, planumSources, statusOf, levelColor,
} from "../../src/core/planum.js";

const LAMP = "light.lamp";
const PLUG = "switch.plug";
const SENSOR = "sensor.temperature";
const states = (extra = {}) => ({
  [LAMP]: { entity_id: LAMP, state: "on", attributes: { friendly_name: "Lamp" } },
  [PLUG]: { entity_id: PLUG, state: "off", attributes: { friendly_name: "Plug" } },
  [SENSOR]: { entity_id: SENSOR, state: "21.5", attributes: { friendly_name: "Temperature", unit_of_measurement: "°C" } },
  ...extra,
});
const config = (extra = {}) => normalizeConfig({
  type: "custom:slabton-card",
  mode: "planum",
  levels: [{ name: "A", items: [{ entity: LAMP, icon: "mdi:lightbulb" }, null, { entity: SENSOR }] }, { name: "B", items: [{ entity: PLUG }] }],
  ...extra,
});

let warn;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("planumshift config", () => {
  it("is a mode of its own without an entity", () => {
    const result = config();
    expect(result).toMatchObject({ mode: "planum", entity: null, ring_band: 26, start_level: 0 });
    expect(result).not.toHaveProperty("center_icon");
    expect(warn).not.toHaveBeenCalled();
  });

  it("gives every level ten places, an empty one is null, in the order of the list", () => {
    const [first, second] = config().levels;
    expect(first.items).toHaveLength(ITEM_PLACES);
    expect(first.items[0]).toMatchObject({ entity: LAMP, entities: [LAMP], icon: "mdi:lightbulb", kind: "switch" });
    expect(first.items[1]).toBeNull();
    expect(first.items[2]).toMatchObject({ entity: SENSOR, kind: "display" });
    expect(first.items.slice(3).every((item) => item === null)).toBe(true);
    expect(second.items.filter(Boolean)).toHaveLength(1);
  });

  it("names a level by its number without a name", () => {
    const result = config({ levels: [{ items: [] }, { items: [] }] });
    expect(result.levels.map((level) => level.name)).toEqual(["1", "2"]);
  });

  it("needs two levels at least", () => {
    expect(() => config({ levels: [{ items: [] }] })).toThrow(/levels/);
    expect(() => config({ levels: undefined })).toThrow(/levels/);
  });

  it("keeps eight levels at most", () => {
    const result = config({ levels: Array.from({ length: 10 }, () => ({ items: [] })) });
    expect(MAX_PLANUM_LEVELS).toBe(8);
    expect(result.levels).toHaveLength(8);
    expect(warn).toHaveBeenCalled();
  });

  it("ignores items beyond the ten places, with a note", () => {
    const items = Array.from({ length: 12 }, () => ({ entity: LAMP }));
    const result = config({ levels: [{ items }, { items: [] }] });
    expect(result.levels[0].items).toHaveLength(ITEM_PLACES);
    expect(warn).toHaveBeenCalled();
  });

  it("refuses an item without entity, entities or tap_action", () => {
    expect(() => config({ levels: [{ items: [{ name: "x" }] }, { items: [] }] })).toThrow(/needs an entity/);
  });

  it("accepts an item that only runs an action", () => {
    const result = config({ levels: [{ items: [{ name: "Go", tap_action: { action: "navigate", navigation_path: "/lovelace/0" } }] }, { items: [] }] });
    expect(result.levels[0].items[0]).toMatchObject({ entity: null, entities: [], kind: "display", tap_action: { action: "navigate" } });
  });

  it("groups entities: all switchable makes a switch item", () => {
    const result = config({ levels: [{ items: [{ entities: [LAMP, PLUG, LAMP] }, { entities: [LAMP, SENSOR] }] }, { items: [] }] });
    expect(result.levels[0].items[0]).toMatchObject({ entity: LAMP, entities: [LAMP, PLUG], kind: "switch" });
    expect(result.levels[0].items[1].kind).toBe("display");
  });

  it("lets a toggle or more-info action of an item act on its entity", () => {
    const result = config({ levels: [{ items: [{ entity: SENSOR, tap_action: { action: "toggle" } }] }, { items: [] }] });
    expect(result.levels[0].items[0].tap_action).toMatchObject({ action: "toggle", entity: SENSOR });
  });

  it("starts on the start level, clamped to the levels", () => {
    expect(config({ start_level: 1 }).start_level).toBe(1);
    expect(config({ start_level: 7 }).start_level).toBe(0);
  });

  it("says that center_icon was removed, whatever its value, and drops it", () => {
    for (const value of [true, false, "no"]) {
      warn.mockClear();
      const result = config({ center_icon: value });
      expect(result).not.toHaveProperty("center_icon");
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/center_icon was removed in 2\.1\.0/));
    }
    warn.mockClear();
    config();
    expect(warn).not.toHaveBeenCalled();
  });

  it("shows the level as its icon unless the block says text", () => {
    expect(config().rotary.show).toBe("icon");
    expect(config({ planumshift: { show: "text" } }).rotary.show).toBe("text");
  });

});

describe("planumshift ring_width", () => {
  it("is 26 px unless the block sets it, clamped to 26..48", () => {
    expect(config().ring_band).toBe(26);
    expect(config({ planumshift: { ring_width: 32 } }).ring_band).toBe(32);
    expect(config({ planumshift: { ring_width: 10 } }).ring_band).toBe(26);
    expect(config({ planumshift: { ring_width: 90 } }).ring_band).toBe(48);
    expect(warn).not.toHaveBeenCalled();
  });

  it("gives a wider ring more room", () => {
    expect(planumPad(config({ planumshift: { ring_width: 48 } })).top).toBeGreaterThan(planumPad(config()).top);
  });
});

describe("planumshift helpers", () => {
  it("lists the levels as the options of the dial", () => {
    const result = config();
    expect(planumOptions(result)).toEqual(["0", "1"]);
    const sources = planumSources(result);
    expect(sources).toHaveLength(2);
    expect(sources[0]).toMatchObject({ entity: null, name: "A", show: "icon" });
    expect(sources[0].labels).toEqual({ 0: "A", 1: "B" });
  });

  it("collects every entity of every level once", () => {
    expect(planumEntities(config()).sort()).toEqual([LAMP, PLUG, SENSOR].sort());
  });

  it("puts five places above and five below a horizontal bar, left and right of a vertical one", () => {
    const layout = halfRingGeometry({ handle: 60, thickness: 30 }, { band: 26, placeMin: 24 });
    const horizontal = placeAngles(layout, "horizontal");
    expect(horizontal).toHaveLength(10);
    expect(horizontal.slice(0, 5).every((angle) => Math.cos((angle * Math.PI) / 180) > 0)).toBe(true);
    expect(horizontal.slice(5).every((angle) => Math.cos((angle * Math.PI) / 180) < 0)).toBe(true);
    const vertical = placeAngles(layout, "vertical");
    expect(vertical.slice(0, 5).every((angle) => Math.sin((angle * Math.PI) / 180) < 0)).toBe(true);
    expect(vertical.slice(5).every((angle) => Math.sin((angle * Math.PI) / 180) > 0)).toBe(true);
  });

  it("keeps room round the bar for the ring", () => {
    const pad = planumPad(config());
    expect(pad.top).toBeGreaterThan(0);
    expect(pad.bottom).toBe(pad.top);
    const vertical = planumPad(config({ orientation: "vertical" }));
    expect(vertical.left).toBeGreaterThan(0);
    expect(vertical.right).toBe(vertical.left);
  });
});

describe("planumshift items", () => {
  const item = (raw) => config({ levels: [{ items: [raw] }, { items: [] }] }).levels[0].items[0];

  it("reads on, off, mixed and unavailable from the states", () => {
    expect(statusOf(item({ entity: LAMP }), states())).toBe(STATUS.ON);
    expect(statusOf(item({ entity: PLUG }), states())).toBe(STATUS.OFF);
    expect(statusOf(item({ entities: [LAMP, PLUG] }), states())).toBe(STATUS.MIXED);
    expect(statusOf(item({ entity: PLUG }), states({ [PLUG]: { state: "unavailable", attributes: {} } }))).toBe(STATUS.UNAVAILABLE);
    expect(statusOf(item({ entity: PLUG }), {})).toBe(STATUS.UNAVAILABLE);
    expect(statusOf(item({ name: "Go", tap_action: { action: "navigate", navigation_path: "/x" } }), states())).toBe(STATUS.OFF);
  });

  it("leaves out an unavailable entity of a group", () => {
    const group = item({ entities: [LAMP, PLUG] });
    expect(statusOf(group, states({ [PLUG]: { state: "unavailable", attributes: {} } }))).toBe(STATUS.ON);
  });

  it("shows the icon (the off icon while it is off), else the name of a switch or the state of a display item", () => {
    expect(itemView(item({ entity: PLUG, icon: "mdi:a", icon_off: "mdi:b" }), states())).toMatchObject({ icon: "mdi:b", text: "" });
    expect(itemView(item({ entity: LAMP, icon: "mdi:a", icon_off: "mdi:b" }), states())).toMatchObject({ icon: "mdi:a", status: STATUS.ON });
    expect(itemView(item({ entity: PLUG }), states())).toMatchObject({ icon: null, text: "Plug", name: "Plug" });
    expect(itemView(item({ entity: SENSOR }), states())).toMatchObject({ text: "21.5 °C", name: "Temperature", kind: "display" });
    expect(itemView(item({ entity: SENSOR, name: "Room" }), states()).name).toBe("Room");
  });

  it("takes the status that is forced over the state", () => {
    expect(itemView(item({ entity: PLUG, icon: "mdi:a" }), states(), STATUS.ON)).toMatchObject({ status: STATUS.ON, icon: "mdi:a" });
  });

  it("turns a switch item on or off with a tap and opens more-info on holding", () => {
    const off = item({ entity: PLUG });
    expect(itemActions(off, states(), STATUS.OFF)).toEqual({
      tap: { action: "perform-action", perform_action: "homeassistant.turn_on", target: { entity_id: [PLUG] } },
      hold: { action: "more-info", entity: PLUG },
    });
    expect(itemActions(item({ entity: LAMP }), states(), STATUS.ON).tap).toMatchObject({ perform_action: "homeassistant.turn_off" });
    expect(itemActions(item({ entities: [LAMP, PLUG] }), states(), STATUS.MIXED).tap).toMatchObject({
      perform_action: "homeassistant.turn_on", target: { entity_id: [LAMP, PLUG] },
    });
  });

  it("does not address an entity that is not available", () => {
    const group = item({ entities: [LAMP, PLUG] });
    const gone = states({ [PLUG]: { state: "unavailable", attributes: {} } });
    expect(itemActions(group, gone, STATUS.ON).tap.target.entity_id).toEqual([LAMP]);
  });

  it("opens more-info on a tap of a display item, and does nothing for an unavailable one", () => {
    expect(itemActions(item({ entity: SENSOR }), states(), STATUS.OFF).tap).toEqual({ action: "more-info", entity: SENSOR });
    expect(itemActions(item({ entity: PLUG }), states(), STATUS.UNAVAILABLE)).toEqual({ tap: null, hold: null });
  });

  it("lets the own tap_action win", () => {
    const own = item({ entity: PLUG, tap_action: { action: "navigate", navigation_path: "/x" } });
    expect(itemActions(own, states(), STATUS.OFF).tap).toMatchObject({ action: "navigate" });
    expect(expectedStatus(own, STATUS.OFF)).toBeNull();
  });

  it("expects the opposite status after a tap of a switch item only", () => {
    expect(expectedStatus(item({ entity: PLUG }), STATUS.OFF)).toBe(STATUS.ON);
    expect(expectedStatus(item({ entity: PLUG }), STATUS.ON)).toBe(STATUS.OFF);
    expect(expectedStatus(item({ entities: [LAMP, PLUG] }), STATUS.MIXED)).toBe(STATUS.ON);
    expect(expectedStatus(item({ entity: SENSOR }), STATUS.OFF)).toBeNull();
    expect(expectedStatus(item({ entity: PLUG }), STATUS.UNAVAILABLE)).toBeNull();
  });
});

describe("planumshift rules (states)", () => {
  const DOOR = "binary_sensor.door";
  const item = (raw) => config({ levels: [{ items: [raw] }, { items: [] }] }).levels[0].items[0];
  const withDoor = (state) => states({ [DOOR]: { entity_id: DOOR, state, attributes: {} } });

  it("gives every item a list of rules, empty without states", () => {
    expect(item({ entity: LAMP }).states).toEqual([]);
    expect(item({ entity: LAMP, states: [{ value: "on", color: "green" }] }).states).toHaveLength(1);
  });

  it("reads the state of a single entity for a value, the status for a group", () => {
    const single = item({ entity: SENSOR });
    expect(itemSubject(single, states())).toEqual({ own: "21.5", first: "21.5" });
    const group = item({ entities: [LAMP, PLUG] });
    expect(itemSubject(group, states())).toEqual({ own: STATUS.MIXED, first: "on" });
    expect(itemSubject(item({ entities: [LAMP] }), states()).own).toBe(STATUS.ON);
    const action = item({ name: "Go", tap_action: { action: "navigate", navigation_path: "/x" } });
    expect(itemSubject(action, states())).toEqual({ own: STATUS.OFF, first: undefined });
  });

  it("takes the first rule that fits and lets it change color, icon, animation and badge of the view", () => {
    const sensor = item({
      entity: SENSOR,
      icon: "mdi:thermometer",
      states: [
        { from: 30, color: "red", icon: "mdi:fire", animation: "blink", badge: true },
        { from: 20, color: "orange", animation: "pulse" },
      ],
    });
    expect(itemRule(sensor, states())).toMatchObject({ color: "orange" });
    expect(itemView(sensor, states())).toMatchObject({ color: "orange", animation: "pulse", badge: false, icon: "mdi:thermometer" });
    const hot = states({ [SENSOR]: { state: "31", attributes: {} } });
    expect(itemView(sensor, hot)).toMatchObject({ color: "red", animation: "blink", badge: true, icon: "mdi:fire", text: "" });
    const cool = states({ [SENSOR]: { state: "10", attributes: {} } });
    expect(itemView(sensor, cool)).toMatchObject({ color: null, animation: null, badge: false });
  });

  it("shows the text of an item whose rule has no icon, and the state for a hint", () => {
    const view = itemView(item({ entity: SENSOR, states: [{ from: 1, color: "red" }] }), states());
    expect(view).toMatchObject({ icon: null, text: "21.5 °C", state: "21.5 °C", color: "red" });
  });

  it("judges a rule with an entity of its own by that entity, not by the item", () => {
    const lamp = item({ entity: LAMP, states: [{ entity: DOOR, value: "on", color: "red" }] });
    expect(itemView(lamp, withDoor("off")).color).toBeNull();
    expect(itemView(lamp, withDoor("on")).color).toBe("red");
  });

  it("lets a rule match the status unavailable of a group, and the state unavailable of a single entity", () => {
    const gone = states({ [PLUG]: { state: "unavailable", attributes: {} } });
    expect(itemView(item({ entity: PLUG, states: [{ value: "unavailable", color: "gray" }] }), gone).color).toBe("gray");
    expect(itemView(item({ entities: [PLUG], states: [{ value: "unavailable", color: "gray" }] }), gone).color).toBe("gray");
  });

  it("collects the entities of the rules of items and levels with the entities of the items", () => {
    const result = config({
      levels: [
        { states: [{ entity: DOOR, value: "on", icon: "mdi:door" }], items: [{ entity: LAMP, states: [{ entity: SENSOR, from: 1, color: "red" }] }] },
        { items: [] },
      ],
    });
    expect(planumEntities(result).sort()).toEqual([DOOR, LAMP, SENSOR].sort());
  });

  it("marks a level with a badge by the first item in the order of the places whose rule asks for one", () => {
    const result = config({
      levels: [
        {
          items: [
            { entity: LAMP, states: [{ value: "off", color: "red", badge: true }] },
            { entity: PLUG, states: [{ value: "off", color: "blue", badge: true }, { value: "on", badge: true }] },
            { entity: SENSOR, states: [{ from: 1, color: "green" }] },
          ],
        },
        { items: [{ entity: SENSOR, states: [{ from: 100, badge: true }] }] },
      ],
    });
    const [first, second] = result.levels;
    // The lamp is on: no rule fits it, so the plug (off) gives the badge.
    expect(levelBadge(first, states())).toEqual({ color: "blue" });
    expect(levelBadge(first, states({ [LAMP]: { state: "off", attributes: {} } }))).toEqual({ color: "red" });
    // A rule that fits but has no badge does not count; a badge without a color is { color: null }.
    expect(levelBadge(second, states())).toBeNull();
    expect(levelBadge(second, states({ [SENSOR]: { state: "120", attributes: {} } }))).toEqual({ color: null });
  });

  it("changes the icon of a level with the state of an entity", () => {
    const result = config({
      levels: [
        { name: "Cam", icon: "mdi:cctv", states: [{ entity: DOOR, value: "on", icon: "mdi:door-open" }], items: [] },
        { name: "B", items: [] },
      ],
    });
    expect(levelIcon(result.levels[0], withDoor("off"))).toBe("mdi:cctv");
    expect(levelIcon(result.levels[0], withDoor("on"))).toBe("mdi:door-open");
    expect(levelIcon(result.levels[1], withDoor("on"))).toBeNull();
    const sources = planumSources(result, withDoor("on"));
    expect(sources[0].icon).toBe("mdi:door-open");
    expect(sources[0].icons).toEqual({ 0: "mdi:door-open" });
    expect(planumSources(result)[0].icon).toBe("mdi:cctv");
  });

  it("needs an entity in the rule of a level, and knows no animation there", () => {
    expect(() => config({ levels: [{ states: [{ value: "on", icon: "mdi:x" }], items: [] }, { items: [] }] })).toThrow(/levels\[0\]\.states\[0\]\.entity is required/);
    config({ levels: [{ states: [{ entity: DOOR, value: "on", animation: "blink" }], items: [] }, { items: [] }] });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("levels[0].states[0].animation is not a known option"));
  });
});

describe("planumshift fan of alarms", () => {
  /** The four corners of a piece as `[x, y]`: the two ends of the outer arc, then the two of the inner one. */
  const corners = (path) => {
    const numbers = path.match(/-?\d+(?:\.\d+)?/g).map(Number);
    // M x y, A r r large sweep x y, L x y, A r r large sweep x y.
    return { outer: [[numbers[0], numbers[1]], [numbers[7], numbers[8]]], inner: [[numbers[9], numbers[10]], [numbers[16], numbers[17]]], radii: [numbers[2], numbers[11]] };
  };
  /** Smallest difference of two compass angles in degrees, in -180..180. */
  const away = (a, b) => ((a - b + 540) % 360) - 180;
  /** Compass angle (degrees clockwise from the top) of the point `[x, y]` of the box. */
  const compass = ([x, y]) => ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
  const middle = (points) => compass([(points[0][0] + points[1][0]) / 2, (points[0][1] + points[1][1]) / 2]);

  it("keeps the radii of the pieces as parts of the handle, in a box of 100 units", () => {
    expect([FAN_INNER, FAN_OUTER, FAN_GAP_DEG]).toEqual([0.055, 0.115, 5]);
    const { outer, inner, radii } = corners(fanPath(0, 4));
    expect(radii).toEqual([11.5, 5.5]);
    for (const [x, y] of outer) expect(Math.hypot(x, y)).toBeCloseTo(11.5, 1);
    for (const [x, y] of inner) expect(Math.hypot(x, y)).toBeCloseTo(5.5, 1);
  });

  it.each([0, 45, 90, 180, 270, 315])("points at %i degrees, as the mark of its level does", (angle) => {
    const { outer, inner } = corners(fanPath(angle, 6));
    expect(Math.abs(away(middle(outer), angle))).toBeLessThan(1);
    expect(Math.abs(away(middle(inner), angle))).toBeLessThan(1);
  });

  it("is as wide as its share of the circle less the gap", () => {
    for (const count of [2, 3, 5, 8]) {
      const { outer } = corners(fanPath(0, count));
      const span = (compass(outer[1]) - compass(outer[0]) + 360) % 360;
      expect(Math.abs(span - (360 / count - FAN_GAP_DEG)), String(count)).toBeLessThan(1);
    }
  });

  it("leaves a gap between the pieces of a full circle", () => {
    const first = corners(fanPath(0, 4)).outer;
    const second = corners(fanPath(90, 4)).outer;
    const gap = (compass(second[0]) - compass(first[1]) + 360) % 360;
    expect(Math.abs(gap - FAN_GAP_DEG)).toBeLessThan(1);
  });

  it("draws the piece that is wider than half a circle with the large arc flag", () => {
    expect(fanPath(0, 2)).toContain("A11.5 11.5 0 0 1");
    expect(fanPath(0, 1)).toContain("A11.5 11.5 0 1 1");
  });
});

describe("planumshift actions without an entity", () => {
  it.each(["more-info", "toggle"])("drops a level's %s hold_action, with a note", (action) => {
    const result = config({ levels: [{ items: [], hold_action: { action } }, { items: [] }] });
    expect(result.levels[0].hold_action).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("levels[0].hold_action acts on an entity"));
  });
});

describe("planumshift colors of levels and places", () => {
  const DOOR = "binary_sensor.door";
  const MOVE = "sensor.position";
  const at = (door, position) => states({ [DOOR]: { state: door, attributes: {} }, [MOVE]: { state: position, attributes: {} } });
  const levels = [
    {
      color: "green",
      icon: "mdi:cctv",
      states: [{ entity: MOVE, value: "back", icon: "mdi:arrow-down" }, { entity: DOOR, value: "on", color: "red" }],
      items: [{ entity: LAMP, color: "blue" }],
    },
    { items: [] },
  ];

  it("keeps the fixed colors of a level and of a place", () => {
    const result = config({ levels });
    expect(result.levels[0].color).toBe("green");
    expect(result.levels[0].items[0].color).toBe("blue");
    expect(result.levels[1].color).toBeNull();
  });

  it("takes the color of a level from the first rule that sets one, else its own", () => {
    const [level, plain] = config({ levels }).levels;
    expect(levelColor(level, at("off", "back"))).toBe("green");
    expect(levelColor(level, at("on", "back"))).toBe("red");
    // The rule of the icon does not hide the rule of the color.
    expect(levelIcon(level, at("on", "back"))).toBe("mdi:arrow-down");
    expect(levelColor(plain, at("on", "back"))).toBeNull();
    expect(planumEntities(config({ levels }))).toEqual(expect.arrayContaining([DOOR, MOVE]));
  });

  it("drops a color that is no color, with a note", () => {
    const result = config({ levels: [{ color: "url(x)", items: [{ entity: LAMP, color: "a;b" }] }, { items: [] }] });
    expect(result.levels[0].color).toBeNull();
    expect(result.levels[0].items[0].color).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("levels[0].color is not accepted"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("levels[0].items[0].color is not accepted"));
  });
});
