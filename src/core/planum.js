// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Mode `planum` (planumshift): a dial of levels with a fixed ring of buttons. The handle turns through the levels like the dial of a
 * rotaryshift (no cross), but there is no select behind it: a level is a page of the card (a state of the card in the browser, it starts at
 * `start_level` after every reload). Every level has its own items; the ring round the handle shows the items of the active level. The ring
 * is two half circles of five places each, above and below a horizontal bar, left and right of a vertical one (see `halfRingGeometry`). It
 * does not turn: an item has its place by its position in the list of the level, an empty place (`null`) stays empty.
 * `normalizePlanum` reads the config; the helpers of `config.js` come in as `deps` (config.js imports this file). The rest of this file is
 * pure: how an item looks and what it does, for the states `states` of Home Assistant.
 */

import { ACTION, MODE } from "./constants.js";
import {
  MAX_OPTIONS, ROTARY_UNUSED_KEYS, normalizeBlock, normalizeDialOptions, rotaryHeight, rotaryWidth, warnUnusedKeys,
} from "./rotary.js";
import { PLACES_PER_HALF, halfRingGeometry, ringPad } from "./ring.js";
import {
  DEFAULT_LEVEL_RING, LEVEL_ARM_PX, LEVEL_RINGS, MIN_LEVELS, RING_PLACE_MIN_PX, normalizeRememberLevel, normalizeStartLevel, pickOrWarn, ringWidth,
} from "./rotifera.js";
import { matchRule, normalizeRules, ruleEntities } from "./rules.js";
import { MAX_ARM_LENGTH, MIN_ARM_LENGTH, knobWidth } from "./traverse.js";
import { isPlainObject, safeCss, str, toNumber, warn } from "./util.js";

/** A planumshift has this many levels at most (the dial of the handle holds as many marks); more are ignored. */
export const MAX_PLANUM_LEVELS = MAX_OPTIONS;
/** A level has this many places for items (the places of the ring). */
export const ITEM_PLACES = 2 * PLACES_PER_HALF;
/** An item that has `entities` groups at most this many of them. */
export const MAX_ITEM_ENTITIES = 20;
/** Domains an item switches on and off with a tap (the others show their state and open more-info). */
export const SWITCH_DOMAINS = Object.freeze(["switch", "input_boolean", "light"]);
/** How long the state an item expects after a tap stands in for the real one, in ms; then the state shows again (call failed or refused). */
export const PENDING_MS = 3000;

/** The status of an item: all its entities on, all off, some of each, or none of them usable. */
export const STATUS = Object.freeze({ ON: "on", OFF: "off", MIXED: "mixed", UNAVAILABLE: "unavailable" });

/** Keys of the `planumshift:` block: the dial options (what a level shows is set in the level). */
const BLOCK_KEYS = ["direction", "wrap", "show", "direct_select", "dial_font_size", "arm_font_size", "ring_width"];
const LEVEL_KEYS = ["name", "icon", "color", "hold_action", "items", "states"];
const ITEM_KEYS = ["entity", "entities", "name", "icon", "icon_off", "color", "tap_action", "states"];
/** What a rule of a level can change: its icon on the dial and its color (the level has no entity of its own, so a rule names one). */
const LEVEL_RULE_EFFECTS = Object.freeze(["icon", "color"]);
/** Options of other modes a planumshift does not read: said once at the card, then dropped. */
const UNUSED_KEYS = Object.freeze([
  ...ROTARY_UNUSED_KEYS, "entity", "hold_action", "rotaryshift", "rotiferashift", "labels", "icons", "show", "sign",
  "level_arm_length", "level_wrap", "level_direction", "level_arm_side", "level_values",
]);
/** Options of 2.0.x that 2.1.0 removed: said once, then dropped (the fan of alarms took the middle of the handle). */
const REMOVED_KEYS = Object.freeze(["center_icon"]);
/** Actions that act on an entity: without one of their own they act on the entity of their item. */
const ENTITY_ACTIONS = Object.freeze([ACTION.TOGGLE, ACTION.MORE_INFO]);

