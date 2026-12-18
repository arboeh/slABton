/*
 * Config schema, defaults and validation. `normalizeConfig` turns the raw
 * user config into a fully resolved, validated copy (the input is never
 * mutated). Invalid enum values and malformed actions throw an Error whose
 * message Home Assistant shows in the card.
 */

import {
  ACTION, ACTION_TYPES, ANIMATIONS, CLOCK_FACE_NUMBERS, CLOCK_FACE_OPTIONS, CLOCK_LABEL_STEP,
  CLOCK_SCALE_TICKS_12, CLOCK_SCALE_TICKS_24, COVER_DOMAIN, HANDLE_FLEX, COVER_POSITION_UNIT, DEFAULT_ANIMATION, DEFAULT_FACE_TICKS, DEFAULT_SCALE_LABEL_PLACEMENT,
  DEFAULT_CARD_FRAME, DEFAULT_HANDLE_TEXT_ALIGN, DEFAULT_HANDLE_TEXT_POSITION, DEFAULT_HANDLE_TEXT_SIDE, DEFAULT_TEXT_PLACEMENT, HANDLE_TEXT_ACTION_KEYS,
  HANDLE_TEXT_POSITIONS, HANDLE_TEXT_SIDES, TEXT_PLACEMENTS,
  DEFAULT_SCALE_LABEL_MODE, DEFAULT_SCALE_POSITION, DEFAULT_SCALE_TICK_PLACEMENT, SCALE_BOUND, SCALE_LABEL_MODES,
  DEFAULT_SCALE_TICKS, DEFAULT_SEGMENT_COUNT, DEFAULT_SEGMENT_GAP_PX, DEFAULT_SWITCH_ICON, DOT_ID_RE, IGNORED_HA_ACTIONS,
  BAR_ORIGIN_CENTER, BAR_ORIGIN_MIN, MAX_SEGMENT_COUNT, MAX_SEGMENT_GAP_PX, MIN_SEGMENT_COUNT, MIN_SEGMENT_GAP_PX, SEGMENT_OPTIONS,
  MODE, MODES, MAX_FONT_SIZE, ZERO_COLLISION_TICKS, MAX_SCALE_TICKS, MAX_THRESHOLDS, MAX_GRADIENT_STOPS, MIN_GRADIENT_STOPS, HANDLE_TEXT_SIZE_VAR,
  MAX_THICKNESS, MIN_ANALOG_HANDLE_SIZE, MIN_DIAL_NUMBERS_SIZE, MIN_DIAL_QUARTERS_SIZE, MIN_FONT_SIZE, MIN_LABEL_THICKNESS,
  MAX_TARGET_SIZE, MIN_SCALE_SIZE, MIN_SCALE_TICKS, MIN_STEP, MIN_TARGET_SIZE, TARGET_CENTER, TARGET_OPTIONS, TARGET_PLACEMENTS, MIN_THICKNESS, OFF_VALUES, OVAL_RATIO, SCALE_ALIASES, defaultHandleContent,
  SCALE_AXIS_POSITIONS, SCALE_LABEL_PLACEMENTS, SCALE_OPTIONS, SCALE_TICK_PLACEMENTS, STICKSHIFT_DEFAULT_GATE_SIZE,
  STICKSHIFT_DEFAULT_OPACITY, STICKSHIFT_MAX_GATE_SIZE, STICKSHIFT_MIN_GATE_SIZE,
  STICKSHIFT_MIN_POINT_SIZE, STICKSHIFT_OPTIONS, STICKSHIFT_POINT_RATIO, TEXT_AREAS, TEXT_OPTIONS, TOGGLE_DOMAINS,
  LEGACY_TEXT_AREAS, LEGACY_VALUE_TEXT_KEYS, VALUE_SETTABLE_DOMAINS, VALUE_TEXT_AREA, VALUE_TEXT_OPTIONS, hasAction, isZeroPoint, settableAttribute,
  DEFAULT_DOUBLE_ZERO, DOUBLE_SIDES,
} from "./constants.js";
import { normalizeDouble, textGap, valueTextBlock } from "./double.js";
import { unknownPlaceholders } from "./placeholders.js";
import { isValidTimeZone } from "./time.js";
import { TRAVERSE_DEFAULTS, normalizeTraverse } from "./traverse.js";
import { normalizeRotary } from "./rotary.js";
import { normalizeRotifera } from "./rotifera.js";
import {
  BAR_SCALES, BAR_SCALE_LINEAR, BAR_SCALE_LOG, clamp, fixedText, isPlainObject, pickEnum, safeCss, str, stripUnitMarks, toNumber, valueToFraction, warn,
} from "./util.js";

export { ACTION_TYPES, HANDLE_TEXT_POSITIONS, HANDLE_TEXT_SIDES, IGNORED_HA_ACTIONS, MODES, TARGET_PLACEMENTS, TEXT_PLACEMENTS };
export const ORIENTATIONS = ["horizontal", "vertical"];
export const DIRECTIONS = ["ltr", "rtl"];
/** Shapes of a stickshift point; the handle also knows "none" (no visible handle, only its text or icon). */
export const POINT_SHAPES = ["round", "oval", "square"];
export const HANDLE_NONE = "none";
export const HANDLE_SHAPES = [...POINT_SHAPES, HANDLE_NONE];
export const HANDLE_POSITIONS = ["flex", "fixed", "switch", "start", "mid", "end"];
export const HANDLE_CONTENTS = ["icon", "position", "text", "none"];
export const HEADER_POSITIONS = ["top", "bottom", "none"];
export const HEADER_ICON_POSITIONS = ["left", "right", "none"];
export const HEADER_ALIGNS = ["start", "center", "end"];
export const SWITCH_SLOTS = ["start", "mid", "end"];
export const ARM_SERVICES = ["alarm_arm_away", "alarm_arm_home", "alarm_arm_night", "alarm_arm_vacation"];
export const PRESET_NAMES = ["none", "thermometer", "energy", "soc"];
export const CLOCK_DISPLAYS = ["digital", "analog"];
export { CLOCK_FACE_NUMBERS };
export const HOUR_FORMATS = ["auto", "12", "24"];

/** Names reserved for later releases: accepted, warned about once and ignored. */
export const RESERVED_KEYS = Object.freeze(["shape", "control"]);

/** Longest accepted `bar_text` / `timer.info`. */
export const MAX_TEXT_LENGTH = 200;

/** Longest accepted `bar.attribute` name and the characters of an attribute name. */
const MAX_ATTRIBUTE_LENGTH = 64;
const BAR_ATTRIBUTE_RE = new RegExp(`^[A-Za-z0-9_]{1,${MAX_ATTRIBUTE_LENGTH}}$`);

/** Keys of the `bar:` block that alias the flat top-level range options. */
const BAR_ALIAS_KEYS = ["min", "max", "unit", "decimals", "preset", "step"];
const OPTIONAL_BLOCKS = [MODE.COUNTER, MODE.TIMER, MODE.CLOCK];

/** Defaults for the value-mode presets (plain defaults, overridable). */
export const PRESETS = {
  thermometer: { min: -10, max: 40, unit: "°C", icon: "mdi:thermometer", decimals: 1 },
  energy: { min: 0, max: 5000, unit: "W", icon: "mdi:flash", decimals: 0 },
  soc: { min: 0, max: 100, unit: "%", icon: "mdi:battery", decimals: 0 },
};

export const DEFAULTS = {
  orientation: "horizontal",
  direction: "ltr",
  length: 0,
  length_percent: 0,
  thickness: 48,
  handle_size: 40,
  handle_shape: "round",
  handle_position: "flex",
  fixed_position: 50,
  header_position: "top",
  header_icon_position: "left",
  header_align: "start",
  border_width: 0,
  swipe_threshold: 85,
  arm_service: "alarm_arm_away",
  animation: DEFAULT_ANIMATION,
};

const STICKSHIFT_GATE_OPTIONS = ["visible", "size", "color"];
const COLOR_KEYS = ["bar_color", "fill_color", "handle_color", "text_color", "border_color"];
const STYLE_KEY_RE = /^(--slabton-[a-z0-9-]+|[a-z0-9][a-z0-9-]*)$/;

const hasText = (value) => value != null && value !== "";

/**
 * A cover config written before covers had their own position bar: it lists `states` or measures a `bar.entity` /
 * `bar.attribute`. Without an explicit `mode` such a card keeps running in the state mode.
 */
export function isLegacyCoverConfig(raw) {
  if (!isPlainObject(raw)) return false;
  const bar = isPlainObject(raw.bar) ? raw.bar : {};
  return (Array.isArray(raw.states) && raw.states.length > 0) || hasText(bar.entity) || hasText(bar.attribute);
}

/** Default mode for an entity domain (`legacyCover`: see `isLegacyCoverConfig`). */
export function inferMode(domain, { legacyCover = false } = {}) {
  if (domain === COVER_DOMAIN) return legacyCover ? MODE.STATE : MODE.VALUE;
  if (domain === "lock" || domain === "alarm_control_panel") return MODE.LOCK;
  if (domain === "sensor" || domain === "number" || domain === "input_number") return MODE.VALUE;
  if (domain === "counter") return MODE.COUNTER;
  if (domain === "timer") return MODE.TIMER;
  return MODE.STATE;
}

function checkEntity(value, key) {
  if (typeof value !== "string" || !DOT_ID_RE.test(value)) {
    throw new Error(`slabton-card: ${key} must look like "domain.object_id"`);
  }
  return value;
}

function normalizeAction(raw, key) {
  if (raw == null) return undefined;
  if (!isPlainObject(raw) || typeof raw.action !== "string") {
    throw new Error(`slabton-card: ${key} needs an "action"`);
  }
  if (IGNORED_HA_ACTIONS.includes(raw.action)) {
    warn(`${key}.action "${raw.action}" is not supported and was ignored`);
    return undefined;
  }
  if (!ACTION_TYPES.includes(raw.action)) {
    throw new Error(`slabton-card: invalid ${key}.action "${raw.action}" (allowed: ${ACTION_TYPES.join(", ")})`);
  }
  const entity = raw.entity == null ? undefined : checkEntity(raw.entity, `${key}.entity`);

  if (raw.action === ACTION.PERFORM || raw.action === ACTION.CALL_SERVICE) {
    const service = raw.perform_action ?? raw.service;
    if (typeof service !== "string" || !DOT_ID_RE.test(service)) {
      throw new Error(`slabton-card: ${key}.perform_action must look like "domain.service"`);
    }
    const data = raw.data ?? raw.service_data;
    return {
      action: ACTION.PERFORM,
      perform_action: service,
      target: isPlainObject(raw.target) ? { ...raw.target } : undefined,
      data: isPlainObject(data) ? { ...data } : undefined,
    };
  }
  if (raw.action === ACTION.NAVIGATE) {
    const path = raw.navigation_path;
    if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) {
      throw new Error(`slabton-card: ${key}.navigation_path must be a path starting with "/"`);
    }
    return { action: ACTION.NAVIGATE, navigation_path: path };
  }
  if (raw.action === ACTION.URL) {
    if (!str(raw.url_path)) throw new Error(`slabton-card: ${key}.url_path is required`);
    return { action: ACTION.URL, url_path: raw.url_path.trim() };
  }
  return entity ? { action: raw.action, entity } : { action: raw.action };
}

/** tap_action, double_tap_action and hold_action of `raw` (keys prefixed with `prefix`). */
function normalizeTriggers(raw, prefix = "") {
  return {
    tap_action: normalizeAction(raw.tap_action, `${prefix}tap_action`),
    double_tap_action: normalizeAction(raw.double_tap_action, `${prefix}double_tap_action`),
    hold_action: normalizeAction(raw.hold_action, `${prefix}hold_action`),
  };
}

/**
 * `actions`: stickshift points. Keeps the own tap, double tap and hold action of every state and an own `entity` whose
 * `states` (icon, color, text per entity state) set what the point and the handle show, like `handle_zones`. Off for
 * the states of switches and handle zones, which do not use them.
 */
function normalizeStates(list, { actions = false } = {}) {
  if (list == null) return [];
  if (!Array.isArray(list)) throw new Error("slabton-card: states must be a list");
  return list.map((entry, i) => {
    const item = typeof entry === "string" || typeof entry === "number" ? { value: String(entry) } : entry;
    if (!isPlainObject(item) || item.value == null || item.value === "") {
      throw new Error(`slabton-card: states[${i}] needs a "value"`);
    }
    return {
      value: String(item.value),
      label: str(item.label),
      icon: str(item.icon),
      text: str(item.text),
      color: safeCss(item.color, null),
      ...(actions ? normalizePointExtras(item, i) : {}),
    };
  });
}

