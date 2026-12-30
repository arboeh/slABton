// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Mode `rotary` (rotaryshift): a dial. Two bar pieces (arms) with a big handle in the middle that dial through the options of a
 * `select` or `input_select`. A tap on the handle or a slide / tap towards the long arm (right, or up when vertical, with the direction
 * `right`; the other way with `left`) picks the next option, a double tap on the handle or a slide towards the short arm the previous
 * one; then the handle falls back to the middle. The handle is a dial face: the options (up to 8) stand evenly round it, the active one is lit; it also shows in the long arm.
 * `normalizeRotary` reads the options; the helpers of `config.js` come in as `deps` (config.js imports this file; `traverse.js` is imported directly).
 */

import {
  BAR_LENGTHS, CARD_CHROME_PX, DEFAULT_BAR_LENGTH, DEFAULT_HANDLE_EFFECT, GRID, GRID_COLUMN_GAP_PX, GRID_COLUMN_PX, GRID_MAX_COLUMNS, HANDLE_EFFECTS, MODE,
} from "./constants.js";
import { isPlainObject, pickEnum, safeCss, str, toNumber, warn } from "./util.js";
import { MAX_ARM_LENGTH, MIN_ARM_LENGTH, knobWidth } from "./traverse.js";

/** Entity domains whose `options` the dial steps through (both take `<domain>.select_option`). */
export const ROTARY_DOMAINS = Object.freeze(["select", "input_select"]);
export const ROTARY_ORIENTATIONS = Object.freeze(["horizontal", "vertical"]);
/** What an option shows as, on the dial and in the long arm: its text or its icon (an option without an icon shows its text). */
export const ROTARY_SHOWS = Object.freeze(["text", "icon"]);
/** The sign of the active option on the dial face: a lit LED or an arrow that takes the place of its label. */
export const ROTARY_SIGNS = Object.freeze(["led", "arrow"]);
/**
 * Which way the dial turns: `right` (clockwise; the next option lies towards the right, or up when vertical) or `left` (counter-clockwise;
 * towards the left, or down when vertical). The long arm, with the label, lies that way.
 */
export const ROTARY_DIRECTIONS = Object.freeze(["right", "left"]);
export const ROTARY_DEFAULTS = Object.freeze({ wrap: true, show: "text", sign: "led", direction: "right", direct_select: true });
/** Smallest `handle_size` on which a tap on a mark of the dial selects that option (`direct_select`): below it the marks are too close. */
export const DIRECT_MIN_HANDLE_PX = 80;
/** The middle of the handle (next / previous): a radius of this part of the handle, at least this many px (a touch target of 44 px across). */
const DIRECT_CENTER_PART = 0.18;
const DIRECT_CENTER_MIN_PX = 22;
/** Default look: a big handle (the dial face with up to 8 marks) and a long arm (`arm_length`) for the label. */
export const ROTARY_SIZES = Object.freeze({ handle_size: 140, thickness: 44, arm_length: 110 });
/** The arm against the turning direction (the way back) is short: it only carries an arrow. Default length in px, `back_arm_length` changes it. */
export const BACK_ARM_PX = 30;
/** A dial turns through this many options at most; more are ignored. */
export const MAX_OPTIONS = 8;
const BLOCK_KEYS = ["direction", "wrap", "show", "sign", "labels", "icons", "dial_font_size", "arm_font_size", "sign_color", "direct_select"];
/** Limits of the text sizes in px (`dial_font_size`, `arm_font_size`); without them the size follows the handle and the thickness. */
const MIN_FONT_PX = 8;
const MAX_FONT_PX = 48;
const HEADER_KEYS = ["header_position", "header_icon_position", "header_align"];

