import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_RULES, RULE_ANIMATIONS, matchRule, normalizeRules, ruleEntities } from "../../src/core/rules.js";

const deps = { checkEntity: (value) => value };
const read = (raw, options = {}) => normalizeRules(raw, "states", { deps, ...options });
const st = (entity, state) => ({ [entity]: { entity_id: entity, state, attributes: {} } });

let warn;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("normalizeRules", () => {
  it("gives no rules without the option", () => {
    expect(read(undefined)).toEqual([]);
    expect(read(null)).toEqual([]);
  });

  it("reads value rules with their effects", () => {
    const [rule] = read([{ value: "open", color: "red", icon: "mdi:door-open", animation: "pulse", badge: true }]);
    expect(rule).toEqual({ entity: null, attribute: null, value: "open", from: null, color: "red", icon: "mdi:door-open", animation: "pulse", badge: true });
  });

  it("reads from rules as numbers, also a number written as text", () => {
    expect(read([{ from: 80 }, { from: "12.5" }, { from: -3 }]).map((rule) => rule.from)).toEqual([80, 12.5, -3]);
  });

  it("takes a YAML boolean value as on / off and a number as its text", () => {
    expect(read([{ value: true }, { value: false }, { value: 3 }]).map((rule) => rule.value)).toEqual(["on", "off", "3"]);
  });

  it("names the entity of a rule and checks it", () => {
    const check = vi.fn((value) => value);
    const [rule] = normalizeRules([{ entity: "sensor.a", value: "on" }], "states", { deps: { checkEntity: check } });
    expect(rule.entity).toBe("sensor.a");
    expect(check).toHaveBeenCalledWith("sensor.a", "states[0].entity");
  });

  it("refuses a rule that has both value and from, or neither", () => {
    expect(() => read([{ value: "on", from: 1 }])).toThrow(/exactly one of value and from/);
    expect(() => read([{ color: "red" }])).toThrow(/exactly one of value and from/);
  });

  it.each([[""], ["warm"], [Number.NaN], [true], [[]]])("refuses %j as from", (from) => {
    expect(() => read([{ from }])).toThrow(/from must be a number/);
  });

  it.each([[""], [{}], [Number.NaN]])("refuses %j as value", (value) => {
    expect(() => read([{ value }])).toThrow(/value must be/);
  });

  it("refuses a list that is none and a rule that is no map", () => {
    expect(() => read({ value: "on" })).toThrow(/must be a list of rules/);
    expect(() => read(["on"])).toThrow(/states\[0\] must be a map/);
  });

  it("refuses an animation that is not known", () => {
    expect(RULE_ANIMATIONS).toEqual(["pulse", "blink"]);
    expect(() => read([{ value: "on", animation: "spin" }])).toThrow(/animation/);
    expect(read([{ value: "on", animation: "blink" }])[0].animation).toBe("blink");
  });

  it("drops a color that is not accepted, with a note", () => {
    expect(read([{ value: "on", color: "url(https://x.test/a.png)" }])[0].color).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("states[0].color is not accepted"));
  });

  it("reads badge as a boolean only", () => {
    expect(read([{ value: "on", badge: "yes" }])[0].badge).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("states[0].badge must be true or false"));
  });

  it("ignores an option the place does not know, with a note: a level has no badge", () => {
    const [rule] = read([{ value: "on", badge: true, color: "red" }], { allowed: ["color", "icon", "animation"] });
    expect(rule).toMatchObject({ color: "red", badge: false });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("states[0].badge is not a known option"));
  });

  it("needs an entity where the place has none of its own", () => {
    expect(() => read([{ value: "on", icon: "mdi:x" }], { entityRequired: true, allowed: ["icon"] })).toThrow(/entity is required/);
    expect(read([{ entity: "sensor.a", value: "on", icon: "mdi:x" }], { entityRequired: true, allowed: ["icon"] })[0].icon).toBe("mdi:x");
  });

  it("keeps ten rules at most", () => {
    const rules = read(Array.from({ length: MAX_RULES + 3 }, () => ({ value: "on" })));
    expect(rules).toHaveLength(MAX_RULES);
    expect(warn).toHaveBeenCalled();
  });

  it("collects the entities of the rules once each", () => {
    const rules = read([{ entity: "sensor.a", value: "1" }, { value: "2" }, { entity: "sensor.a", from: 3 }, { entity: "sensor.b", value: "x" }]);
    expect(ruleEntities(rules)).toEqual(["sensor.a", "sensor.b"]);
  });
});