/** Stickshift point: own actions plus the optional own entity and its display `states`. */
function normalizePointExtras(item, i) {
  return {
    ...normalizeTriggers(item, `states[${i}].`),
    entity: item.entity == null ? null : checkEntity(item.entity, `states[${i}].entity`),
    states: normalizeStates(item.states),
  };
}

/** Warn once at config time when free state values cannot be set on an on/off domain. */
function warnUnreachableStates(states, domain) {
  if (!TOGGLE_DOMAINS.includes(domain)) return;
  const unusual = states.map((s) => s.value).filter((v) => v !== "on" && !OFF_VALUES.includes(v));
  if (unusual.length) {
    warn(`states ${unusual.join(", ")} map to turn_on on ${domain} entities; use "on" / "off" or a select entity`);
  }
}

/** A number without a unit ("24", "-1.5"). */
const UNITLESS_NUMBER_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;

/** Text of a finite number, else null (YAML `.nan` / `.inf` give no usable CSS value). */
const finiteText = (value) => (Number.isFinite(value) ? String(value) : null);

function normalizeStyles(raw) {
  if (raw == null) return {};
  if (!isPlainObject(raw)) throw new Error("slabton-card: styles must be a map");
  const out = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!STYLE_KEY_RE.test(key)) {
      warn(`ignored styles key "${key}"`);
      continue;
    }
    const css = typeof value === "number" ? finiteText(value) : safeCss(value, null);
    if (css == null) {
      warn(`ignored unsafe styles value for "${key}"`);
      continue;
    }
    const name = key.startsWith("--") ? key : `--slabton-${key}`;
    // The handle text size is a font size: a bare number (YAML `24`) is not a valid one, so it counts as px.
    out[name] = name === HANDLE_TEXT_SIZE_VAR && UNITLESS_NUMBER_RE.test(css) ? `${css}px` : css;
  }
  return out;
}

function normalizeSwitches(raw) {
  if (raw == null) return {};
  if (!isPlainObject(raw)) throw new Error("slabton-card: switches must be a map");
  const out = {};
  for (const slot of SWITCH_SLOTS) {
    const item = raw[slot];
    if (item == null) continue;
    if (!isPlainObject(item)) throw new Error(`slabton-card: switches.${slot} must be a map`);
    out[slot] = {
      entity: item.entity == null ? null : checkEntity(item.entity, `switches.${slot}.entity`),
      icon: str(item.icon) ?? DEFAULT_SWITCH_ICON,
      name: str(item.name),
      states: normalizeStates(item.states),
      ...normalizeTriggers(item, `switches.${slot}.`),
    };
  }
  return out;
}

/**
 * `handle_zones`: per handle position (start, mid, end) optional own actions and an own entity whose `states`
 * set the handle icon. Absent zones change nothing.
 */
function normalizeHandleZones(raw) {
  if (raw == null) return {};
  if (!isPlainObject(raw)) throw new Error("slabton-card: handle_zones must be a map");
  const out = {};
  for (const zone of SWITCH_SLOTS) {
    const item = raw[zone];
    if (item == null) continue;
    if (!isPlainObject(item)) throw new Error(`slabton-card: handle_zones.${zone} must be a map`);
    out[zone] = {
      entity: item.entity == null ? null : checkEntity(item.entity, `handle_zones.${zone}.entity`),
      icon: str(item.icon),
      states: normalizeStates(item.states),
      ...normalizeTriggers(item, `handle_zones.${zone}.`),
    };
  }
  return out;
}

/** True when the `stickshift` value switches the layer on (`true` or a map that is not `enabled: false`). */
function stickshiftRequested(raw) {
  return raw === true || (isPlainObject(raw) && raw.enabled !== false);
}

/** Why stickshift cannot be used with this config (text for the warning), or null. */
function stickshiftBlocker(mode, { states, barOwnAttribute }) {
  if (mode !== MODE.STATE) return `is only available in mode "state" (is "${mode}")`;
  if (barOwnAttribute) return "cannot be combined with bar.attribute of the main entity (the handle sits on the measured value)";
  if (states.length === 1) return "needs at least two states (states lists one)";
  return null;
}

/** `stickshift.gate`: the line behind the points. `true` / missing = defaults, `false` = hidden. */
function normalizeGate(raw) {
  const defaults = { visible: true, size: STICKSHIFT_DEFAULT_GATE_SIZE, color: null };
  if (raw == null || raw === true) return defaults;
  if (raw === false) return { ...defaults, visible: false };
  if (!isPlainObject(raw)) throw new Error("slabton-card: stickshift.gate must be true, false or a map");
  for (const key of Object.keys(raw)) {
    if (!STICKSHIFT_GATE_OPTIONS.includes(key)) warn(`stickshift.gate.${key} is not a known option and was ignored`);
  }
  return {
    visible: raw.visible !== false,
    size: toNumber(raw.size, defaults.size, STICKSHIFT_MIN_GATE_SIZE, STICKSHIFT_MAX_GATE_SIZE),
    color: textColor(raw.color, "stickshift.gate.color"),
  };
}

/** Warn when the points are wider than the configured bar length (they would overlap). */
function warnCrowdedPoints(shape, size, { length, states }) {
  const along = shape === "oval" ? size * OVAL_RATIO : size;
  if (length > 0 && states.length * along > length) {
    warn(`stickshift: ${states.length} points of ${Math.round(along)} px do not fit the bar length of ${length} px; they will overlap`);
  }
}

/**
 * The `stickshift:` block (state mode): fixed gate with one clickable point per state. `true` = defaults, a map
 * turns it on by its presence (`enabled: false` = off), missing/`false` = off (null). A mode or config it cannot work
 * with warns and gives null. `context`: the resolved layout, the configured states and `barOwnAttribute`.
 */
function normalizeStickshift(raw, mode, context) {
  if (isBlank(raw) || raw === false) return null;
  if (raw !== true && !isPlainObject(raw)) throw new Error("slabton-card: stickshift must be true, false or a map");
  const source = raw === true ? {} : raw;
  if (source.enabled === false) return null;
  const blocker = stickshiftBlocker(mode, context);
  if (blocker) {
    warn(`stickshift ${blocker} and was ignored`);
    return null;
  }
  for (const key of Object.keys(source)) {
    if (!STICKSHIFT_OPTIONS.includes(key)) warn(`stickshift.${key} is not a known option and was ignored`);
  }
  const handleSize = context.layout.handle_size;
  const shape = pickEnum(source.shape, POINT_SHAPES, DEFAULTS.handle_shape, "stickshift.shape");
  const fallbackSize = Math.max(STICKSHIFT_MIN_POINT_SIZE, Math.round(handleSize * STICKSHIFT_POINT_RATIO));
  const size = toNumber(source.point_size, fallbackSize, STICKSHIFT_MIN_POINT_SIZE, handleSize);
  warnCrowdedPoints(shape, size, { length: context.layout.length, states: context.states });
  return {
    shape,
    point_size: size,
    point_opacity: toNumber(source.point_opacity, STICKSHIFT_DEFAULT_OPACITY, 0, 1),
    active_color: textColor(source.active_color, "stickshift.active_color"),
    gate: normalizeGate(source.gate),
  };
}

/** The handle rests on the point of its state: only the flexible handle position can do that (warns otherwise). */
function stickshiftLayout(layout) {
  if (layout.handle_position === HANDLE_FLEX) return layout;
  warn(`stickshift needs handle_position "flex" (is "${layout.handle_position}"); using "flex"`);
  return { ...layout, handle_position: HANDLE_FLEX };
}

/**
 * `handle_shape: none` shows only the handle's text or icon and does nothing. A stickshift (its points are the clickable
 * handle positions) or `handle_position: switch` (the handle is the switch) cannot work without a handle: the shape
 * falls back to the default then, with a warning.
 */
function resolveHandleNone(layout, { stickshift }) {
  if (layout.handle_shape !== HANDLE_NONE) return layout;
  const blocker = stickshift ? "a stickshift" : (layout.handle_position === "switch" ? 'handle_position "switch"' : null);
  if (!blocker) return layout;
  warn(`handle_shape "none" cannot be combined with ${blocker} and was ignored`);
  return { ...layout, handle_shape: DEFAULTS.handle_shape };
}

const LENGTH_PERCENT_RE = /^\s*(\d+(?:\.\d+)?)\s*%\s*$/;
const MIN_LENGTH_PERCENT = 1;
const MAX_LENGTH_PERCENT = 100;
const ANY_PERCENT_RE = /%\s*$/;

/**
 * `length`: a number of px (0 = automatic), or a percent text such as "80%" of the card width of a horizontal bar.
 * Vertical, the card height follows `length`, so a percent has nothing to refer to: it warns and falls back to automatic.
 * @returns {{length: number, length_percent: number}} px and percent (0 = not set)
 */
function normalizeLength(value, orientation) {
  const match = typeof value === "string" ? LENGTH_PERCENT_RE.exec(value) : null;
  if (!match && typeof value === "string" && ANY_PERCENT_RE.test(value)) {
    warn(`length "${value.trim()}" is not a percent between ${MIN_LENGTH_PERCENT} and ${MAX_LENGTH_PERCENT} and was ignored`);
    return { length: DEFAULTS.length, length_percent: DEFAULTS.length_percent };
  }
  if (!match) return { length: toNumber(value, DEFAULTS.length, 0, 2000), length_percent: DEFAULTS.length_percent };
  if (orientation === "vertical") {
    warn("length in percent needs a horizontal bar (the card height follows length) and was ignored");
    return { length: DEFAULTS.length, length_percent: DEFAULTS.length_percent };
  }
  const percent = Number(match[1]);
  if (percent < MIN_LENGTH_PERCENT || percent > MAX_LENGTH_PERCENT) {
    warn(`length "${value.trim()}" is outside ${MIN_LENGTH_PERCENT}% to ${MAX_LENGTH_PERCENT}% and was limited`);
  }
  return { length: DEFAULTS.length, length_percent: clamp(percent, MIN_LENGTH_PERCENT, MAX_LENGTH_PERCENT) };
}

/** Limits of `handle_size` in px. */
export const MIN_HANDLE_SIZE = 8;
export const MAX_HANDLE_SIZE = 200;
/** The px of the fallback of a `var(--name, 12px)` text (capture 1); other fallbacks (`em`, `calc()`) are not read. */
const VAR_PX_FALLBACK_RE = /,\s*(\d+(?:\.\d+)?)px\s*\)$/;

/**
 * `thickness` / `handle_size`: a number of px within `min`..`max`, or a CSS variable (`var(--bar-height)`, `var(--bar-height, 12px)`)
 * the theme brings. The key always holds a number (what the checks and the card height estimate use): the number as written, or for a
 * variable the px of its fallback (within the limits) else `fallback`, the default; the variable itself is `<key>_css` (only then
 * present) and goes to the CSS as written. A variable cannot be checked against the limits, so none is applied to it. Anything else
 * warns and takes the default.
 * @returns {object} `{ [key]: number }`, with `{ [`${key}_css`]: string }` for a variable
 */
function sizeOption(key, value, { fallback, min, max }) {
  const css = typeof value === "string" ? safeCss(value, null) : null;
  if (css != null && CSS_VAR_RE.test(css)) {
    const px = VAR_PX_FALLBACK_RE.exec(css);
    if (css.includes(",") && !px) {
      warn(`${key} "${css}": the fallback of a var() must be a length in px (var(--name, 40px)) and the variable was ignored`);
      return { [key]: fallback };
    }
    if (!px) return { [key]: fallback, [`${key}_css`]: css };
    const number = clamp(Number(px[1]), min, max);
    if (number !== Number(px[1])) warn(`${key} fallback ${px[1]}px is outside ${min} to ${max} and was limited to ${number}px`);
    return { [key]: number, [`${key}_css`]: css.replace(VAR_PX_FALLBACK_RE, `, ${number}px)`) };
  }
  if (!isBlank(value) && !Number.isFinite(Number(value))) {
    warn(`${key} must be a number from ${min} to ${max} or var(--name) and was ignored`);
  }
  return { [key]: toNumber(value, fallback, min, max) };
}

