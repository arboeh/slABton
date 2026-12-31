import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeConfig } from "../../src/core/config.js";
import { MODE, MODES } from "../../src/core/constants.js";
import {
  ORBIS_DIRECTIONS, ORBIS_PLACES, ignoredOrbisOptions, nextOption, optionView, orbisCardSize, orbisDiameter, orbisEntities, orbisGridOptions, orbisOptions,
  orbisPlaceCount, orbisRing, orbisRingFor, orbisTextWidth, placeAngle, placeOptions, previousOption, turnTo,
} from "../../src/core/orbis.js";
import { FULL_RING_PLACES, TEXT_ARC_HALF_DEG } from "../../src/core/ring.js";

const ENTITY = "input_select.scene";
const config = (extra = {}) => normalizeConfig({ type: "custom:slabton-card", mode: "orbis", entity: ENTITY, ...extra });
const select = (options) => ({ attributes: { options } });

afterEach(() => vi.restoreAllMocks());

describe("orbis config", () => {
  it("is a mode", () => {
    expect(MODE.ORBIS).toBe("orbis");
    expect(MODES).toContain("orbis");
  });

  it("has a ring of twelve places", () => {
    expect(ORBIS_PLACES).toBe(12);
    expect(ORBIS_PLACES).toBe(FULL_RING_PLACES);
  });

  it("fills in the defaults", () => {
    expect(config()).toMatchObject({
      mode: "orbis", entity: ENTITY, handle_size: 100, handle_shape: "round", ring_band: 26, allow_unavailable_actions: false,
      orbis: { direction: "right", show: "text", labels: {}, icons: {}, states: {} },
    });
  });

  it("reads the block", () => {
    const result = config({
      handle_size: 120,
      orbis: { direction: "left", show: "icon", labels: { Off: "Aus" }, icons: { Off: "mdi:power" }, ring_width: 40 },
    });
    expect(result.handle_size).toBe(120);
    expect(result.ring_band).toBe(40);
    expect(result.orbis).toMatchObject({ direction: "left", show: "icon", labels: { Off: "Aus" }, icons: { Off: "mdi:power" } });
  });

  it("accepts both directions of rotation and throws for another one", () => {
    for (const direction of ORBIS_DIRECTIONS) expect(config({ orbis: { direction } }).orbis.direction).toBe(direction);
    expect(() => config({ orbis: { direction: "top" } })).toThrow(/orbis\.direction/);
  });

  it("throws for a show it does not know", () => {
    expect(() => config({ orbis: { show: "both" } })).toThrow(/orbis\.show/);
  });

  it("needs an entity of a select or input_select", () => {
    expect(() => normalizeConfig({ mode: "orbis" })).toThrow(/entity is required/);
    expect(() => normalizeConfig({ mode: "orbis", entity: "light.lamp" })).toThrow(/select or input_select/);
    expect(config({ entity: "select.scene" }).entity).toBe("select.scene");
    expect(() => normalizeConfig({ mode: "orbis", entity: "scene" })).toThrow(/domain\.object_id/);
  });

  it("throws when the block is not a map", () => {
    expect(() => config({ orbis: "right" })).toThrow(/orbis must be a map/);
  });

  it("clamps the width of the ring", () => {
    expect(config({ orbis: { ring_width: 5 } }).ring_band).toBe(26);
    expect(config({ orbis: { ring_width: 500 } }).ring_band).toBe(48);
  });

  it("warns once for unknown keys of the block and for options of other modes", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    config({ orbis: { wrap: true }, orientation: "vertical", levels: [{}], thickness: 40 });
    const texts = warn.mock.calls.map(([text]) => String(text));
    expect(texts.some((text) => text.includes("orbis.wrap is not a known option"))).toBe(true);
    for (const key of ["orientation", "levels", "thickness"]) expect(texts.some((text) => text.includes(`${key} has no effect in mode "orbis"`))).toBe(true);
  });

  it("keeps the handle round and says so", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(config({ handle_shape: "square" }).handle_shape).toBe("round");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("always round"));
  });

  it("reads the states of the options: color, icon, animation", () => {
    const result = config({ orbis: { states: { Eco: { color: "green", icon: "mdi:leaf", animation: "blink" }, Off: { color: "url(x)" } } } });
    expect(result.orbis.states.Eco).toEqual({ color: "green", icon: "mdi:leaf", animation: "blink", rules: [] });
    // A color that is no plain CSS color is dropped.
    expect(result.orbis.states.Off).toEqual({ color: null, icon: null, animation: null, rules: [] });
  });

  it("throws for an animation it does not know and warns about odd states", () => {
    expect(() => config({ orbis: { states: { Eco: { animation: "spin" } } } })).toThrow(/animation/);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    config({ orbis: { states: { Eco: "green", Off: { size: 3 } } } });
    const texts = warn.mock.calls.map(([text]) => String(text));
    expect(texts.some((text) => text.includes("orbis.states.Eco must be a map"))).toBe(true);
    expect(texts.some((text) => text.includes("orbis.states.Off.size is not a known option"))).toBe(true);
  });

  it("warns and drops `orbis.states` that is not a map", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(config({ orbis: { states: "green" } }).orbis.states).toEqual({});
    expect(config({ orbis: { states: ["Eco"] } }).orbis.states).toEqual({});
    expect(warn.mock.calls.flat().join(" ")).toContain("orbis.states must be a map");
  });

  it("is not tricked by an option called __proto__", () => {
    const result = config({ orbis: { states: JSON.parse('{"__proto__": {"color": "red"}}') } });
    expect(Object.hasOwn(result.orbis.states, "__proto__")).toBe(true);
    expect({}.color).toBeUndefined();
  });
});

