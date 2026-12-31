// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Quick start catalog (no DOM): the templates the visual editor offers for a card that has not been set up yet.
 * A template is data. `build(entity)` expands it into a plain card config (without `type`): the card never
 * refers back to the template, so the result is ordinary YAML the user can edit freely.
 *
 * Entry fields:
 *  - `id`, `icon` (mdi icon name), `labelKey` / `descriptionKey` (dictionary keys, see i18n.js)
 *  - `entity`: `null` (the template asks nothing) or `{ domains, deviceClasses? }`, the filter of the entity question
 *  - `optional`: `null` or `{ labelKey, domains, deviceClasses? }`, a second entity question the user may leave empty
 *  - `sample`: static example for the preview tile (`entity`, `state`, `attributes`), never a real entity
 *  - `build(entity, optionalEntity?)`: pure, returns a new config object; `optionalEntity` is only given when the user
 *    chose one; `null` for the entry that only closes the selection
 *
 * More fields can be added later without breaking users of the catalog.
 */

import { PRESETS } from "./config.js";
import { MEDIA_KEYS, MODE } from "./constants.js";
import { isPlainObject } from "./util.js";

/** Keys Home Assistant manages on a card: the quick start keeps them when it replaces the other options. */
export const HA_MANAGED_KEYS = Object.freeze(["type", "grid_options", "layout_options", "view_layout", "visibility"]);

/** Options that do not count as "set up": a card with only these (plus the HA keys) is still untouched. */
const UNTOUCHED_KEYS = Object.freeze(["entity", "name"]);

/** Id of the entry that closes the selection without changing the config. */
export const NONE_TEMPLATE_ID = "none";

/** Entity domains `getStubConfig` picks from, in order of preference (owned by the "none" entry). */
const STUB_DOMAIN_LIST = Object.freeze(["input_select", "select", "switch", "input_boolean", "light"]);

/**
 * Look of the shutter template: slat count and gap, bar width in px, open (blue) and closed (shutter grey).
 * The colors are CSS variables with the old hex value as fallback: a theme (or an ancestor of the card) can set
 * `--slabton-shutter-open-color` / `--slabton-shutter-closed-color` without touching the card YAML.
 */
const SHUTTER_SEGMENTS = 10;
const SHUTTER_GAP = 3;
const SHUTTER_THICKNESS = 64;
const SHUTTER_OPEN_COLOR = "var(--slabton-shutter-open-color, #2196f3)";
const SHUTTER_CLOSED_COLOR = "var(--slabton-shutter-closed-color, #757575)";

/** `supported_features` of the player tile's sample: every media key (see `MEDIA_KEYS`). */
const PLAYER_SAMPLE_FEATURES = MEDIA_KEYS.reduce((bits, key) => bits | key.feature, 0);

/**
 * Range, unit, icon and decimals of a value preset as plain card options: the tiles write them out instead of the
 * legacy `preset:` key (the card resolves the key to the same values).
 */
function presetOptions(name) {
  const { min, max, unit, icon, decimals } = PRESETS[name];
  return { min, max, unit, icon, decimals };
}

const entry = (fields) => Object.freeze({
  entity: null,
  optional: null,
  build: null,
  sample: null,
  ...fields,
  ...(fields.entity ? { entity: Object.freeze({ ...fields.entity }) } : {}),
  ...(fields.optional ? { optional: Object.freeze({ ...fields.optional }) } : {}),
});

/** Domains of the battery's charging entity: a battery state sensor (`charging` / `discharging`) or a charging binary sensor (`on`). */
const CHARGING_DOMAINS = Object.freeze(["sensor", "binary_sensor"]);

/** Domains of the two entities of the double bar: numeric values (the range of a side defaults to 0..100, `min` / `max` go in YAML). */
const DOUBLE_DOMAINS = Object.freeze(["sensor", "input_number", "number"]);

/**
 * Domains of the gradient and threshold tiles: sensors only. The tiles write the range 0..100 into the config, and a
 * configured `min` / `max` beats the one of the entity, so a settable entity (`input_number`, `number`) with another
 * range would fill wrongly and send out-of-range values on drag. `min` / `max` go in YAML for other ranges.
 */
