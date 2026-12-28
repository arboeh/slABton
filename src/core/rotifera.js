// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Mode `rotifera` (rotiferashift): a rotaryshift with a cross. Along the bar it is the dial of `rotary.js`; across the bar two more arms
 * switch between levels. Every level has its own select (`levels`), with its own options, labels and icons, and shows on the dial the
 * way a rotaryshift does. The level is a state of the card in the browser (it starts at `start_level` after every reload).
 * The levels sit on a ring of ten places round the handle: two on the cross arms, two in each of the four quarters between the arms.
 * The ring turns, so that the active level always stands on the active cross arm (`level_arm_side`).
 * `normalizeRotifera` reads the levels; the helpers of `config.js` come in as `deps` (config.js imports this file).
 */

import { ACTION, MODE } from "./constants.js";
import {
  ROTARY_DEFAULTS, ROTARY_DOMAINS, ROTARY_SHOWS, ROTARY_UNUSED_KEYS, normalizeBlock, normalizeDialOptions, rotaryHeight, rotaryWidth,
  textMap, warnUnusedKeys,
} from "./rotary.js";
import { MAX_ARM_LENGTH, MIN_ARM_LENGTH, knobWidth } from "./traverse.js";
import { isPlainObject, pickEnum, str, toNumber, warn } from "./util.js";

/** A rotiferashift has two to this many levels (one per place of the ring); more are ignored. */
export const MIN_LEVELS = 2;
export const LEVEL_PLACES = 10;
export const MAX_LEVELS = LEVEL_PLACES;
/** Places in each of the four quarters of the ring (the two cross arms carry one each). */
export const PLACES_PER_QUARTER = 2;
/** Shortest cross arm in px, whatever the ring needs (below it the arm has no room for an icon). */
export const MIN_LEVEL_ARM_PX = 16;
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

/** Which way the places run round the ring: `ltr` clockwise (the next level lies clockwise of the active one), `rtl` against it. */
export const LEVEL_DIRECTIONS = Object.freeze(["ltr", "rtl"]);
/** Which cross arm carries the active level: `start` is the one above a horizontal bar and left of a vertical one, `end` below and right. */
export const LEVEL_ARM_SIDES = Object.freeze(["start", "end"]);
/** The ring slides with the handle when it moves across the bar (`follow`) or stays where the handle rests (`fixed`). */
export const LEVEL_RINGS = Object.freeze(["follow", "fixed"]);
/** The option each inactive level has set, shown at its place (`show`) or not (`hide`). */
export const LEVEL_VALUES = Object.freeze(["show", "hide"]);
export const DEFAULT_LEVEL_DIRECTION = "rtl";
export const DEFAULT_LEVEL_ARM_SIDE = "start";
export const DEFAULT_LEVEL_RING = "follow";
export const DEFAULT_LEVEL_VALUES = "hide";
/** The cross arm that carries the active level, by orientation of the bar and `level_arm_side`. */
export const LEVEL_ARM = Object.freeze({
  horizontal: Object.freeze({ start: "up", end: "down" }),
  vertical: Object.freeze({ start: "left", end: "right" }),
});
/** Angle in degrees (clockwise from the top) of each arm as seen from the middle of the handle. */
export const LEVEL_ARM_ANGLE = Object.freeze({ up: 0, right: 90, down: 180, left: 270 });

/** Width in px of the band the places of the ring lie in, and the free space between the rim of the handle and the band. */
export const RING_BAND_PX = 26;
export const RING_GAP_PX = 1;
/** Room in px a place needs along the arc, at least (its text or icon); the ring grows until the quarters hold two of them. */
export const RING_PLACE_MIN_PX = 24;
/** Gap in px between the straight end of the band and the edge of the arm beside it, and the radius of the corners of the band (0: sharp). */
export const RING_BAND_GAP_PX = 1;
export const RING_BAND_ROUND_PX = 0;
/** Room in px kept free between the band and the edge of the card (0: the ring ends where the cross arms do). */
export const RING_EDGE_PX = 0;
/** Length of a petal (the value of an inactive level, `level_values: show`) beyond the band in px, and the gap between band and petal. */
export const PETAL_LENGTH_PX = 36;
export const PETAL_GAP_PX = 1;

