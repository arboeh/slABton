// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * `double:` block (value mode): two entities as two bars on one bar that meet at a movable zero point. Config
 * normalizing, the reading of one side and the geometry of both sides on the bar. Pure functions, no DOM.
 *
 * The helpers of config.js (entity check, actions, thresholds, text) are passed in (`deps`): config.js imports this file.
 */

import {
  DEFAULT_DOUBLE_LABEL_TEMPLATE, DEFAULT_DOUBLE_TEXT_ALIGN, DEFAULT_DOUBLE_TEXT_BASELINE, DEFAULT_DOUBLE_ZERO, DOUBLE_DEFAULT_MAX, DOUBLE_DEFAULT_MIN,
  DOUBLE_LABEL_TEXT_OPTIONS, DOUBLE_OPTIONS, DOUBLE_SIDES, DOUBLE_SIDE_LABEL_TEXT_OPTIONS,
  DOUBLE_SIDE_OPTIONS, DOUBLE_SIDE_VALUE_TEXT_OPTIONS, DOUBLE_TEXT_ALIGNS, DOUBLE_TEXT_BASELINES, DOUBLE_TEXT_POSITIONS, DOUBLE_TEXT_SIDES,
  DOUBLE_VALUE_TEXT_OPTIONS, MAX_DOUBLE_ZERO, MAX_TEXT_GAP_PX, MIN_DOUBLE_ZERO, MODE, OUTSIDE_TEXT_GAP_PX,
} from "./constants.js";
import { thresholdEntry } from "./modes/value.js";
import {
  BAR_SCALES, BAR_SCALE_LINEAR, BAR_SCALE_LOG, axisFraction, clamp, formatValue, fractionToValue, isLogScale, isPlainObject, isUnavailable,
  parseNumericState, pickEnum, str, toNumber, valueToFraction, warn,
} from "./util.js";

const ATTRIBUTE_RE = /^[A-Za-z0-9_]{1,64}$/;
const RANGE_LIMIT = 1e9;
const MAX_DECIMALS = 10;

/** Number of an attribute (a number or a plain decimal text), NaN when it is neither or missing. */
function attributeNumber(stateObj, attribute) {
  const raw = stateObj?.attributes?.[attribute];
  if (typeof raw === "number") return raw;
  return typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
}

/** `{ min, max }` of a side: the config, with a warning and the defaults when `max` is not above `min`. */
function sideRange(raw, key) {
  const min = toNumber(raw.min, DOUBLE_DEFAULT_MIN, -RANGE_LIMIT, RANGE_LIMIT);
  const max = toNumber(raw.max, DOUBLE_DEFAULT_MAX, -RANGE_LIMIT, RANGE_LIMIT);
  if (max > min) return { min, max };
  warn(`${key}.max must be greater than ${key}.min; the range ${DOUBLE_DEFAULT_MIN}..${DOUBLE_DEFAULT_MAX} was used`);
  return { min: DOUBLE_DEFAULT_MIN, max: DOUBLE_DEFAULT_MAX };
}

/** A gap in px between a bar and its text, limited to 0..MAX_TEXT_GAP_PX; a value that is no number warns and gives null. */
function gapOrNull(value, key) {
  const usable = typeof value === "number" || (typeof value === "string" && value.trim() !== "");
  const n = usable ? Number(value) : NaN;
  if (Number.isFinite(n)) return clamp(n, 0, MAX_TEXT_GAP_PX);
  warn(`${key} must be a number from 0 to ${MAX_TEXT_GAP_PX} and was ignored`);
  return null;
}

/**
 * `value_text.gap` (of a single bar, of `double:` or of a side): the air between a bar and its text outside, in px. Missing, empty or
 * unusable (warns) gives the default.
 */
export function textGap(value, key) {
  if (value == null || value === "") return OUTSIDE_TEXT_GAP_PX;
  return gapOrNull(value, key) ?? OUTSIDE_TEXT_GAP_PX;
}

/**
 * `{ scale }` of a side that sets its own scale, else `{}` (a side without one takes `bar.scale`, see `withSideScales`). A value that is
 * neither `linear` nor `log` warns and counts as `linear`.
 */