/** Bar and handle geometry options; `valueText` (see `normalizeValueText`) gives the placement of the value text. */
function normalizeLayout(raw, mode, valueText) {
  const orientation = pickEnum(raw.orientation, ORIENTATIONS, DEFAULTS.orientation, "orientation");
  return {
    header_position: pickEnum(raw.header_position, HEADER_POSITIONS, DEFAULTS.header_position, "header_position"),
    header_icon_position: pickEnum(
      raw.header_icon_position, HEADER_ICON_POSITIONS, DEFAULTS.header_icon_position, "header_icon_position",
    ),
    header_align: pickEnum(raw.header_align, HEADER_ALIGNS, DEFAULTS.header_align, "header_align"),
    orientation,
    direction: pickEnum(raw.direction, DIRECTIONS, DEFAULTS.direction, "direction"),
    ...normalizeLength(raw.length, orientation),
    ...sizeOption("thickness", raw.thickness, { fallback: DEFAULTS.thickness, min: MIN_THICKNESS, max: MAX_THICKNESS }),
    ...sizeOption("handle_size", raw.handle_size, { fallback: DEFAULTS.handle_size, min: MIN_HANDLE_SIZE, max: MAX_HANDLE_SIZE }),
    handle_shape: pickEnum(raw.handle_shape, HANDLE_SHAPES, DEFAULTS.handle_shape, "handle_shape"),
    handle_position: pickEnum(raw.handle_position, HANDLE_POSITIONS, DEFAULTS.handle_position, "handle_position"),
    fixed_position: toNumber(raw.fixed_position, DEFAULTS.fixed_position, 0, 100),
    handle_content: pickEnum(
      raw.handle_content, HANDLE_CONTENTS, defaultHandleContent(mode), "handle_content",
    ),
    handle_text_position: valueText.position,
    handle_text_align: valueText.handleAlign,
    handle_text_side: valueText.side,
    // Air between the bar and a handle text outside it, in px (a `double:` card sets `double.value_text.gap` instead).
    handle_text_gap: valueText.gap,
  };
}

/** The picked option of a `value_text` read: the value (undefined when unset) and the config key it was written under (for messages). */
const pickedOption = (value, key) => ({ value, key });

/** The first of `candidates` (`[key, value]`) that is set, else an unset pick named after the first one. */
function firstSet(candidates) {
  const hit = candidates.find(([, value]) => !isBlank(value));
  return hit ? pickedOption(hit[1], hit[0]) : pickedOption(undefined, candidates[0][0]);
}

/** Console hint per legacy key (1.4.x) that `value_text` replaced (one per config read). `bar_text` is a plain alias of `value_text.template` and stays quiet. */
function warnLegacyValueTextKeys(raw) {
  for (const [key, option] of Object.entries(LEGACY_VALUE_TEXT_KEYS)) {
    if (!isBlank(raw[key])) warn(`${key} is replaced by value_text.${option} (still read for now)`);
  }
}

/** Options of `value_text` that only a single bar has: a `double:` card places its texts with `double.value_text`. */
const SINGLE_BAR_VALUE_TEXT = Object.freeze(["position", "side", "gap", "tap_action", "double_tap_action", "hold_action"]);

/**
 * The `value_text:` block of a single bar (the value text and the template text in the bar) with the flat keys of 1.4.x as an alias
 * (`handle_text_*`, `bar_text`, `bar_text_align|halign|valign`; the new key wins). `align` places both the text in the bar and a
 * fixed text outside; unset, each keeps its own default (centered, `end`). On a `double:` card only `template`, `align` and `valign`
 * (the text in the bar) count: the other options warn and are ignored.
 * @returns the validated options under their internal names, plus the picks of the actions (`actions`, raw values with their keys)
 */
function normalizeValueText(raw, mode, isDouble) {
  const block = valueTextBlock(raw.value_text, "value_text", VALUE_TEXT_OPTIONS);
  warnLegacyValueTextKeys(raw);
  const pick = (option, ...legacy) => firstSet([[`value_text.${option}`, block[option]], ...legacy.map((key) => [key, raw[key]])]);
  const picks = {
    position: pick("position", "handle_text_position"),
    handleAlign: pick("align", "handle_text_align"),
    barAlign: pick("align", "bar_text_align", "bar_text_halign"),
    valign: pick("valign", "bar_text_valign"),
    side: pick("side", "handle_text_side"),
    gap: pick("gap", "handle_text_gap"),
    template: pick("template", "bar_text"),
  };
  const actions = Object.fromEntries(Object.entries(HANDLE_TEXT_ACTION_KEYS).map(([kind, legacyKey]) => [kind, pick(`${kind}_action`, legacyKey)]));
  if (isDouble) warnSingleBarOnly(picks, actions);
  const asEnum = (picked, allowed, fallback) => pickEnum(isDouble ? undefined : picked.value, allowed, fallback, picked.key);
  return {
    position: asEnum(picks.position, HANDLE_TEXT_POSITIONS, DEFAULT_HANDLE_TEXT_POSITION),
    handleAlign: asEnum(picks.handleAlign, TEXT_PLACEMENTS, DEFAULT_HANDLE_TEXT_ALIGN),
    side: asEnum(picks.side, HANDLE_TEXT_SIDES, DEFAULT_HANDLE_TEXT_SIDE),
    sideKey: picks.side.key,
    gap: textGap(isDouble ? null : picks.gap.value, picks.gap.key),
    barAlign: pickEnum(picks.barAlign.value, TEXT_PLACEMENTS, DEFAULT_TEXT_PLACEMENT, picks.barAlign.key),
    barValign: pickEnum(picks.valign.value, TEXT_PLACEMENTS, DEFAULT_TEXT_PLACEMENT, picks.valign.key),
    template: normalizeText(picks.template.value, picks.template.key, mode),
    actions: isDouble ? null : actions,
  };
}

/** Warn about every single-bar-only option that a `double:` card sets (`picks` by option name, `actions` by gesture). */
function warnSingleBarOnly(picks, actions) {
  const named = [
    ...Object.entries(picks).map(([name, picked]) => [name, picked]),
    ...Object.entries(actions).map(([kind, picked]) => [`${kind}_action`, picked]),
  ];
  for (const [option, picked] of named) {
    if (!SINGLE_BAR_VALUE_TEXT.includes(option) || isBlank(picked.value)) continue;
    const instead = option.endsWith("_action") ? "set the actions of a side on double.start / double.end" : `use double.value_text.${option}`;
    warn(`${picked.key} does not work with double: ${instead} and was ignored`);
  }
}

/**
 * `handle_text_position: outside` and `outside-fixed` need a text to move: `handle_content` "text" or "position", and no analog dial
 * (it replaces the text). Anything else warns and keeps the text inside, where the handle shows what it shows today.
 */
function resolveHandleTextPosition(layout, clock) {
  const position = layout.handle_text_position;
  if (position === DEFAULT_HANDLE_TEXT_POSITION) return position;
  const hasText = layout.handle_content === "text" || layout.handle_content === "position";
  if (hasText && clock.display !== "analog") return position;
  warn(`value_text.position "${position}" needs handle_content "text" or "position" and no analog clock and was ignored`);
  return DEFAULT_HANDLE_TEXT_POSITION;
}

/**
 * The actions of the value text outside the bar (`value_text.tap_action`, `double_tap_action`, `hold_action`; `actions` are the picks of
 * `normalizeValueText`). Gives `{ tap, double_tap, hold }` with the ones that are set (the action none counts as not set), or null when
 * none is. Without `value_text.position` "outside" or "outside-fixed" (`position` is the resolved one) there is no text to act on:
 * warns and gives null.
 */
function normalizeHandleTextActions(actions, position) {
  if (!actions) return null;
  const found = {};
  const keys = [];
  for (const [kind, picked] of Object.entries(actions)) {
    const action = normalizeAction(picked.value, picked.key);
    if (!hasAction(action)) continue;
    found[kind] = action;
    keys.push(picked.key);
  }
  if (!keys.length) return null;
  if (position !== DEFAULT_HANDLE_TEXT_POSITION) return found;
  const verbs = keys.length === 1 ? "only works" : "only work";
  warn(`${keys.join(", ")} ${verbs} with value_text.position "outside" or "outside-fixed" and ${keys.length === 1 ? "was" : "were"} ignored`);
  return null;
}

/** Colors, border, animation and CSS overrides. */
function normalizeLook(raw) {
  const look = {
    border_width: toNumber(raw.border_width, DEFAULTS.border_width, 0, 20),
    border_radius: toNumber(raw.border_radius, null, 0, 999),
    animation: pickEnum(raw.animation, ANIMATIONS, DEFAULTS.animation, "animation"),
    bar_state_color: raw.bar_state_color === true,
    bar_track_from_fill: normalizeTrackFromFill(raw),
    bar_fill_rounded: normalizeFillRounded(raw.bar_fill_rounded),
    card_frame: normalizeCardFrame(raw.card_frame),
    styles: normalizeStyles(raw.styles),
  };
  for (const key of COLOR_KEYS) look[key] = safeCss(raw[key], null);
  return look;
}

/** `bar_fill_rounded`: the fill's value end is rounded like the bar (true), else straight (default); anything but a boolean warns and gives false. */
function normalizeFillRounded(value) {
  if (value == null || value === "" || value === false) return false;
  if (value === true) return true;
  warn("bar_fill_rounded must be true or false and was ignored");
  return false;
}

/** `styles:` spellings of the bar color variable (`--slabton-bar-color`): an explicit bar color wins over `bar_track_from_fill` (also read by the editor). */
export const BAR_COLOR_STYLE_KEYS = Object.freeze(["bar-color", "--slabton-bar-color"]);

/**
 * `bar_track_from_fill`: the track takes a share of the active color (threshold, state or fill color) instead of the neutral tone.
 * `bar_color` and `bar_state_color` color the track themselves and win; anything but a boolean warns and gives false.
 */
function normalizeTrackFromFill(raw) {
  const value = raw.bar_track_from_fill;
  if (value == null || value === "" || value === false) return false;
  if (value !== true) {
    warn("bar_track_from_fill must be true or false and was ignored");
    return false;
  }
  // An own color of the bar wins: `bar_color` (when it is usable), `bar_state_color` or `styles: bar-color`.
  const ownBarColor = safeCss(raw.bar_color, null) != null || BAR_COLOR_STYLE_KEYS.some((key) => isPlainObject(raw.styles) && !isBlank(raw.styles[key]));
  if (ownBarColor || raw.bar_state_color === true) {
    warn("bar_track_from_fill has no effect together with bar_color, styles bar-color or bar_state_color and was ignored");
    return false;
  }
  return true;
}

/** Step size (value mode): a number of at least MIN_STEP, else null (warns about an unusable value). */
function normalizeStep(value) {
  if (isBlank(value)) return null;
  const n = toNumber(value, null, -1e9, 1e9);
  if (n != null && n >= MIN_STEP) return n;
  warn(`step must be a number of at least ${MIN_STEP} and was ignored`);
  return null;
}

/** Bounds of a settable attribute in percent: the services take 0..100 (`brightness_pct`, `volume_level` * 100). */
const SETTABLE_PERCENT_MIN = 0;
const SETTABLE_PERCENT_MAX = 100;

/** `source` with an explicit `min` / `max` kept within 0..100 (warns about each value it limits). */
function limitSettableRange(source) {
  const limited = { ...source };
  for (const key of ["min", "max"]) {
    const n = toNumber(source[key], null, -1e9, 1e9);
    if (n == null) continue;
    const inside = clamp(n, SETTABLE_PERCENT_MIN, SETTABLE_PERCENT_MAX);
    if (inside === n) continue;
    warn(`${key} ${n} is outside ${SETTABLE_PERCENT_MIN}..${SETTABLE_PERCENT_MAX} for a settable attribute and was limited to ${inside}`);
    limited[key] = inside;
  }
  return limited;
}

/** Value range, step, unit and decimals (value mode, presets provide defaults). */
function normalizeRange(raw, presetDefaults) {
  const min = toNumber(raw.min, presetDefaults.min ?? 0, -1e9, 1e9);
  const max = toNumber(raw.max, presetDefaults.max ?? 100, -1e9, 1e9);
  if (max <= min) throw new Error("slabton-card: max must be greater than min");
  return {
    min,
    max,
    // Which bounds the user set explicitly (the counter mode prefers entity attributes over defaults).
    range_set: { min: toNumber(raw.min, null, -1e9, 1e9) != null, max: toNumber(raw.max, null, -1e9, 1e9) != null },
    step: normalizeStep(raw.step) ?? presetDefaults.step ?? null,
    unit: str(raw.unit) ?? presetDefaults.unit ?? null,
    decimals: toNumber(raw.decimals, presetDefaults.decimals ?? 1, 0, 6),
  };
}

/**
 * Resolve the `bar:` block. Flat range options stay as an alias; `bar:` wins
 * on conflict (with a warning). Returns the merged option source and the
 * optional separate bar entity (null = the bar follows `entity`).
 */