describe("matchRule", () => {
  it("takes the first rule that fits", () => {
    const rules = read([{ from: 90, color: "red" }, { from: 50, color: "orange" }, { value: "unknown", color: "gray" }]);
    expect(matchRule(rules, { own: "95", first: "95" }, {})?.color).toBe("red");
    expect(matchRule(rules, { own: "60", first: "60" }, {})?.color).toBe("orange");
    expect(matchRule(rules, { own: "unknown", first: "unknown" }, {})?.color).toBe("gray");
  });

  it("gives null when none fits", () => {
    expect(matchRule(read([{ from: 50 }]), { own: "10", first: "10" }, {})).toBeNull();
    expect(matchRule([], { own: "on" }, {})).toBeNull();
  });

  it("compares a value as text, exactly", () => {
    const rules = read([{ value: "on", color: "green" }]);
    expect(matchRule(rules, { own: "on" }, {})).not.toBeNull();
    expect(matchRule(rules, { own: "On" }, {})).toBeNull();
    expect(matchRule(read([{ value: 3 }]), { own: "3" }, {})).not.toBeNull();
  });

  it("lets from reach a number only: a state that is no number does not fit", () => {
    const rules = read([{ from: 0 }]);
    for (const first of ["unavailable", "unknown", "", "abc", undefined]) expect(matchRule(rules, { first }, {}), String(first)).toBeNull();
    expect(matchRule(rules, { first: "0" }, {})).not.toBeNull();
    expect(matchRule(rules, { first: "-0.5" }, {})).toBeNull();
  });

  it("reads own for a value and first for a from", () => {
    expect(matchRule(read([{ value: "mixed" }]), { own: "mixed", first: "on" }, {})).not.toBeNull();
    expect(matchRule(read([{ from: 5 }]), { own: "mixed", first: "7" }, {})).not.toBeNull();
  });

  it("reads the entity of the rule when it names one", () => {
    const rules = read([{ entity: "binary_sensor.door", value: "on", color: "red" }, { entity: "sensor.power", from: 100, color: "orange" }]);
    const states = { ...st("binary_sensor.door", "off"), ...st("sensor.power", "150") };
    expect(matchRule(rules, { own: "on", first: "on" }, states)?.color).toBe("orange");
    expect(matchRule(rules, { own: "x" }, { ...states, ...st("binary_sensor.door", "on") })?.color).toBe("red");
  });

  it("does not fit an entity that Home Assistant does not know", () => {
    expect(matchRule(read([{ entity: "sensor.gone", value: "on" }]), { own: "on" }, {})).toBeNull();
    expect(matchRule(read([{ entity: "sensor.gone", value: "on" }]), { own: "on" }, undefined)).toBeNull();
  });
});

describe("rules on an attribute", () => {
  const climate = (attributes) => ({ "climate.a": { entity_id: "climate.a", state: "cool", attributes } });
  const fits = (rule, attributes) => matchRule(read([{ entity: "climate.a", color: "red", ...rule }]), {}, climate(attributes)) != null;

  it("reads the attribute instead of the state", () => {
    expect(fits({ attribute: "hvac_action", value: "cooling" }, { hvac_action: "cooling" })).toBe(true);
    expect(fits({ attribute: "hvac_action", value: "cooling" }, { hvac_action: "idle" })).toBe(false);
    expect(fits({ attribute: "hvac_action", value: "cool" }, {})).toBe(false);
  });

  it("compares numbers and on / off", () => {
    expect(fits({ attribute: "temperature", from: 20 }, { temperature: 21.5 })).toBe(true);
    expect(fits({ attribute: "temperature", from: 20 }, { temperature: 19 })).toBe(false);
    expect(fits({ attribute: "fan", value: true }, { fan: true })).toBe(true);
  });

  it("needs an entity", () => {
    expect(() => read([{ attribute: "hvac_action", value: "cooling" }])).toThrow("attribute needs an entity");
  });
});

describe("attribute that is no text", () => {
  it("throws", () => {
    expect(() => read([{ entity: "sensor.a", attribute: 5, value: "on" }])).toThrow("attribute must be a text");
  });
});