/** How far the ring turns from its place on a horizontal bar, in degrees: left and right of a vertical bar. */
export const RING_TURN = Object.freeze({ horizontal: 0, vertical: 270 });

/** The ring of a planumshift card (`handle_size`, `thickness`, `ring_band`). */
export const planumRing = (config) => halfRingGeometry({ handle: config.handle_size, thickness: config.thickness },
  { band: config.ring_band, placeMin: RING_PLACE_MIN_PX });

/** Angle in degrees of each place of a ring `layout` (see `halfRingGeometry`), clockwise from the top, for a bar of this orientation. */
export const placeAngles = (layout, orientation) => layout.places.map((angle) => (angle + RING_TURN[orientation]) % 360);

/** Room in px the ring needs beyond the bar of the card, on each side: `{ top, right, bottom, left }`. */
export const planumPad = (config) => ringPad(config, {
  reach: planumRing(config).band.outer,
  held: (config.orientation === "horizontal" ? rotaryHeight(config) : rotaryWidth(config)) / 2,
  knob: knobWidth(config),
});

/** Width of the card's content in px: the bar and the room the ring needs round it. */
export const planumWidth = (config) => {
  const pad = planumPad(config);
  return rotaryWidth(config) + pad.left + pad.right;
};

/** Height of the card's content in px: the bar and the room the ring needs round it. */
export const planumHeight = (config) => {
  const pad = planumPad(config);
  return rotaryHeight(config) + pad.top + pad.bottom;
};

/** An action that acts on an entity gets the entity of its item when it names none; without one it is dropped (with a note). */
function boundAction(raw, entity, key, deps) {
  const action = deps.normalizeAction(raw, key);
  if (!action || !ENTITY_ACTIONS.includes(action.action) || action.entity) return action ?? null;
  if (entity) return { ...action, entity };
  warn(`${key} acts on an entity, but there is none here and it was ignored`);
  return null;
}

/** `entity` or `entities` of an item as a list of entity ids (empty without either). */
function itemEntities(raw, key, deps) {
  if (raw.entities == null) {
    if (raw.entity == null || raw.entity === "") return [];
    return [deps.checkEntity(raw.entity, `${key}.entity`)];
  }
  if (!Array.isArray(raw.entities)) throw new Error(`slabton-card: ${key}.entities must be a list of entities`);
  if (raw.entity != null && raw.entity !== "") warn(`${key}: entity and entities are both set; entity was ignored`);
  if (raw.entities.length > MAX_ITEM_ENTITIES) warn(`${key}.entities has ${raw.entities.length} entries; the first ${MAX_ITEM_ENTITIES} are used`);
  return [...new Set(raw.entities.slice(0, MAX_ITEM_ENTITIES).map((id, index) => deps.checkEntity(id, `${key}.entities[${index}]`)))];
}

/** One place of a level: null (empty), or an item with its entities, texts, icons and the kind that decides what a tap does. */
function normalizeItem(raw, key, deps) {
  if (raw == null) return null;
  if (!isPlainObject(raw)) throw new Error(`slabton-card: ${key} must be a map or null`);
  for (const option of Object.keys(raw)) {
    if (!ITEM_KEYS.includes(option)) warn(`${key}.${option} is not a known option and was ignored`);
  }
  const entities = itemEntities(raw, key, deps);
  const entity = entities[0] ?? null;
  const tap = boundAction(raw.tap_action, entity, `${key}.tap_action`, deps);
  if (entities.length === 0 && (!tap || tap.action === ACTION.NONE)) {
    throw new Error(`slabton-card: ${key} needs an entity, entities or a tap_action (use null for an empty place)`);
  }
  return {
    entity,
    entities,
    name: str(raw.name),
    icon: str(raw.icon),
    icon_off: str(raw.icon_off),
    kind: entities.length > 0 && entities.every((id) => SWITCH_DOMAINS.includes(id.split(".")[0])) ? "switch" : "display",
    // A group (`entities`) is judged by its status, a single entity by its own state: see `itemSubject`.
    group: raw.entities != null,
    color: colorOption(raw.color, `${key}.color`),
    tap_action: tap,
    states: normalizeRules(raw.states, `${key}.states`, { deps }),
  };
}