function resolveBar(raw, entity) {
  if (raw.bar == null) return { source: raw, barEntity: null, barAttribute: null };
  if (!isPlainObject(raw.bar)) throw new Error("slabton-card: bar must be a map");
  const source = { ...raw };
  for (const key of BAR_ALIAS_KEYS) {
    const value = raw.bar[key];
    if (value == null || value === "") continue;
    const flat = raw[key];
    if (flat != null && flat !== "" && flat !== value) warn(`bar.${key} overrides the top-level ${key}`);
    source[key] = value;
  }
  const ownEntity = raw.bar.entity == null || raw.bar.entity === "" ? null : checkEntity(raw.bar.entity, "bar.entity");
  const barAttribute = normalizeBarAttribute(raw.bar.attribute, ownEntity ?? entity);
  // An attribute is read from an entity: without `bar.entity` the bar measures the main entity.
  return { source, barEntity: barAttribute ? (ownEntity ?? entity) : ownEntity, barAttribute };
}

/** Attribute name of `bar.attribute`, or null (warns about an unusable name or a missing entity). */
function normalizeBarAttribute(value, entity) {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || !BAR_ATTRIBUTE_RE.test(value)) {
    warn(`bar.attribute must be an attribute name (letters, digits, "_", up to ${MAX_ATTRIBUTE_LENGTH} characters) and was ignored`);
    return null;
  }
  if (!entity) {
    warn("bar.attribute needs an entity and was ignored");
    return null;
  }
  return value;
}

/** Segment count within the limits, or null when `value` is not a whole number in range. */
function segmentCountOrNull(value) {
  const n = parsePlainNumber(value);
  return Number.isInteger(n) && n >= MIN_SEGMENT_COUNT && n <= MAX_SEGMENT_COUNT ? n : null;
}

/** `bar.segments.count`: the default when missing; an unusable value warns and takes the default. */
function segmentCount(value) {
  if (isBlank(value)) return DEFAULT_SEGMENT_COUNT;
  const n = segmentCountOrNull(value);
  if (n != null) return n;
  warn(`bar.segments.count must be a whole number from ${MIN_SEGMENT_COUNT} to ${MAX_SEGMENT_COUNT} and was ignored`);
  return DEFAULT_SEGMENT_COUNT;
}

/** `bar.segments.gap` in px: the default when missing; an unusable value warns and takes the default. */
function segmentGap(value) {
  if (isBlank(value)) return DEFAULT_SEGMENT_GAP_PX;
  const n = parsePlainNumber(value);
  if (n >= MIN_SEGMENT_GAP_PX && n <= MAX_SEGMENT_GAP_PX) return n;
  warn(`bar.segments.gap must be a number from ${MIN_SEGMENT_GAP_PX} to ${MAX_SEGMENT_GAP_PX} and was ignored`);
  return DEFAULT_SEGMENT_GAP_PX;
}

/**
 * `bar.segments`: the bar is cut into equal segments across the bar. `true` = defaults, a number = the count (short
 * form), a map sets `count`, `gap`, `on_color` and `off_color`. Missing/`false` = off (null). A colour of null means
 * "the fill colour" (on) and "the track colour" (off), which the CSS resolves.
 */
function normalizeSegments(raw) {
  if (raw == null || raw === "" || raw === false) return null;
  let source;
  if (raw === true) {
    source = {};
  } else if (isPlainObject(raw)) {
    source = raw;
  } else {
    const count = segmentCountOrNull(raw);
    if (count == null) {
      warn(`bar.segments must be true, false, a whole number from ${MIN_SEGMENT_COUNT} to ${MAX_SEGMENT_COUNT} or a map and was ignored`);
      return null;
    }
    source = { count };
  }
  for (const key of Object.keys(source)) {
    if (!SEGMENT_OPTIONS.includes(key)) warn(`bar.segments.${key} is not a known option and was ignored`);
  }
  return {
    count: segmentCount(source.count),
    gap: segmentGap(source.gap),
    on_color: textColor(source.on_color, "bar.segments.on_color"),
    off_color: textColor(source.off_color, "bar.segments.off_color"),
  };
}

/** A number with an optional minus sign, as typed in a text field (`bar.origin: "-20"`). */
const SIGNED_NUMBER_RE = /^-?\d+(\.\d+)?$/;

/**
 * `bar.origin`: where the fill starts. `min` (default, the start of the bar), `center` (middle of the range) or a number in
 * the unit of the bar. Only a value bar (value mode or a separate bar entity) has one; a stickshift has no fill.
 */
function normalizeBarOrigin(raw, { mode, barEntity, stickshift }) {
  if (isBlank(raw)) return BAR_ORIGIN_MIN;
  const keyword = typeof raw === "string" ? raw.trim().toLowerCase() : raw;
  const number = typeof raw === "string" && SIGNED_NUMBER_RE.test(raw.trim()) ? Number(raw) : parsePlainNumber(raw);
  const known = keyword === BAR_ORIGIN_MIN || keyword === BAR_ORIGIN_CENTER || Number.isFinite(number);
  if (!known) {
    warn(`bar.origin must be "${BAR_ORIGIN_MIN}", "${BAR_ORIGIN_CENTER}" or a number and was ignored`);
    return BAR_ORIGIN_MIN;
  }
  const origin = Number.isFinite(number) ? number : keyword;
  if (origin === BAR_ORIGIN_MIN) return origin;
  if (stickshift) {
    warn("bar.origin cannot be combined with stickshift and was ignored");
    return BAR_ORIGIN_MIN;
  }
  if (mode !== MODE.VALUE && !barEntity) {
    warn("bar.origin needs the value mode or bar.entity and was ignored");
    return BAR_ORIGIN_MIN;
  }
  return origin;
}

/** Why a `double:` card cannot use the log scale (text for the warning), or null: both sides need a `min` above 0 and the zero point stays in the middle. */
function doubleScaleBlocker(double) {
  if (double.zero !== DEFAULT_DOUBLE_ZERO / 100) return "cannot be combined with a moved double.zero";
  const side = DOUBLE_SIDES.find((key) => !(double[key].min > 0));
  return side ? `needs double.${side}.min above 0 (is ${double[side].min})` : null;
}

/** Why the log scale cannot be used with this config (text for the warning), or null. */
function barScaleBlocker({ mode, barEntity, stickshift, origin, range, double }) {
  if (stickshift) return "cannot be combined with stickshift";
  if (double) return doubleScaleBlocker(double);
  if (mode !== MODE.VALUE && !barEntity) return "needs the value mode or bar.entity";
  if (origin !== BAR_ORIGIN_MIN) return `cannot be combined with bar.origin "${origin}"`;
  if (!(range.min > 0)) return `needs a min above 0 (is ${range.min}; set min, the range of an entity does not count)`;
  return null;
}

/**
 * `bar.scale`: how a value maps onto the bar, `linear` (default) or `log` (every decade the same length: 1 kW, 10 kW and 100 kW stand
 * evenly apart). An unknown value, or a config the log scale cannot work with (see `barScaleBlocker`), warns and keeps `linear`.
 * `context`: the resolved mode, bar entity, stickshift flag, fill origin, range and `double:` block.
 */
function normalizeBarScale(raw, context) {
  if (isBlank(raw)) return BAR_SCALE_LINEAR;
  if (!BAR_SCALES.includes(raw)) {
    warn(`bar.scale must be one of ${BAR_SCALES.join(", ")} and was ignored`);
    return BAR_SCALE_LINEAR;
  }
  if (raw === BAR_SCALE_LINEAR) return raw;
  const blocker = barScaleBlocker(context);
  if (!blocker) return raw;
  warn(`bar.scale "${raw}" ${blocker} and was ignored`);
  return BAR_SCALE_LINEAR;
}

/** `double` with the log scale on both sides (a side's own range is its bar; `scale` is only there for the log scale), unchanged otherwise. */
function withDoubleScale(double, scale) {
  if (!double || scale !== BAR_SCALE_LOG) return double;
  return { ...double, start: { ...double.start, scale }, end: { ...double.end, scale } };
}

/** The shift modes: no value bar, so no `bar.scale`. */
export const SHIFT_MODES = Object.freeze([MODE.TRAVERSE, MODE.ROTARY, MODE.ROTIFERA]);

/** Warn that a shift mode ignores `bar.scale` (when one is set). */
function warnShiftBarScale(raw) {
  if (!isBlank(raw.bar?.scale)) warn(`bar.scale is not available in mode "${raw.mode}" and was ignored`);
}

/** A threshold start: a number or a signed decimal text; null when missing, NaN when unusable. */
function thresholdFrom(value) {
  if (isBlank(value)) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : NaN;
  return typeof value === "string" && SIGNED_NUMBER_RE.test(value.trim()) ? Number(value) : NaN;
}

/**
 * One `thresholds` entry as `{ from, color, textColor? }` (`from` null = from the bottom), or null (warns about an unusable entry).
 * `color` or `text_color` may be left out, not both; a `color` that is set but unsafe drops the whole entry (never a silent gap).
 */
function normalizeThresholdEntry(item, index) {
  const label = `thresholds[${index}]`;
  if (!isPlainObject(item)) {
    warn(`${label} must be a map with from and color or text_color and was ignored`);
    return null;
  }
  const color = textColor(item.color, `${label}.color`);
  const entryTextColor = textColor(item.text_color, `${label}.text_color`);
  if (entryTextColor != null && !isCssColor(entryTextColor)) warn(`${label}.text_color "${entryTextColor}" is not a CSS color and paints nothing`);
  if (color == null && !isBlank(item.color)) return null;
  if (color != null && !isCssColor(color)) warn(`${label}.color "${color}" is not a CSS color (no addition like a percent) and paints nothing`);
  if (color == null && entryTextColor == null) {
    if (isBlank(item.text_color)) warn(`${label} needs a color or text_color and was ignored`);
    return null;
  }
  const from = thresholdFrom(item.from);
  if (Number.isNaN(from)) {
    warn(`${label}.from must be a number and the entry was ignored`);
    return null;
  }
  return Object.freeze(entryTextColor == null ? { from, color } : { from, color, textColor: entryTextColor });
}

/**
 * `thresholds`: the color of the bar (and, with `text_color`, of the text) by value range. Each entry `{ from, color, text_color }`
 * holds from `from` (inclusive) up to the next entry; the first may omit `from` (from the bottom). Returned sorted by `from`;
 * null when unset or unusable. Only a value bar has them (value mode or a separate bar entity); a stickshift has no fill.
 */
function normalizeThresholds(raw, { mode, barEntity, stickshift }) {
  if (raw == null) return null;
  if (!Array.isArray(raw)) {
    warn("thresholds must be a list of { from, color, text_color } and was ignored");
    return null;
  }
  if (!raw.length) return null;
  if (stickshift) {
    warn("thresholds cannot be combined with stickshift and was ignored");
    return null;
  }
  if (mode !== MODE.VALUE && !barEntity) {
    warn("thresholds needs the value mode or bar.entity and was ignored");
    return null;
  }
  if (raw.length > MAX_THRESHOLDS) warn(`thresholds keeps the first ${MAX_THRESHOLDS} entries, the rest was ignored`);
  const kept = [];
  raw.slice(0, MAX_THRESHOLDS).forEach((item, index) => {
    const entry = normalizeThresholdEntry(item, index);
    if (!entry) return;
    if (entry.from == null && kept.some((other) => other.from == null)) {
      warn(`thresholds[${index}] has no from, but only one entry may start at the bottom; it was ignored`);
      return;
    }
    if (entry.from == null && kept.length > 0) {
      warn(`thresholds[${index}] has no from and starts at the bottom: the list is sorted by from, so it moves to the front`);
    }
    kept.push(entry);
  });
  kept.sort((a, b) => (a.from ?? -Infinity) - (b.from ?? -Infinity));
  return kept.length ? kept : null;
}

/** One `gradient` point as `{ value, color }`, or null (warns about an unusable point: it needs a number and a safe color). */
function normalizeGradientStop(item, key, index) {
  const label = `${key}[${index}]`;
  if (!isPlainObject(item)) {
    warn(`${label} must be a map with value and color and was ignored`);
    return null;
  }
  const value = thresholdFrom(item.value);
  if (value == null || Number.isNaN(value)) {
    warn(`${label}.value must be a number and the point was ignored`);
    return null;
  }
  const color = textColor(item.color, `${label}.color`);
  if (color == null) {
    if (isBlank(item.color)) warn(`${label} needs a color and was ignored`);
    return null;
  }
  if (!isCssColor(color)) {
    warn(`${label}.color "${color}" is not a CSS color (no addition like a percent) and the point was ignored`);
    return null;
  }
  return Object.freeze({ value, color });
}

/**
 * `gradient` (of `bar:` or of a side of `double:`, `key` names it): a list of `{ value, color }` points the fill runs through. The color
 * hangs on the value, over the whole range of the bar: a bar filled to 30 % shows the first 30 % of the gradient. Returned sorted by
 * `value`; null when unset, empty, blocked (`blocker`: the reason text, null = allowed) or without two usable points.
 */
