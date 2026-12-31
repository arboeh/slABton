// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Mode `orbis` (orbisshift): a handle with a full ring round it, one place for each option of a `select` or `input_select` (twelve at most).
 * No bar, no cross arms, no swipe, no levels: a tap on a place picks its option, a tap on the handle the next option (after the last one the
 * first, a double tap the previous one), holding the handle runs `hold_action` (of the option, else of the card, else more-info). The active place is lit in the color of the handle; on the
 * handle a LED points at it, round a dot in the middle. The ring stands still: the first place is on top, the others follow clockwise, or
 * counter-clockwise with `orbis.direction: left`. The places share the whole circle: with N options each is 360/N degrees wide, no empty
 * places (without options one faint, closed ring); the card keeps the size of a ring of twelve. More than twelve options are cut with a note.
 * `normalizeOrbis` reads the config; the helpers of `config.js` come in as `deps` (config.js imports this file). The rest is pure.
 */

import { ACTION, CARD_CHROME_PX, DEFAULT_HANDLE_EFFECT, HANDLE_EFFECTS, MODE } from "./constants.js";
import { FULL_RING_PLACES, TEXT_ARC_HALF_DEG, fullRingForCount, fullRingGeometry } from "./ring.js";
import { RING_PLACE_MIN_PX, ringWidth } from "./rotifera.js";
import {
  ROTARY_DOMAINS, ROTARY_SHOWS, ROTARY_UNUSED_KEYS, gridOptionsForWidth, optionIcon, optionLabel, stepOption, textMap, warnUnusedKeys,
} from "./rotary.js";
import { RULE_ANIMATIONS, matchRule, normalizeRules, ruleEntities } from "./rules.js";
import { isPlainObject, pickEnum, safeCss, str, warn } from "./util.js";

/** An orbis has at most this many places, one for each of the first options of the select; more options are ignored. */
export const ORBIS_PLACES = FULL_RING_PLACES;
/** Which way the places run round the ring: `right` clockwise, `left` counter-clockwise (the words of a rotaryshift). */
export const ORBIS_DIRECTIONS = Object.freeze(["right", "left"]);
export const DEFAULT_ORBIS_DIRECTION = "right";
/** Default size of the handle in px (the limits are those of every handle). */
export const ORBIS_HANDLE_SIZE = 100;
/** How long the option the card sent stands in for the state, in ms; then the state shows again (the call failed or was refused). */
export const PENDING_MS = 3000;
/** Height of the header line in px (title or icon), for the card size. */
const HEADER_HEIGHT_PX = 36;

const HEADER_KEYS = ["header_position", "header_icon_position", "header_align"];
/** Keys of the `orbis:` block. */
const BLOCK_KEYS = ["direction", "show", "labels", "icons", "states", "ring_width", "sign_color"];
/**
 * What `orbis.states.<option>` can set: the color of the place and the handle while the option is active, its icon, an animation, rules
 * that change these three by the state of an entity, and the action of holding the handle.
 */
const STATE_KEYS = ["color", "icon", "animation", "rules", "hold_action"];
/** What a rule of an option can change. */
const RULE_EFFECT_KEYS = Object.freeze(["color", "icon", "animation"]);
/** Options of other modes an orbis does not read: said once at the card, then dropped. */
const UNUSED_KEYS = Object.freeze([
  ...ROTARY_UNUSED_KEYS, "rotaryshift", "rotiferashift", "planumshift", "labels", "icons", "show", "sign", "orientation",
  "thickness", "arm_length", "back_arm_length", "bar_length", "levels", "start_level", "remember_level", "level_arm_length", "level_wrap",
  "level_direction", "level_arm_side", "level_ring", "level_values", "double_tap_action", "value_text", "handle_position", "handle_icon", "text",
]);

/**
 * A `hold_action` of the handle. One that cannot run there says so and does nothing, so that it does not fall back to another action.
 */
function normalizeHold(raw, key, deps) {
  if (raw == null) return undefined;
  const action = deps.normalizeAction(raw, key);
  // Not supported by the card: `normalizeAction` has said so.
  if (action === undefined) return { action: ACTION.NONE };
  const useless = action.action === ACTION.CYCLE || action.action === ACTION.CYCLE_BACK || (action.action === ACTION.TOGGLE && !action.entity);
  if (!useless) return action;
  warn(`${key}.action "${action.action}" does nothing on an orbis (toggle needs an entity) and was ignored`);
  return { action: ACTION.NONE };
}

