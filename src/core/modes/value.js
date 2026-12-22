// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Mode `value`: shows a number on a bar between `min` and `max`; presets
 * (thermometer, energy, soc) only provide defaults for range, unit and icon
 * (see config.js). `input_number` and `number` entities can also be set: the
 * handle is dragged (or moved with the arrow keys) and `set_value` is called
 * on release. Range priority: explicit `bar.min/max` or flat `min/max`, then
 * the entity attributes `min` / `max` (settable domains; with `bar.attribute` any domain, plus
 * `min_temp` / `max_temp`), then preset / 0..100.
 * Step: `step` option, then the attribute `step`, else stepless.
 * A `cover` entity shows and sets its position (`current_position`, `cover.set_cover_position`), see "covers" below.
 * A light (`brightness`) or media player (`volume_level`) with `bar.attribute` shows and sets that attribute as a
 * percent, see "settable attributes" below.
 */

import {
  ACTION, COVER_DEFAULT_ICON, COVER_DOMAIN, COVER_FEATURE, COVER_ICONS, COVER_POSITION_ATTRIBUTE, COVER_STATE,
  HANDLE_FLEX, MAX_SNAP_DECIMALS, MIN_STEP, MODE, NOTICE, STATE_OFF, VALUE_SETTABLE_DOMAINS, infoActions, settableAttribute,
} from "../constants.js";
import {
  clamp, formatValue, fractionToValue, isLogScale, isUnavailable, parseNumericState, resolveHandlePosition, stripUnitMarks, valueToFraction,
} from "../util.js";

export const id = MODE.VALUE;

/**
 * How long an own cover command may go unanswered before the handle returns to the reported position. A cover
 * (Shelly, Z-Wave) reports `opening` / `closing` late, far later than the 3 s of a number entity.
 */
export const COVER_PENDING_TIMEOUT_MS = 10000;
/** Same wait for a settable attribute: Zigbee lights and media players report a new value late. */
export const SLOW_PENDING_TIMEOUT_MS = COVER_PENDING_TIMEOUT_MS;

/** Tolerance when counting steps (float noise of `(value - min) / step`). */
const STEP_EPSILON = 1e-9;
/** Share of the range one arrow key press moves without a step. */
const KEY_STEP_SHARE = 0.01;

const finite = (value) => (value != null && value !== "" && Number.isFinite(Number(value)) ? Number(value) : null);

const domainOf = (config, stateObj) => String(stateObj?.entity_id ?? config.entity ?? "").split(".")[0];

/** Number of decimal places of `n` (0.25 -> 2). */
function decimalPlaces(n) {
  const text = String(n);
  if (text.includes("e-")) return Number(text.split("e-")[1]) + (text.split("e-")[0].split(".")[1]?.length ?? 0);
  return text.split(".")[1]?.length ?? 0;
}

/**
 * Effective { min, max } of the entity (attributes only for settable domains). A bar that measures an
 * `attribute` takes `min_temp` / `max_temp` (climate) or `min` / `max` from any domain.
 */
export function range(config, stateObj, attribute) {
  if (!attribute && !VALUE_SETTABLE_DOMAINS.includes(domainOf(config, stateObj))) return { min: config.min, max: config.max };
  const attrs = stateObj?.attributes ?? {};
  const fromEntity = (bound, tempKey) => (attribute ? finite(attrs[tempKey]) : null) ?? finite(attrs[bound]);
  const min = (config.range_set.min ? config.min : null) ?? fromEntity("min", "min_temp") ?? config.min;
  const max = (config.range_set.max ? config.max : null) ?? fromEntity("max", "max_temp") ?? config.max;
  return { min, max };
}

/** Number of an entity attribute (a number or a plain decimal text), NaN when it is neither or missing. */
function parseAttribute(stateObj, attribute) {
  const raw = stateObj?.attributes?.[attribute];
  if (typeof raw === "number") return raw;
  if (typeof raw !== "string" || raw.trim() === "") return NaN;
  return Number(raw);
}