function sideScale(value, key) {
  if (value == null || value === "") return {};
  if (BAR_SCALES.includes(value)) return { scale: value };
  warn(`${key} must be one of ${BAR_SCALES.join(", ")} and was ignored`);
  return { scale: BAR_SCALE_LINEAR };
}

/** `{ text_gap }` of a side that sets its own gap, else `{}` (a side without a usable one takes the gap of `double.value_text`). */
function sideTextGap(value, key) {
  if (value == null || value === "") return {};
  const gap = gapOrNull(value, key);
  return gap == null ? {} : { text_gap: gap };
}

/**
 * A `value_text` block as a map: missing gives `{}`; anything but a map warns and gives `{}`; an option not in `allowed` warns (it stays
 * in the map, nothing reads it). Shared by `double:`, its sides and (via `deps`) the single bar.
 */
export function valueTextBlock(raw, key, allowed) {
  if (raw == null || raw === "") return {};
  if (!isPlainObject(raw)) {
    warn(`${key} must be a map and was ignored`);
    return {};
  }
  for (const option of Object.keys(raw)) {
    if (!allowed.includes(option)) warn(`${key}.${option} is not a known option and was ignored`);
  }
  return raw;
}

/** An optional enum option of a value text: blank gives null, a value outside `allowed` throws (like every enum of the config). */
const optionalEnum = (value, allowed, key) => (value == null || value === "" ? null : pickEnum(value, allowed, null, key));

/**
 * The label of a side (`label_text`: a second text that always stands beside the bar), or null when neither the side nor the block
 * `double.label_text` asks for one. `side`, `align` and `gap` are null where the side sets none (the block's, or the default, apply).
 * @param {boolean} blockHasLabel - `double.label_text` is a map: every side gets a label
 */
function normalizeSideLabel(raw, key, deps, blockHasLabel) {
  const own = valueTextBlock(raw.label_text, `${key}.label_text`, DOUBLE_SIDE_LABEL_TEXT_OPTIONS);
  if (!isPlainObject(raw.label_text) && !blockHasLabel) return null;
  const template = own.template == null || own.template === "" ? DEFAULT_DOUBLE_LABEL_TEMPLATE : own.template;
  const gap = own.gap == null || own.gap === "" ? null : gapOrNull(own.gap, `${key}.label_text.gap`);
  return {
    text: deps.normalizeText(template, `${key}.label_text.template`, MODE.VALUE),
    side: optionalEnum(own.side, DOUBLE_TEXT_SIDES, `${key}.label_text.side`),
    align: optionalEnum(own.align, DOUBLE_TEXT_ALIGNS, `${key}.label_text.align`),
    gap,
  };
}

/** `{ label }` for a label, else `{}` (a side without a label has no `label` key, like before). */
const labelEntry = (label) => (label ? { label } : {});

/**
 * A side with a `gradient` paints its bar from the gradient: its `color` has nothing left to color, and its `thresholds` only reach the
 * text (their `text_color`). Both stay in the config, the warning says what the gradient takes over.
 */
function warnGradientConflicts(key, { gradient, thresholds, color }) {
  if (!gradient) return;
  if (thresholds) warn(`${key}.thresholds only colors the text while ${key}.gradient paints the bar`);
  if (color) warn(`${key}.color is not used while ${key}.gradient paints the bar`);
}