describe("orbis options", () => {
  it("takes the non-empty options of the select, twelve at most", () => {
    expect(orbisOptions(select(["A", "", 3, "B"]))).toEqual(["A", "B"]);
    const many = Array.from({ length: 15 }, (_, index) => `O${index}`);
    expect(orbisOptions(select(many))).toHaveLength(12);
    expect(ignoredOrbisOptions(select(many))).toBe(3);
    expect(ignoredOrbisOptions(select(many.slice(0, 12)))).toBe(0);
    expect(orbisOptions(undefined)).toEqual([]);
  });

  it("puts them on twelve slots, the rest without an option", () => {
    const places = placeOptions(["A", "B"]);
    expect(places).toHaveLength(12);
    expect(places.slice(0, 3)).toEqual(["A", "B", null]);
    expect(places.slice(2).every((place) => place === null)).toBe(true);
  });

  it("draws a place for each option, at least one", () => {
    expect(orbisPlaceCount([])).toBe(1);
    expect(orbisPlaceCount(["A"])).toBe(1);
    expect(orbisPlaceCount(["A", "B", "C"])).toBe(3);
    expect(orbisPlaceCount(Array.from({ length: 12 }, (_, index) => `O${index}`))).toBe(12);
  });

  it("steps round the ring: after the last the first", () => {
    const options = ["A", "B", "C"];
    expect(nextOption(options, "A")).toBe("B");
    expect(nextOption(options, "C")).toBe("A");
    expect(previousOption(options, "A")).toBe("C");
    expect(nextOption(options, "unknown")).toBe("A");
    expect(nextOption([], "A")).toBeNull();
    expect(nextOption(["A"], "A")).toBeNull();
  });

  it("says what a place shows", () => {
    const base = config({
      orbis: { labels: { Off: "Aus" }, icons: { Off: "mdi:power", Eco: "mdi:leaf" }, states: { Eco: { color: "green", animation: "pulse" } } },
    });
    expect(optionView(base, "Off")).toMatchObject({ label: "Aus", icon: null, text: "Aus", color: null, animation: null });
    const icons = config({ orbis: { show: "icon", labels: { Off: "Aus" }, icons: { Off: "mdi:power" } } });
    expect(optionView(icons, "Off")).toMatchObject({ label: "Aus", icon: "mdi:power", text: "" });
    expect(optionView(icons, "Eco")).toMatchObject({ label: "Eco", icon: null, text: "Eco" });
    expect(optionView(base, "Eco")).toMatchObject({ color: "green", animation: "pulse" });
    // The icon of a state wins whatever `show` says.
    const state = config({ orbis: { states: { Eco: { icon: "mdi:leaf" } } } });
    expect(optionView(state, "Eco")).toMatchObject({ icon: "mdi:leaf", text: "" });
    // An option called like a property of Object does not pick up the property.
    expect(optionView(base, "constructor")).toMatchObject({ label: "constructor", color: null });
  });
});

