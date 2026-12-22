// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Mode `state`: multi-state switch. Click cycles through the state list;
 * dragging snaps to the nearest state. Works with select/input_select
 * (options), climate (hvac_modes) and on/off domains. A stickshift on a
 * media_player without `states` shows media keys (see `MEDIA_KEYS`): the keys
 * the player supports; previous / next track are action points, not states.
 */

/**
 * View model every mode returns from `view()`; consumed by `render.js`.
 * @typedef {object} ModeView
 * @property {number} pos - logical handle position 0..1 (where the handle is drawn)
 * @property {number} fillPos - logical bar fill 0..1 (how far the bar is filled)
 * @property {string|null} icon - handle icon
 * @property {string} text - handle text and aria value text
 * @property {string} positionText - 1-based position or percent shown for `handle_content: position`
 * @property {string|null} color - CSS color that overrides the fill color, or null
 * @property {boolean} unavailable - entity missing or unavailable
 * @property {number} ariaNow - aria-valuenow, 0..100
 * @property {string} ariaText - aria-valuetext
 * @property {boolean} [locked] - lock mode only
 */

import {
  ACTION, ATTRIBUTE_STATE_DOMAINS, HANDLE_FLEX, MEDIA_KEYS, MEDIA_PLAYER_DOMAIN, MODE, OFF_VALUES, TOGGLE_DOMAINS, playerFeatures,
} from "../constants.js";
import { DEFAULT_LANGUAGE, t } from "../i18n.js";
import { isUnavailable, resolveHandlePosition } from "../util.js";

export const id = MODE.STATE;

function domainOf(config) {
  return config.entity.split(".")[0];
}

/** A state entry with only a value. */
function plainState(value) {
  return { value, label: null, icon: null, text: null, color: null };
}

/**
 * Media keys (see `MEDIA_KEYS`): a stickshift on a media player without configured states. The points are the
 * keys the player supports; the state mode of a player without stickshift stays off / on.
 */
export function usesMediaKeys(config) {
  return Boolean(config.stickshift) && config.states.length === 0 && domainOf(config) === MEDIA_PLAYER_DOMAIN;
}

/**
 * The point entries of the media keys `stateObj` supports, in the order of `MEDIA_KEYS`. A player with only action
 * keys (rev / ff) gets none: the handle would have no state point to rest on.
 */
function mediaKeyStates(stateObj) {
  const features = playerFeatures(stateObj);
  const keys = MEDIA_KEYS.filter((key) => (features & key.feature) !== 0);
  if (keys.every((key) => key.momentary)) return [];
  return keys.map((key) => ({
    ...plainState(key.value), icon: key.icon, labelKey: key.labelKey, momentary: key.momentary,
  }));
}

/** An action point (previous / next track): it only runs its action and is never the active state. */
export const isMomentary = (entry) => entry?.momentary === true;

/** The points that are states (all but the action points): what the handle can rest on, cycle and drag go through. */
const stateEntries = (states) => states.filter((entry) => !isMomentary(entry));

/** Value of the media key that the player state makes active, or null (unknown state). */
function mediaKeyFor(playerState) {
  return MEDIA_KEYS.find((key) => key.playerStates.includes(playerState))?.value ?? null;
}

/**
 * Value of the active state: the pending value, else the state of the entity. A media-key stickshift maps the player
 * state to the key that stands for it (null when no key does).
 */
export function currentValue(config, stateObj, pending) {
  if (pending != null) return pending;
  return usesMediaKeys(config) ? mediaKeyFor(stateObj?.state) : stateObj?.state;
}

/** Configured states, else derived from the entity. */
export function resolveStates(config, stateObj) {
  if (config.states.length) return config.states;
  if (usesMediaKeys(config)) return mediaKeyStates(stateObj);
  const attrs = stateObj?.attributes ?? {};
  const derived = domainOf(config) === "climate" ? attrs.hvac_modes : attrs.options;
  if (Array.isArray(derived) && derived.length) return derived.map((value) => plainState(String(value)));
  // select / climate without their list (e.g. unavailable): off/on would be a wrong option, so no states.
  if (ATTRIBUTE_STATE_DOMAINS.includes(domainOf(config))) return [];
  return ["off", "on"].map(plainState);
}