/** One side of the block, or null (warns) when it has no entity. `text_gap` is present only when the side sets its own. */
function normalizeSide(raw, key, deps, blockHasLabel) {
  if (!isPlainObject(raw)) {
    warn(`${key} must be a map with an entity and was ignored`);
    return null;
  }
  for (const option of Object.keys(raw)) {
    if (!DOUBLE_SIDE_OPTIONS.includes(option)) warn(`${key}.${option} is not a known option and was ignored`);
  }
  if (raw.entity == null || raw.entity === "") {
    warn(`${key} needs an entity and was ignored`);
    return null;
  }
  const own = valueTextBlock(raw.value_text, `${key}.value_text`, DOUBLE_SIDE_VALUE_TEXT_OPTIONS);
  const attribute = str(raw.attribute);
  if (attribute != null && !ATTRIBUTE_RE.test(attribute)) throw new Error(`slabton-card: ${key}.attribute is not a valid attribute name`);
  const entity = deps.checkEntity(raw.entity, `${key}.entity`);
  const thresholds = deps.normalizeThresholds(raw.thresholds, { mode: MODE.VALUE, barEntity: entity, stickshift: false });
  const gradient = deps.normalizeGradient(raw.gradient, `${key}.gradient`, null);
  const color = deps.textColor(raw.color, `${key}.color`);
  warnGradientConflicts(key, { gradient, thresholds, color });
  return {
    entity,
    attribute,
    name: str(raw.name),
    ...sideRange(raw, key),
    // Own scale of the side (`scale`); the key is only there when set, a side without it takes `bar.scale`.
    ...sideScale(raw.scale, `${key}.scale`),
    unit: str(raw.unit),
    decimals: raw.decimals == null || raw.decimals === "" ? null : toNumber(raw.decimals, 0, 0, MAX_DECIMALS),
    color,
    // Own place of the text along the bar (`value_text.align`); null = the one of the block.
    text_align: optionalEnum(own.align, DOUBLE_TEXT_ALIGNS, `${key}.value_text.align`),
    // Own air between bar and text in px (`value_text.gap`); the key is only there when set, a side without it takes the one of the block.
    ...sideTextGap(own.gap, `${key}.value_text.gap`),
    thresholds,
    // Color points over the range of the side (`{ value, color }`, sorted), null without one: the bar of the side runs through them.
    gradient,
    // The text of the side with placeholders (`value_text.template`).
    text: deps.normalizeText(own.template, `${key}.value_text.template`, MODE.VALUE),
    // The second text of the side beside the bar (`label_text`); the key is only there when the side has one.
    ...labelEntry(normalizeSideLabel(raw, key, deps, blockHasLabel)),
    ...deps.normalizeTriggers(raw, `${key}.`),
  };
}

/** A percent option as a fraction 0..1, within `min`..`max` (warns about anything else and gives `fallback` percent). */
function percentOption(value, key, { min, max, fallback }) {
  if (value == null || value === "") return fallback / 100;
  const number = typeof value === "number" ? value : (typeof value === "string" && value.trim() !== "" ? Number(value) : NaN);
  if (Number.isFinite(number) && number >= min && number <= max) return number / 100;
  warn(`double.${key} must be a number from ${min} to ${max} and was set to ${fallback}`);
  return fallback / 100;
}

/** `double.zero` in percent as a fraction 0..1, within the accepted limits. */
const normalizeZero = (value) => percentOption(value, "zero", { min: MIN_DOUBLE_ZERO, max: MAX_DOUBLE_ZERO, fallback: DEFAULT_DOUBLE_ZERO });

/**
 * The `double:` block, or null when missing or unusable (a missing side, or a mode other than the value mode, warns and gives null).
 * The `value_text` options of the block are kept under the internal names `text_*` (render, styles and the card read those); the
 * `value_text` of a side gives its `text` (template), `text_align` and `text_gap`.
 * The `label_text` options of the block are kept as `label_align`, `label_gap`; the label of a side (`side.label`, null
 * without one) holds its `text`, its bar side `side` (always set) and its own `align` / `gap` (null: the block's apply).
 * @returns {{ zero: number, text_position: string, text_side: string, text_align: string, text_valign: string, label_align: string, label_gap: number, start: object, end: object } | null}
 */