function normalizeGradient(raw, key, blocker) {
  if (raw == null) return null;
  if (!Array.isArray(raw)) {
    warn(`${key} must be a list of { value, color } and was ignored`);
    return null;
  }
  if (!raw.length) return null;
  if (blocker) {
    warn(`${key} ${blocker} and was ignored`);
    return null;
  }
  if (raw.length > MAX_GRADIENT_STOPS) warn(`${key} keeps the first ${MAX_GRADIENT_STOPS} points, the rest was ignored`);
  const kept = raw.slice(0, MAX_GRADIENT_STOPS).map((item, index) => normalizeGradientStop(item, key, index)).filter(Boolean);
  if (kept.length < MIN_GRADIENT_STOPS) {
    warn(`${key} needs at least ${MIN_GRADIENT_STOPS} points with a value and a color and was ignored`);
    return null;
  }
  return kept.sort((a, b) => a.value - b.value);
}

/** `bar.gradient`: only a value bar has a fill to paint (value mode or a separate bar entity); a stickshift has none. */
function normalizeBarGradient(raw, { mode, barEntity, stickshift }) {
  let blocker = null;
  if (stickshift) blocker = "cannot be combined with stickshift";
  else if (mode !== MODE.VALUE && !barEntity) blocker = "needs the value mode or bar.entity";
  return normalizeGradient(raw, "bar.gradient", blocker);
}

/**
 * With a `bar.gradient` the segments take their color from it (`on_color` is dropped, with a warning); without one the segments stay.
 * @returns the segments to use
 */
function withGradientSegments(segments, gradient) {
  if (!gradient || !segments?.on_color) return segments;
  warn("bar.segments.on_color is not used while bar.gradient paints the segments and was ignored");
  return { ...segments, on_color: null };
}

/**
 * Look options a `bar.gradient` cannot live with: `bar_state_color` and `bar_track_from_fill` color the bar from one color, the gradient
 * paints the fill itself (warns and drops both). `thresholds` stay (they still color handle and text), the warning says so.
 * @returns the look to use
 */
function withGradientLook(look, { gradient, thresholds }) {
  if (!gradient) return look;
  const out = { ...look };
  for (const key of ["bar_state_color", "bar_track_from_fill"]) {
    if (!out[key]) continue;
    warn(`${key} cannot be combined with bar.gradient and was ignored`);
    out[key] = false;
  }
  if (thresholds) warn("thresholds only color the handle and the text while bar.gradient paints the bar");
  return out;
}

/**
 * `bar_track_from_fill` on a `double:` card tints the track of each half from the color of its side (`color`, a threshold or the default),
 * never from the `gradient` of that side. The look stays as it is, the warning names the sides whose gradient the track does not follow.
 * @returns the look to use
 */
function withDoubleGradientLook(look, double) {
  if (!double || !look.bar_track_from_fill) return look;
  for (const key of DOUBLE_SIDES.filter((side) => double[side].gradient)) {
    warn(`bar_track_from_fill tints the track from the color of double.${key}, not from its gradient`);
  }
  return look;
}

/**
 * `bar.charging_entity`: the entity (`domain.object_id`) that tells whether the battery charges, for the flow on the fill.
 * Like `bar.origin` only a value bar has it (value mode or a separate bar entity); a stickshift has no fill. Anything
 * unusable warns and gives null (no flow).
 */
function normalizeChargingEntity(raw, { mode, barEntity, stickshift }) {
  if (isBlank(raw)) return null;
  if (typeof raw !== "string" || !DOT_ID_RE.test(raw)) {
    warn('bar.charging_entity must look like "domain.object_id" and was ignored');
    return null;
  }
  if (stickshift) {
    warn("bar.charging_entity cannot be combined with stickshift and was ignored");
    return null;
  }
  if (mode !== MODE.VALUE && !barEntity) {
    warn("bar.charging_entity needs the value mode or bar.entity and was ignored");
    return null;
  }
  return raw;
}

/** Segments of the bar; a stickshift has no bar, so they warn and are dropped there. */
function normalizeBarSegments(raw, stickshift) {
  const segments = normalizeSegments(raw);
  if (segments && stickshift) {
    warn("bar.segments cannot be combined with stickshift and was ignored");
    return null;
  }
  return segments;
}

/**
 * A horizontal cover with segments runs reversed unless `direction` is set: the closed (grey) segments start at the left
 * and grow to the right like the vertical shutter's grey grows down from the top, and the handle stays on the edge.
 * Only when the bar shows the cover position itself (value mode, no `bar.entity`, no `bar.attribute`): a bar on another
 * entity or attribute, or the state axis of the state mode, keeps its normal direction.
 */
function coverSegmentLayout(layout, { barSegments, domain, raw, mode, barEntity, barAttribute }) {
  const unset = raw.direction == null || raw.direction === "";
  const showsPosition = mode === MODE.VALUE && !barEntity && !barAttribute;
  const isHorizontalCover = domain === "cover" && layout.orientation === "horizontal";
  if (!barSegments || !isHorizontalCover || !unset || !showsPosition) return layout;
  return { ...layout, direction: "rtl" };
}

/** A config block (`counter:`, `timer:`, `clock:`): missing -> {}, anything but a map -> error. */
function blockOf(raw, key) {
  if (raw[key] == null) return {};
  if (!isPlainObject(raw[key])) throw new Error(`slabton-card: ${key} must be a map`);
  return raw[key];
}

/** Text with placeholders, trimmed and capped (without unit marks); warns about names the mode does not know. */
function normalizeText(value, key, mode) {
  let text = str(typeof value === "string" ? stripUnitMarks(value) : value);
  if (text == null) return null;
  if (text.length > MAX_TEXT_LENGTH) {
    warn(`${key} was shortened to ${MAX_TEXT_LENGTH} characters`);
    text = text.slice(0, MAX_TEXT_LENGTH);
  }
  for (const name of unknownPlaceholders(text, mode)) {
    warn(`${key}: placeholder {${name}} is not available in mode "${mode}" and is shown as written`);
  }
  return text;
}

/** Decimal text only: rejects "0x10", "1e1" and similar that `Number()` would accept. */
const PLAIN_NUMBER_RE = /^\d+(\.\d+)?$/;

const isBlank = (value) => value == null || value === "";

/** Numeric value of a size or count; NaN when it is neither a number nor a plain decimal text. */
function parsePlainNumber(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && PLAIN_NUMBER_RE.test(value.trim())) return Number(value);
  return NaN;
}

/** Font size in px within the accepted limits, or null (warns about an unusable value). */
function textFontSize(value, key) {
  if (isBlank(value)) return null;
  const n = parsePlainNumber(value);
  if (n >= MIN_FONT_SIZE && n <= MAX_FONT_SIZE) return n;
  warn(`${key} must be a number from ${MIN_FONT_SIZE} to ${MAX_FONT_SIZE} and was ignored`);
  return null;
}

/** CSS color or null (warns about an unsafe value). */
function textColor(value, key) {
  if (isBlank(value)) return null;
  const css = safeCss(value, null);
  if (css == null) warn(`ignored unsafe ${key}`);
  return css;
}

/**
 * False when the browser can tell that `color` is no CSS color: safeCss lets a color with an addition through (`red 50%`), which would
 * make a whole `linear-gradient` invalid (a transparent fill, no error). Without `CSS.supports` (tests, server) every color passes.
 */
function isCssColor(color) {
  return typeof CSS === "undefined" || typeof CSS.supports !== "function" || CSS.supports("color", color);
}

/** Smallest and largest numeric CSS `font-weight`. */
const MIN_FONT_WEIGHT = 1;
const MAX_FONT_WEIGHT = 1000;

/** Keywords a `font-weight` takes that make sense for a header title. */
const FONT_WEIGHT_KEYWORDS = Object.freeze(["normal", "bold", "lighter", "bolder"]);
/** A CSS variable with an optional fallback, e.g. `var(--font-weight-l)`. */
const CSS_VAR_RE = /^var\(\s*--[A-Za-z0-9_-]+\s*(,[^()]*)?\)$/;

/**
 * Font weight as CSS text, or null when the value is not usable: a number from 1 to 1000, one of the keywords
 * (`normal`, `bold`, `lighter`, `bolder`) or a CSS variable (`var(--font-weight-l)`). A blank value is null too.
 * Shared by the card config and the editor hints.
 */
export function fontWeightCss(value) {
  if (isBlank(value)) return null;
  const plain = typeof value === "number" || (typeof value === "string" && PLAIN_NUMBER_RE.test(value.trim()));
  if (plain) {
    const n = parsePlainNumber(value);
    return n >= MIN_FONT_WEIGHT && n <= MAX_FONT_WEIGHT ? String(n) : null;
  }
  const css = safeCss(value, null);
  if (css == null) return null;
  return FONT_WEIGHT_KEYWORDS.includes(css.toLowerCase()) || CSS_VAR_RE.test(css) ? css : null;
}

/** `text.header.font_weight`: see `fontWeightCss`; warns about an unusable value. */
function textFontWeight(value, key) {
  if (isBlank(value)) return null;
  const css = fontWeightCss(value);
  if (css == null) {
    warn(`${key} must be a number from ${MIN_FONT_WEIGHT} to ${MAX_FONT_WEIGHT}, normal, bold, lighter, bolder or var(--name) and was ignored`);
  }
  return css;
}

/** `text.<area>.opacity`: a number from 0 to 1 or a CSS variable (`var(--opacity-xs)`) as CSS text, or null (warns about an unusable value). */
function textOpacity(value, key) {
  if (isBlank(value)) return null;
  const n = parsePlainNumber(value);
  if (n >= 0 && n <= 1) return String(n);
  const css = typeof value === "string" ? safeCss(value, null) : null;
  if (css != null && CSS_VAR_RE.test(css)) return css;
  warn(`${key} must be a number from 0 to 1 or var(--name) and was ignored`);
  return null;
}

/** The reader for one `text:` option: sizes, weights, opacities, everything else is a CSS color. */
function textReader(key, option) {
  if (option.unit) return textFontSize;
  if (key === "opacity") return textOpacity;
  return key === "font_weight" ? textFontWeight : textColor;
}

/** One area of `text:`; `options` are the ones of `area` (a legacy area reads the options of the area that replaced it). */
function normalizeTextArea(raw, area, options = TEXT_OPTIONS[area]) {
  if (raw != null && !isPlainObject(raw)) throw new Error(`slabton-card: text.${area} must be a map`);
  const source = raw ?? {};
  const keys = Object.keys(options);
  for (const key of Object.keys(source)) {
    if (!keys.includes(key)) warn(`text.${area}.${key} is not a known option and was ignored`);
  }
  const out = {};
  for (const key of keys) {
    const path = `text.${area}.${key}`;
    out[key] = textReader(key, options[key])(source[key], path);
  }
  return out;
}

/**
 * The value text area with the areas of 1.4.x folded in (`handle_label`, `button`, `bar`: the area `value` wins, then the first of
 * those that sets the option). Each legacy area that is present gets a console hint.
 */
function withLegacyTextAreas(value, source) {
  const options = TEXT_OPTIONS[VALUE_TEXT_AREA];
  const legacy = LEGACY_TEXT_AREAS.filter((area) => source[area] != null).map((area) => {
    warn(`text.${area} is replaced by text.${VALUE_TEXT_AREA} (still read for now)`);
    return normalizeTextArea(source[area], area, options);
  });
  if (!legacy.length) return value;
  return Object.fromEntries(Object.keys(options).map((key) => [key, [value, ...legacy].map((area) => area[key]).find((entry) => entry != null) ?? null]));
}

/** The `text:` block: font size, color and the like per area (header, value, start, end, info, scale); null = not set. */
function normalizeTextStyle(raw) {
  if (raw != null && !isPlainObject(raw)) throw new Error("slabton-card: text must be a map");
  const source = raw ?? {};
  for (const area of Object.keys(source)) {
    if (!TEXT_AREAS.includes(area) && !LEGACY_TEXT_AREAS.includes(area)) warn(`text.${area} is not a known area and was ignored`);
  }
  const areas = Object.fromEntries(TEXT_AREAS.map((area) => [area, normalizeTextArea(source[area], area)]));
  return { ...areas, [VALUE_TEXT_AREA]: withLegacyTextAreas(areas[VALUE_TEXT_AREA], source) };
}