describe("orbis geometry", () => {
  it("lays twelve places 30 degrees apart round the handle, the first on top", () => {
    const ring = orbisRing(config());
    expect(ring.places).toHaveLength(12);
    expect(ring.places[0]).toBe(0);
    expect(ring.places[1]).toBe(30);
    expect(ring.band.inner).toBeGreaterThanOrEqual(50);
  });

  it("grows the ring until a place is wide enough", () => {
    const small = orbisRing(config({ handle_size: 40 }));
    expect(small.radius * (Math.PI / 180) * small.step).toBeGreaterThanOrEqual(24);
    expect(orbisRing(config({ handle_size: 140 })).radius).toBeGreaterThan(small.radius);
  });

  it("gives the text of a place the arc of the place on the middle of the band, less a margin", () => {
    const result = config();
    const ring = orbisRing(result);
    const arc = ring.radius * (Math.PI / 180) * 30;
    expect(orbisTextWidth(result)).toBeGreaterThan(arc - 8);
    expect(orbisTextWidth(result)).toBeLessThan(arc);
    // The arc grows with the ring: a bigger handle or a wider band pushes the middle of the band out.
    expect(orbisTextWidth(config({ handle_size: 140 }))).toBeGreaterThan(orbisTextWidth(config({ handle_size: 60 })));
    expect(orbisTextWidth(config({ orbis: { ring_width: 48 } }))).toBeGreaterThan(orbisTextWidth(result));
  });

  it("gives the text of a place at most the arc the text runs on, whatever the number of places", () => {
    const result = config();
    const radius = orbisRing(result).radius;
    const path = radius * (Math.PI / 180) * 2 * TEXT_ARC_HALF_DEG;
    // A place of 80 degrees or more (four places or fewer) is limited by the path of the text; a narrower one by its own arc.
    expect(orbisTextWidth(result, 6)).toBeCloseTo(radius * (Math.PI / 180) * 60 - 4, 6);
    for (const count of [1, 2, 3, 4]) expect(orbisTextWidth(result, count)).toBeCloseTo(path - 4, 6);
    expect(orbisTextWidth(result, 12)).toBeCloseTo(radius * (Math.PI / 180) * 30 - 4, 6);
    expect(orbisTextWidth(result)).toBe(orbisTextWidth(result, 12));
  });

  it("shares the ring between the options without changing its size", () => {
    const result = config();
    const twelve = orbisRing(result);
    for (const count of [1, 2, 4, 6, 12]) {
      const ring = orbisRingFor(result, count);
      expect(ring.places).toHaveLength(count);
      expect(ring.step).toBeCloseTo(360 / count, 9);
      expect(ring.radius).toBe(twelve.radius);
      expect(ring.band).toEqual(twelve.band);
    }
    expect(orbisRingFor(result, 12)).toEqual(twelve);
    expect(orbisDiameter(result)).toBe(Math.ceil(2 * twelve.band.outer));
  });

  it("sizes the card from the ring", () => {
    const result = config();
    expect(orbisDiameter(result)).toBe(Math.ceil(2 * orbisRing(result).band.outer));
    const units = orbisCardSize(result, 50);
    expect(units).toBeGreaterThanOrEqual(Math.ceil(orbisDiameter(result) / 50));
    expect(orbisCardSize(config({ name: "Scene" }), 50)).toBeGreaterThanOrEqual(units);
    expect(orbisGridOptions(config({ handle_size: 140 })).columns).toBeGreaterThanOrEqual(orbisGridOptions(config({ handle_size: 40 })).columns);
    expect(orbisGridOptions(result).min_columns).toBe(orbisGridOptions(result).columns);
  });
});