/** Step size: `step` option, else the attribute `step`, else null (stepless). */
export function resolveStep(config, stateObj) {
  if (config.step != null) return config.step;
  const step = finite(stateObj?.attributes?.step);
  return step != null && step >= MIN_STEP ? step : null;
}

// --- covers --------------------------------------------------------------------------------------------------
// A `cover` entity (without a separate `bar.entity`) is measured by its attribute `current_position` (0 closed ..
// 100 open) and set with `cover.set_cover_position`. A cover without a position runs as a plain open / closed
// switch: no drag, the handle sits at the end that matches the state (halfway while it moves).

/** The card's own entity is a cover (a `bar.entity` hands the measuring to the generic rules). */
const isCoverCard = (config) => Boolean(config?.entity) && !config.bar_entity && domainOf(config) === COVER_DOMAIN;

/** `supported_features` of the entity as a bit mask, or null when it has none. */
const featuresOf = (stateObj) => finite(stateObj?.attributes?.supported_features);

/** The entity supports the feature `bit` (false without `supported_features`). */
const supports = (stateObj, bit) => ((featuresOf(stateObj) ?? 0) & bit) !== 0;

const coverPosition = (stateObj) => parseAttribute(stateObj, COVER_POSITION_ATTRIBUTE);

/**
 * The cover reports a position; otherwise the state fallback applies. A cover that only claims the set-position
 * feature but reports no `current_position` (yet) must not leave the card dead: it gets the state view and its taps.
 */
const hasPosition = (stateObj) => Number.isFinite(coverPosition(stateObj));

const isMoving = (stateObj) => stateObj?.state === COVER_STATE.OPENING || stateObj?.state === COVER_STATE.CLOSING;

/**
 * `{ color, textColor }` that holds at `value`, or null: no thresholds, no readable value, or a value below the first `from`.
 * Each field carries on from the last entry at or below `value` that sets it, so an entry with only `text_color` keeps the bar
 * color of the step before (and the other way round). `thresholds` is sorted by `from` (config.js).
 */
export function thresholdEntry(thresholds, value) {
  if (!thresholds?.length || !Number.isFinite(value)) return null;
  let hit = null;
  for (const entry of thresholds) {
    if ((entry.from ?? -Infinity) > value) break;
    hit = { color: entry.color ?? hit?.color ?? null, textColor: entry.textColor ?? hit?.textColor ?? null };
  }
  return hit;
}

/** Bar color that holds at `value` (see `thresholdEntry`), or null. */
export function thresholdColor(thresholds, value) {
  return thresholdEntry(thresholds, value)?.color ?? null;
}

/**
 * View shared by all value-mode shapes: handle and fill at `frac`, aria values from `frac` and `text` (the aria text without
 * unit marks). `value` (the number shown, when there is one) picks the threshold color.
 */
function buildView(config, { frac, text, unavailable, icon, notice = null, value = null }) {
  const hit = unavailable ? null : thresholdEntry(config?.thresholds, value);
  return {
    pos: resolveHandlePosition(config, frac, frac > 0),
    fillPos: frac,
    icon,
    text,
    positionText: String(Math.round(frac * 100)),
    color: hit?.color ?? null,
    textColor: hit?.textColor ?? null,
    unavailable,
    ariaNow: Math.round(frac * 100),
    ariaText: stripUnitMarks(text),
    notice,
  };
}

/** Value under the dragged handle, undefined when nothing is being dragged. */
function liveValue(config, stateObj, ctx) {
  return isDraggable(config, stateObj) && ctx?.dragPos != null ? valueAt(config, stateObj, ctx.dragPos) : undefined;
}

/** Fraction of the bar per state of a cover without position (0..1). */
const COVER_STATE_FRACTION = Object.freeze({
  [COVER_STATE.CLOSED]: 0, [COVER_STATE.OPEN]: 1, [COVER_STATE.OPENING]: 0.5, [COVER_STATE.CLOSING]: 0.5,
});