/** A fixed `color` of a level or a place, or null; a value that is no plain CSS color is dropped with a note. */
function colorOption(raw, key) {
  const color = safeCss(raw, null);
  if (raw != null && color == null) warn(`${key} is not accepted as a color and was ignored`);
  return color;
}

/** One level: its name and icon on the dial, the action of holding the long arm and its ten places (empty ones are null). */
function normalizeLevel(raw, index, deps) {
  const key = `levels[${index}]`;
  if (!isPlainObject(raw)) throw new Error(`slabton-card: ${key} must be a map`);
  for (const option of Object.keys(raw)) {
    if (!LEVEL_KEYS.includes(option)) warn(`${key}.${option} is not a known option and was ignored`);
  }
  const list = raw.items ?? [];
  if (!Array.isArray(list)) throw new Error(`slabton-card: ${key}.items must be a list`);
  if (list.length > ITEM_PLACES) warn(`${key}.items has ${list.length} entries; a level has ${ITEM_PLACES} places, the rest was ignored`);
  return {
    name: str(raw.name) ?? String(index + 1),
    icon: str(raw.icon),
    color: colorOption(raw.color, `${key}.color`),
    hold_action: boundAction(raw.hold_action, null, `${key}.hold_action`, deps),
    states: normalizeRules(raw.states, `${key}.states`, { deps, allowed: LEVEL_RULE_EFFECTS, entityRequired: true }),
    items: Array.from({ length: ITEM_PLACES }, (_, slot) => normalizeItem(list[slot] ?? null, `${key}.items[${slot}]`, deps)),
  };
}

/** `levels`: a list of two to `MAX_PLANUM_LEVELS` levels, in the order of the dial. */
function normalizeLevels(raw, deps) {
  if (!Array.isArray(raw) || raw.length < MIN_LEVELS) {
    throw new Error(`slabton-card: a planumshift needs levels, a list of at least ${MIN_LEVELS} (each with items)`);
  }
  if (raw.length > MAX_PLANUM_LEVELS) warn(`levels has ${raw.length} entries; a planumshift has ${MAX_PLANUM_LEVELS} levels at most, the rest was ignored`);
  return raw.slice(0, MAX_PLANUM_LEVELS).map((level, index) => normalizeLevel(level, index, deps));
}

/**
 * Config of a planumshift card.
 * @param {object} raw - the card config (`mode: planum`)
 * @param {object} deps - `checkEntity`, `normalizeAction`, `normalizeLook`, `sizeOption`, `headerOptions`, `sizes` (defaults and limits)
 */
export function normalizePlanum(raw, deps) {
  const levels = normalizeLevels(raw.levels, deps);
  warnUnusedKeys(raw, UNUSED_KEYS, MODE.PLANUM);
  for (const key of REMOVED_KEYS) {
    if (raw[key] != null) warn(`${key} was removed in 2.1.0 (the middle of the handle is always the dot of the axis) and was ignored`);
  }
  const dial = normalizeDialOptions(raw, deps);
  const block = normalizeBlock(raw.planumshift, "planumshift", BLOCK_KEYS);
  // A level shows as its icon on the dial (a level without one shows its name), unless the block says `show: text`.
  const show = isPlainObject(raw.planumshift) && raw.planumshift.show != null ? block.show : "icon";
  const band = ringWidth(raw.planumshift);
  const backArm = toNumber(raw.back_arm_length, LEVEL_ARM_PX, MIN_ARM_LENGTH, MAX_ARM_LENGTH);
  return {
    // No entity of the card: every item brings its own.
    entity: null,
    mode: MODE.PLANUM,
    ...dial,
    levels,
    start_level: normalizeStartLevel(raw.start_level, levels.length),
    remember_level: normalizeRememberLevel(raw.remember_level),
    back_arm_length: backArm,
    ring_band: band,
    level_ring: pickOrWarn(raw.level_ring, LEVEL_RINGS, DEFAULT_LEVEL_RING, "level_ring"),
    rotary: { ...block, show },
  };
}

/** The options of the dial of a planumshift: one per level, as the text of a level number (the dial works with texts). */
export const planumOptions = (config) => config.levels.map((_, index) => String(index));

