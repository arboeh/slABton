/*
 * Mode `rotifera` (rotiferashift): a rotaryshift with a cross. Along the bar it is the dial of `rotary.js`; across the bar two more arms
 * switch between levels. Every level has its own select (`levels`), with its own options, labels and icons, and shows on the dial the
 * way a rotaryshift does. The level is a state of the card in the browser (it starts at `start_level` after every reload).
 * `normalizeRotifera` reads the levels; the helpers of `config.js` come in as `deps` (config.js imports this file).
 */

import { ACTION, MODE } from "./constants.js";
import {
  ROTARY_DEFAULTS, ROTARY_DOMAINS, ROTARY_SHOWS, ROTARY_UNUSED_KEYS, normalizeBlock, normalizeDialOptions, rotaryHeight, rotaryWidth,
  textMap, warnUnusedKeys,
} from "./rotary.js";
import { MAX_ARM_LENGTH, MIN_ARM_LENGTH } from "./traverse.js";
import { isPlainObject, pickEnum, str, toNumber, warn } from "./util.js";

/** A rotiferashift has two to this many levels; more are ignored. */
export const MIN_LEVELS = 2;
export const MAX_LEVELS = 5;
/**
 * Default length in px of the short arm along the bar and, unless `level_arm_length` says otherwise, of the cross arms (beyond the handle:
 * the handle travels this far when it slides across): the two short ends of the cross are the same length.
 */
export const LEVEL_ARM_PX = 40;
/**
 * The two directions of the cross, by orientation of the bar: the one to the next level, the one back to the previous. Like along the bar,
 * "on" lies up (horizontal bar) or to the right (vertical bar), back down or to the left.
 */
export const CROSS_AXIS = Object.freeze({
  horizontal: Object.freeze({ previous: "down", next: "up" }),
  vertical: Object.freeze({ previous: "left", next: "right" }),
});

/** Keys of the `rotiferashift:` block: the dial options all levels share (what a level shows is set in the level). */
const BLOCK_KEYS = ["direction", "wrap", "sign", "dial_font_size", "arm_font_size", "sign_color"];
const LEVEL_KEYS = ["name", "icon", "entity", "show", "labels", "icons", "hold_action"];
/** Options of a rotaryshift that live in a level here (or nowhere): said once at the card, then dropped. */
const UNUSED_KEYS = Object.freeze([...ROTARY_UNUSED_KEYS, "entity", "hold_action", "rotaryshift", "labels", "icons", "show", "sign"]);
/** Actions that act on an entity: without one of their own they act on the entity of their level. */
const ENTITY_ACTIONS = Object.freeze([ACTION.TOGGLE, ACTION.MORE_INFO]);

/** `hold_action` of a level; an action on "its entity" means the select of the level, not a card entity (a rotiferashift has none). */
function levelAction(raw, entity, key, deps) {
  const action = deps.normalizeAction(raw, key);
  return action && ENTITY_ACTIONS.includes(action.action) && !action.entity ? { ...action, entity } : action;
}

/** One entry of `levels`: the select with the texts and icons of its options, a name and an icon for the arm that leads to it. */
function normalizeLevel(raw, index, deps) {
  const key = `levels[${index}]`;
  if (!isPlainObject(raw)) throw new Error(`slabton-card: ${key} must be a map`);
  for (const option of Object.keys(raw)) {
    if (!LEVEL_KEYS.includes(option)) warn(`${key}.${option} is not a known option and was ignored`);
  }
  if (raw.entity == null || raw.entity === "") throw new Error(`slabton-card: ${key}.entity is required`);
  const entity = deps.checkEntity(raw.entity, `${key}.entity`);
  if (!ROTARY_DOMAINS.includes(entity.split(".")[0])) {
    throw new Error(`slabton-card: ${key}.entity must be a select or input_select entity, not "${entity}"`);
  }
  return {
    name: str(raw.name),
    icon: str(raw.icon),
    entity,
    show: pickEnum(raw.show, ROTARY_SHOWS, ROTARY_DEFAULTS.show, `${key}.show`),
    labels: textMap(raw, "labels", key),
    icons: textMap(raw, "icons", key),
    hold_action: levelAction(raw.hold_action, entity, `${key}.hold_action`, deps),
  };
}

/** `levels`: a list of two to `MAX_LEVELS` levels, in order (the cross arm that goes on leads to the next one, the other one back to the one before). */
function normalizeLevels(raw, deps) {
  if (!Array.isArray(raw) || raw.length < MIN_LEVELS) {
    throw new Error(`slabton-card: a rotiferashift needs levels, a list of at least ${MIN_LEVELS} (each with an entity)`);
  }
  if (raw.length > MAX_LEVELS) warn(`levels has ${raw.length} entries; a rotiferashift has ${MAX_LEVELS} levels at most, the rest was ignored`);
  return raw.slice(0, MAX_LEVELS).map((level, index) => normalizeLevel(level, index, deps));
}

/** `start_level`: the index (from 0) of the level the card shows first; anything else warns and starts at the first level. */
function normalizeStartLevel(value, count) {
  if (value == null) return 0;
  if (Number.isInteger(value) && value >= 0 && value < count) return value;
  warn(`start_level must be a whole number from 0 to ${count - 1} and was ignored`);
  return 0;
}

/**
 * Config of a rotiferashift card.
 * @param {object} raw - the card config (`mode: rotifera`)
 * @param {object} deps - `checkEntity`, `normalizeAction`, `normalizeLook`, `sizeOption`, `headerOptions`, `sizes` (defaults and limits)
 */
export function normalizeRotifera(raw, deps) {
  const levels = normalizeLevels(raw.levels, deps);
  warnUnusedKeys(raw, UNUSED_KEYS, MODE.ROTIFERA);
  const backArm = toNumber(raw.back_arm_length, LEVEL_ARM_PX, MIN_ARM_LENGTH, MAX_ARM_LENGTH);
  return {
    // No entity of the card: every level has its own.
    entity: null,
    mode: MODE.ROTIFERA,
    ...normalizeDialOptions(raw, deps),
    levels,
    start_level: normalizeStartLevel(raw.start_level, levels.length),
    back_arm_length: backArm,
    // The cross arms are as long as the short arm along the bar, unless set.
    level_arm_length: toNumber(raw.level_arm_length, backArm, MIN_ARM_LENGTH, MAX_ARM_LENGTH),
    rotary: normalizeBlock(raw.rotiferashift, "rotiferashift", BLOCK_KEYS),
  };
}

/**
 * The level `delta` steps from `index` (+1 next, -1 previous) out of `count`; null at the end (levels do not wrap: the ends are stops).
 */
export function levelStep(index, delta, count) {
  const next = index + delta;
  return next < 0 || next >= count ? null : next;
}

/** Width of the card's bar in px: the dial's, plus a cross arm on each side of a vertical bar. */
export const rotiferaWidth = (config) => rotaryWidth(config) + (config.orientation === "vertical" ? 2 * config.level_arm_length : 0);

/** Height of the card's bar in px: the dial's, plus a cross arm on each side of a horizontal bar. */
export const rotiferaHeight = (config) => rotaryHeight(config) + (config.orientation === "horizontal" ? 2 * config.level_arm_length : 0);