/** Icon of a cover: the config, then the entity, then one per state. */
const coverIcon = (config, stateObj) => config.icon ?? stateObj?.attributes?.icon ?? COVER_ICONS[stateObj?.state] ?? COVER_DEFAULT_ICON;

/** Cover without position: state text, bar at the end that matches the state. */
function coverStateView(config, stateObj, pending) {
  const state = pending ?? stateObj?.state;
  const frac = COVER_STATE_FRACTION[state] ?? 0;
  const unavailable = isUnavailable(stateObj);
  const text = unavailable || state == null ? "–" : String(state);
  return { ...buildView(config, { frac, text, unavailable, icon: coverIcon(config, stateObj) }), moving: isMoving(stateObj) };
}

/** Position of a cover as the value mode shows it. `moving` lets the card show the travel. */
function coverPositionView(config, stateObj, pending, ctx) {
  const live = liveValue(config, stateObj, ctx);
  const { valid, frac, text, rangeOk, value } = measureValue(config, stateObj, live ?? pending ?? coverPosition(stateObj));
  const notice = rangeOk ? null : NOTICE.INVALID_VALUE_RANGE;
  return { ...buildView(config, { frac, text, unavailable: !valid, icon: coverIcon(config, stateObj), notice, value }), moving: isMoving(stateObj) };
}

/** The cover can be set from the card: position support, drag on, available, valid range. */
function isCoverDraggable(config, stateObj) {
  if (!config.drag || config.handle_position !== HANDLE_FLEX) return false;
  if (isUnavailable(stateObj) || !hasPosition(stateObj) || !supports(stateObj, COVER_FEATURE.SET_POSITION)) return false;
  const { min, max } = range(config, stateObj);
  return max > min;
}

/** perform-action on the cover entity. */
const coverService = (config, service) => ({
  action: ACTION.PERFORM, perform_action: `${COVER_DOMAIN}.${service}`, target: { entity_id: config.entity },
});

/**
 * Tap and hold of a cover: tap opens / closes (`cover.toggle`, or the one direction the entity supports), hold
 * stops the travel. Without the matching `supported_features` bit the service would be refused: the tap then opens
 * more-info, the hold does nothing.
 */
function coverActions(config, stateObj) {
  const open = supports(stateObj, COVER_FEATURE.OPEN);
  const close = supports(stateObj, COVER_FEATURE.CLOSE);
  let tap = { action: ACTION.MORE_INFO };
  if (open && close) tap = coverService(config, "toggle");
  else if (open) tap = coverService(config, "open_cover");
  else if (close) tap = coverService(config, "close_cover");
  return {
    tap_action: tap,
    double_tap_action: { action: ACTION.NONE },
    hold_action: supports(stateObj, COVER_FEATURE.STOP) ? coverService(config, "stop_cover") : { action: ACTION.NONE },
  };
}

// --- settable attributes -------------------------------------------------------------------------------------
// A light or media player with `bar.attribute` (config.settable_attribute) shows the attribute as a percent and sets it
// with the service of its table entry (see SETTABLE_ATTRIBUTES). An entity that is off without the attribute is 0 %.

/** The table entry of the card's settable attribute, or null. */
const settableOf = (config) => (
  config?.settable_attribute ? settableAttribute(domainOf(config), config.settable_attribute) : null
);

/** Percent the entity reports: NaN when it has none (unusable), 0 while it is off. */
function settablePercent(settable, stateObj) {
  const raw = parseAttribute(stateObj, settable.attribute);
  if (Number.isFinite(raw)) return settable.toPercent(raw);
  return stateObj?.state === STATE_OFF ? 0 : NaN;
}

/**
 * The settable attribute can be set from the card: drag on, feature present, available, a readable value (a player
 * that is idle without `volume_level` shows "–" and must not be dragged), not off unless allowed.
 */