/** Options of other modes a rotaryshift does not read: said once, then dropped (a rotiferashift drops them, too). */
export const ROTARY_UNUSED_KEYS = Object.freeze(["direction", "length", "scale", "target", "thresholds", "stickshift", "states", "switches", "handle_zones", "double", "bar",
  "min", "max", "unit", "handle_content", "handle_text", "border_width", "border_radius", "animation", "bar_state_color", "bar_track_from_fill",
  "bar_fill_rounded", "traverseshift", "tap_action"]);
/** Options only a rotiferashift reads: a rotaryshift says so once and drops them. */
const ROTIFERA_ONLY_KEYS = Object.freeze([
  "levels", "start_level", "remember_level", "level_arm_length", "level_wrap", "level_direction", "level_arm_side", "level_ring", "level_values",
]);

/** A map `option -> text` of `block`: non-empty strings only; anything else warns (as `<scope>.<key>`) and is dropped. */
export function textMap(block, key, scope = "rotaryshift") {
  if (block[key] == null) return {};
  if (!isPlainObject(block[key])) {
    warn(`${scope}.${key} must be a map and was ignored`);
    return {};
  }
  return Object.fromEntries(Object.entries(block[key]).filter(([, value]) => str(value) != null).map(([option, value]) => [option, str(value)]));
}

/**
 * `rotaryshift:` block (a rotiferashift reads its own block, `rotiferashift:`, with fewer `keys`): unknown keys warn, bad values fall
 * back (enums throw like everywhere).
 */
export function normalizeBlock(raw, scope = "rotaryshift", keys = BLOCK_KEYS) {
  if (raw != null && !isPlainObject(raw)) throw new Error(`slabton-card: ${scope} must be a map`);
  const block = raw ?? {};
  for (const key of Object.keys(block)) {
    if (!keys.includes(key)) warn(`${scope}.${key} is not a known option and was ignored`);
  }
  if (block.wrap != null && typeof block.wrap !== "boolean") warn(`${scope}.wrap must be true or false and was ignored`);
  if (block.direct_select != null && typeof block.direct_select !== "boolean") warn(`${scope}.direct_select must be true or false and was ignored`);
  return {
    direction: pickEnum(block.direction, ROTARY_DIRECTIONS, ROTARY_DEFAULTS.direction, `${scope}.direction`),
    wrap: typeof block.wrap === "boolean" ? block.wrap : ROTARY_DEFAULTS.wrap,
    show: pickEnum(block.show, ROTARY_SHOWS, ROTARY_DEFAULTS.show, `${scope}.show`),
    sign: pickEnum(block.sign, ROTARY_SIGNS, ROTARY_DEFAULTS.sign, `${scope}.sign`),
    dial_font_size: toNumber(block.dial_font_size, null, MIN_FONT_PX, MAX_FONT_PX),
    arm_font_size: toNumber(block.arm_font_size, null, MIN_FONT_PX, MAX_FONT_PX),
    sign_color: safeCss(block.sign_color, null),
    direct_select: typeof block.direct_select === "boolean" ? block.direct_select : ROTARY_DEFAULTS.direct_select,
    labels: textMap(block, "labels", scope),
    icons: textMap(block, "icons", scope),
  };
}

/** The handle of a dial is round: any other shape warns once and is dropped. */
function normalizeShape(value) {
  if (value != null && value !== "" && value !== "round") warn(`handle_shape "${value}" is not possible on a rotaryshift (it is always round) and was ignored`);
  return "round";
}

/** `bar_length`: `full` needs the width of the card; a vertical bar has no known height, so there it warns once and stays `auto`. */
function normalizeBarLength(value, orientation) {
  const length = pickEnum(value, BAR_LENGTHS, DEFAULT_BAR_LENGTH, "bar_length");
  if (length === "full" && orientation === "vertical") {
    warn('bar_length "full" has no effect on a vertical rotaryshift (the height of the card is not known) and was ignored');
    return DEFAULT_BAR_LENGTH;
  }
  return length;
}