const NUMERIC_DOMAINS = Object.freeze(["sensor"]);

/** Range of the gradient and threshold tiles; the points below lie on it (a value outside simply fills the bar). */
const SCALE_MIN = 0;
const SCALE_MAX = 100;

/** Steps of the threshold tile: green below the first, yellow up to the second, red above. */
const THRESHOLD_AMBER = 60;
const THRESHOLD_RED = 85;

/** Colors of the gradient and threshold tiles (Material palette: blue, green, amber, red, orange). */
const COLOR_BLUE = "#2196f3";
const COLOR_GREEN = "#4caf50";
const COLOR_AMBER = "#ffc107";
const COLOR_RED = "#f44336";
const COLOR_ORANGE = "#ff9800";

/** Thickness of the slim power bar in px. */
const POWER_THICKNESS = 32;

export const TEMPLATES = Object.freeze([
  entry({
    id: NONE_TEMPLATE_ID,
    icon: "mdi:tune-variant",
    labelKey: "editor.template.none",
    descriptionKey: "editor.template.none_desc",
    stubDomains: STUB_DOMAIN_LIST,
  }),
  entry({
    id: "clock",
    icon: "mdi:clock-outline",
    labelKey: "editor.template.clock",
    descriptionKey: "editor.template.clock_desc",
    sample: { entity: null, state: null, attributes: {} },
    build: () => ({ mode: MODE.CLOCK }),
  }),
  entry({
    id: "timer",
    icon: "mdi:timer-outline",
    labelKey: "editor.template.timer",
    descriptionKey: "editor.template.timer_desc",
    entity: { domains: ["timer"] },
    sample: {
      entity: "timer.sample",
      state: "paused",
      attributes: { friendly_name: "Timer", duration: "0:10:00", remaining: "0:06:40" },
    },
    build: (entityId) => ({ entity: entityId, mode: MODE.TIMER }),
  }),
  entry({
    id: "lock",
    icon: "mdi:lock-outline",
    labelKey: "editor.template.lock",
    descriptionKey: "editor.template.lock_desc",
    entity: { domains: ["lock", "alarm_control_panel"] },
    sample: { entity: "lock.sample", state: "locked", attributes: { friendly_name: "Door" } },
    build: (entityId) => ({ entity: entityId, mode: MODE.LOCK }),
  }),
  entry({
    id: "thermometer",
    icon: "mdi:thermometer",
    labelKey: "editor.template.thermometer",
    descriptionKey: "editor.template.thermometer_desc",
    entity: { domains: ["sensor"], deviceClasses: ["temperature"] },
    sample: {
      entity: "sensor.sample",
      state: "21.5",
      attributes: { friendly_name: "Temperature", device_class: "temperature", unit_of_measurement: "°C" },
    },
    build: (entityId) => ({ entity: entityId, mode: MODE.VALUE, ...presetOptions("thermometer") }),
  }),
  entry({
    id: "thermostat",
    icon: "mdi:thermostat",
    labelKey: "editor.template.thermostat",
    descriptionKey: "editor.template.thermostat_desc",
    entity: { domains: ["climate"] },
    sample: {
      entity: "climate.sample",
      state: "heat",
      attributes: {
        friendly_name: "Thermostat", current_temperature: 21.5, min_temp: 5, max_temp: 30, hvac_modes: ["off", "heat"],
      },
    },
    // No `mode`: the state mode of the domain stays, the bar only reads the measured temperature (see `bar.attribute`).
    build: (entityId) => ({ entity: entityId, bar: { attribute: "current_temperature", unit: "°C" }, value_text: { template: "{value}" } }),
  }),
  entry({
    id: "shutter",
    icon: "mdi:window-shutter",
    labelKey: "editor.template.shutter",
    descriptionKey: "editor.template.shutter_desc",
    // Any cover, no device class: many covers report none (a garage door shows up in the list too).
    entity: { domains: ["cover"] },
    sample: {
      entity: "cover.sample",
      state: "open",
      attributes: { friendly_name: "Shutter", current_position: 60, supported_features: 15, device_class: "shutter" },
    },
    // Slats across a vertical bar: closed (grey) on top, open (blue) below.
    build: (entityId) => ({
      entity: entityId,
      mode: MODE.VALUE,
      orientation: "vertical",
      thickness: SHUTTER_THICKNESS,
      bar: { segments: { count: SHUTTER_SEGMENTS, gap: SHUTTER_GAP, on_color: SHUTTER_OPEN_COLOR, off_color: SHUTTER_CLOSED_COLOR } },
    }),
  }),
  entry({
    id: "balance",
    icon: "mdi:scale-balance",
    labelKey: "editor.template.balance",
    descriptionKey: "editor.template.balance_desc",
    entity: { domains: ["input_number", "number"] },
    sample: {
      entity: "input_number.sample",
      state: "30",
      attributes: { friendly_name: "Balance", min: -100, max: 100, step: 1, unit_of_measurement: "%" },
    },
    // The range comes from the entity (`min` / `max` are always set on both domains): the fill starts in the middle of it.
    build: (entityId) => ({ entity: entityId, mode: MODE.VALUE, bar: { origin: "center" } }),
  }),
  entry({
    id: "volume",
    icon: "mdi:volume-high",
    labelKey: "editor.template.volume",
    descriptionKey: "editor.template.volume_desc",
    // The picker only filters by domain; a player without the volume feature shows its volume but cannot be dragged.
    entity: { domains: ["media_player"] },
    sample: {
      entity: "media_player.sample",
      state: "playing",
      attributes: { friendly_name: "Speaker", volume_level: 0.6, supported_features: 4 },
    },
    // Explicit `mode: value`: a player card in the state mode stays unchanged. Percent, drag and toggle come with the attribute.
    build: (entityId) => ({ entity: entityId, mode: MODE.VALUE, bar: { attribute: "volume_level", unit: "%" } }),
  }),
  entry({
    id: "player",
    icon: "mdi:play-pause",
    labelKey: "editor.template.player",
    descriptionKey: "editor.template.player_desc",
    // The picker only filters by domain; the keys come from the player's `supported_features`, a key it lacks is not drawn.
    entity: { domains: ["media_player"] },
    sample: {
      entity: "media_player.sample",
      state: "playing",
      // Pause (1), previous track (16), next track (32), stop (4096) and play (16384): all five keys.
      attributes: { friendly_name: "Speaker", supported_features: PLAYER_SAMPLE_FEATURES },
    },
    // Stickshift without `states`: the points are the media keys. `mode: state` is the default of a player, set for clarity.
    build: (entityId) => ({ entity: entityId, mode: MODE.STATE, stickshift: true }),
  }),
  entry({
    id: "light",
    icon: "mdi:lightbulb",
    labelKey: "editor.template.light",
    descriptionKey: "editor.template.light_desc",
    // The picker only filters by domain; a light that cannot be dimmed shows its brightness but cannot be dragged.
    entity: { domains: ["light"] },
    sample: {
      entity: "light.sample",
      state: "on",
      attributes: { friendly_name: "Light", brightness: 153, supported_color_modes: ["brightness"] },
    },
    build: (entityId) => ({ entity: entityId, mode: MODE.VALUE, bar: { attribute: "brightness", unit: "%" } }),
  }),
  entry({
    id: "battery",
    icon: "mdi:battery-70",
    labelKey: "editor.template.battery",
    descriptionKey: "editor.template.battery_desc",
    entity: { domains: ["sensor"], deviceClasses: ["battery"] },
    sample: {
      entity: "sensor.sample",
      state: "73",
      attributes: { friendly_name: "Battery", device_class: "battery", unit_of_measurement: "%" },
    },
    // Optional second question: the entity that says whether the battery charges. Without it no flow runs on the bar.
    optional: { labelKey: "editor.template.charging_entity", domains: CHARGING_DOMAINS },
    build: (entityId, chargingId) => ({
      entity: entityId,
      mode: MODE.VALUE,
      ...presetOptions("soc"),
      ...(chargingId ? { bar: { charging_entity: chargingId } } : {}),
    }),
  }),
  entry({
    id: "gradient",
    icon: "mdi:gradient-horizontal",
    labelKey: "editor.template.gradient",
    descriptionKey: "editor.template.gradient_desc",
    entity: { domains: NUMERIC_DOMAINS },
    sample: {
      entity: "sensor.sample",
      state: "62",
      attributes: { friendly_name: "Gradient", unit_of_measurement: "%" },
    },
    // The color hangs on the value over the whole range: blue at the bottom, green in the middle, red at the top.
    build: (entityId) => ({
      entity: entityId,
      mode: MODE.VALUE,
      min: SCALE_MIN,
      max: SCALE_MAX,
      bar: {
        gradient: [
          { value: SCALE_MIN, color: COLOR_BLUE },
          { value: (SCALE_MIN + SCALE_MAX) / 2, color: COLOR_GREEN },
          { value: SCALE_MAX, color: COLOR_RED },
        ],
      },
    }),
  }),
  entry({
    id: "thresholds",
    icon: "mdi:traffic-light",
    labelKey: "editor.template.thresholds",
    descriptionKey: "editor.template.thresholds_desc",
    entity: { domains: NUMERIC_DOMAINS },
    sample: {
      entity: "sensor.sample",
      state: "72",
      attributes: { friendly_name: "Thresholds", unit_of_measurement: "%" },
    },
    // Hard steps: green up to THRESHOLD_AMBER, yellow up to THRESHOLD_RED, red above.
    build: (entityId) => ({
      entity: entityId,
      mode: MODE.VALUE,
      min: SCALE_MIN,
      max: SCALE_MAX,
      thresholds: [
        { from: SCALE_MIN, color: COLOR_GREEN },
        { from: THRESHOLD_AMBER, color: COLOR_AMBER },
        { from: THRESHOLD_RED, color: COLOR_RED },
      ],
    }),
  }),
  entry({
    id: "power",
    icon: "mdi:flash",
    labelKey: "editor.template.power",
    descriptionKey: "editor.template.power_desc",
    entity: { domains: ["sensor"], deviceClasses: ["power"] },
    sample: {
      entity: "sensor.sample",
      state: "1850",
      attributes: { friendly_name: "Power", device_class: "power", unit_of_measurement: "W" },
    },
    // Slim bar without a handle, the value at the end of it; range, unit and icon of the energy preset (0..5000 W).
    build: (entityId) => ({
      entity: entityId,
      mode: MODE.VALUE,
      ...presetOptions("energy"),
      thickness: POWER_THICKNESS,
      handle_shape: "none",
      handle_content: "none",
      fill_color: COLOR_ORANGE,
      value_text: { template: "{value}", align: "end", valign: "center" },
    }),
  }),
  entry({
    id: "double",
    icon: "mdi:chart-bar",
    labelKey: "editor.template.double",
    descriptionKey: "editor.template.double_desc",
    entity: { domains: DOUBLE_DOMAINS },
    sample: {
      entity: "sensor.sample",
      state: "40",
      attributes: { friendly_name: "Value", unit_of_measurement: "%" },
    },
    // Optional second question: the entity of the end side. Without it both sides read the first entity (the user changes `end` in YAML).
    optional: { labelKey: "editor.template.double_end_entity", domains: DOUBLE_DOMAINS },
    build: (entityId, endId) => ({
      mode: MODE.VALUE,
      double: { start: { entity: entityId }, end: { entity: endId || entityId } },
    }),
  }),
  entry({
    id: "traverseshift",
    icon: "mdi:gamepad-variant-outline",
    labelKey: "editor.template.traverseshift",
    descriptionKey: "editor.template.traverseshift_desc",
    sample: { entity: null, state: null, attributes: {} },
    build: () => ({ mode: MODE.TRAVERSE }),
  }),
  entry({
    id: "rotaryshift",
    icon: "mdi:rotate-right",
    labelKey: "editor.template.rotaryshift",
    descriptionKey: "editor.template.rotaryshift_desc",
    entity: { domains: ["select", "input_select"] },
    sample: {
      entity: "input_select.sample",
      state: "Eco",
      attributes: { friendly_name: "Scene", options: ["Off", "Eco", "Comfort"] },
    },
    build: (entityId) => ({ entity: entityId, mode: MODE.ROTARY }),
  }),
  entry({
    id: "rotiferashift",
    icon: "mdi:rotate-right-variant",
    labelKey: "editor.template.rotiferashift",
    descriptionKey: "editor.template.rotiferashift_desc",
    entity: { domains: ["select", "input_select"] },
    sample: {
      entity: "input_select.sample",
      state: "Eco",
      attributes: { friendly_name: "Scene", options: ["Off", "Eco", "Comfort"] },
    },
    // Two levels on the picked select to start with; the user gives the second level its own select in YAML.
    build: (entityId) => ({ mode: MODE.ROTIFERA, levels: [{ entity: entityId, name: "1" }, { entity: entityId, name: "2" }] }),
  }),
  entry({
    id: "planumshift",
    icon: "mdi:view-grid-outline",
    labelKey: "editor.template.planumshift",
    descriptionKey: "editor.template.planumshift_desc",
    sample: { entity: null, state: null, attributes: {} },
    // Two empty levels to start with; the user fills `items` of each level in YAML.
    build: () => ({ mode: MODE.PLANUM, levels: [{ name: "1", items: [] }, { name: "2", items: [] }] }),
  }),
  entry({
    id: "orbis",
    icon: "mdi:circle-slice-8",
    labelKey: "editor.template.orbis",
    descriptionKey: "editor.template.orbis_desc",
    entity: { domains: ["select", "input_select"] },
    sample: {
      entity: "input_select.sample",
      state: "Eco",
      attributes: { friendly_name: "Scene", options: ["Off", "Eco", "Comfort"] },
    },
    build: (entityId) => ({ entity: entityId, mode: MODE.ORBIS }),
  }),
]);

