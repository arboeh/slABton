import { describe, expect, it, vi } from "vitest";
import de from "../../src/core/locales/de.json";
import en from "../../src/core/locales/en.json";
import { PRESETS, normalizeConfig } from "../../src/core/config.js";
import {
  HA_MANAGED_KEYS, NONE_TEMPLATE_ID, STUB_DOMAINS, TEMPLATES, entityFilter, findTemplate, isEntityFor, isOptionalEntityFor,
  isUntouchedConfig,
} from "../../src/core/templates.js";

const withEntity = TEMPLATES.filter((template) => template.build);
/** What the tiles write instead of the legacy `preset:` key (the values of the presets they replace). */
const THERMOMETER_OPTIONS = { min: -10, max: 40, unit: "°C", icon: "mdi:thermometer", decimals: 1 };
const BATTERY_OPTIONS = { min: 0, max: 100, unit: "%", icon: "mdi:battery", decimals: 0 };
const SAMPLE_MODES = {
  clock: "clock", timer: "timer", lock: "lock", thermometer: "value", thermostat: "state", shutter: "value", balance: "value", volume: "value", player: "state", light: "value", battery: "value",
  gradient: "value", thresholds: "value", power: "value", double: "value", traverseshift: "traverse", rotaryshift: "rotary", rotiferashift: "rotifera",
  planumshift: "planum", orbis: "orbis",
};