/**
 * What the dial (`rotary.js`) reads of a level: no select, but the name and icon of every level as the label and icon of its option, the way
 * the dial shows them (`show`) and the hold action of the level.
 */
export function planumSources(config, states = null) {
  // The icon of a level follows the states (`levels[].states`): the sources are made again when they change.
  const icons = config.levels.map((level) => levelIcon(level, states));
  const labels = Object.fromEntries(config.levels.map((level, index) => [String(index), level.name]));
  const iconMap = Object.fromEntries(icons.flatMap((icon, index) => (icon ? [[String(index), icon]] : [])));
  return config.levels.map((level, index) => ({
    entity: null, name: level.name, icon: icons[index], show: config.rotary.show, labels, icons: iconMap, hold_action: level.hold_action,
  }));
}

/** Every entity a planumshift reads, once each: the items of every level and the entities of the rules; the card redraws when one changes. */
export const planumEntities = (config) => [...new Set(config.levels.flatMap((level) => [
  ...ruleEntities(level.states),
  ...level.items.flatMap((item) => (item ? [...item.entities, ...ruleEntities(item.states)] : [])),
]))];

/**
 * What the rules of a level give for `effect` (`icon` or `color`): that of the first rule that sets it and fits, else the level's own (null
 * without one). Each effect is looked up on its own, so a rule for the icon does not hide a rule for the color.
 */
const levelEffect = (level, effect, states) => matchRule(level.states.filter((rule) => rule[effect]), {}, states)?.[effect] ?? level[effect];

export const levelIcon = (level, states) => levelEffect(level, "icon", states);
/** The color of a level: it takes the handle and the ring while the level is active (a place with its own color keeps that). */
export const levelColor = (level, states) => levelEffect(level, "color", states);

const entityStatus = (stateObj) => {
  if (!stateObj || stateObj.state === "unavailable") return STATUS.UNAVAILABLE;
  return stateObj.state === "on" ? STATUS.ON : STATUS.OFF;
};

/**
 * The status of an item by the `states` of Home Assistant: on when every usable entity is on, off when every one is off, mixed otherwise,
 * unavailable when none is usable. An item without an entity (it only runs its action) is off, never unavailable.
 */
export function statusOf(item, states) {
  if (item.entities.length === 0) return STATUS.OFF;
  const known = item.entities.map((id) => entityStatus(states?.[id])).filter((status) => status !== STATUS.UNAVAILABLE);
  if (known.length === 0) return STATUS.UNAVAILABLE;
  if (known.every((status) => status === STATUS.ON)) return STATUS.ON;
  if (known.every((status) => status === STATUS.OFF)) return STATUS.OFF;
  return STATUS.MIXED;
}

/** The state of the first usable entity of an item as text, with its unit; a dash when none is usable. */
function stateText(item, states) {
  const stateObj = item.entities.map((id) => states?.[id]).find((candidate) => candidate && candidate.state !== "unavailable");
  if (!stateObj) return "\u2013";
  const unit = stateObj.attributes?.unit_of_measurement;
  return unit ? `${stateObj.state} ${unit}` : String(stateObj.state);
}

/**
 * What the rules of an item read: `own` is the state of its entity (the status of a group, `entities`; "off" for an item without an entity),
 * `first` the state of its first entity. Both are undefined while Home Assistant does not know the entity.
 */
export function itemSubject(item, states) {
  const first = item.entity ? states?.[item.entity]?.state : undefined;
  if (item.entities.length === 0) return { own: STATUS.OFF, first };
  return { own: item.group ? statusOf(item, states) : first, first };
}

/** The first rule of `states:` of an item that fits its entities now, or null. */
export const itemRule = (item, states) => (item.states.length === 0 ? null : matchRule(item.states, itemSubject(item, states), states));

/**
 * How an item looks: `status`, its `name`, its `icon` (`icon_off` while it is off; the icon of a rule that fits wins) and, without an icon, its
 * `text` (the state of a display item, the name of a switch). `state` is the state of a display item as text, for its hint. `color`,
 * `animation` and `badge` come from the rule that fits. `forced` stands in for the status (the state an item expects after a tap).
 */