function isSettableDraggable(config, stateObj, settable) {
  if (!config.drag || config.handle_position !== HANDLE_FLEX) return false;
  if (isUnavailable(stateObj) || !settable.supported(stateObj)) return false;
  if (!Number.isFinite(settablePercent(settable, stateObj))) return false;
  if (stateObj?.state === STATE_OFF && !settable.dragWhenOff) return false;
  const { min, max } = range(config, stateObj);
  return max > min;
}

/**
 * View of a settable attribute: percent bar, the handle follows a drag or the optimistic value. An available entity
 * that reports no value (a light with only the `onoff` color mode, a player without volume) shows "–" but keeps the
 * card usable: its tap still switches the entity.
 */
function settableView(config, stateObj, pending, ctx, settable) {
  const live = liveValue(config, stateObj, ctx);
  const value = live ?? pending ?? settablePercent(settable, stateObj);
  const icon = config.icon ?? stateObj?.attributes?.icon ?? settable.icon;
  if (!Number.isFinite(value) && !isUnavailable(stateObj)) {
    return buildView(config, { frac: 0, text: "–", unavailable: false, icon });
  }
  const { valid, frac, text, rangeOk } = measureValue(config, stateObj, value);
  return buildView(config, { frac, text, unavailable: !valid, icon, notice: rangeOk ? null : NOTICE.INVALID_VALUE_RANGE, value });
}

/**
 * Tap runs the service the entity supports (`toggle`, or play / pause for a player without power control), else it
 * opens more-info; hold opens more-info.
 */
function settableActions(config, stateObj, settable) {
  const service = settable.tapService(stateObj);
  return {
    tap_action: service
      ? { action: ACTION.PERFORM, perform_action: `${domainOf(config)}.${service}`, target: { entity_id: config.entity } }
      : { action: ACTION.MORE_INFO },
    double_tap_action: { action: ACTION.NONE },
    hold_action: { action: ACTION.MORE_INFO },
  };
}

/** Start timeout of a pending value in ms; undefined keeps the card default. */
export const pendingTimeoutMs = (config) => {
  if (isCoverCard(config)) return COVER_PENDING_TIMEOUT_MS;
  return settableOf(config) ? SLOW_PENDING_TIMEOUT_MS : undefined;
};

/**
 * Wait of a pending value that `keepsPending` kept: null keeps the running timer (a settable attribute: the start
 * timeout is the limit, however many other updates arrive), undefined takes the card default (a cover's travel).
 */
export const keptPendingTimeoutMs = (config) => (settableOf(config) ? null : undefined);

/**
 * The entity has reached the held percent `pending`: it reports exactly that, or a value within the `pendingTolerance`
 * of the entry that lies at or beyond it, seen from the one before the input (`origin`). A value between `origin` and
 * `pending` is an intermediate step of the move (a quick second arrow key press, a transition) and keeps the pending
 * value; so does the old value itself, which would pass for "near enough" at a one percent step otherwise.
 */
function reachedPending(settable, stateObj, pending, origin) {
  const percent = settablePercent(settable, stateObj);
  if (percent === pending) return true;
  if (!Number.isFinite(percent) || Math.abs(percent - pending) > (settable.pendingTolerance ?? 0)) return false;
  const originPercent = settablePercent(settable, origin);
  return !((percent - pending) * (pending - originPercent) < 0);
}

/**
 * A pending value stays while the entity has not reached it, the handle would swing back otherwise:
 *  - a light or player (Zigbee, transitions) first reports the old or an intermediate value
 *  - a cover travelling towards its position (the entity reports `opening` / `closing` before the position moves,
 *    or only at the end)
 * `origin` is the state before the input (settable attributes only).
 */
export function keepsPending(config, stateObj, pending, origin) {
  const settable = settableOf(config);
  if (settable) return Number.isFinite(pending) && !reachedPending(settable, stateObj, pending, origin);
  if (!isCoverCard(config) || !isMoving(stateObj) || !Number.isFinite(pending)) return false;
  const position = coverPosition(stateObj);
  if (!Number.isFinite(position)) return true;
  return stateObj.state === COVER_STATE.OPENING ? position < pending : position > pending;
}