describe("catalog", () => {
  it("has the phase A and B templates in order with unique ids", () => {
    const ids = TEMPLATES.map((template) => template.id);
    expect(ids).toEqual([
      "none", "clock", "timer", "lock", "thermometer", "thermostat", "shutter", "balance", "volume", "player", "light", "battery",
      "gradient", "thresholds", "power", "double", "traverseshift", "rotaryshift", "rotiferashift", "planumshift", "orbis",
    ]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("is frozen", () => {
    expect(Object.isFrozen(TEMPLATES)).toBe(true);
    expect(Object.isFrozen(TEMPLATES[0])).toBe(true);
  });

  it("has label and description keys in both languages", () => {
    for (const template of TEMPLATES) {
      for (const key of [template.labelKey, template.descriptionKey]) {
        expect(typeof en[key], key).toBe("string");
        expect(typeof de[key], key).toBe("string");
      }
    }
  });

  it("takes the stub domains from the none entry", () => {
    expect(STUB_DOMAINS).toEqual(["input_select", "select", "switch", "input_boolean", "light"]);
    expect(findTemplate(NONE_TEMPLATE_ID).stubDomains).toBe(STUB_DOMAINS);
    expect(findTemplate(NONE_TEMPLATE_ID).build).toBeNull();
  });
});

describe("build", () => {
  const entityOf = (template) => template.sample.entity;

  it.each(withEntity.map((template) => [template.id, template]))("%s expands to a config the card accepts", (id, template) => {
    const config = template.build(entityOf(template));
    const normalized = normalizeConfig({ type: "custom:slabton-card", ...config });
    expect(normalized.mode).toBe(SAMPLE_MODES[id]);
  });

  it("asks for an entity exactly where the config needs one", () => {
    expect(findTemplate("clock").entity).toBeNull();
    for (const id of ["timer", "lock", "thermometer", "thermostat", "shutter", "volume", "player", "light", "battery", "gradient", "thresholds", "power", "double"]) {
      expect(findTemplate(id).entity.domains.length).toBeGreaterThan(0);
    }
  });

  it("expands the thermostat to a bar that reads the measured temperature in the state mode", () => {
    const config = findTemplate("thermostat").build("climate.living_room");
    expect(config).toEqual({
      entity: "climate.living_room", bar: { attribute: "current_temperature", unit: "°C" }, value_text: { template: "{value}" },
    });
    expect(config).not.toHaveProperty("mode");
    const normalized = normalizeConfig(config);
    expect(normalized).toMatchObject({ mode: "state", bar_attribute: "current_temperature", unit: "°C" });
  });

  it("expands the shutter to a vertical segmented cover bar", () => {
    const config = findTemplate("shutter").build("cover.living_room");
    expect(config).toMatchObject({ entity: "cover.living_room", mode: "value", orientation: "vertical" });
    const normalized = normalizeConfig(config);
    expect(normalized.bar_segments).toEqual({
      count: 10,
      gap: 3,
      on_color: "var(--slabton-shutter-open-color, #2196f3)",
      off_color: "var(--slabton-shutter-closed-color, #757575)",
    });
    expect(normalized).toMatchObject({ mode: "value", orientation: "vertical", unit: "%", decimals: 0 });
  });

  it("writes the shutter colors as CSS variables with the old hex values as fallback", () => {
    const { segments } = findTemplate("shutter").build("cover.living_room").bar;
    expect(segments.on_color).toBe("var(--slabton-shutter-open-color, #2196f3)");
    expect(segments.off_color).toBe("var(--slabton-shutter-closed-color, #757575)");
  });

  it("expands the light to a brightness bar that is set explicitly in the value mode", () => {
    const config = findTemplate("light").build("light.lamp");
    expect(config).toEqual({ entity: "light.lamp", mode: "value", bar: { attribute: "brightness", unit: "%" } });
    expect(normalizeConfig(config)).toMatchObject({
      mode: "value", settable_attribute: "brightness", bar_entity: null, drag: true, unit: "%", decimals: 0, min: 0, max: 100, step: 1,
    });
  });

  it("expands the volume to a volume bar that is set explicitly in the value mode", () => {
    const config = findTemplate("volume").build("media_player.tv");
    expect(config).toEqual({ entity: "media_player.tv", mode: "value", bar: { attribute: "volume_level", unit: "%" } });
    expect(normalizeConfig(config)).toMatchObject({ mode: "value", settable_attribute: "volume_level", drag: true, step: 1 });
  });

  it("expands the player to a stickshift of media keys in the state mode", () => {
    const config = findTemplate("player").build("media_player.tv");
    expect(config).toEqual({ entity: "media_player.tv", mode: "state", stickshift: true });
    expect(normalizeConfig(config)).toMatchObject({ mode: "state", entity: "media_player.tv", states: [], drag: true });
    expect(normalizeConfig(config).stickshift).not.toBeNull();
  });

  it("gives the player sample every key: rev, stop, pause, play and ff", () => {
    const { sample, icon } = findTemplate("player");
    expect(icon).toBe("mdi:play-pause");
    expect(sample.entity).toMatch(/^media_player\./);
    for (const bit of [16, 4096, 1, 16384, 32]) expect(sample.attributes.supported_features & bit, String(bit)).toBe(bit);
    expect(sample.state).toBe("playing");
  });

  it("keeps the sample of the light and the volume tile at 60 percent", () => {
    expect(findTemplate("light").sample.attributes.brightness).toBe(153);
    expect(findTemplate("volume").sample.attributes.volume_level).toBe(0.6);
  });

  it("expands the battery to the soc range, written out without the preset key", () => {
    const config = findTemplate("battery").build("sensor.battery");
    expect(config).toEqual({ entity: "sensor.battery", mode: "value", ...BATTERY_OPTIONS });
    expect(config).not.toHaveProperty("preset");
    expect(normalizeConfig(config)).toMatchObject(BATTERY_OPTIONS);
  });

  it("writes the same values as the presets it replaces, so the look stays the same", () => {
    expect(THERMOMETER_OPTIONS).toEqual(PRESETS.thermometer);
    expect(BATTERY_OPTIONS).toEqual(PRESETS.soc);
    const legacy = (preset) => normalizeConfig({ entity: "sensor.a", mode: "value", preset });
    const fromTile = (id) => normalizeConfig(findTemplate(id).build("sensor.a"));
    // `preset` (the name) and `range_set` (min / max given explicitly) differ by design; only a settable entity reads `range_set`.
    const lookOf = (normalized) => Object.fromEntries(Object.entries(normalized).filter(([key]) => key !== "preset" && key !== "range_set"));
    for (const [id, preset] of [["thermometer", "thermometer"], ["battery", "soc"]]) {
      expect(lookOf(fromTile(id)), id).toEqual(lookOf(legacy(preset)));
    }
  });

  it("puts the chosen charging entity of the battery into the bar, and nothing without one", () => {
    const battery = findTemplate("battery");
    const withCharging = battery.build("sensor.battery", "binary_sensor.charging");
    expect(withCharging).toEqual({
      entity: "sensor.battery", mode: "value", ...BATTERY_OPTIONS, bar: { charging_entity: "binary_sensor.charging" },
    });
    expect(normalizeConfig(withCharging)).toMatchObject({ ...BATTERY_OPTIONS, bar_charging_entity: "binary_sensor.charging" });
    for (const none of [undefined, null, ""]) {
      expect(battery.build("sensor.battery", none), String(none)).toEqual({ entity: "sensor.battery", mode: "value", ...BATTERY_OPTIONS });
    }
    expect(normalizeConfig(battery.build("sensor.battery")).bar_charging_entity).toBeNull();
  });

  it("expands the gradient to a blue-green-red fill over 0..100 that the card accepts without a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const config = findTemplate("gradient").build("sensor.humidity");
    expect(config).toEqual({
      entity: "sensor.humidity",
      mode: "value",
      min: 0,
      max: 100,
      bar: { gradient: [{ value: 0, color: "#2196f3" }, { value: 50, color: "#4caf50" }, { value: 100, color: "#f44336" }] },
    });
    const normalized = normalizeConfig(config);
    expect(normalized.bar_gradient).toEqual(config.bar.gradient);
    expect(normalized).toMatchObject({ mode: "value", min: 0, max: 100 });
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("expands the thresholds to green, yellow and red steps that the card accepts without a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const config = findTemplate("thresholds").build("sensor.level");
    expect(config).toEqual({
      entity: "sensor.level",
      mode: "value",
      min: 0,
      max: 100,
      thresholds: [{ from: 0, color: "#4caf50" }, { from: 60, color: "#ffc107" }, { from: 85, color: "#f44336" }],
    });
    expect(normalizeConfig(config).thresholds).toEqual(config.thresholds);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("expands the power to a slim handle-free bar with the energy range and the value at the end", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const config = findTemplate("power").build("sensor.home_power");
    expect(config).toEqual({
      entity: "sensor.home_power",
      mode: "value",
      ...PRESETS.energy,
      thickness: 32,
      handle_shape: "none",
      handle_content: "none",
      fill_color: "#ff9800",
      value_text: { template: "{value}", align: "end", valign: "center" },
    });
    expect(config).not.toHaveProperty("preset");
    expect(normalizeConfig(config)).toMatchObject({
      ...PRESETS.energy, thickness: 32, handle_shape: "none", handle_content: "none", fill_color: "#ff9800", drag: false, bar_text: "{value}",
    });
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("asks the gradient and thresholds for sensors only (a settable entity has its own range) and the power for a power sensor", () => {
    for (const id of ["gradient", "thresholds"]) {
      expect(entityFilter(findTemplate(id).entity), id).toEqual([{ domain: ["sensor"] }]);
      expect(isEntityFor(findTemplate(id), "sensor.level"), id).toBe(true);
      expect(isEntityFor(findTemplate(id), "input_number.level"), id).toBe(false);
      expect(isEntityFor(findTemplate(id), "number.level"), id).toBe(false);
      expect(isEntityFor(findTemplate(id), "light.lamp"), id).toBe(false);
    }
    expect(entityFilter(findTemplate("power").entity)).toEqual([{ domain: ["sensor"], device_class: ["power"] }]);
    expect(isEntityFor(findTemplate("power"), "sensor.home_power")).toBe(true);
    expect(isEntityFor(findTemplate("power"), "input_number.level")).toBe(false);
  });

  it("builds new gradient, threshold and power objects for every call", () => {
    const gradient = findTemplate("gradient").build("sensor.a");
    gradient.bar.gradient[0].color = "red";
    expect(findTemplate("gradient").build("sensor.a").bar.gradient[0].color).toBe("#2196f3");
    const thresholds = findTemplate("thresholds").build("sensor.a");
    thresholds.thresholds[0].color = "red";
    expect(findTemplate("thresholds").build("sensor.a").thresholds[0].color).toBe("#4caf50");
    const power = findTemplate("power").build("sensor.a");
    power.value_text.align = "start";
    expect(findTemplate("power").build("sensor.a").value_text.align).toBe("end");
  });

  it("expands the double bar to two sides in the value mode, the second one from the optional entity", () => {
    const double = findTemplate("double");
    const same = double.build("sensor.a");
    expect(same).toEqual({ mode: "value", double: { start: { entity: "sensor.a" }, end: { entity: "sensor.a" } } });
    const two = double.build("sensor.a", "input_number.b");
    expect(two).toEqual({ mode: "value", double: { start: { entity: "sensor.a" }, end: { entity: "input_number.b" } } });
    expect(two).not.toHaveProperty("entity");
    for (const none of [undefined, null, ""]) expect(double.build("sensor.a", none).double.end.entity, String(none)).toBe("sensor.a");
    const normalized = normalizeConfig(two);
    expect(normalized.mode).toBe("value");
    expect(normalized.double).toMatchObject({ start: { entity: "sensor.a", min: 0, max: 100 }, end: { entity: "input_number.b", min: 0, max: 100 } });
  });

  it("asks the double bar for numeric entities twice, the second question optional", () => {
    const double = findTemplate("double");
    expect(double.entity.domains).toEqual(["sensor", "input_number", "number"]);
    expect(double.optional).toEqual({ labelKey: "editor.template.double_end_entity", domains: ["sensor", "input_number", "number"] });
    expect(isEntityFor(double, "sensor.power")).toBe(true);
    expect(isEntityFor(double, "light.lamp")).toBe(false);
    expect(isOptionalEntityFor(double, "number.limit")).toBe(true);
    expect(isOptionalEntityFor(double, "binary_sensor.x")).toBe(false);
    expect(typeof en[double.optional.labelKey]).toBe("string");
    expect(typeof de[double.optional.labelKey]).toBe("string");
  });

  it("builds a new bar object for every call", () => {
    const battery = findTemplate("battery");
    const first = battery.build("sensor.a", "binary_sensor.c");
    first.bar.charging_entity = "x.y";
    expect(battery.build("sensor.a", "binary_sensor.c").bar.charging_entity).toBe("binary_sensor.c");
  });

  it("ignores a second argument where the template asks no second question", () => {
    expect(findTemplate("lock").build("lock.door", "binary_sensor.x")).toEqual({ entity: "lock.door", mode: "lock" });
    expect(findTemplate("thermometer").build("sensor.t", "binary_sensor.x")).toEqual({ entity: "sensor.t", mode: "value", ...THERMOMETER_OPTIONS });
  });

  it("builds the new templates without touching their input or sharing nested objects", () => {
    const first = findTemplate("shutter").build("cover.a");
    first.bar.segments.count = 99;
    expect(findTemplate("shutter").build("cover.a").bar.segments.count).toBe(10);
    const thermostat = findTemplate("thermostat").build("climate.a");
    thermostat.bar.unit = "x";
    expect(findTemplate("thermostat").build("climate.a").bar.unit).toBe("°C");
  });

  it("returns a new object on every call and keeps no reference to the template", () => {
    const timer = findTemplate("timer");
    const first = timer.build("timer.a");
    const second = timer.build("timer.a");
    expect(first).toEqual(second);
    expect(first).not.toBe(second);
    first.mode = "changed";
    expect(timer.build("timer.a").mode).toBe("timer");
  });

  it("never carries a type (HA owns it) and puts the entity in", () => {
    expect(findTemplate("clock").build()).toEqual({ mode: "clock" });
    expect(findTemplate("lock").build("lock.door")).toEqual({ entity: "lock.door", mode: "lock" });
    expect(findTemplate("thermometer").build("sensor.t")).toEqual({ entity: "sensor.t", mode: "value", ...THERMOMETER_OPTIONS });
    for (const template of withEntity) expect(template.build(entityOf(template))).not.toHaveProperty("type");
  });

  it("keeps the thermometer values and icon without the preset key", () => {
    const config = findTemplate("thermometer").build("sensor.t");
    expect(config).not.toHaveProperty("preset");
    expect(normalizeConfig(config)).toMatchObject(THERMOMETER_OPTIONS);
  });

  it("writes no preset key in any tile (the quick start no longer uses the legacy option)", () => {
    for (const template of withEntity) {
      expect(template.build(template.sample.entity, "binary_sensor.x"), template.id).not.toHaveProperty("preset");
    }
  });
});

describe("optional question", () => {
  const battery = findTemplate("battery");

  it("is asked by the battery (sensors and binary sensors) and the double bar only, with a label in both languages", () => {
    for (const template of TEMPLATES) {
      if (!["battery", "double"].includes(template.id)) expect(template.optional, template.id).toBeNull();
    }
    expect(battery.optional).toEqual({ labelKey: "editor.template.charging_entity", domains: ["sensor", "binary_sensor"] });
    expect(typeof en[battery.optional.labelKey]).toBe("string");
    expect(typeof de[battery.optional.labelKey]).toBe("string");
    expect(Object.isFrozen(battery.optional)).toBe(true);
  });

  it("builds the ha-form filter from the catalog", () => {
    expect(entityFilter(battery.optional)).toEqual([{ domain: ["sensor", "binary_sensor"] }]);
  });

  it("accepts only entities of the asked domains", () => {
    expect(isOptionalEntityFor(battery, "binary_sensor.charging")).toBe(true);
    expect(isOptionalEntityFor(battery, "sensor.phone_battery_state")).toBe(true);
    expect(isOptionalEntityFor(battery, "input_select.battery_state")).toBe(false);
    expect(isOptionalEntityFor(battery, "binary_sensor.")).toBe(false);
    expect(isOptionalEntityFor(battery, "binary_sensor.a.b")).toBe(false);
    expect(isOptionalEntityFor(battery, "binary_sensor.<b>")).toBe(false);
    expect(isOptionalEntityFor(battery, "")).toBe(false);
    expect(isOptionalEntityFor(battery, undefined)).toBe(false);
  });

  it("is never true for a template without the question", () => {
    expect(isOptionalEntityFor(findTemplate("lock"), "lock.door")).toBe(false);
    expect(isOptionalEntityFor(findTemplate("clock"), "binary_sensor.x")).toBe(false);
    expect(isOptionalEntityFor(undefined, "binary_sensor.x")).toBe(false);
  });

  it("leaves the first question as it was", () => {
    expect(isEntityFor(battery, "sensor.battery")).toBe(true);
    expect(isEntityFor(battery, "binary_sensor.charging")).toBe(false);
  });
});

describe("isUntouchedConfig", () => {
  it("accepts type, entity, name and the HA-managed keys", () => {
    expect(isUntouchedConfig({})).toBe(true);
    expect(isUntouchedConfig({ type: "custom:slabton-card", entity: "" })).toBe(true);
    expect(isUntouchedConfig({ type: "x", entity: "switch.a", name: "A" })).toBe(true);
    expect(isUntouchedConfig(Object.fromEntries(HA_MANAGED_KEYS.map((key) => [key, 1])))).toBe(true);
  });

  it("rejects any other option", () => {
    expect(isUntouchedConfig({ entity: "switch.a", thickness: 40 })).toBe(false);
    expect(isUntouchedConfig({ mode: "clock" })).toBe(false);
  });

  it("rejects values that are not a config", () => {
    for (const value of [null, undefined, "x", 3, []]) expect(isUntouchedConfig(value)).toBe(false);
  });
});

describe("entity question", () => {
  it("builds the ha-form filter from the catalog", () => {
    expect(entityFilter(findTemplate("thermometer").entity)).toEqual([{ domain: ["sensor"], device_class: ["temperature"] }]);
    expect(entityFilter(findTemplate("lock").entity)).toEqual([{ domain: ["lock", "alarm_control_panel"] }]);
    expect(entityFilter(findTemplate("thermostat").entity)).toEqual([{ domain: ["climate"] }]);
    expect(entityFilter(findTemplate("shutter").entity)).toEqual([{ domain: ["cover"] }]);
    expect(entityFilter(findTemplate("battery").entity)).toEqual([{ domain: ["sensor"], device_class: ["battery"] }]);
    expect(entityFilter(findTemplate("volume").entity)).toEqual([{ domain: ["media_player"] }]);
    expect(entityFilter(findTemplate("player").entity)).toEqual([{ domain: ["media_player"] }]);
    expect(entityFilter(findTemplate("light").entity)).toEqual([{ domain: ["light"] }]);
    expect(entityFilter(null)).toEqual([]);
  });

  it("accepts the right domain for each new template", () => {
    expect(isEntityFor(findTemplate("thermostat"), "climate.living_room")).toBe(true);
    expect(isEntityFor(findTemplate("thermostat"), "sensor.living_room")).toBe(false);
    expect(isEntityFor(findTemplate("shutter"), "cover.garage")).toBe(true);
    expect(isEntityFor(findTemplate("shutter"), "switch.garage")).toBe(false);
    expect(isEntityFor(findTemplate("battery"), "sensor.battery")).toBe(true);
    expect(isEntityFor(findTemplate("battery"), "cover.battery")).toBe(false);
  });

  it("accepts only entities of the asked domains", () => {
    const lock = findTemplate("lock");
    expect(isEntityFor(lock, "lock.door")).toBe(true);
    expect(isEntityFor(lock, "alarm_control_panel.home")).toBe(true);
    expect(isEntityFor(lock, "switch.door")).toBe(false);
    expect(isEntityFor(lock, "lock.")).toBe(false);
    expect(isEntityFor(lock, "lock.a.b")).toBe(false);
    expect(isEntityFor(lock, "lock.<b>")).toBe(false);
    expect(isEntityFor(lock, "")).toBe(false);
    expect(isEntityFor(lock, undefined)).toBe(false);
    expect(isEntityFor(findTemplate("clock"), "lock.door")).toBe(false);
  });
});