/** Domains `getStubConfig` picks its entity from (the "none" entry). */
export const STUB_DOMAINS = TEMPLATES.find((template) => template.id === NONE_TEMPLATE_ID).stubDomains;

/** The catalog entry with this id, or undefined. */
export const findTemplate = (id) => TEMPLATES.find((template) => template.id === id);

/**
 * True for a card that has not been set up: only the HA-managed keys, `entity` and `name`
 * (what `getStubConfig` and a first pick of the entity leave behind).
 */
export function isUntouchedConfig(config) {
  if (!isPlainObject(config)) return false;
  return Object.keys(config).every((key) => HA_MANAGED_KEYS.includes(key) || UNTOUCHED_KEYS.includes(key));
}

/** Filter list for an `entity` selector of ha-form, from the `entity` field of a template. */
export function entityFilter(entityQuestion) {
  if (!entityQuestion) return [];
  const { domains, deviceClasses } = entityQuestion;
  return [{ domain: [...domains], ...(deviceClasses ? { device_class: [...deviceClasses] } : {}) }];
}

/** True when `entityId` looks like `domain.object_id` with one of the `domains`. */
function isEntityOfDomains(domains, entityId) {
  if (typeof entityId !== "string") return false;
  const [domain, objectId, ...rest] = entityId.split(".");
  return rest.length === 0 && Boolean(objectId) && /^[a-z0-9_]+$/.test(objectId) && domains.includes(domain);
}

/** True when `entityId` looks like `domain.object_id` with a domain the template asks for. */
export function isEntityFor(template, entityId) {
  return Boolean(template?.entity) && isEntityOfDomains(template.entity.domains, entityId);
}

/** True when the template has an optional question and `entityId` is an entity of a domain it asks for. */
export function isOptionalEntityFor(template, entityId) {
  return Boolean(template?.optional) && isEntityOfDomains(template.optional.domains, entityId);
}