/** Say once for every option of `keys` that is set: the mode `mode` does not read it. */
export function warnUnusedKeys(raw, keys, mode) {
  for (const key of keys) {
    if (raw[key] != null && raw[key] !== false) warn(`${key} has no effect in mode "${mode}" and was ignored`);
  }
}

/**
 * What a rotaryshift and a rotiferashift share: header, orientation, sizes and look (the dial itself: handle and arms, the same for both).
 * @param {object} raw - the card config
 * @param {object} deps - see `normalizeRotary`
 */
export function normalizeDialOptions(raw, deps) {
  const size = (key, fallback, min, max) => deps.sizeOption(key, raw[key], { fallback, min, max })[key];
  const header = Object.fromEntries(HEADER_KEYS.map((key) => [key, deps.headerOptions[key](raw[key])]));
  const handleSize = size("handle_size", ROTARY_SIZES.handle_size, deps.sizes.min_handle_size, deps.sizes.max_handle_size);
  const wanted = size("thickness", ROTARY_SIZES.thickness, deps.sizes.min_thickness, deps.sizes.max_thickness);
  // The pieces are never thicker than the handle: a thicker one would stick out of it at the middle.
  const thickness = Math.min(wanted, handleSize);
  if (thickness < wanted) warn(`thickness ${wanted} is larger than handle_size ${handleSize} and was reduced to ${thickness}`);
  const orientation = pickEnum(raw.orientation, ROTARY_ORIENTATIONS, "horizontal", "orientation");
  return {
    type: typeof raw.type === "string" ? raw.type : "custom:slabton-card",
    name: str(raw.name),
    icon: str(raw.icon),
    ...header,
    orientation,
    handle_size: handleSize,
    arm_length: toNumber(raw.arm_length, ROTARY_SIZES.arm_length, MIN_ARM_LENGTH, MAX_ARM_LENGTH),
    back_arm_length: toNumber(raw.back_arm_length, BACK_ARM_PX, MIN_ARM_LENGTH, MAX_ARM_LENGTH),
    bar_length: normalizeBarLength(raw.bar_length, orientation),
    thickness,
    handle_shape: normalizeShape(raw.handle_shape),
    handle_effect: pickEnum(raw.handle_effect, HANDLE_EFFECTS, DEFAULT_HANDLE_EFFECT, "handle_effect"),
    allow_unavailable_actions: raw.allow_unavailable_actions === true,
    ...deps.normalizeLook(raw),
  };
}

/**
 * Config of a rotaryshift card.
 * @param {object} raw - the card config (`mode: rotary`)
 * @param {object} deps - `checkEntity`, `normalizeAction`, `normalizeLook`, `sizeOption`, `headerOptions`, `sizes` (defaults and limits)
 */
export function normalizeRotary(raw, deps) {
  if (raw.entity == null || raw.entity === "") throw new Error("slabton-card: entity is required");
  const entity = deps.checkEntity(raw.entity, "entity");
  if (!ROTARY_DOMAINS.includes(entity.split(".")[0])) {
    throw new Error(`slabton-card: a rotaryshift needs a select or input_select entity, not "${entity}"`);
  }
  warnUnusedKeys(raw, ROTARY_UNUSED_KEYS, MODE.ROTARY);
  warnUnusedKeys(raw, ROTIFERA_ONLY_KEYS, MODE.ROTARY);
  return {
    entity,
    mode: MODE.ROTARY,
    ...normalizeDialOptions(raw, deps),
    hold_action: deps.normalizeAction(raw.hold_action, "hold_action"),
    rotary: normalizeBlock(raw.rotaryshift),
  };
}

const optionList = (stateObj) => {
  const options = stateObj?.attributes?.options;
  return Array.isArray(options) ? options.filter((option) => typeof option === "string" && option !== "") : [];
};

/** `attributes.options` of a select: the non-empty strings, the first `MAX_OPTIONS` of them. */
export const optionsOf = (stateObj) => optionList(stateObj).slice(0, MAX_OPTIONS);