/** Segments of the scale: the explicit count, else the clock's hours (12 or 24), else the default. */
function scaleTicks(value, mode, clock) {
  if (!isBlank(value)) {
    const n = parsePlainNumber(value);
    if (Number.isInteger(n) && n >= MIN_SCALE_TICKS && n <= MAX_SCALE_TICKS) return n;
    warn(`scale.ticks must be a whole number from ${MIN_SCALE_TICKS} to ${MAX_SCALE_TICKS} and was ignored`);
  }
  if (mode !== MODE.CLOCK) return DEFAULT_SCALE_TICKS;
  return clock.hour_format === "12" ? CLOCK_SCALE_TICKS_12 : CLOCK_SCALE_TICKS_24;
}

/** Axis position (`start`, `center`, `end`) of the scale; `top`/`bottom`/`left`/`right` are aliases per orientation. */
function scalePosition(value, orientation) {
  if (isBlank(value)) return DEFAULT_SCALE_POSITION;
  if (SCALE_AXIS_POSITIONS.includes(value)) return value;
  const aliases = SCALE_ALIASES[orientation];
  if (typeof value === "string" && Object.hasOwn(aliases, value)) return aliases[value];
  const allowed = [...Object.keys(aliases), ...SCALE_AXIS_POSITIONS].join(", ");
  warn(`scale.position "${String(value)}" is not valid for a ${orientation} bar (allowed: ${allowed}) and was ignored`);
  return DEFAULT_SCALE_POSITION;
}

/** Tick length in px, from the minimum up to the bar thickness; null = not set (CSS default). */
function scaleSize(value, thickness) {
  if (isBlank(value)) return null;
  const n = parsePlainNumber(value);
  if (n >= MIN_SCALE_SIZE && n <= thickness) return n;
  warn(`scale.size must be a number from ${MIN_SCALE_SIZE} to the bar thickness (${thickness}) and was ignored`);
  return null;
}

/**
 * Hour labels of a clock scale: every 6th hour of the day at the tick of that hour. The bar always spans
 * the 24 h of the day, so `index` sits at hour `index * 24 / ticks`, in every `hour_format`.
 */
function clockLabels(ticks) {
  const labels = [];
  for (let index = 0; index <= ticks; index += 1) {
    const hour = (index * CLOCK_SCALE_TICKS_24) / ticks;
    if (Number.isInteger(hour) && hour % CLOCK_LABEL_STEP === 0) labels.push({ index, text: String(hour) });
  }
  return labels;
}

/**
 * Range the config alone fixes, or null. An entity may bring its own range (attributes of an
 * input_number / number, of a counter); then only explicitly configured limits are known.
 */
function fixedRange(mode, { domain, range, counter, barEntity, barAttribute }) {
  const both = range.range_set.min && range.range_set.max;
  if (barEntity) {
    // The bar measures its own entity with the value-mode rules, whatever the mode of the card is.
    // A settable bar entity (or any entity with `bar.attribute`) without both limits brings them in its
    // attributes: known only at runtime (`runtime`).
    const runtime = (barAttribute != null || VALUE_SETTABLE_DOMAINS.includes(barEntity.split(".")[0])) && !both;
    return { min: range.min, max: range.max, decimals: range.decimals, runtime };
  }
  if (mode === MODE.VALUE) {
    if (VALUE_SETTABLE_DOMAINS.includes(domain) && !both) return null;
    return { min: range.min, max: range.max, decimals: range.decimals };
  }
  const min = counter.min ?? (range.range_set.min ? range.min : null);
  const max = counter.max ?? (range.range_set.max ? range.max : null);
  return min != null && max != null ? { min, max, decimals: 0 } : null;
}

/** True when the range reaches from below to above 0 (a zero label has a place on it). */
const spansZero = (min, max) => min < 0 && max > 0;

/**
 * Labels with `bound` start with the configured range and are replaced by the card once the bar entity's range is known:
 * "min" / "max" (the ends), "tick" (a tick between them, with its `tick` index) and "zero" (hidden until the range spans 0).
 */
const boundOf = (limits, name, extra = {}) => (limits.runtime ? { bound: name, ...extra } : {});

/** The zero label: "0" at the value 0, `zero: true` marks it. Null when a fixed range does not span 0. */
function zeroLabel(ticks, limits) {
  const { min, max } = limits;
  if (!limits.runtime && !spansZero(min, max)) return null;
  const index = max > min ? (ticks * (0 - min)) / (max - min) : 0;
  return { index, text: "0", zero: true, ...boundOf(limits, SCALE_BOUND.ZERO) };
}

/** Labels of the modes "ends", "zero" and "ends_zero": minimum at the first tick, maximum at the last, 0 at its value. */
function endLabels(ticks, limits, labelMode) {
  const zero = labelMode === "ends" ? null : zeroLabel(ticks, limits);
  if (labelMode !== "ends" && !zero) {
    warn(`scale.labels "${labelMode}" needs a range from below to above 0 (min < 0 < max): the zero label was ignored`);
  }
  const labels = [];
  if (labelMode !== "zero") {
    // A fixed range knows where 0 is: an end label right next to it would overlap the zero label.
    const fixedZero = zero && !limits.runtime ? zero.index : null;
    const keepMin = fixedZero === null || fixedZero >= ZERO_COLLISION_TICKS;
    const keepMax = fixedZero === null || ticks - fixedZero >= ZERO_COLLISION_TICKS;
    if (keepMin) labels.push({ index: 0, text: fixedText(limits.min, limits.decimals), ...boundOf(limits, SCALE_BOUND.MIN) });
    if (zero) labels.push(zero);
    if (keepMax) labels.push({ index: ticks, text: fixedText(limits.max, limits.decimals), ...boundOf(limits, SCALE_BOUND.MAX) });
    return labels;
  }
  return zero ? [zero] : labels;
}

/**
 * One label per tick (the mode "all"): the value at the tick, without unit. The ends and the tick at 0 are fixed, every other
 * label is `optional`: the card hides the ones that do not fit (see `thinLabels`). The tick at 0 shows "0" with the zero mark
 * (fixed ranges; a range that only the entity brings is judged by the card).
 */
function allLabels(ticks, limits) {
  const { min, max, decimals, runtime, values } = limits;
  const labels = [];
  for (let index = 0; index <= ticks; index += 1) {
    // A log scale knows the value of every tick (`values`); the others divide the range evenly.
    const value = values ? values[index] : min + (index * (max - min)) / ticks;
    // Only a 0 inside the range is the zero point; a range that starts or ends at 0 keeps its end label.
    const zero = !runtime && spansZero(min, max) && isZeroPoint(value, min, max);
    const end = index === 0 || index === ticks;
    const name = index === 0 ? SCALE_BOUND.MIN : (index === ticks ? SCALE_BOUND.MAX : SCALE_BOUND.TICK);
    labels.push({
      index,
      text: zero ? "0" : fixedText(value, decimals),
      ...(zero ? { zero: true } : {}),
      ...(end || zero ? {} : { optional: true }),
      ...boundOf(limits, name, name === SCALE_BOUND.TICK ? { tick: index } : {}),
    });
  }
  return labels;
}

/**
 * Value and counter scales: labels by the mode of `scale.labels` (number with `decimals`, no unit). Null without a
 * fixed range; an empty list when the mode has nothing to show (zero label without 0 in the range).
 */
function rangeLabels(ticks, mode, context, labelMode) {
  const fixed = fixedRange(mode, context);
  if (!fixed) return null;
  const limits = context.logValues ? { ...fixed, values: context.logValues } : fixed;
  return labelMode === "all" ? allLabels(ticks, limits) : endLabels(ticks, limits, labelMode);
}

/**
 * One label per configured state, at the handle position of that state. `index` is the position on
 * the tick scale and may lie between two ticks (e.g. 4 states on 10 ticks). Null without `states`:
 * states derived from the entity are not known when the config is read.
 */
function stateLabels(ticks, states) {
  if (states.length < 2) return null;
  const last = states.length - 1;
  return states.map((state, i) => ({ index: (i * ticks) / last, text: state.label ?? state.value }));
}

/** Modes whose scale can carry labels. */
const LABEL_MODES = [MODE.CLOCK, MODE.VALUE, MODE.COUNTER, MODE.STATE];

/**
 * Mode of `scale.labels`: `true` is "ends" (the older boolean option), one of `SCALE_LABEL_MODES` as written. Null when the
 * option is off or missing; an invalid value warns and counts as off.
 */
function scaleLabelMode(value) {
  if (isBlank(value) || value === false) return null;
  if (value === true) return DEFAULT_SCALE_LABEL_MODE;
  if (typeof value === "string" && SCALE_LABEL_MODES.includes(value)) return value;
  warn(`scale.labels must be true, false or one of ${SCALE_LABEL_MODES.join(", ")} and was ignored`);
  return null;
}

/**
 * Tick labels as `[{ index, text }]`, or null (off, or not possible in this mode or bar; warns when requested).
 * Clock: hours. Value and counter: by the mode of `scale.labels` (ends, zero point, both, every tick). State: the configured
 * state names. The other modes have nothing to label. Clock and state have no zero point: "zero" is ignored there.
 */
function scaleLabels(value, ticks, mode, context) {
  const labelMode = scaleLabelMode(value);
  if (!labelMode) return null;
  const hasNumbers = mode !== MODE.CLOCK && (mode !== MODE.STATE || Boolean(context.barAttribute));
  if (LABEL_MODES.includes(mode) && !hasNumbers && labelMode === "zero") {
    warn(`scale.labels "zero" has no zero point in mode "${mode}" and was ignored`);
    return null;
  }
  if (!LABEL_MODES.includes(mode)) {
    warn(`scale.labels is not available in mode "${mode}" and was ignored`);
    return null;
  }
  // Labels outside the bar do not need room in it.
  if (!context.outside && context.thickness < MIN_LABEL_THICKNESS) {
    warn(`scale.labels needs a bar thickness of at least ${MIN_LABEL_THICKNESS} (is ${context.thickness}) and was ignored`);
    return null;
  }
  if (mode === MODE.CLOCK) return clockLabels(ticks);
  // A bar that measures an attribute has a number range, even in the state mode.
  if (mode === MODE.STATE && !context.barAttribute) {
    const labels = stateLabels(ticks, context.states);
    if (!labels) warn('scale.labels needs at least two configured states (set states) in mode "state" and was ignored');
    return labels;
  }
  const labels = rangeLabels(ticks, mode, context, labelMode);
  if (!labels) warn(`scale.labels needs a fixed range (set min and max) in mode "${mode}" and was ignored`);
  return labels?.length ? labels : null;
}

/** `scale.labels_placement`: "inside" (default) or "outside"; an invalid value warns and falls back. */
function scaleLabelPlacement(value) {
  if (isBlank(value)) return DEFAULT_SCALE_LABEL_PLACEMENT;
  if (SCALE_LABEL_PLACEMENTS.includes(value)) return value;
  warn(`scale.labels_placement must be one of ${SCALE_LABEL_PLACEMENTS.join(", ")} and was ignored`);
  return DEFAULT_SCALE_LABEL_PLACEMENT;
}

/** `scale.ticks_placement`: "inside" (default) or "outside"; an invalid value warns and falls back. */
function scaleTickPlacement(value) {
  if (isBlank(value)) return DEFAULT_SCALE_TICK_PLACEMENT;
  if (SCALE_TICK_PLACEMENTS.includes(value)) return value;
  warn(`scale.ticks_placement must be one of ${SCALE_TICK_PLACEMENTS.join(", ")} and was ignored`);
  return DEFAULT_SCALE_TICK_PLACEMENT;
}

/**
 * Tick placement that takes effect: "none" only with labels (without them nothing would show). Warns unless the
 * labels were requested and already rejected with their own warning.
 */
function effectiveTickPlacement(placement, labels, requested) {
  if (placement !== "none" || labels) return placement;
  if (!requested) warn("scale.ticks_placement \"none\" has no effect without scale.labels: true and was ignored");
  return DEFAULT_SCALE_TICK_PLACEMENT;
}

/**
 * Placement that takes effect: "outside" only with labels. Without them it warns (nothing to place) unless
 * the labels were requested and already rejected with their own warning.
 */
function effectivePlacement(placement, labels, requested) {
  if (placement !== "outside") return DEFAULT_SCALE_LABEL_PLACEMENT;
  if (labels) return placement;
  if (!requested) warn("scale.labels_placement \"outside\" has no effect without scale.labels: true and was ignored");
  return DEFAULT_SCALE_LABEL_PLACEMENT;
}

/** Tick values of a log scale: `min`, every power of ten between `min` and `max`, `max`. */
function logTickValues(min, max) {
  const values = [min];
  for (let exponent = Math.floor(Math.log10(min)); 10 ** exponent < max; exponent += 1) {
    const power = 10 ** exponent;
    if (power > min) values.push(power);
  }
  values.push(max);
  return values;
}

/**
 * Ticks of a scale on a log bar: `{ values, positions }` (a tick at each power of ten, plus both ends; `positions` are 0..1 along the
 * bar), or null (warns) when the bar has no fixed range to put them on or they would be too many.
 */