/** perform-action that sets the entity to `value`. */
export function selectAction(config, value) {
  const domain = domainOf(config);
  const target = { entity_id: config.entity };
  const mediaKey = usesMediaKeys(config) ? MEDIA_KEYS.find((key) => key.value === value) : null;
  if (mediaKey) {
    return { action: ACTION.PERFORM, perform_action: `${MEDIA_PLAYER_DOMAIN}.${mediaKey.service}`, target };
  }
  if (domain === "select" || domain === "input_select") {
    return { action: ACTION.PERFORM, perform_action: `${domain}.select_option`, target, data: { option: value } };
  }
  if (domain === "climate") {
    return { action: ACTION.PERFORM, perform_action: "climate.set_hvac_mode", target, data: { hvac_mode: value } };
  }
  const service = OFF_VALUES.includes(value) ? "turn_off" : "turn_on";
  const serviceDomain = TOGGLE_DOMAINS.includes(domain) ? domain : "homeassistant";
  return { action: ACTION.PERFORM, perform_action: `${serviceDomain}.${service}`, target };
}

/** Name of a point: its label, a media key's translated name, else null. */
function entryLabel(entry, lang) {
  if (entry?.labelKey) return t(lang ?? DEFAULT_LANGUAGE, entry.labelKey);
  return entry?.label ?? null;
}

export function view(config, stateObj, pending, ctx) {
  const states = resolveStates(config, stateObj);
  const unavailable = isUnavailable(stateObj);
  const current = currentValue(config, stateObj, pending);
  const index = states.findIndex((s) => s.value === current);
  const known = index >= 0;
  // A state that is none of the points rests on the first state point, never on an action point (rev).
  const restIndex = known ? index : Math.max(0, states.findIndex((s) => !isMomentary(s)));
  const valuePos = states.length > 1 ? restIndex / (states.length - 1) : 0;
  const isOn = known && !OFF_VALUES.includes(current);
  const entry = known ? states[index] : null;
  const label = entryLabel(entry, ctx?.lang);
  return {
    pos: resolveHandlePosition(config, valuePos, isOn),
    fillPos: valuePos,
    icon: entry?.icon ?? config.icon ?? stateObj?.attributes?.icon ?? null,
    text: entry?.text ?? label ?? current ?? "",
    positionText: known ? String(index + 1) : "–",
    color: entry?.color ?? null,
    unavailable,
    ariaNow: Math.round(valuePos * 100),
    ariaText: label ?? current ?? "",
  };
}

export function defaultActions(config) {
  return {
    // Media keys: a tap on the active key must not send a service call (it would cycle to the next key); the user can set one.
    tap_action: { action: usesMediaKeys(config) ? ACTION.NONE : ACTION.CYCLE },
    double_tap_action: { action: ACTION.NONE },
    // Hold opens more-info, unless `hold_reverse` gives it the job of stepping back.
    hold_action: { action: config.hold_reverse ? ACTION.CYCLE_BACK : ACTION.MORE_INFO },
  };
}

/** Next/previous state as { action, value }, or null with fewer than two states (action points do not count). */
export function cycleAction(config, stateObj, step, pending) {
  const states = stateEntries(resolveStates(config, stateObj));
  if (states.length < 2) return null;
  const active = currentValue(config, stateObj, pending);
  const current = states.findIndex((s) => s.value === active);
  let next;
  if (current < 0) next = step > 0 ? 0 : states.length - 1;
  else next = (current + step + states.length) % states.length;
  const value = states[next].value;
  return { action: selectAction(config, value), value };
}

export function isDraggable(config, stateObj) {
  // The handle shows the measured attribute of its own entity: a drag would pick a state at another position.
  if (config.bar_own_attribute) return false;
  return config.drag && config.handle_position === HANDLE_FLEX && stateEntries(resolveStates(config, stateObj)).length > 1;
}

/**
 * Drag release: snap to the point under the handle; null when it is already active. Released on an action point
 * (previous / next track) it runs that point's service like a tap: no pending value (the handle falls back to the
 * state), `point` names the index so the card can flash it.
 */
export function onRelease({ frac, config, stateObj, pending }) {
  const states = resolveStates(config, stateObj);
  if (stateEntries(states).length < 2) return null;
  const index = Math.round(frac * (states.length - 1));
  if (isMomentary(states[index])) return { action: selectAction(config, states[index].value), point: index };
  const value = states[index].value;
  if (value === currentValue(config, stateObj, pending)) return null;
  return { action: selectAction(config, value), pending: value };
}
