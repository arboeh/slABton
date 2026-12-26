// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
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
import { isPlainObject, pickEnum, safeCss, str, toNumber, warn } from "./util.js";

/** A rotiferashift has two to this many levels; more are ignored. */
export const MIN_LEVELS = 2;
export const MAX_LEVELS = 6;
/** A quarter of the arc holds this many marks at most: with more levels the half circle holds 3 in the quarter that comes first, the rest in the other. */
export const LEVELS_PER_QUARTER = 3;
/**
 * Shortest cross arm in px: the marks of the levels lie on an arc round the handle and need the room beside the bar; with a shorter arm they
 * would not fit into the card.
 */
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

/**
 * The marks that show the level sit on a half circle round the handle, from the long arm (the active one, that shows the option) over the
 * cross arm on the chosen side to the short arm: `show` (dots), `icons` (the icon of each level) or `hide` (nothing). The half circle is two
 * quarters, each with up to three marks and a band behind them. `level_dots_side` says on which side of the bar the arc lies: `start` is
 * above a horizontal bar and left of a vertical one, `end` below and right.
 */
export const LEVEL_DOTS = Object.freeze(["show", "hide", "icons"]);
export const LEVEL_DOTS_SIDES = Object.freeze(["start", "end"]);
export const DEFAULT_LEVEL_DOTS = "show";
export const DEFAULT_LEVEL_DOTS_SIDE = "start";
/** Size in px of a dot and of an icon mark (the room the other numbers below are made for is that of a dot; an icon adds half the difference). */
export const LEVEL_DOT_PX = 8;
export const LEVEL_ICON_PX = 18;
/** The thickness of the bar in px for which `LEVEL_DOT_PX` and `LEVEL_ICON_PX` are made: the marks grow and shrink in proportion to it. */
export const LEVEL_REFERENCE_THICKNESS_PX = 44;
/** Gap in px between the straight end of the band behind the marks and the edge of the arm beside it. */
export const LEVEL_BAND_GAP_PX = 3;
/** How much wider in px the band behind the marks is than a mark: the room a mark has to each side inside the band. */
export const LEVEL_BAND_EXTRA_PX = 8;
/** Radius in px of the rounded corners of the band (its ends stay straight and parallel to the arms). */
export const LEVEL_BAND_ROUND_PX = 3;
/** Room in px a dot needs beside a bar: half of the band behind it (a dot and its room) and a gap of 3 px to the bar. */
export const LEVEL_DOT_CLEAR_PX = 11;
/**
 * Free space in px between the rim of the handle and what lies nearest to it: the inner edge of the band and of a lit mark with its halo. It is
 * the same as the gap between the band and the arms beside it (`LEVEL_BAND_GAP_PX`), so the band stands as far from the circle as from the bars.
 */
export const LEVEL_DOT_GAP_PX = LEVEL_BAND_GAP_PX;
/** How much bigger a lit mark is than the others (the scale of `.rf-dot.on`), and the halo in px a lit dot has round it. */
export const LEVEL_LIT_SCALE = 1.3;
export const LEVEL_HALO_PX = 1.5;
/** Room in px kept free between the farthest dot and the edge of the card: half of the lit dot and its halo. */
export const LEVEL_DOT_EDGE_PX = 7;
/** Room an icon mark needs along the arc, as a multiple of its size. */
const LEVEL_MARK_SPACING = 1.2;
/** The first mark is at most this far (degrees) from the arm, so the radius grows for a thick bar. */
const LEVEL_DOT_MAX_START_DEG = 30;
/** Angle in degrees (clockwise from the top) of the middle of each side, by orientation of the bar. */
const DOTS_SIDE_ANGLE = Object.freeze({
  horizontal: Object.freeze({ start: 0, end: 180 }),
  vertical: Object.freeze({ start: 270, end: 90 }),
});