function logScaleTicks(mode, context) {
  const limits = fixedRange(mode, context);
  if (!limits || limits.runtime) {
    warn('scale needs a fixed range (set min and max) with bar.scale "log" and was ignored');
    return null;
  }
  const values = logTickValues(limits.min, limits.max);
  if (values.length - 1 > MAX_SCALE_TICKS) {
    warn(`scale would need more than ${MAX_SCALE_TICKS} ticks for the range ${limits.min} to ${limits.max} with bar.scale "log" and was ignored`);
    return null;
  }
  return { values, positions: values.map((value) => valueToFraction(value, limits.min, limits.max, BAR_SCALE_LOG)) };
}

/**
 * The `scale:` block (tick marks in the bar): `true` = defaults, missing/`false` = off (null).
 * Anything else than a boolean or a map is an error; invalid option values warn and fall back.
 * With `bar.scale: log` the ticks stand at the powers of ten (`ticks` is their count, `positions` their places, 0..1 along the bar).
 * `context`: clock, orientation, thickness, domain, range, counter, states, bar entity and bar scale of the resolved config.
 */
function normalizeScale(raw, mode, context) {
  if (isBlank(raw) || raw === false) return null;
  if (raw !== true && !isPlainObject(raw)) throw new Error("slabton-card: scale must be true, false or a map");
  const source = raw === true ? {} : raw;
  for (const key of Object.keys(source)) {
    if (!SCALE_OPTIONS.includes(key)) warn(`scale.${key} is not a known option and was ignored`);
  }
  const isLog = context.barScale === BAR_SCALE_LOG;
  const log = isLog ? logScaleTicks(mode, context) : null;
  if (isLog && !log) return null;
  if (log && !isBlank(source.ticks)) warn('scale.ticks has no effect with bar.scale "log" (the ticks stand at the powers of ten) and was ignored');
  const ticks = log ? log.values.length - 1 : scaleTicks(source.ticks, mode, context.clock);
  const placement = scaleLabelPlacement(source.labels_placement);
  const labels = scaleLabels(source.labels, ticks, mode, { ...context, outside: placement === "outside", logValues: log?.values });
  const requested = !isBlank(source.labels) && source.labels !== false;
  return {
    ticks,
    // Places of the ticks along the bar, only on a log bar (the others divide it evenly).
    ...(log ? { positions: log.positions } : {}),
    ticksPlacement: effectiveTickPlacement(scaleTickPlacement(source.ticks_placement), labels, requested),
    position: scalePosition(source.position, context.orientation),
    size: scaleSize(source.size, context.thickness),
    color: textColor(source.color, "scale.color"),
    labels,
    labelsPlacement: effectivePlacement(placement, labels, requested),
  };
}

/**
 * Side of the bar the target mark stands on: `start` / `end` (or the aliases of the orientation, like `scale.position`).
 * Without a value the side opposite the scale, so ticks and mark keep apart; without a scale the start side.
 */
function targetPosition(value, orientation, scale) {
  const opposite = scale?.position === "start" ? "end" : "start";
  if (isBlank(value)) return opposite;
  if (value === "start" || value === "end") return value;
  const aliases = SCALE_ALIASES[orientation];
  if (typeof value === "string" && Object.hasOwn(aliases, value)) return aliases[value];
  const allowed = [...Object.keys(aliases), "start", "end"].join(", ");
  warn(`target.position "${String(value)}" is not valid for a ${orientation} bar (allowed: ${allowed}) and was ignored`);
  return opposite;
}

/**
 * `target.position` that takes effect. The centered mark stands in the middle of the bar across it, so it has no side: a
 * `position` that is set warns and is dropped (the side stays "start", only the edge marks use it).
 */
function targetSide(value, placement, context) {
  if (placement !== TARGET_CENTER) return targetPosition(value, context.orientation, context.scale);
  if (!isBlank(value)) warn(`target.position has no effect with target.placement "${TARGET_CENTER}" and was ignored`);
  return "start";
}

/**
 * The `target:` block (value mode): a second, read-only value shown as a mark at the edge of the bar, like a scale tick.
 * `entity` is required, `attribute` reads that attribute instead of the state; `placement` puts the mark inside the bar,
 * outside beside it or in the middle of the bar (`center`), `position` on its start or end side (not with `center`). Null when missing; a mode or block it cannot work with warns
 * and gives null. `context`: the resolved scale and the orientation.
 */
function normalizeTarget(raw, mode, context) {
  if (isBlank(raw) || raw === false) return null;
  if (!isPlainObject(raw)) throw new Error("slabton-card: target must be a map");
  if (mode !== MODE.VALUE) {
    warn(`target is only available in mode "value" (is "${mode}") and was ignored`);
    return null;
  }
  for (const key of Object.keys(raw)) {
    if (!TARGET_OPTIONS.includes(key)) warn(`target.${key} is not a known option and was ignored`);
  }
  if (isBlank(raw.entity)) {
    warn("target needs an entity and was ignored");
    return null;
  }
  const placement = pickEnum(raw.placement, TARGET_PLACEMENTS, "inside", "target.placement");
  return {
    entity: checkEntity(raw.entity, "target.entity"),
    attribute: str(raw.attribute),
    placement,
    position: targetSide(raw.position, placement, context),
    color: textColor(raw.color, "target.color"),
    size: toNumber(raw.size, null, MIN_TARGET_SIZE, MAX_TARGET_SIZE),
  };
}

function normalizeTimeZone(value, key) {
  if (value == null || value === "") return null;
  if (!isValidTimeZone(value)) throw new Error(`slabton-card: ${key} "${String(value)}" is not a known time zone`);
  return value.trim();
}

const COUNTER_DEFAULTS = Object.freeze({ min: null, max: null });
const TIMER_DEFAULTS = Object.freeze({
  pulse: true, pulse_seconds: 10, info: null, time_zone: null, span: 30, start_action: null, end_action: null,
});
const CLOCK_FACE_DEFAULTS = Object.freeze({ numbers: "none", ticks: DEFAULT_FACE_TICKS });
const CLOCK_DEFAULTS = Object.freeze({
  display: "digital", face: CLOCK_FACE_DEFAULTS, time_zone: null, hour_format: "auto", seconds: false,
});
/** Smallest `handle_size` per numbers level, and the level to fall back to when the handle is too small. */
const NUMBERS_MIN_SIZE = Object.freeze({ all: MIN_DIAL_NUMBERS_SIZE, quarters: MIN_DIAL_QUARTERS_SIZE, none: 0 });
const NUMBERS_LOWER = Object.freeze({ all: "quarters", quarters: "none" });

/** Only `min` and `max` override the counter entity's own range. */
function normalizeCounter(raw) {
  const block = blockOf(raw, MODE.COUNTER);
  const min = toNumber(block.min, null, -1e9, 1e9);
  const max = toNumber(block.max, null, -1e9, 1e9);
  if (min != null && max != null && max <= min) throw new Error("slabton-card: counter.max must be greater than counter.min");
  return { min, max };
}

/**
 * `timer.start_action` / `timer.end_action`: an action of the card at the start and at the end of a Home Assistant
 * timer run. Missing = null. They only hook onto a `timer.*` entity: for a countdown target (input_datetime,
 * input_date) there is no start and no end the card could know, so they warn and are dropped.
 */
function normalizeTimerAction(raw, key, domain) {
  const action = normalizeAction(raw, key) ?? null;
  if (!action || action.action === ACTION.NONE) return null;
  if (domain !== "timer") {
    warn(`${key} only works with a timer.* entity and was ignored`);
    return null;
  }
  // The action runs unattended, e.g. at the end of a timer: only a service call. A toggle would flip the device
  // back on when two cards or dashboards run it.
  if (action.action !== ACTION.PERFORM) {
    warn(`${key} must be a perform-action and was ignored`);
    return null;
  }
  return action;
}

function normalizeTimer(raw, domain) {
  const block = blockOf(raw, MODE.TIMER);
  return {
    pulse: block.pulse !== false,
    pulse_seconds: toNumber(block.pulse_seconds, TIMER_DEFAULTS.pulse_seconds, 0, 3600),
    info: normalizeText(block.info, "timer.info", MODE.TIMER),
    time_zone: normalizeTimeZone(block.time_zone, "timer.time_zone"),
    span: toNumber(block.span, TIMER_DEFAULTS.span, 0.01, 3650),
    start_action: normalizeTimerAction(block.start_action, "timer.start_action", domain),
    end_action: normalizeTimerAction(block.end_action, "timer.end_action", domain),
  };
}

/** Why the handle cannot show a dial (text for the warning), or null. */
function analogBlocker({ handle_content: content, handle_size: size }) {
  if (content !== "text") return `handle_content is "${content}" (the dial replaces the text)`;
  if (size < MIN_ANALOG_HANDLE_SIZE) return `handle_size ${size} is below the minimum of ${MIN_ANALOG_HANDLE_SIZE}`;
  return null;
}

/** Numbers level that fits the handle: steps down (all -> quarters -> none) with a warning per step. */
function fitNumbers(numbers, size) {
  let level = numbers;
  while (size < NUMBERS_MIN_SIZE[level]) {
    warn(`clock.face.numbers "${level}" needs a handle_size of at least ${NUMBERS_MIN_SIZE[level]} (is ${size}); using "${NUMBERS_LOWER[level]}"`);
    level = NUMBERS_LOWER[level];
  }
  return level;
}

/** The `clock.face` block (analog only): numbers and tick marks of the dial. */
function normalizeFace(raw, handleSize) {
  if (raw != null && !isPlainObject(raw)) throw new Error("slabton-card: clock.face must be a map");
  const source = raw ?? {};
  for (const key of Object.keys(source)) {
    if (!CLOCK_FACE_OPTIONS.includes(key)) warn(`clock.face.${key} is not a known option and was ignored`);
  }
  const numbers = pickEnum(source.numbers, CLOCK_FACE_NUMBERS, CLOCK_FACE_DEFAULTS.numbers, "clock.face.numbers");
  return { numbers: fitNumbers(numbers, handleSize), ticks: faceTicks(source.ticks) };
}

/** `clock.face.ticks`: true (default) or false; anything else warns and keeps the default. */
function faceTicks(value) {
  if (value == null) return CLOCK_FACE_DEFAULTS.ticks;
  if (typeof value === "boolean") return value;
  warn("clock.face.ticks must be true or false and was ignored");
  return CLOCK_FACE_DEFAULTS.ticks;
}

/** `display: analog` needs a text handle of at least MIN_ANALOG_HANDLE_SIZE; otherwise it falls back to digital (warns). */
function normalizeClock(raw, layout) {
  const block = blockOf(raw, MODE.CLOCK);
  const requested = pickEnum(block.display, CLOCK_DISPLAYS, CLOCK_DEFAULTS.display, "clock.display");
  const blocker = requested === "analog" ? analogBlocker(layout) : null;
  if (blocker) warn(`clock.display "analog" is not possible: ${blocker}; showing the digital clock`);
  if (block.face != null && requested !== "analog") warn('clock.face is only used with clock.display "analog" and was ignored');
  const display = blocker ? "digital" : requested;
  return {
    display,
    face: display === "analog" ? normalizeFace(block.face, layout.handle_size) : { ...CLOCK_FACE_DEFAULTS },
    time_zone: normalizeTimeZone(block.time_zone, "clock.time_zone"),
    hour_format: pickEnum(block.hour_format == null ? null : String(block.hour_format), HOUR_FORMATS, CLOCK_DEFAULTS.hour_format, "clock.hour_format"),
    seconds: block.seconds === true,
  };
}

/**
 * `allow_unavailable_actions`: only the state mode can act on an unavailable entity (lock stays blocked on
 * purpose, the other modes only display). Anything but a boolean, or `true` outside state mode, warns and gives false.
 */
function normalizeAllowUnavailable(value, mode) {
  if (value == null) return false;
  if (typeof value !== "boolean") {
    warn("allow_unavailable_actions must be true or false and was ignored");
    return false;
  }
  if (value && mode !== MODE.STATE) {
    warn(`allow_unavailable_actions has no effect in mode "${mode}" and was ignored`);
    return false;
  }
  return value;
}

/** `card_frame`: true (default) keeps border, shadow and background of the card; false removes them. Anything but a boolean warns and gives true. */
function normalizeCardFrame(value) {
  if (value == null || value === "") return DEFAULT_CARD_FRAME;
  if (typeof value === "boolean") return value;
  warn("card_frame must be true or false and was ignored");
  return DEFAULT_CARD_FRAME;
}