/** How many options of a select the dial leaves out (more than `MAX_OPTIONS`). */
export const ignoredOptions = (stateObj) => Math.max(0, optionList(stateObj).length - MAX_OPTIONS);

/** Own entry of a map (an option called `constructor` or `toString` is not the entry of the prototype), else `fallback`. */
const ownEntry = (map, option, fallback) => (Object.hasOwn(map, option) ? map[option] : fallback);

/** Text of an option: its entry in `labels`, else the option itself. */
export const optionLabel = (option, labels = {}) => ownEntry(labels, option, option);

/** Icon of an option: its entry in `icons`, else none. */
export const optionIcon = (option, icons = {}) => ownEntry(icons, option, null);

/**
 * The option `delta` steps from `current` (+1 next, -1 previous). Null when it cannot move: no options, one option, or an end
 * without wrap. An unknown current starts at the first (forward) or the last (back) option.
 */
export function stepOption(options, current, delta, wrap) {
  if (options.length === 0) return null;
  const index = options.indexOf(current);
  if (index < 0) return delta > 0 ? options[0] : options[options.length - 1];
  const next = index + delta;
  if (wrap) {
    const target = options[(next + options.length) % options.length];
    return target === current ? null : target;
  }
  return next < 0 || next >= options.length ? null : options[next];
}

/** Distance of the option at `index` of `count` from the first on the dial, in degrees: all options evenly round the full circle (0 for one). */
export function dialAngle(index, count) {
  if (count < 2 || index < 0) return 0;
  return Math.round((360 * index) / count);
}

/** Radius of the middle of a handle of `size` px, where a tap steps on or back instead of selecting a mark. */
export const directCenterRadius = (size) => Math.max(DIRECT_CENTER_MIN_PX, DIRECT_CENTER_PART * size);

/**
 * The mark of the dial under a point, as the index of its option: the whole sector of the mark counts, not only its text or icon.
 * `dx` / `dy` are the point from the middle of the handle in px, `size` the handle, `spin` the way the options stand round the face
 * (1 or -1) and `turn` the turn of the face in degrees. Null in the middle of the handle and without options.
 */
export function dialHit({ dx, dy, size, count, spin, turn, center = directCenterRadius(size) }) {
  if (count < 1 || Math.hypot(dx, dy) <= center) return null;
  // Clockwise from the top, as the marks and the turn of the face are measured.
  const angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
  const distance = (index) => Math.abs((((angle - turn + spin * dialAngle(index, count)) % 360) + 540) % 360 - 180);
  return Array.from({ length: count }, (_, index) => index).reduce((best, index) => (distance(index) < distance(best) ? index : best), 0);
}

const barLength = (config, size) => size + config.arm_length + config.back_arm_length;

/** Width of the bar in px: the strip when horizontal, the handle when vertical. */
export const rotaryWidth = (config) => (config.orientation === "horizontal" ? barLength(config, knobWidth(config)) : knobWidth(config));

/** Height of the bar in px: the handle when horizontal, the strip when vertical. */
export const rotaryHeight = (config) => (config.orientation === "horizontal" ? config.handle_size : barLength(config, config.handle_size));

/**
 * Sections grid of a dial card whose bar is `barWidth` px wide: columns wide enough for the bar and the card's chrome, at least the default
 * (a rotaryshift and a rotiferashift differ only in the width they pass).
 */
export function gridOptionsForWidth(barWidth) {
  const needed = barWidth + CARD_CHROME_PX;
  const columns = Math.ceil((needed + GRID_COLUMN_GAP_PX) / (GRID_COLUMN_PX + GRID_COLUMN_GAP_PX));
  const wide = Math.min(GRID_MAX_COLUMNS, Math.max(GRID.vertical.columns, columns));
  return { ...GRID.vertical, columns: wide, min_columns: wide };
}
