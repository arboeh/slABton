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

/**
 * The dots that show the level sit on an arc round the handle, always starting at the active arm (the long arm that shows the option):
 * `show` or `hide` (no dots). `level_dots_side` says on which side of the bar the arc lies: `start` is above a horizontal bar and left of a
 * vertical one, `end` below and right.
 */
export const LEVEL_DOTS = Object.freeze(["show", "hide"]);
export const LEVEL_DOTS_SIDES = Object.freeze(["start", "end"]);
export const DEFAULT_LEVEL_DOTS = "show";
export const DEFAULT_LEVEL_DOTS_SIDE = "start";
/** Widest angle in degrees between two dots; with many levels the step is smaller, so that all dots fit between the two arms. */
export const LEVEL_DOT_MAX_STEP_DEG = 12;
/** Room in px a dot needs beside a bar: half of the lit (enlarged) dot, its halo and a gap. */
export const LEVEL_DOT_CLEAR_PX = 9;
/** Largest gap in px between the handle and the ring of dots. */
export const LEVEL_DOT_GAP_PX = 10;
/** Room in px kept free between the farthest dot and the edge of the card: half of the lit dot and its halo. */
export const LEVEL_DOT_EDGE_PX = 7;
/** The first dot is at most this far (degrees) from the arm, so the radius grows for a thick bar. */
const LEVEL_DOT_MAX_START_DEG = 30;
/** Angle in degrees (clockwise from the top) of the middle of each side, by orientation of the bar. */
const DOTS_SIDE_ANGLE = Object.freeze({
  horizontal: Object.freeze({ start: 0, end: 180 }),
  vertical: Object.freeze({ start: 270, end: 90 }),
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

/** A text option of the card: the default when it is not set; anything not in `allowed` warns and takes the default. */
function pickOrWarn(value, allowed, fallback, key) {
  if (value == null) return fallback;
  if (allowed.includes(value)) return value;
  warn(`${key} must be one of ${allowed.join(", ")} and was ignored`);
  return fallback;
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
    level_dots: pickOrWarn(raw.level_dots, LEVEL_DOTS, DEFAULT_LEVEL_DOTS, "level_dots"),
    level_dots_side: pickOrWarn(raw.level_dots_side, LEVEL_DOTS_SIDES, DEFAULT_LEVEL_DOTS_SIDE, "level_dots_side"),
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

/**
 * The ring of dots of `count` levels round the handle: its radius in px and the angle of each dot in degrees (0 to 360, clockwise from the
 * top). The ring lies just outside the handle; the first dot stands just beside the bar of the arm at `anchorAngle` (on the way through the
 * middle of `side`), the others follow at most `LEVEL_DOT_MAX_STEP_DEG` apart and stop short of the cross arm, so no dot lies on a bar.
 * `size`: `handle` (px), `thickness` (px) and `arm` (cross arm length in px).
 */
export function levelDotLayout(count, anchorAngle, orientation, side, size) {
  const clear = size.thickness / 2 + LEVEL_DOT_CLEAR_PX;
  const wanted = Math.max(size.handle / 2 + Math.min(LEVEL_DOT_GAP_PX, size.arm / 2), clear / Math.sin((LEVEL_DOT_MAX_START_DEG * Math.PI) / 180));
  // Across the bar the card reaches `arm + handle / 2` from the knob: the dots (a lit one and its halo) must stay inside, a thick bar or a short
  // cross arm gives way (the dots then crowd the bar, but are never cut off).
  const room = size.arm + size.handle / 2 - LEVEL_DOT_EDGE_PX;
  const radius = Math.max(clear, Math.min(wanted, Math.sqrt(clear * clear + Math.max(room, 0) ** 2)));
  const start = (Math.asin(clear / radius) * 180) / Math.PI;
  const step = count > 1 ? Math.max(0, Math.min(LEVEL_DOT_MAX_STEP_DEG, (90 - 2 * start) / (count - 1))) : 0;
  const gap = ((DOTS_SIDE_ANGLE[orientation][side] - anchorAngle + 540) % 360) - 180;
  const direction = gap < 0 ? -1 : 1;
  const angles = Array.from({ length: count }, (_, index) => (((anchorAngle + direction * (start + step * index)) % 360) + 360) % 360);
  return { radius, angles };
}

/** Width of the card's bar in px: the dial's, plus a cross arm on each side of a vertical bar. */
export const rotiferaWidth = (config) => rotaryWidth(config) + (config.orientation === "vertical" ? 2 * config.level_arm_length : 0);

/** Height of the card's bar in px: the dial's, plus a cross arm on each side of a horizontal bar. */
export const rotiferaHeight = (config) => rotaryHeight(config) + (config.orientation === "horizontal" ? 2 * config.level_arm_length : 0);