export function itemView(item, states, forced = null) {
  const status = forced ?? statusOf(item, states);
  const first = item.entity ? states?.[item.entity] : null;
  const name = item.name ?? first?.attributes?.friendly_name ?? item.entity?.split(".")[1] ?? "";
  const lit = status === STATUS.ON || status === STATUS.MIXED;
  const rule = itemRule(item, states);
  const icon = rule?.icon ?? (lit ? item.icon : (item.icon_off ?? item.icon));
  const state = item.kind === "display" ? stateText(item, states) : "";
  const text = icon ? "" : (item.kind === "display" ? state : name);
  return {
    // A place with only an action has no state to say.
    status, name, icon, text, state: item.entities.length ? state : "", kind: item.kind, color: rule?.color ?? null, animation: rule?.animation ?? null, badge: rule?.badge ?? false,
  };
}

/**
 * The badge of a level: set when the first item of its places that a rule with `badge: true` fits (in the order of the places), `{ color }` then
 * (null: the card's default), else null. Items without a rule or whose rule has no badge do not count.
 */
export function levelBadge(level, states) {
  for (const item of level.items) {
    const rule = item ? itemRule(item, states) : null;
    if (rule?.badge) return { color: rule.color };
  }
  return null;
}

/** The fan of alarms on the dial: inner and outer radius of a piece as parts of the handle size, and the gap between two pieces in degrees. */
export const FAN_INNER = 0.055;
export const FAN_OUTER = 0.115;
export const FAN_GAP_DEG = 5;

/**
 * Path of the piece of the fan that points at `angle` (degrees clockwise from the top, as the mark of its level stands on the dial), for a dial
 * of `count` levels: a ring section round the middle, as wide as its share of the circle less the gap. The numbers are in a box of 100 units
 * (the handle) with the middle at 0 / 0, so the card draws it in a `viewBox` of `-50 -50 100 100`.
 */
export function fanPath(angle, count) {
  const span = 360 / count - FAN_GAP_DEG;
  const [inner, outer] = [FAN_INNER * 100, FAN_OUTER * 100];
  const point = (radius, degrees) => {
    const rad = ((degrees - 90) * Math.PI) / 180;
    return `${(radius * Math.cos(rad)).toFixed(2)} ${(radius * Math.sin(rad)).toFixed(2)}`;
  };
  const large = span > 180 ? 1 : 0;
  const [from, to] = [angle - span / 2, angle + span / 2];
  return `M${point(outer, from)} A${outer} ${outer} 0 ${large} 1 ${point(outer, to)} L${point(inner, to)} A${inner} ${inner} 0 ${large} 0 ${point(inner, from)}Z`;
}

/**
 * The actions of an item: `tap` and `hold` (each an action of the card or null). A tap switches a switch item (all its entities on, or off
 * when all are on; a mixed one goes on) and opens more-info on a display item; its own `tap_action` wins. Holding opens more-info. An
 * unavailable item has no action. `status` is the status as shown.
 */
export function itemActions(item, states, status) {
  if (status === STATUS.UNAVAILABLE) return { tap: null, hold: null };
  const hold = item.entity ? { action: ACTION.MORE_INFO, entity: item.entity } : null;
  if (item.tap_action) return { tap: item.tap_action, hold };
  if (item.kind === "switch") {
    const targets = item.entities.filter((id) => entityStatus(states?.[id]) !== STATUS.UNAVAILABLE);
    const service = status === STATUS.ON ? "turn_off" : "turn_on";
    return { tap: { action: ACTION.PERFORM, perform_action: `homeassistant.${service}`, target: { entity_id: targets } }, hold };
  }
  return { tap: item.entity ? { action: ACTION.MORE_INFO, entity: item.entity } : null, hold };
}

/** The status a switch item should have once its tap went through (null: no way to tell, the state decides). */
export function expectedStatus(item, status) {
  if (item.tap_action || item.kind !== "switch" || status === STATUS.UNAVAILABLE) return null;
  return status === STATUS.ON ? STATUS.OFF : STATUS.ON;
}