/** Warn about reserved keys and about mode blocks that the active mode ignores. */
function warnUnusedKeys(raw, mode) {
  for (const key of RESERVED_KEYS) {
    if (raw[key] != null) warn(`${key} is reserved for a later release and is ignored`);
  }
  for (const block of OPTIONAL_BLOCKS) {
    if (raw[block] != null && block !== mode) warn(`${block}: block is ignored in mode "${mode}"`);
  }
}

/** Options of the lock mode. */
function normalizeLock(raw) {
  return {
    swipe_threshold: toNumber(raw.swipe_threshold, DEFAULTS.swipe_threshold, 30, 100),
    unlock_action: normalizeAction(raw.unlock_action, "unlock_action"),
    lock_action: normalizeAction(raw.lock_action, "lock_action"),
    arm_service: pickEnum(raw.arm_service, ARM_SERVICES, DEFAULTS.arm_service, "arm_service"),
  };
}

/** A cover position is a whole percent: no decimals, unit %. Other cover configs keep the generic defaults. */
function coverDefaults(mode, domain, barEntity) {
  return mode === MODE.VALUE && domain === COVER_DOMAIN && !barEntity ? { unit: COVER_POSITION_UNIT, decimals: 0 } : {};
}

/** A percent bar (whole percent, 0..100, step 1) for a settable attribute such as light brightness or player volume. */
const SETTABLE_DEFAULTS = Object.freeze({ min: 0, max: 100, unit: "%", decimals: 0, step: 1 });

/**
 * The settable attribute of the card's own entity (value mode, `bar.attribute` without a separate `bar.entity`), or null.
 * Only an explicit `mode: value` activates it: a light or player card in the state mode keeps its behaviour.
 */
function resolveSettable(mode, domain, { barEntity, entity, barAttribute }) {
  if (mode !== MODE.VALUE || !barAttribute || barEntity !== entity) return null;
  return settableAttribute(domain, barAttribute);
}

/** The value mode can only be dragged for entities it can set. */
const isDragCapable = (mode, domain, settable) => (
  mode !== MODE.VALUE || VALUE_SETTABLE_DOMAINS.includes(domain) || domain === COVER_DOMAIN || settable != null
);

/** Helpers `double.js` takes from here (this file imports it, so it cannot import them back). */
const DOUBLE_DEPS = Object.freeze({ checkEntity, normalizeGradient, normalizeThresholds, normalizeText, normalizeTriggers, textColor });

/** Options a `double:` card cannot use (it has two bars of its own): warned about and dropped from the config. */
const DOUBLE_CONFLICT_KEYS = Object.freeze(["scale", "target", "thresholds", "stickshift", "states", "switches", "handle_zones"]);
const DOUBLE_CONFLICT_BAR_KEYS = Object.freeze(["entity", "attribute", "origin", "segments", "charging_entity", "gradient"]);

function withoutDoubleConflicts(raw) {
  const kept = { ...raw };
  for (const key of DOUBLE_CONFLICT_KEYS) {
    if (kept[key] == null) continue;
    warn(`${key} cannot be combined with double and was ignored`);
    delete kept[key];
  }
  if (isPlainObject(raw.bar)) {
    kept.bar = { ...raw.bar };
    for (const key of DOUBLE_CONFLICT_BAR_KEYS) {
      if (kept.bar[key] == null) continue;
      warn(`bar.${key} cannot be combined with double and was ignored`);
      delete kept.bar[key];
    }
  }
  return kept;
}

/** A `double:` card shows two bars and no handle: no shape, no handle content, the value texts sit in or beside the bar. */
function doubleLayout(layout, double) {
  return {
    ...layout,
    handle_shape: HANDLE_NONE,
    handle_position: "start",
    handle_content: "none",
    handle_text_position: double.text_position === "outside" ? "outside" : DEFAULT_HANDLE_TEXT_POSITION,
  };
}

/** Helpers `traverse.js` takes from here (this file imports it, so it cannot import them back). */
const TRAVERSE_DEPS = Object.freeze({
  checkEntity,
  normalizeAction,
  normalizeLook,
  sizeOption,
  headerOptions: Object.freeze({
    header_position: (value) => pickEnum(value, HEADER_POSITIONS, DEFAULTS.header_position, "header_position"),
    header_icon_position: (value) => pickEnum(value, HEADER_ICON_POSITIONS, DEFAULTS.header_icon_position, "header_icon_position"),
    header_align: (value) => pickEnum(value, HEADER_ALIGNS, DEFAULTS.header_align, "header_align"),
  }),
  sizes: Object.freeze({
    thickness: TRAVERSE_DEFAULTS.thickness, handle_size: TRAVERSE_DEFAULTS.handle_size,
    min_thickness: MIN_THICKNESS, max_thickness: MAX_THICKNESS, min_handle_size: MIN_HANDLE_SIZE, max_handle_size: MAX_HANDLE_SIZE,
  }),
});

export function normalizeConfig(rawConfig) {
  if (!isPlainObject(rawConfig)) throw new Error("slabton-card: invalid configuration");
  if (SHIFT_MODES.includes(rawConfig.mode)) warnShiftBarScale(rawConfig);
  if (rawConfig.mode === MODE.TRAVERSE) return normalizeTraverse(rawConfig, TRAVERSE_DEPS);
  if (rawConfig.mode === MODE.ROTARY) return normalizeRotary(rawConfig, TRAVERSE_DEPS);
  if (rawConfig.mode === MODE.ROTIFERA) return normalizeRotifera(rawConfig, TRAVERSE_DEPS);
  const hasEntity = rawConfig.entity != null && rawConfig.entity !== "";
  // The clock needs no entity, nor does a `double:` card (its two sides bring their own); every other mode does.
  if (!hasEntity && rawConfig.mode !== MODE.CLOCK && !isPlainObject(rawConfig.double)) throw new Error("slabton-card: entity is required");
  const entity = hasEntity ? checkEntity(rawConfig.entity, "entity") : null;
  const domain = entity ? entity.split(".")[0] : "";

  // Without an entity of its own a `double:` card is a value card (the state mode would read the entity).
  const inferred = !hasEntity && isPlainObject(rawConfig.double) ? MODE.VALUE : inferMode(domain, { legacyCover: isLegacyCoverConfig(rawConfig) });
  const mode = pickEnum(rawConfig.mode, MODES, inferred, "mode");
  const double = normalizeDouble(rawConfig.double, mode, DOUBLE_DEPS);
  // A `double:` block that was ignored (a side is missing, another mode) leaves the card without an entity: the old rule applies again.
  if (!entity && !double && mode !== MODE.CLOCK) throw new Error("slabton-card: entity is required");
  const raw = double ? withoutDoubleConflicts(rawConfig) : rawConfig;
  const { source, barEntity: resolvedBarEntity, barAttribute } = resolveBar(raw, entity);
  const settable = resolveSettable(mode, domain, { barEntity: resolvedBarEntity, entity, barAttribute });
  // A settable attribute is the card's own value: the card handles it like the value mode of the entity itself.
  const barEntity = settable ? null : resolvedBarEntity;
  const preset = pickEnum(source.preset, PRESET_NAMES, "none", "preset");
  // A preset sets range, unit and icon of a sensor; a settable attribute is always 0..100 percent.
  if (settable && preset !== "none") warn(`preset ${preset} has no effect on a settable attribute and was ignored`);
  const presetDefaults = settable ? SETTABLE_DEFAULTS : (PRESETS[preset] ?? coverDefaults(mode, domain, barEntity));
  const states = normalizeStates(raw.states, { actions: stickshiftRequested(raw.stickshift) });
  if (mode === MODE.STATE) warnUnreachableStates(states, domain);
  warnUnusedKeys(raw, mode);
  const barOwnAttribute = Boolean(barAttribute && resolvedBarEntity === entity);
  const valueText = normalizeValueText(raw, mode, double != null);
  const rawLayout = normalizeLayout(raw, mode, valueText);
  const stickshift = normalizeStickshift(raw.stickshift, mode, { states, barOwnAttribute, layout: rawLayout });
  const plainLayout = resolveHandleNone(rawLayout, { stickshift: stickshift != null });
  const barGradient = normalizeBarGradient(raw.bar?.gradient, { mode, barEntity, stickshift: stickshift != null });
  const barSegments = withGradientSegments(normalizeBarSegments(raw.bar?.segments, stickshift != null), barGradient);
  const barOrigin = normalizeBarOrigin(raw.bar?.origin, { mode, barEntity, stickshift: stickshift != null });
  const thresholds = normalizeThresholds(raw.thresholds, { mode, barEntity, stickshift: stickshift != null });
  const barChargingEntity = normalizeChargingEntity(raw.bar?.charging_entity, { mode, barEntity, stickshift: stickshift != null });
  const cardLayout = coverSegmentLayout(stickshift ? stickshiftLayout(plainLayout) : plainLayout, {
    barSegments, domain, raw, mode, barEntity, barAttribute,
  });
  const layout = double ? doubleLayout(cardLayout, double) : cardLayout;
  const clock = mode === MODE.CLOCK ? normalizeClock(raw, layout) : { ...CLOCK_DEFAULTS, face: { ...CLOCK_FACE_DEFAULTS } };
  const counter = mode === MODE.COUNTER ? normalizeCounter(raw) : { ...COUNTER_DEFAULTS };
  const range = normalizeRange(settable ? limitSettableRange(source) : source, presetDefaults);

  const barScale = normalizeBarScale(raw.bar?.scale, { mode, barEntity, stickshift: stickshift != null, origin: barOrigin, range, double });
  const scale = normalizeScale(raw.scale, mode, { clock, counter, range, domain, states, barEntity, barAttribute, barScale, ...layout });
  const handleTextPosition = double ? layout.handle_text_position : resolveHandleTextPosition(layout, clock);
  if (!double && handleTextPosition === DEFAULT_HANDLE_TEXT_POSITION && layout.handle_text_side !== DEFAULT_HANDLE_TEXT_SIDE) {
    warn(`${valueText.sideKey} only works with value_text.position "outside" or "outside-fixed" and was ignored`);
  }
  // `shape` and `control` are reserved (RESERVED_KEYS) and intentionally ignored.
  return {
    type: typeof raw.type === "string" ? raw.type : "custom:slabton-card",
    entity,
    mode,
    name: str(raw.name),
    icon: str(raw.icon) ?? presetDefaults.icon ?? null,
    bar_entity: barEntity,
    bar_attribute: barAttribute,
    bar_segments: barSegments,
    bar_origin: barOrigin,
    // How a value maps onto the bar: `linear` or `log` (decades evenly spaced).
    bar_scale: barScale,
    // Color of the bar by value range, sorted `{ from, color }` (null = none).
    thresholds,
    // Color points the fill runs through, sorted `{ value, color }` (null = none); the color hangs on the value over the range of the bar.
    bar_gradient: barGradient,
    // Entity whose state runs the charge / discharge flow on the fill (null = no flow).
    bar_charging_entity: barChargingEntity,
    // The bar measures an attribute of the main entity itself (no separate `bar.entity`).
    bar_own_attribute: barOwnAttribute,
    // Name of the settable attribute the bar shows and sets (light `brightness`, player `volume_level`), else null.
    settable_attribute: settable ? barAttribute : null,
    // The text in the bar (`value_text.template` / `align` / `valign`; `bar_text` and `bar_text_*` still work).
    bar_text: valueText.template,
    bar_text_align: valueText.barAlign,
    bar_text_valign: valueText.barValign,
    counter,
    timer: mode === MODE.TIMER ? normalizeTimer(raw, domain) : { ...TIMER_DEFAULTS },
    clock,
    ...layout,
    handle_text_position: handleTextPosition,
    // Own tap, double tap and hold action of the value text outside the bar (null = none set, the text is a plain label).
    handle_text_actions: normalizeHandleTextActions(valueText.actions, handleTextPosition),
    scale,
    target: normalizeTarget(raw.target, mode, { scale, orientation: layout.orientation }),
    ...withDoubleGradientLook(withGradientLook(normalizeLook(raw), { gradient: barGradient, thresholds }), double),
    ...normalizeTriggers(raw),
    states,
    hold_reverse: raw.hold_reverse === true,
    allow_unavailable_actions: normalizeAllowUnavailable(raw.allow_unavailable_actions, mode),
    drag: raw.drag !== false && layout.handle_shape !== HANDLE_NONE && isDragCapable(mode, domain, settable),
    // `double:` (two bars on one bar, display only), null without it.
    double: withDoubleScale(double, barScale),
    ...normalizeLock(raw),
    preset,
    ...range,
    switches: normalizeSwitches(raw.switches),
    handle_zones: normalizeHandleZones(raw.handle_zones),
    stickshift,
    text: normalizeTextStyle(raw.text),
  };
}