/**
 * Fraction (0..1), formatted text and validity of a numeric entity against its range. With `attribute`
 * the value is that attribute of the entity instead of its state.
 */
export function measure(config, stateObj, pending, attribute) {
  const value = pending ?? (attribute ? parseAttribute(stateObj, attribute) : parseNumericState(stateObj));
  return measureValue(config, stateObj, value, attribute);
}

/**
 * Position (0..1) of the `target:` value on the range of the bar, or null when there is nothing to show: the target
 * entity is missing or unavailable, its value is no number, or the range is not valid. A value outside the range
 * sits on the nearest edge. `rangeState` / `rangeAttribute` are the entity (and attribute) the bar is measured on.
 */
export function targetFraction(config, rangeState, rangeAttribute, targetState, targetAttribute) {
  if (!targetState || isUnavailable(targetState)) return null;
  const value = targetAttribute ? parseAttribute(targetState, targetAttribute) : parseNumericState(targetState);
  const { min, max } = range(config, rangeState, rangeAttribute);
  if (!Number.isFinite(value) || !(max > min)) return null;
  return valueToFraction(value, min, max, config.bar_scale);
}

/** `measure` for a value that is already read. */
function measureValue(config, stateObj, value, attribute) {
  const valid = Number.isFinite(value) && !isUnavailable(stateObj);
  const { min, max } = range(config, stateObj, attribute);
  const rangeOk = max > min;
  const frac = valid && rangeOk ? valueToFraction(value, min, max, config.bar_scale) : 0;
  const unit = config.unit ?? stateObj?.attributes?.unit_of_measurement ?? null;
  const text = valid ? formatValue(value, config.decimals, unit) : "–";
  return { valid, frac, text, value, rangeOk };
}

/** Round `raw` to the step grid (counted from `min`) or, stepless, to the decimals; kept within the range. */
function snap(config, stateObj, raw) {
  const { min, max } = range(config, stateObj);
  const step = resolveStep(config, stateObj);
  if (step == null) return Number(clamp(raw, min, max).toFixed(config.decimals));
  const lastIndex = Math.floor((max - min) / step + STEP_EPSILON);
  const index = clamp(Math.round((raw - min) / step), 0, lastIndex);
  // `toFixed` throws above 100 digits: cap the decimals (a `min` like 1e-101 would reach it).
  const decimals = Math.min(MAX_SNAP_DECIMALS, Math.max(decimalPlaces(step), decimalPlaces(min)));
  return Number((min + index * step).toFixed(decimals));
}

/** Value (rounded to step or decimals, within the range) at a logical position 0..1; `bar.scale` "log" maps the position by decades. */
export function valueAt(config, stateObj, frac) {
  const { min, max } = range(config, stateObj);
  return snap(config, stateObj, fractionToValue(frac, min, max, config.bar_scale));
}

/** The entity can be set from the card: settable domain, drag on, available, valid range, own bar. */
export function isDraggable(config, stateObj) {
  if (isCoverCard(config)) return isCoverDraggable(config, stateObj);
  const settable = settableOf(config);
  if (settable) return isSettableDraggable(config, stateObj, settable);
  if (!config || !VALUE_SETTABLE_DOMAINS.includes(domainOf(config))) return false;
  if (!config.drag || config.bar_entity || config.handle_position !== HANDLE_FLEX) return false;
  if (isUnavailable(stateObj) || !Number.isFinite(parseNumericState(stateObj))) return false;
  const { min, max } = range(config, stateObj);
  return max > min;
}

export function view(config, stateObj, pending, ctx) {
  if (isCoverCard(config)) {
    return hasPosition(stateObj) ? coverPositionView(config, stateObj, pending, ctx) : coverStateView(config, stateObj, pending);
  }
  const settable = settableOf(config);
  if (settable) return settableView(config, stateObj, pending, ctx, settable);
  const live = liveValue(config, stateObj, ctx);
  const { valid, frac, text, rangeOk, value } = measure(config, stateObj, live ?? pending);
  const icon = config.icon ?? stateObj?.attributes?.icon ?? "mdi:gauge";
  return buildView(config, { frac, text, unavailable: !valid, icon, notice: rangeOk ? null : NOTICE.INVALID_VALUE_RANGE, value });
}