/** Keys of the `rotiferashift:` block: the dial options all levels share (what a level shows is set in the level). */
const BLOCK_KEYS = ["direction", "wrap", "sign", "dial_font_size", "arm_font_size", "sign_color", "direct_select"];
const LEVEL_KEYS = ["name", "icon", "entity", "show", "labels", "icons", "hold_action"];
/** Options of 1.x that 2.0.0 removed: said once, then dropped (the level ring took the place of the marks and their colors). */
const REMOVED_LEVEL_KEYS = Object.freeze(["color"]);
const REMOVED_KEYS = Object.freeze(["level_dots", "level_dots_side"]);
/** Options of a rotaryshift that live in a level here (or nowhere): said once at the card, then dropped. */
const UNUSED_KEYS = Object.freeze([...ROTARY_UNUSED_KEYS, "entity", "hold_action", "rotaryshift", "labels", "icons", "show", "sign"]);
/** Actions that act on an entity: without one of their own they act on the entity of their level. */
const ENTITY_ACTIONS = Object.freeze([ACTION.TOGGLE, ACTION.MORE_INFO]);

const toDegrees = (radians) => (radians * 180) / Math.PI;

/** `hold_action` of a level; an action on "its entity" means the select of the level, not a card entity (a rotiferashift has none). */
function levelAction(raw, entity, key, deps) {
  const action = deps.normalizeAction(raw, key);
  return action && ENTITY_ACTIONS.includes(action.action) && !action.entity ? { ...action, entity } : action;
}