/** `orbis.states`: a map `option -> { color, icon, animation, rules, hold_action }`; whatever is not usable warns and is dropped. */
function normalizeStates(raw, deps) {
  if (raw == null) return {};
  if (!isPlainObject(raw)) {
    warn("orbis.states must be a map and was ignored");
    return {};
  }
  const entries = [];
  for (const [option, entry] of Object.entries(raw)) {
    const key = `orbis.states.${option}`;
    if (!isPlainObject(entry)) {
      warn(`${key} must be a map and was ignored`);
      continue;
    }
    for (const name of Object.keys(entry)) {
      if (!STATE_KEYS.includes(name)) warn(`${key}.${name} is not a known option and was ignored`);
    }
    const color = safeCss(entry.color, null);
    if (entry.color != null && color == null) warn(`${key}.color is not accepted as a color and was ignored`);
    entries.push([option, {
      color,
      icon: str(entry.icon),
      animation: pickEnum(entry.animation, RULE_ANIMATIONS, null, `${key}.animation`),
      rules: normalizeRules(entry.rules, `${key}.rules`, { deps, allowed: RULE_EFFECT_KEYS, entityRequired: true }),
      hold_action: normalizeHold(entry.hold_action, `${key}.hold_action`, deps),
    }]);
  }
  return Object.fromEntries(entries);
}

/** The `orbis:` block: unknown keys warn, bad values fall back (enums throw like everywhere). */
function normalizeBlock(raw, deps) {
  if (raw != null && !isPlainObject(raw)) throw new Error("slabton-card: orbis must be a map");
  const block = raw ?? {};
  for (const key of Object.keys(block)) {
    if (!BLOCK_KEYS.includes(key)) warn(`orbis.${key} is not a known option and was ignored`);
  }
  const signColor = safeCss(block.sign_color, null);
  if (block.sign_color != null && signColor == null) warn("orbis.sign_color is not accepted as a color and was ignored");
  return {
    direction: pickEnum(block.direction, ORBIS_DIRECTIONS, DEFAULT_ORBIS_DIRECTION, "orbis.direction"),
    show: pickEnum(block.show, ROTARY_SHOWS, "text", "orbis.show"),
    labels: textMap(block, "labels", "orbis"),
    icons: textMap(block, "icons", "orbis"),
    states: normalizeStates(block.states, deps),
    sign_color: signColor,
  };
}

/** The handle of an orbis is round: any other shape warns once and is dropped. */
function normalizeShape(value) {
  if (value != null && value !== "" && value !== "round") warn(`handle_shape "${value}" is not possible on an orbis (it is always round) and was ignored`);
  return "round";
}

/**
 * Config of an orbis card.
 * @param {object} raw - the card config (`mode: orbis`)
 * @param {object} deps - `checkEntity`, `normalizeAction`, `normalizeLook`, `sizeOption`, `headerOptions`, `sizes` (defaults and limits)
 */
export function normalizeOrbis(raw, deps) {
  if (raw.entity == null || raw.entity === "") throw new Error("slabton-card: entity is required");
  const entity = deps.checkEntity(raw.entity, "entity");
  if (!ROTARY_DOMAINS.includes(entity.split(".")[0])) {
    throw new Error(`slabton-card: an orbis needs a select or input_select entity, not "${entity}"`);
  }
  warnUnusedKeys(raw, UNUSED_KEYS, MODE.ORBIS);
  const header = Object.fromEntries(HEADER_KEYS.map((key) => [key, deps.headerOptions[key](raw[key])]));
  const handleSize = deps.sizeOption("handle_size", raw.handle_size, {
    fallback: ORBIS_HANDLE_SIZE, min: deps.sizes.min_handle_size, max: deps.sizes.max_handle_size,
  }).handle_size;
  return {
    type: typeof raw.type === "string" ? raw.type : "custom:slabton-card",
    entity,
    mode: MODE.ORBIS,
    name: str(raw.name),
    icon: str(raw.icon),
    ...header,
    handle_size: handleSize,
    handle_shape: normalizeShape(raw.handle_shape),
    handle_effect: pickEnum(raw.handle_effect, HANDLE_EFFECTS, DEFAULT_HANDLE_EFFECT, "handle_effect"),
    allow_unavailable_actions: raw.allow_unavailable_actions === true,
    ...deps.normalizeLook(raw),
    ring_band: ringWidth(isPlainObject(raw.orbis) ? raw.orbis : null),
    hold_action: normalizeHold(raw.hold_action, "hold_action", deps),
    orbis: normalizeBlock(raw.orbis, deps),
  };
}

const optionList = (stateObj) => {
  const options = stateObj?.attributes?.options;
  return Array.isArray(options) ? options.filter((option) => typeof option === "string" && option !== "") : [];
};

/** `attributes.options` of a select: the non-empty strings, the first `ORBIS_PLACES` of them. */
export const orbisOptions = (stateObj) => optionList(stateObj).slice(0, ORBIS_PLACES);

/** How many options of a select the ring leaves out (more than `ORBIS_PLACES`). */
export const ignoredOrbisOptions = (stateObj) => Math.max(0, optionList(stateObj).length - ORBIS_PLACES);

/** The options on the slots of the ring: always `ORBIS_PLACES` entries, `null` for a slot without an option (it is not drawn). */
export const placeOptions = (options) => Array.from({ length: ORBIS_PLACES }, (_, index) => options[index] ?? null);

