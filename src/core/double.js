/*
 * `double:` block (value mode): two entities as two bars on one bar that meet at a movable zero point. Config
 * normalizing, the reading of one side and the geometry of both sides on the bar. Pure functions, no DOM.
 *
 * The helpers of config.js (entity check, actions, thresholds, text) are passed in (`deps`): config.js imports this file.
 */

import {
  DEFAULT_DOUBLE_TEXT_ALIGN, DEFAULT_DOUBLE_TEXT_BASELINE, DEFAULT_DOUBLE_ZERO, DOUBLE_DEFAULT_MAX, DOUBLE_DEFAULT_MIN, DOUBLE_OPTIONS, DOUBLE_SIDES,
  DOUBLE_SIDE_OPTIONS, DOUBLE_TEXT_ALIGNS, DOUBLE_TEXT_BASELINES, DOUBLE_TEXT_POSITIONS, DOUBLE_TEXT_SIDES, MAX_DOUBLE_ZERO, MAX_TEXT_GAP_PX,
  MIN_DOUBLE_ZERO, MODE, OUTSIDE_TEXT_GAP_PX,
} from "./constants.js";
import { thresholdEntry } from "./modes/value.js";
import { axisFraction, clamp, formatValue, isPlainObject, isUnavailable, parseNumericState, pickEnum, str, toNumber, warn } from "./util.js";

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
 * `handle_text_gap` and `double.text_gap`: the air between a bar and its text outside, in px. Missing, empty or unusable (warns)
 * gives the default.
 */
export function textGap(value, key) {
  if (value == null || value === "") return OUTSIDE_TEXT_GAP_PX;
  return gapOrNull(value, key) ?? OUTSIDE_TEXT_GAP_PX;
}

/** `{ text_gap }` of a side that sets its own gap, else `{}` (a side without a usable one takes `double.text_gap`). */
function sideTextGap(value, key) {
  if (value == null || value === "") return {};
  const gap = gapOrNull(value, key);
  return gap == null ? {} : { text_gap: gap };
}

/** One side of the block, or null (warns) when it has no entity. `text_gap` is present only when the side sets its own. */
function normalizeSide(raw, key, deps) {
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
  if (isPlainObject(raw.text)) warn(`${key}.text is the text of the side (a string); size, color, weight and opacity go in text.double_${key.split(".").pop()} of the card and were ignored`);
  const attribute = str(raw.attribute);
  if (attribute != null && !ATTRIBUTE_RE.test(attribute)) throw new Error(`slabton-card: ${key}.attribute is not a valid attribute name`);
  const entity = deps.checkEntity(raw.entity, `${key}.entity`);
  return {
    entity,
    attribute,
    name: str(raw.name),
    ...sideRange(raw, key),
    unit: str(raw.unit),
    decimals: raw.decimals == null || raw.decimals === "" ? null : toNumber(raw.decimals, 0, 0, MAX_DECIMALS),
    color: deps.textColor(raw.color, `${key}.color`),
    // Own place of the text along the bar; null = the one of the block.
    text_align: raw.text_align == null || raw.text_align === "" ? null : pickEnum(raw.text_align, DOUBLE_TEXT_ALIGNS, DEFAULT_DOUBLE_TEXT_ALIGN, `${key}.text_align`),
    // Own air between bar and text in px; the key is only there when set, a side without it takes `double.text_gap`.
    ...sideTextGap(raw.text_gap, `${key}.text_gap`),
    thresholds: deps.normalizeThresholds(raw.thresholds, { mode: MODE.VALUE, barEntity: entity, stickshift: false }),
    text: deps.normalizeText(raw.text, `${key}.text`, MODE.VALUE),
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
 * @returns {{ zero: number, text_position: string, text_side: string, text_align: string, text_valign: string, start: object, end: object } | null}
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
  const sides = Object.fromEntries(DOUBLE_SIDES.map((side) => [side, normalizeSide(raw[side], `double.${side}`, deps)]));
  if (!sides.start || !sides.end) {
    warn("double needs start and end, each with an entity, and was ignored");
    return null;
  }
  return {
    zero: normalizeZero(raw.zero),
    text_position: pickEnum(raw.text_position, DOUBLE_TEXT_POSITIONS, "outside", "double.text_position"),
    text_side: pickEnum(raw.text_side, DOUBLE_TEXT_SIDES, "start", "double.text_side"),
    text_align: pickEnum(raw.text_align, DOUBLE_TEXT_ALIGNS, DEFAULT_DOUBLE_TEXT_ALIGN, "double.text_align"),
    text_valign: pickEnum(raw.text_valign, DOUBLE_TEXT_ALIGNS, DEFAULT_DOUBLE_TEXT_ALIGN, "double.text_valign"),
    text_gap: textGap(raw.text_gap, "double.text_gap"),
    text_baseline: pickEnum(raw.text_baseline, DOUBLE_TEXT_BASELINES, DEFAULT_DOUBLE_TEXT_BASELINE, "double.text_baseline"),
    start: sides.start,
    end: sides.end,
  };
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
    frac: valid ? clamp((value - side.min) / (side.max - side.min), 0, 1) : 0,
    text: valid ? formatValue(value, side.decimals ?? cardDecimals, unit) : "–",
    color: hit?.color ?? side.color ?? null,
    textColor: hit?.textColor ?? null,
  };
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