/** One entry of `levels`: the select with the texts and icons of its options, a name and an icon for its place on the ring. */
function normalizeLevel(raw, index, deps) {
  const key = `levels[${index}]`;
  if (!isPlainObject(raw)) throw new Error(`slabton-card: ${key} must be a map`);
  for (const option of Object.keys(raw)) {
    if (REMOVED_LEVEL_KEYS.includes(option)) warn(`${key}.${option} was removed in 2.0.0 and was ignored`);
    else if (!LEVEL_KEYS.includes(option)) warn(`${key}.${option} is not a known option and was ignored`);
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

/** `level_wrap`: only a boolean counts; anything else warns and gives false (the ends of the levels are stops). */
function normalizeWrap(value) {
  if (value == null) return false;
  if (typeof value === "boolean") return value;
  warn("level_wrap must be true or false and was ignored");
  return false;
}

/**
 * The ring of places round the handle of `size` (`handle`, `thickness`, px). Result: `radius` of the middle of the band, `band` (`inner` and
 * `outer` radius, `cut` the distance of its straight ends from the middle line of the arm beside them, `round` the radius of its corners),
 * `start` and `range` (degrees: where the free part of a quarter begins and how wide it is) and `places`: the angle in degrees, clockwise from
 * the active cross arm, of each of the `LEVEL_PLACES` places (0 and 180 are the two cross arms, the others lie in the quarters, two each).
 * The ring lies just outside the handle, and grows with the thickness of the bar until a quarter holds two places of `RING_PLACE_MIN_PX`.
 */
export function ringLayout(size) {
  const cut = size.thickness / 2 + RING_BAND_GAP_PX;
  const startOf = (radius) => toDegrees(Math.asin(Math.min(1, cut / radius)));
  const arcOf = (radius) => (radius * (Math.PI / 180) * (90 - 2 * startOf(radius)));
  let radius = Math.max(cut + 1, size.handle / 2 + RING_GAP_PX + RING_BAND_PX / 2);
  while (arcOf(radius) < PLACES_PER_QUARTER * RING_PLACE_MIN_PX && radius < 2000) radius += 1;
  const start = startOf(radius);
  const range = 90 - 2 * start;
  // The middles of the places of a quarter share its free part evenly: each has an equal share and lies in the middle of it.
  const centers = Array.from({ length: PLACES_PER_QUARTER }, (_, index) => start + (range * (2 * index + 1)) / (2 * PLACES_PER_QUARTER));
  const mirrored = [...centers].reverse().map((angle) => 180 - angle);
  const places = [
    0, ...centers, ...mirrored, 180, ...centers.map((angle) => 180 + angle), ...[...centers].reverse().map((angle) => 360 - angle),
  ];
  return {
    radius,
    start,
    range,
    places,
    band: { inner: radius - RING_BAND_PX / 2, outer: radius + RING_BAND_PX / 2, cut, round: RING_BAND_ROUND_PX },
  };
}

/**
 * Angle in degrees of the place `slot` (a whole number, any size: the slot of a level counted from the active one) from the active arm,
 * clockwise. Slots past a full turn continue round the ring, so a mark that moves from one slot to the next never jumps back.
 */
export function slotAngle(layout, slot) {
  const turns = Math.floor(slot / LEVEL_PLACES);
  return 360 * turns + layout.places[slot - turns * LEVEL_PLACES];
}

/** Which way a place counts round the ring (+1 clockwise, -1 against it), by `level_direction`. */
export const levelSign = (direction) => (direction === "rtl" ? -1 : 1);

/** The four bands of the ring, one per quarter (clockwise from the top right): the quarter and the arm it starts at. */
export const ringArcs = (layout) => [0, 1, 2, 3].map((quarter) => {
  const origin = 90 * quarter;
  return { quarter, origin, direction: 1, from: origin + layout.start, to: origin + 90 - layout.start };
});

/**
 * The outline (an SVG path, from the rest place of the handle) of the band of one quarter, `arc` of `ringArcs`: a piece of a ring with
 * slightly rounded corners (stroke `2 * band.round` wide, round joins). Its two ends are straight lines parallel to the arms beside it,
 * `band.cut` px from their middle line, so that the band keeps clear of the bars.
 */
export function bandPath(layout, arc) {
  // The outline is drawn `round` px inside and stroked `2 * round` wide with round joins: the corners get that radius, the ends stay straight.
  const { round } = layout.band;
  const inner = layout.band.inner + round;
  const outer = layout.band.outer - round;
  const cut = layout.band.cut + round;
  const sweep = arc.direction > 0 ? 1 : 0;
  const point = (radius, offset) => {
    const radians = ((arc.origin + arc.direction * offset) * Math.PI) / 180;
    return `${(radius * Math.sin(radians)).toFixed(1)} ${(-radius * Math.cos(radians)).toFixed(1)}`;
  };
  const near = (radius) => toDegrees(Math.asin(Math.min(1, cut / radius)));
  const far = (radius) => Math.max(near(radius), 90 - near(radius));
  return `M ${point(outer, near(outer))} A ${outer.toFixed(1)} ${outer.toFixed(1)} 0 0 ${sweep} ${point(outer, far(outer))}`
    + ` L ${point(inner, far(inner))} A ${inner.toFixed(1)} ${inner.toFixed(1)} 0 0 ${1 - sweep} ${point(inner, near(inner))} Z`;
}

/** The group of color (`--slabton-ring-color-1` to `-4`) of each place, by level: the color belongs to the level and turns with the ring. */
export const PLACE_COLORS = Object.freeze([1, 1, 1, 2, 2, 3, 3, 3, 4, 4]);

/**
 * The ten sectors of the band at rest, one per place, as angles in degrees from the active arm in the way the places count. Together they
 * cover the full circle, so the ring stays whole while it turns: the two places on the cross arms are as wide as what the arm covers, the
 * places of a quarter share the rest, and at the side arms two sectors meet under the arm.
 */
export function ringSectors(layout) {
  const edge = toDegrees(Math.asin(Math.min(1, layout.band.cut / layout.band.outer)));
  const bounds = [-edge, edge, 45, 90, 135, 180 - edge, 180 + edge, 225, 270, 315, 360 - edge];
  return bounds.slice(1).map((to, index) => [bounds[index], to]);
}

/** A point of the ring (SVG coordinates from the middle of the handle) at `degrees`, clockwise from the top. */
export const ringPoint = (radius, degrees) => {
  const radians = (degrees * Math.PI) / 180;
  return `${(radius * Math.sin(radians)).toFixed(1)} ${(-radius * Math.cos(radians)).toFixed(1)}`;
};

/** The outline of a sector of the band from `from` to `to` degrees, a px wider than the band: the quarters (`bandPath`) clip it. */
export function segmentPath(layout, from, to) {
  const inner = layout.band.inner - 1;
  const outer = layout.band.outer + 1;
  return `M ${ringPoint(outer, from)} A ${outer.toFixed(1)} ${outer.toFixed(1)} 0 0 1 ${ringPoint(outer, to)}`
    + ` L ${ringPoint(inner, to)} A ${inner.toFixed(1)} ${inner.toFixed(1)} 0 0 0 ${ringPoint(inner, from)} Z`;
}

/**
 * Shortest cross arm in px for a handle and bar of `size` (`handle_size`, `thickness`): across the bar the card reaches
 * `arm + handle / 2` from the middle of the handle, which may not be less than the outer edge of the ring.
 */
export const levelArmMinimum = (size) => Math.max(
  MIN_LEVEL_ARM_PX,
  Math.ceil(ringLayout({ handle: size.handle_size, thickness: size.thickness }).band.outer - size.handle_size / 2),
);

/**
 * Config of a rotiferashift card.
 * @param {object} raw - the card config (`mode: rotifera`)
 * @param {object} deps - `checkEntity`, `normalizeAction`, `normalizeLook`, `sizeOption`, `headerOptions`, `sizes` (defaults and limits)
 */
export function normalizeRotifera(raw, deps) {
  const levels = normalizeLevels(raw.levels, deps);
  warnUnusedKeys(raw, UNUSED_KEYS, MODE.ROTIFERA);
  for (const key of REMOVED_KEYS) {
    if (raw[key] != null) warn(`${key} was removed in 2.0.0 (the level ring took the place of the marks) and was ignored`);
  }
  const dial = normalizeDialOptions(raw, deps);
  const backArm = toNumber(raw.back_arm_length, LEVEL_ARM_PX, MIN_ARM_LENGTH, MAX_ARM_LENGTH);
  // The cross arms are as long as the short arm along the bar, unless set otherwise; never shorter than the ring needs.
  const least = levelArmMinimum(dial);
  const levelArm = toNumber(raw.level_arm_length, backArm, MIN_ARM_LENGTH, MAX_ARM_LENGTH);
  if (Number.isFinite(raw.level_arm_length) && levelArm < least) {
    warn(`level_arm_length ${raw.level_arm_length} is shorter than the minimum of ${least} px (the ring round the handle needs it) and was raised to ${least}`);
  }
  return {
    // No entity of the card: every level has its own.
    entity: null,
    mode: MODE.ROTIFERA,
    ...dial,
    levels,
    start_level: normalizeStartLevel(raw.start_level, levels.length),
    back_arm_length: backArm,
    level_arm_length: Math.max(least, levelArm),
    level_wrap: normalizeWrap(raw.level_wrap),
    level_direction: pickOrWarn(raw.level_direction, LEVEL_DIRECTIONS, DEFAULT_LEVEL_DIRECTION, "level_direction"),
    level_arm_side: pickOrWarn(raw.level_arm_side, LEVEL_ARM_SIDES, DEFAULT_LEVEL_ARM_SIDE, "level_arm_side"),
    level_ring: pickOrWarn(raw.level_ring, LEVEL_RINGS, DEFAULT_LEVEL_RING, "level_ring"),
    level_values: pickOrWarn(raw.level_values, LEVEL_VALUES, DEFAULT_LEVEL_VALUES, "level_values"),
    rotary: normalizeBlock(raw.rotiferashift, "rotiferashift", BLOCK_KEYS),
  };
}

/**
 * The level `delta` steps from `index` (+1 next, -1 previous) out of `count`. At the ends the levels stop (null); with `wrap` they go on
 * round: the next one after the last is the first.
 */
export function levelStep(index, delta, count, wrap = false) {
  const next = index + delta;
  if (next >= 0 && next < count) return next;
  return wrap ? (next + count) % count : null;
}

/**
 * How many places the ring turns when the active level goes from `from` to `to` in the way of `delta` (+1 forward, -1 back): positive
 * forward, negative back. Always the way of `delta`, so a step that wraps round runs over the empty places of the ring.
 */
export function levelTurn(from, to, delta) {
  if (from === to) return 0;
  const forward = (((to - from) % LEVEL_PLACES) + LEVEL_PLACES) % LEVEL_PLACES;
  return delta > 0 ? forward : forward - LEVEL_PLACES;
}

/** The level that stands on the cross arm opposite the active one (half a ring away), or null when that place is empty. */
export function oppositeLevel(index, count) {
  const place = (index + LEVEL_PLACES / 2) % LEVEL_PLACES;
  return place < count ? place : null;
}

/** Which place of the ring (0 to 9, counted from the active arm) the level `index` sits on, with the active level `active`. */
export const levelSlot = (index, active) => (((index - active) % LEVEL_PLACES) + LEVEL_PLACES) % LEVEL_PLACES;

/** Size in px a ring reaches from the middle of the handle at rest, with or without the petals of `level_values: show`. */
export const ringReach = (layout, values) => layout.band.outer + RING_EDGE_PX + (values === "show" ? PETAL_GAP_PX + PETAL_LENGTH_PX : 0);

/** The ring of a card config (`handle_size`, `thickness`). */
export const ringOf = (config) => ringLayout({ handle: config.handle_size, thickness: config.thickness });

/**
 * Room in px the ring needs beyond the bar and the cross arms of the card, on each side: `{ top, right, bottom, left }`. Normally nothing
 * (the cross arms are as long as the ring needs); long petals, a short arm along the bar or a thick bar ask for more.
 */
export function rotiferaPad(config) {
  const reach = ringReach(ringOf(config), config.level_values);
  const horizontal = config.orientation === "horizontal";
  const half = knobWidth(config) / 2;
  // The arm the dial turns to is the long one: the handle rests `back` (or `arm`) px from the start of the bar.
  const forwardIsEnd = (config.rotary.direction === "right") === horizontal;
  const start = (forwardIsEnd ? config.back_arm_length : config.arm_length) + half;
  const end = (forwardIsEnd ? config.arm_length : config.back_arm_length) + half;
  const across = Math.max(0, Math.ceil(reach - (config.level_arm_length + config.handle_size / 2)));
  const before = Math.max(0, Math.ceil(reach - start));
  const after = Math.max(0, Math.ceil(reach - end));
  return horizontal ? { top: across, right: after, bottom: across, left: before } : { top: before, right: across, bottom: after, left: across };
}

/** Width of the bar of the card in px: the dial's, plus a cross arm on each side of a vertical bar. */
export const rotiferaBarWidth = (config) => rotaryWidth(config) + (config.orientation === "vertical" ? 2 * config.level_arm_length : 0);

/** Height of the bar of the card in px: the dial's, plus a cross arm on each side of a horizontal bar. */
export const rotiferaBarHeight = (config) => rotaryHeight(config) + (config.orientation === "horizontal" ? 2 * config.level_arm_length : 0);

/** Width of the card's content in px: the bar and the room the ring needs round it. */
export const rotiferaWidth = (config) => {
  const pad = rotiferaPad(config);
  return rotiferaBarWidth(config) + pad.left + pad.right;
};

/** Height of the card's content in px: the bar and the room the ring needs round it. */
export const rotiferaHeight = (config) => {
  const pad = rotiferaPad(config);
  return rotiferaBarHeight(config) + pad.top + pad.bottom;
};