/** Keys of the `rotiferashift:` block: the dial options all levels share (what a level shows is set in the level). */
const BLOCK_KEYS = ["direction", "wrap", "sign", "dial_font_size", "arm_font_size", "sign_color", "direct_select"];
const LEVEL_KEYS = ["name", "icon", "color", "entity", "show", "labels", "icons", "hold_action"];
/** Options of a rotaryshift that live in a level here (or nowhere): said once at the card, then dropped. */
const UNUSED_KEYS = Object.freeze([...ROTARY_UNUSED_KEYS, "entity", "hold_action", "rotaryshift", "labels", "icons", "show", "sign"]);
/** Actions that act on an entity: without one of their own they act on the entity of their level. */
const ENTITY_ACTIONS = Object.freeze([ACTION.TOGGLE, ACTION.MORE_INFO]);

/** `hold_action` of a level; an action on "its entity" means the select of the level, not a card entity (a rotiferashift has none). */
function levelAction(raw, entity, key, deps) {
  const action = deps.normalizeAction(raw, key);
  return action && ENTITY_ACTIONS.includes(action.action) && !action.entity ? { ...action, entity } : action;
}

/** `color` of a level: a CSS color for its mark and band; anything the card would not put into a style warns and is dropped. */
function levelColor(raw, key) {
  if (raw == null || raw === "") return null;
  const color = safeCss(raw, null);
  if (color === null) warn(`${key} is not accepted as a color and was ignored`);
  return color;
}