export function normalizeDouble(raw, mode, deps) {
  if (raw == null || raw === "" || raw === false) return null;
  if (!isPlainObject(raw)) {
    warn("double must be a map with start and end and was ignored");
    return null;
  }
  if (mode !== MODE.VALUE) {
    warn(`double is only available in mode "${MODE.VALUE}" (is "${mode}") and was ignored`);
    return null;
  }
  for (const option of Object.keys(raw)) {
    if (!DOUBLE_OPTIONS.includes(option)) warn(`double.${option} is not a known option and was ignored`);
  }
  const labelBlock = valueTextBlock(raw.label_text, "double.label_text", DOUBLE_LABEL_TEXT_OPTIONS);
  const blockHasLabel = isPlainObject(raw.label_text);
  const sides = Object.fromEntries(DOUBLE_SIDES.map((side) => [side, normalizeSide(raw[side], `double.${side}`, deps, blockHasLabel)]));
  if (!sides.start || !sides.end) {
    warn("double needs start and end, each with an entity, and was ignored");
    return null;
  }
  const block = valueTextBlock(raw.value_text, "double.value_text", DOUBLE_VALUE_TEXT_OPTIONS);
  const hasLabel = DOUBLE_SIDES.some((side) => sides[side].label);
  // With a label the value text goes into the bar unless `value_text.position` says otherwise (the label is the text beside the bar).
  const textPosition = pickEnum(block.position, DOUBLE_TEXT_POSITIONS, hasLabel ? "inside" : "outside", "double.value_text.position");
  const textSide = pickEnum(block.side, DOUBLE_TEXT_SIDES, "start", "double.value_text.side");
  // A label beside the bar defaults to the side of the bar the value text does not use.
  const labelSide = pickEnum(labelBlock.side, DOUBLE_TEXT_SIDES, textPosition === "outside" ? oppositeSide(textSide) : textSide, "double.label_text.side");
  const resolved = Object.fromEntries(DOUBLE_SIDES.map((key) => [key, withLabelSide(sides[key], labelSide, key, textPosition === "outside" ? textSide : null)]));
  return {
    zero: normalizeZero(raw.zero),
    text_position: textPosition,
    text_side: textSide,
    text_align: pickEnum(block.align, DOUBLE_TEXT_ALIGNS, DEFAULT_DOUBLE_TEXT_ALIGN, "double.value_text.align"),
    text_valign: pickEnum(block.valign, DOUBLE_TEXT_ALIGNS, DEFAULT_DOUBLE_TEXT_ALIGN, "double.value_text.valign"),
    text_gap: textGap(block.gap, "double.value_text.gap"),
    text_baseline: pickEnum(block.baseline, DOUBLE_TEXT_BASELINES, DEFAULT_DOUBLE_TEXT_BASELINE, "double.value_text.baseline"),
    // The block's label options exist only on a card with a label: a card without one is unchanged.
    ...(hasLabel ? {
      label_align: pickEnum(labelBlock.align, DOUBLE_TEXT_ALIGNS, DEFAULT_DOUBLE_TEXT_ALIGN, "double.label_text.align"),
      label_gap: textGap(labelBlock.gap, "double.label_text.gap"),
    } : {}),
    start: resolved.start,
    end: resolved.end,
  };
}

/**
 * One side with its scale settled: its own `scale`, else `barScale`. The key `scale` stays only for `log` (a linear side has none, like
 * before); `log` needs a `min` above 0 on this side, otherwise it warns and this side alone is linear.
 */
function resolveSideScale(side, key, barScale) {
  const requested = side.scale ?? barScale;
  const resolved = { ...side };
  delete resolved.scale;
  if (requested !== BAR_SCALE_LOG) return resolved;
  if (!(side.min > 0)) {
    warn(`double.${key}.scale "${requested}" needs double.${key}.min above 0 (is ${side.min}) and was ignored`);
    return resolved;
  }
  return { ...resolved, scale: BAR_SCALE_LOG };
}

/**
 * `double` with the scale of each side settled (own `scale`, else `bar.scale`): every side maps its own range `min`..`max`, whatever
 * the zero point is. Returns a new block; null stays null.
 */
export function withSideScales(double, barScale) {
  if (!double) return double;
  return { ...double, ...Object.fromEntries(DOUBLE_SIDES.map((key) => [key, resolveSideScale(double[key], key, barScale)])) };
}

/** The other side of the bar. */
const oppositeSide = (side) => (side === "start" ? "end" : "start");

/**
 * `side` with the bar side of its label filled in (its own `label_text.side`, else the block's). A label on the side of the bar where
 * the value text beside the bar of the same half stands (`valueOutside`) would cover it: warns.
 */