describe("orbis LED angles", () => {
  it("runs the places clockwise, with direction left the other way", () => {
    expect([0, 1, 11].map((slot) => placeAngle(slot, "right"))).toEqual([0, 30, 330]);
    expect([0, 1, 11].map((slot) => placeAngle(slot, "left"))).toEqual([0, 330, 30]);
  });

  it("spaces the places by the number of places on the ring", () => {
    expect([0, 1, 2, 3].map((slot) => placeAngle(slot, "right", 4))).toEqual([0, 90, 180, 270]);
    expect([0, 1, 2, 3].map((slot) => placeAngle(slot, "left", 4))).toEqual([0, 270, 180, 90]);
    expect([0, 1].map((slot) => placeAngle(slot, "right", 2))).toEqual([0, 180]);
    expect([0, 1, 2, 3, 4, 5].map((slot) => placeAngle(slot, "right", 6))).toEqual([0, 60, 120, 180, 240, 300]);
    expect(placeAngle(0, "left", 1)).toBe(0);
    expect(placeAngle(2, "right", 3)).toBeCloseTo(240, 9);
  });

  it("keeps the way of a step and takes the shorter way otherwise", () => {
    expect(turnTo(90, 0, 1)).toBe(360);
    expect(turnTo(0, 90, -1)).toBe(-270);
    expect(turnTo(0, 330)).toBe(-30);
    expect(turnTo(330, 0)).toBe(360);
    expect(turnTo(390, 30, 1)).toBe(390);
  });
});

describe("orbis warnings", () => {
  it.each(["double_tap_action", "value_text", "handle_position", "handle_icon", "text"])("says once that %s has no effect", (key) => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    config({ [key]: "x" });
    expect(spy.mock.calls.flat().join(" ")).toContain(`${key} has no effect`);
  });

  it("warns about a sign_color that is not a color and drops it", () => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(config({ orbis: { sign_color: "red; x: y" } }).orbis.sign_color).toBeNull();
    expect(spy.mock.calls.flat().join(" ")).toContain("orbis.sign_color");
  });
});

describe("orbis rules and hold action", () => {
  const rule = { entity: "climate.a", attribute: "hvac_action", value: "cooling", color: "blue", icon: "mdi:snowflake", animation: "blink" };
  const states = (hvac) => ({ "climate.a": { state: "cool", attributes: { hvac_action: hvac } } });
  const withRule = () => config({ orbis: { states: { COOL: { color: "teal", rules: [rule] } } } });

  it("lets the first rule that fits change color, icon and animation", () => {
    expect(optionView(withRule(), "COOL", states("cooling"))).toMatchObject({ color: "blue", icon: "mdi:snowflake", text: "", animation: "blink" });
    expect(optionView(withRule(), "COOL", states("idle"))).toMatchObject({ color: "teal", icon: null, text: "COOL", animation: null });
    expect(optionView(withRule(), "COOL")).toMatchObject({ color: "teal", animation: null });
  });

  it("reads the entities of the rules next to the select", () => {
    expect(orbisEntities(withRule())).toEqual([ENTITY, "climate.a"]);
    expect(orbisEntities(config())).toEqual([ENTITY]);
  });

  it("needs an entity in every rule", () => {
    expect(() => config({ orbis: { states: { COOL: { rules: [{ value: "on" }] } } } })).toThrow("orbis.states.COOL.rules[0].entity is required");
  });

  it("takes a hold_action without a warning", () => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = config({ hold_action: { action: "perform-action", perform_action: "script.turn_on" } });
    expect(result.hold_action.perform_action).toBe("script.turn_on");
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("orbis rules order", () => {
  it("takes all effects from the first rule that fits", () => {
    const rules = [{ entity: "sensor.a", value: "on", icon: "mdi:fire" }, { entity: "sensor.a", value: "on", color: "red" }];
    const view = optionView(config({ orbis: { states: { A: { rules } } } }), "A", { "sensor.a": { state: "on" } });
    expect(view).toMatchObject({ icon: "mdi:fire", color: null });
  });
});