/**
 * Info actions (a tap opens more-info); a cover opens / closes on tap and stops on hold; a settable attribute
 * (light, player) toggles on tap and opens more-info on hold.
 */
export function defaultActions(config, stateObj) {
  if (isCoverCard(config)) return coverActions(config, stateObj);
  const settable = settableOf(config);
  return settable ? settableActions(config, stateObj, settable) : infoActions();
}

/** perform-action that sets the entity to `value`, plus the optimistic value. */
function setValue(config, value) {
  const settable = settableOf(config);
  if (settable) {
    return {
      action: {
        action: ACTION.PERFORM,
        perform_action: `${settable.domain}.${settable.serviceFor?.(value) ?? settable.service}`,
        target: { entity_id: config.entity },
        data: settable.data(value),
      },
      pending: value,
    };
  }
  const domain = config.entity.split(".")[0];
  const cover = domain === COVER_DOMAIN;
  return {
    action: {
      action: ACTION.PERFORM,
      perform_action: cover ? `${COVER_DOMAIN}.set_cover_position` : `${domain}.set_value`,
      target: { entity_id: config.entity },
      data: cover ? { position: value } : { value },
    },
    pending: value,
  };
}

/** Value now shown: the optimistic value, else the entity state (the position of a cover, the percent of a settable attribute). */
function currentValue(config, stateObj, pending) {
  if (pending != null) return pending;
  const settable = settableOf(config);
  if (settable) return settablePercent(settable, stateObj);
  return isCoverCard(config) ? coverPosition(stateObj) : parseNumericState(stateObj);
}

/**
 * Drag release: set the value under the handle. Null when it is unchanged, when the entity is not
 * settable, or when the handle ended on the grid point it started from (a value off the grid
 * must not be rewritten by a drag that did not move it).
 */
export function onRelease({ frac, startPos, config, stateObj, pending }) {
  if (!isDraggable(config, stateObj)) return null;
  const value = valueAt(config, stateObj, frac);
  if (value === currentValue(config, stateObj, pending)) return null;
  if (startPos != null && value === valueAt(config, stateObj, startPos)) return null;
  return setValue(config, value);
}

/**
 * Next value of an arrow key on a log bar without a step: 1 % of the bar further along (the same distance on the screen at every
 * value), at least one unit of the last decimal.
 */
function logKeyValue(config, stateObj, current, direction, { min, max }) {
  const frac = valueToFraction(current, min, max, config.bar_scale);
  const next = snap(config, stateObj, fractionToValue(frac + direction * KEY_STEP_SHARE, min, max, config.bar_scale));
  if (next !== current) return next;
  return snap(config, stateObj, current + direction * 10 ** -config.decimals);
}

/** Next value of an arrow key on a linear bar: the `step`, else 1 % of the range, at least one unit of the last decimal. */
function linearKeyValue(config, stateObj, current, direction, { min, max }, step) {
  return snap(config, stateObj, current + direction * (step ?? Math.max((max - min) * KEY_STEP_SHARE, 10 ** -config.decimals)));
}

/** Arrow key: one step (stepless: 1 % of the range, on a log bar 1 % of its length, at least one unit of the last decimal) up or down. */
export function stepRelease({ direction, config, stateObj, pending }) {
  if (!isDraggable(config, stateObj)) return null;
  const bounds = range(config, stateObj);
  const { min, max } = bounds;
  const step = resolveStep(config, stateObj);
  const current = currentValue(config, stateObj, pending);
  if (!Number.isFinite(current)) return null;
  const value = step == null && isLogScale(config.bar_scale, min, max)
    ? logKeyValue(config, stateObj, current, direction, bounds)
    : linearKeyValue(config, stateObj, current, direction, bounds, step);
  if (value === current) return null;
  return setValue(config, value);
}