/** One entry of `levels`: the select with the texts and icons of its options, a name and an icon for the arm that leads to it, a color. */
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
    color: levelColor(raw.color, `${key}.color`),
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
  // The cross arms are as long as the short arm along the bar, unless set.
  const levelArm = toNumber(raw.level_arm_length, backArm, MIN_ARM_LENGTH, MAX_ARM_LENGTH);
  if (Number.isFinite(raw.level_arm_length) && levelArm < MIN_LEVEL_ARM_PX) {
    warn(`level_arm_length ${raw.level_arm_length} is shorter than the minimum of ${MIN_LEVEL_ARM_PX} px and was raised to ${MIN_LEVEL_ARM_PX}`);
  }
  return {
    // No entity of the card: every level has its own.
    entity: null,
    mode: MODE.ROTIFERA,
    ...normalizeDialOptions(raw, deps),
    levels,
    start_level: normalizeStartLevel(raw.start_level, levels.length),
    back_arm_length: backArm,
    level_arm_length: Math.max(MIN_LEVEL_ARM_PX, levelArm),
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
 * Size in px of one mark of the levels, by `level_dots` and the thickness of the bar: an icon is bigger than a dot, and both grow with the bar
 * (the band behind them goes with them). At the standard thickness of 44 px a dot is `LEVEL_DOT_PX` and an icon `LEVEL_ICON_PX`.
 */
export const levelMarkPx = (kind, thickness = LEVEL_REFERENCE_THICKNESS_PX) => {
  const icons = kind === "icons";
  const [ratio, least, most] = icons ? [LEVEL_ICON_PX / LEVEL_REFERENCE_THICKNESS_PX, 14, 36] : [LEVEL_DOT_PX / LEVEL_REFERENCE_THICKNESS_PX, LEVEL_DOT_PX, 16];
  return Math.min(most, Math.max(least, Math.round(thickness * ratio)));
};

const toDegrees = (radians) => (radians * 180) / Math.PI;
const wrapAngle = (angle) => ((angle % 360) + 360) % 360;

/**
 * Which way along the reading (+1 or -1) a mark moves on the ring when its angle grows in `direction` (+1 clockwise, -1 against it), at `angle`
 * degrees (clockwise from the top): left to right for a horizontal bar, top to bottom for a vertical one.
 */
function readingSign(orientation, angle, direction) {
  const radians = (angle * Math.PI) / 180;
  const speed = orientation === "horizontal" ? Math.cos(radians) : Math.sin(radians);
  return Math.sign(speed * direction) || 1;
}

/** The quarter of the half circle (0 next to the long arm, 1 next to the short one) that comes first in the way of reading. */
function firstInReading(anchorAngle, direction, orientation) {
  const coordinate = (quarter) => {
    const radians = ((anchorAngle + direction * (45 + 90 * quarter)) * Math.PI) / 180;
    return orientation === "horizontal" ? Math.sin(radians) : -Math.cos(radians);
  };
  return coordinate(1) < coordinate(0) ? 1 : 0;
}

/**
 * The marks of `count` levels on a half circle round the handle. Result: `radius` in px, `angles` (degrees, 0 to 360, clockwise from the top) and
 * `quarters` (0 next to the long arm, 1 next to the short one) of the marks in the order of the levels, `arcs` (one per quarter that has marks:
 * the band behind them, see `bandPath`), `band` (`inner` and `outer` radius of the band in px, `cut` the distance in px of its straight ends
 * from the middle line of the arm they stand beside), `direction` (1 clockwise, -1 anticlockwise, the way from the long arm over the cross arm)
 * and `mark`.
 * The half circle runs from the arm at `anchorAngle` (the long arm) through the middle of `side` over the cross arm to the short arm. Up to three
 * levels lie in the quarter next to the long arm. With more, the levels run through the whole half circle in the way of reading (left to right
 * beside a horizontal bar, top to bottom beside a vertical one): the levels 1 to 3 in the quarter that comes first, the rest in the other. The
 * marks of a quarter spread evenly over all of it, from its outer arm (the long arm or the short one) to the cross arm: two share its room evenly (the same gap to the ends of the band and between them),
 * a single one lies in its middle. Every mark keeps clear of the bars beside it, the band and the lit marks the same distance from the handle as the band keeps from the arms (`LEVEL_DOT_GAP_PX` = `LEVEL_BAND_GAP_PX`).
 * Each of `arcs` knows its `quarter`, so the card can tell which band belongs to which marks.
 * `size`: `handle`, `thickness` and `arm` (cross arm length) in px; `back` (length of the short arm in px, when it limits the second quarter);
 * `mark` (size of a mark in px, a dot by default).
 */
export function levelDotLayout(count, anchorAngle, orientation, side, size) {
  const mark = size.mark ?? LEVEL_DOT_PX;
  const extra = Math.max(0, mark - LEVEL_DOT_PX) / 2;
  const clear = size.thickness / 2 + LEVEL_DOT_CLEAR_PX + extra;
  // The band behind the marks is as wide as a mark plus its room; the card must hold the band, not only the marks.
  const half = (mark + LEVEL_BAND_EXTRA_PX) / 2;
  // What reaches furthest in towards the handle is the band, or a lit mark (it grows) with its halo: that edge keeps a gap from the handle.
  const reach = Math.max(half, (mark * LEVEL_LIT_SCALE) / 2 + LEVEL_HALO_PX);
  const nearest = size.handle / 2 + LEVEL_DOT_GAP_PX + reach;
  // The ring sits as near to the handle as the marks of the fullest quarter (three at most) still fit between the two bars (a small handle lets it
  // come further in; with fewer marks it comes in as far as the gap allows, so the band stands as far from the handle as from the arms).
  const inQuarter = Math.min(count, LEVELS_PER_QUARTER);
  const fits = (ring) => {
    const first = toDegrees(Math.asin(Math.min(1, clear / ring)));
    return 90 - 2 * first >= (inQuarter - 1) * toDegrees((LEVEL_MARK_SPACING * mark) / ring);
  };
  const farthest = clear / Math.sin((LEVEL_DOT_MAX_START_DEG * Math.PI) / 180);
  let wanted = Math.max(nearest, clear);
  while (wanted < farthest && !fits(wanted)) wanted += 1;
  // The card reaches `arm + handle / 2` from the knob across the bar and `back + handle / 2` towards the short arm: the marks (a lit one and its
  // halo) and the band must stay inside; a thick bar or a short arm gives way (the marks then crowd the bar, but are never cut off).
  const edge = Math.max(LEVEL_DOT_EDGE_PX + extra, half);
  const across = size.arm + size.handle / 2 - edge;
  const along = count > LEVELS_PER_QUARTER && size.back != null ? size.back + size.handle / 2 - edge : Infinity;
  const room = Math.max(Math.min(across, along), 0);
  const radius = Math.max(clear, Math.min(wanted, Math.sqrt(clear * clear + room ** 2)));
  const start = toDegrees(Math.asin(clear / radius));
  const range = Math.max(0, 90 - 2 * start);
  const cut = size.thickness / 2 + LEVEL_BAND_GAP_PX;
  const bandStart = toDegrees(Math.asin(Math.min(1, cut / radius)));
  const degreesPerPx = toDegrees(1 / radius);
  // Where the mark at `place` of `marks` in a quarter lies, in degrees from the outer arm: a single mark in the middle, three or more spread over
  // the whole quarter (first and last at its ends). Two marks share the room of the band evenly: the same gap from the band's end to the first
  // mark, between the two, and from the second to the band's other end (never nearer to an arm than a mark may come).
  const angleOf = (marks, place) => {
    if (marks === 2) {
      const gapPx = ((90 - 2 * bandStart) / degreesPerPx - 2 * mark) / 3;
      const evenly = bandStart + (gapPx * (place + 1) + mark * (place + 0.5)) * degreesPerPx;
      return Math.min(90 - start, Math.max(start, evenly));
    }
    return start + (marks < 2 ? range / 2 : (range * place) / (marks - 1));
  };
  const gap = ((DOTS_SIDE_ANGLE[orientation][side] - anchorAngle + 540) % 360) - 180;
  const direction = gap < 0 ? -1 : 1;
  // How many levels lie in each quarter, and which quarter holds the first levels.
  const counts = [count, 0];
  let sequence = [0];
  if (count > LEVELS_PER_QUARTER) {
    const first = firstInReading(anchorAngle, direction, orientation);
    sequence = [first, 1 - first];
    counts[first] = LEVELS_PER_QUARTER;
    counts[1 - first] = count - LEVELS_PER_QUARTER;
  }
  const angles = [];
  const quarters = [];
  const arcs = [];
  for (const quarter of sequence) {
    const marks = counts[quarter];
    if (marks <= 0) continue;
    // The places of the marks are counted from the outer arm of the quarter: the long arm, or (seen from the cross arm) the short one.
    const frame = quarter === 0 ? { origin: anchorAngle, turn: direction } : { origin: anchorAngle + direction * 180, turn: -direction };
    // The levels of a quarter run in the way of reading; if the places run against it, the first level takes the last place.
    const reversed = readingSign(orientation, frame.origin + frame.turn * 45, frame.turn) < 0;
    for (let index = 0; index < marks; index += 1) {
      const place = reversed ? marks - 1 - index : index;
      angles.push(wrapAngle(frame.origin + frame.turn * angleOf(marks, place)));
      quarters.push(quarter);
    }
    const origin = anchorAngle + direction * 90 * quarter;
    arcs.push({ quarter, origin: wrapAngle(origin), direction, from: wrapAngle(origin + direction * bandStart), to: wrapAngle(origin + direction * (90 - bandStart)) });
  }
  return { radius, angles, quarters, arcs, direction, mark, band: { inner: radius - half, outer: radius + half, cut, round: LEVEL_BAND_ROUND_PX } };
}

/**
 * The outline (an SVG path, from the rest place of the handle) of the band behind the marks of one quarter, `arc` of `levelDotLayout`: a piece of
 * a ring with slightly rounded corners (stroke `2 * band.round` wide, round joins). Its two ends are straight lines parallel to the arms beside it, `band.cut` px from their middle line, so that the
 * band keeps clear of the bars.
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

/** Width of the card's bar in px: the dial's, plus a cross arm on each side of a vertical bar. */
export const rotiferaWidth = (config) => rotaryWidth(config) + (config.orientation === "vertical" ? 2 * config.level_arm_length : 0);

/** Height of the card's bar in px: the dial's, plus a cross arm on each side of a horizontal bar. */
export const rotiferaHeight = (config) => rotaryHeight(config) + (config.orientation === "horizontal" ? 2 * config.level_arm_length : 0);