/**
 * How many places the ring is drawn with: one for each option, at least one (without options the ring is one faint, closed band).
 * The twelve places of the layout (`orbisRing`) set the size of the card, not this number.
 */
export const orbisPlaceCount = (options) => Math.max(1, options.length);

/**
 * The angle of the place `slot` in degrees, clockwise from the top, on a ring of `count` places; with `direction: left` the places run
 * the other way.
 */
export const placeAngle = (slot, direction, count = ORBIS_PLACES) => (slot * (360 / count) * (direction === "left" ? -1 : 1) + 360) % 360;

/**
 * Where the LED goes next: from `from` (degrees, any number of turns) to the angle `to`. `spin` is the way of a step on the screen (1
 * clockwise, -1 against it) and is kept, however far that is; without it (a tapped place, a change from outside) the shorter way counts.
 */
export function turnTo(from, to, spin = 0) {
  const ahead = (((to - from) % 360) + 360) % 360;
  if (ahead === 0) return from;
  if (spin > 0) return from + ahead;
  if (spin < 0) return from + ahead - 360;
  return from + (ahead > 180 ? ahead - 360 : ahead);
}

/** The option after `current`; after the last one the first. Null without options. */
export const nextOption = (options, current) => stepOption(options, current, 1, true);

/** The option before `current`; before the first the last. Null without options. */
export const previousOption = (options, current) => stepOption(options, current, -1, true);

/** The ring of a card config (`handle_size`, `ring_band`), laid out for twelve places: radius, band and with them the size of the card. */
export const orbisRing = (config) => fullRingGeometry({ handle: config.handle_size }, { band: config.ring_band, placeMin: RING_PLACE_MIN_PX });

/** The ring of a card config shared by `count` places: the same radius and band, the places `360 / count` degrees wide. */
export const orbisRingFor = (config, count) => fullRingForCount(orbisRing(config), count);

/** Space in px the text of a place keeps free along the arc of its place (at both ends together). */
const TEXT_MARGIN_PX = 4;

/**
 * Room in px for the text of a place on a ring of `count` places: the length of its arc on the middle of the band (a place is `step`
 * degrees wide), but no more than the arc the text runs on (`TEXT_ARC_HALF_DEG` to both sides), less the margin.
 */
export function orbisTextWidth(config, count = ORBIS_PLACES) {
  const ring = orbisRingFor(config, count);
  return ring.radius * (Math.PI / 180) * Math.min(ring.step, 2 * TEXT_ARC_HALF_DEG) - TEXT_MARGIN_PX;
}

/** Width and height in px of the ring: the circle round the outer edge of the band. */
export const orbisDiameter = (config) => Math.ceil(2 * orbisRing(config).band.outer);

/** Own entry of `states` for `option` (an option called `constructor` is not the entry of the prototype), else null. */
const stateOf = (states, option) => (Object.hasOwn(states, option) ? states[option] : null);

/** Every entity an orbis reads, once each: the select and the entities of the rules; the card redraws when one changes. */
export const orbisEntities = (config) =>
  [...new Set([config.entity, ...ruleEntities(Object.values(config.orbis.states).flatMap((state) => state.rules))])];

/** What holding the handle runs while `option` is shown: the action of the option, else the one of the card, else more-info. */
export const orbisHoldAction = (config, option) =>
  stateOf(config.orbis.states, option)?.hold_action ?? config.hold_action ?? { action: "more-info", entity: config.entity };

/**
 * What the place of `option` shows and how it looks: its `label`, its `icon` (the one of `orbis.states`, else the one of `orbis.icons` with
 * `show: icon`), its `text` (the label when there is no icon), the `color` and the `animation` of `orbis.states` (null without).
 * With `states` (those of Home Assistant, for the active option) the first rule of the option that fits goes before them.
 */
export function optionView(config, option, states = null) {
  const { orbis } = config;
  const state = stateOf(orbis.states, option);
  const label = optionLabel(option, orbis.labels);
  const rule = states && state ? matchRule(state.rules, {}, states) : null;
  const icon = rule?.icon ?? state?.icon ?? (orbis.show === "icon" ? optionIcon(option, orbis.icons) : null);
  const color = rule?.color ?? state?.color ?? null;
  return { option, label, icon, text: icon ? "" : label, color, animation: rule?.animation ?? state?.animation ?? null };
}

const hasHeader = (config) => config.header_position !== "none" && Boolean(config.name || config.icon);

/** Masonry units for `getCardSize`: the ring, the header and the card's chrome. */
export const orbisCardSize = (config, unitPx) => Math.ceil((orbisDiameter(config) + CARD_CHROME_PX + (hasHeader(config) ? HEADER_HEIGHT_PX : 0)) / unitPx);

/** Sections grid: columns wide enough for the ring, at least the default. */
export const orbisGridOptions = (config) => gridOptionsForWidth(orbisDiameter(config));