function withLabelSide(side, blockSide, key, valueOutside) {
  if (!side.label) return side;
  const labelSide = side.label.side ?? blockSide;
  if (valueOutside === labelSide) {
    warn(`double.${key}: the label and the value text both stand beside the bar on its "${labelSide}" side and overlap (set label_text.side or value_text.position)`);
  }
  return { ...side, label: { ...side.label, side: labelSide } };
}

/** Sides of the bar (`start` above / left, `end` below / right) that a label stands on: no repeats, in the order start, end. */
export function doubleLabelSides(double) {
  const used = DOUBLE_SIDES.map((key) => double[key].label?.side);
  return DOUBLE_TEXT_SIDES.filter((side) => used.includes(side));
}

/**
 * Reading of one side: fraction 0..1 of its range, the formatted text, the number and its validity, plus the colors of the
 * `thresholds` entry that holds. An unreadable value gives an empty bar (fraction 0) and the text "–".
 * @param {object} side - normalized side
 * @param {object} stateObj - state of `side.entity`
 * @param {number} cardDecimals - `decimals` of the card, for a side without its own
 */
export function measureSide(side, stateObj, cardDecimals = 0) {
  const value = side.attribute ? attributeNumber(stateObj, side.attribute) : parseNumericState(stateObj);
  const valid = Number.isFinite(value) && !isUnavailable(stateObj);
  const unit = side.unit ?? stateObj?.attributes?.unit_of_measurement ?? null;
  const hit = valid ? thresholdEntry(side.thresholds, value) : null;
  return {
    valid,
    value,
    frac: valid ? valueToFraction(value, side.min, side.max, side.scale) : 0,
    text: valid ? formatValue(value, side.decimals ?? cardDecimals, unit) : "–",
    color: hit?.color ?? side.color ?? null,
    textColor: hit?.textColor ?? null,
  };
}

// --- gradient ------------------------------------------------------------------------------------------------
// `bar.gradient` and the `gradient` of a side: color points `{ value, color }` over the range of the bar. The color belongs to the
// value, not to the fill: a bar filled to 30 % shows the first 30 % of the gradient. Shared by the single bar, its segments and the sides.

/** Position of `value` on `range` as a fraction 0..1 (a value outside sits on the nearest end); `range.scale` is `bar.scale`, linear when missing. */
const rangeFraction = (value, { min, max, scale }) => valueToFraction(value, min, max, scale);

/** A fraction as a CSS percent with four decimals. */
const percentText = (fraction) => `${Math.round(fraction * 1e6) / 1e4}%`;

/** True when `range` is a usable `{ min, max }`. */
const hasRange = ({ min, max }) => Number.isFinite(min) && Number.isFinite(max) && max > min;

/**
 * CSS `linear-gradient` of `stops` over `range`: each point at the share of the range its value lies on, mapped onto the part of the
 * gradient line that starts at `base` and is `span` long (both as fractions of the line, the whole bar by default). Null without
 * points or without a usable range.
 * @param {{ value: number, color: string }[]} stops - sorted by value
 * @param {{ min: number, max: number, scale?: string }} range - `scale` "log" puts the points by decades (`bar.scale`)
 * @param {{ direction: string, base?: number, span?: number }} line - CSS direction ("to right") and the part of the line the range covers
 */
export function gradientCss(stops, range, { direction, base = 0, span = 1 }) {
  if (!stops?.length || !hasRange(range)) return null;
  const points = stops.map(({ value, color }) => `${color} ${percentText(base + rangeFraction(value, range) * span)}`);
  return `linear-gradient(${direction}, ${points.join(", ")})`;
}

/** `color-mix()` text that blends the colors of two points at `fraction` (0 = the first, 1 = the second). */
const blendColors = (first, second, fraction) => (
  fraction <= 0 ? first : `color-mix(in srgb, ${first} ${Math.round((1 - fraction) * 1e4) / 100}%, ${second})`
);

/**
 * Color the gradient has at `value` (a CSS color or a blend of two): the first / last color outside the points. The blend follows
 * the position on the bar, so on a log bar it runs by decades like the gradient on the screen.
 */
function colorAt(stops, value, range) {
  const upper = stops.findIndex((stop) => stop.value > value);
  if (upper === 0) return stops[0].color;
  if (upper === -1) return stops[stops.length - 1].color;
  const [below, above] = [stops[upper - 1], stops[upper]];
  const log = isLogScale(range.scale, range.min, range.max);
  const place = (n) => (log ? rangeFraction(n, range) : n);
  const span = place(above.value) - place(below.value);
  return blendColors(below.color, above.color, span > 0 ? (place(value) - place(below.value)) / span : 0);
}

/**
 * Hard-stop gradient of a segmented bar: every segment in one color, the gradient's color at the middle of the segment. The stops
 * stand in the middle of the gaps (`--slabton-seg-pitch` and `--slabton-seg-gapx` are set by the segment layer's CSS, which also
 * masks the gaps). Null without points, without a usable range or without segments.
 * @param {{ direction: string, count: number }} line - CSS direction and number of segments
 */
export function segmentGradientCss(stops, range, { direction, count }) {
  if (!stops?.length || !hasRange(range) || !(count > 0)) return null;
  const colors = Array.from({ length: count }, (_, index) => (
    colorAt(stops, fractionToValue((index + 0.5) / count, range.min, range.max, range.scale), range)
  ));
  const edge = (index) => `calc(${index + 1} * var(--slabton-seg-pitch) - var(--slabton-seg-gapx) / 2)`;
  const parts = colors.map((color, index) => {
    const from = index === 0 ? "0" : edge(index - 1);
    const to = index === count - 1 ? "100%" : edge(index);
    return `${color} ${from}, ${color} ${to}`;
  });
  return `linear-gradient(${direction}, ${parts.join(", ")})`;
}

/**
 * CSS direction in which the values of a bar rise: left to right (`reversed`: right to left), vertical from the bottom (`reversed`:
 * from the top), like the fill grows.
 */
export function scaleDirection(horizontal, reversed) {
  if (horizontal) return reversed ? "to left" : "to right";
  return reversed ? "to bottom" : "to top";
}

/**
 * Gradient line of one side of `double:`: it runs away from the zero point to the outer end of the half of the bar the side owns.
 * `place` is the side's part of `doubleGeometry` (physical fractions from the left / top edge, `edge`: the end the outer end lies on).
 */
export function doubleGradientLine(place, horizontal) {
  const towardsHigh = place.edge === "hi";
  // [towards the left / top edge, towards the right / bottom edge]
  const [low, high] = horizontal ? ["to left", "to right"] : ["to top", "to bottom"];
  return { direction: towardsHigh ? high : low, base: towardsHigh ? place.from : 1 - place.to, span: place.to - place.from };
}

/** `{ lo, hi }` of a half of the bar as `{ from, to }`. */
const rename = ({ lo, hi }) => ({ from: lo, to: hi });

/**
 * Where both bars lie on the bar, in physical fractions 0..1 from the left (vertical: from the top) edge: for each side the filled
 * span (`lo`..`hi`) and its half of the bar (`from`..`to`, where the text and the touch target sit), plus the zero point (`zero`),
 * and `edge`, the physical end of the half its outer end is on.
 * The start side grows from the zero point towards the start of the bar, the end side towards the end.
 */
export function doubleGeometry(zero, startFrac, endFrac, horizontal, reversed) {
  const at = (logical) => axisFraction(logical, horizontal, reversed);
  const span = (a, b) => ({ lo: Math.min(at(a), at(b)), hi: Math.max(at(a), at(b)) });
  const startLength = startFrac * zero;
  const endLength = endFrac * (1 - zero);
  const edge = (logicalEnd) => (at(logicalEnd) < 0.5 ? "lo" : "hi");
  return {
    zero: at(zero),
    start: { ...span(zero - startLength, zero), ...rename(span(0, zero)), edge: edge(0) },
    end: { ...span(zero, zero + endLength), ...rename(span(zero, 1)), edge: edge(1) },
  };
}
