// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Mode `traverse` (traverseshift): a cross of four bar pieces with a handle in the middle. A slide or a tap towards a piece
 * runs the action of that direction, then the handle falls back to the middle. Needs no entity.
 * `normalizeTraverse` reads the options; the helpers it takes from `config.js` come in as `deps` (config.js imports this file).
 */

import { DEFAULT_HANDLE_EFFECT, HANDLE_EFFECTS, MODE, OVAL_RATIO, TRAVERSE_DIRECTIONS, TRAVERSE_ICONS } from "./constants.js";
import { isPlainObject, pickEnum, str, toNumber, warn } from "./util.js";

/** Handle shapes a cross can take: the shape of the pieces follows it (a pill for round and oval, a block for square). */
export const TRAVERSE_SHAPES = Object.freeze(["round", "square", "oval"]);
/** Defaults of the cross: a stout handle on slim, short arms. */
export const TRAVERSE_DEFAULTS = Object.freeze({ handle_size: 60, thickness: 30, arm_length: 20 });
/** Limits of `arm_length` in px. */
export const MIN_ARM_LENGTH = 8;
export const MAX_ARM_LENGTH = 120;
/** What the arms show of their direction (`traverseshift.arms`), and what the handle shows while it moves (`traverseshift.knob`): an icon or a text, never both. */
export const ARM_CONTENTS = Object.freeze(["none", "icon", "text"]);
export const KNOB_CONTENTS = Object.freeze(["icon", "text"]);
const DEFAULT_ARMS = "none";
const DEFAULT_KNOB = "icon";
/** Keys of the `traverseshift:` block that are no direction. */
const BLOCK_OPTIONS = ["arms", "knob"];
const DEFAULT_SHAPE = "round";
/** Keys of one direction block. */
const DIRECTION_KEYS = ["tap_action", "hold_action", "icon", "text", "name"];
/** Actions that make no sense on a cross (they step through states of an entity the cross does not show). */
const CYCLE_ACTIONS = ["cycle", "cycle-back"];
const ENTITY_ACTIONS = ["toggle", "more-info"];
const HEADER_KEYS = ["header_position", "header_icon_position", "header_align"];

/** One direction: its actions, icon (default chevron) and name (aria label). A missing `tap_action` leaves the piece without action. */
function normalizeDirection(raw, direction, deps) {
  if (raw == null) return { tap_action: undefined, hold_action: undefined, icon: TRAVERSE_ICONS[direction], text: null, name: null };
  if (!isPlainObject(raw)) throw new Error(`slabton-card: traverseshift.${direction} must be a map`);
  for (const key of Object.keys(raw)) {
    if (!DIRECTION_KEYS.includes(key)) warn(`traverseshift.${direction}.${key} is not a known option and was ignored`);
  }
  const action = (key) => {
    const value = deps.normalizeAction(raw[key], `traverseshift.${direction}.${key}`);
    if (value && CYCLE_ACTIONS.includes(value.action)) {
      warn(`traverseshift.${direction}.${key} "${value.action}" has no meaning on a traverseshift and was ignored`);
      return undefined;
    }
    // These two act on an entity: without one on the action or on the card there is nothing to act on.
    if (value && ENTITY_ACTIONS.includes(value.action) && !value.entity && !deps.cardEntity) {
      warn(`traverseshift.${direction}.${key} "${value.action}" needs an entity (on the action or on the card) and was ignored`);
      return undefined;
    }
    return value;
  };
  return { tap_action: action("tap_action"), hold_action: action("hold_action"), icon: str(raw.icon) ?? TRAVERSE_ICONS[direction], text: str(raw.text), name: str(raw.name) };
}

/** `traverseshift:` block to `{ up, right, down, left }`. */
function normalizeDirections(raw, deps) {
  if (raw != null && !isPlainObject(raw)) throw new Error("slabton-card: traverseshift must be a map");
  const block = raw ?? {};
  for (const key of Object.keys(block)) {
    if (!TRAVERSE_DIRECTIONS.includes(key) && !BLOCK_OPTIONS.includes(key)) warn(`traverseshift.${key} is not a known direction and was ignored`);
  }
  return Object.fromEntries(TRAVERSE_DIRECTIONS.map((direction) => [direction, normalizeDirection(block[direction], direction, deps)]));
}

/** Handle shape of the cross: `none` has no cross form; it warns and takes the default. */
function normalizeShape(value) {
  if (value == null || value === "") return DEFAULT_SHAPE;
  if (value === "none") {
    warn(`handle_shape "${value}" is not possible on a traverseshift and was ignored`);
    return DEFAULT_SHAPE;
  }
  return pickEnum(value, TRAVERSE_SHAPES, DEFAULT_SHAPE, "handle_shape");
}

/** Options of other modes that a traverseshift does not read: said once, then dropped. */
const UNUSED_KEYS = ["orientation", "direction", "length", "scale", "target", "thresholds", "stickshift", "states", "switches", "handle_zones", "double", "bar",
  "min", "max", "unit", "handle_content", "border_width", "border_radius", "animation", "bar_state_color", "bar_track_from_fill", "bar_fill_rounded"];

/** `allow_unavailable_actions`: only a boolean counts; anything else warns and gives false. */
function allowUnavailable(value) {
  if (value != null && typeof value !== "boolean") warn("allow_unavailable_actions must be true or false and was ignored");
  return value === true;
}

/**
 * Config of a traverseshift card.
 * @param {object} raw - the card config (`mode: traverse`)
 * @param {object} deps - `checkEntity`, `normalizeAction`, `normalizeLook`, `sizeOption`, `headerOptions`, `sizes` (`DEFAULTS`, limits)
 */
export function normalizeTraverse(raw, deps) {
  for (const key of UNUSED_KEYS) {
    if (raw[key] != null && raw[key] !== false) warn(`${key} has no effect in mode "${MODE.TRAVERSE}" and was ignored`);
  }
  const size = (key, fallback, min, max) => {
    const { [key]: value } = deps.sizeOption(key, raw[key], { fallback, min, max });
    return value;
  };
  const header = Object.fromEntries(HEADER_KEYS.map((key) => [key, deps.headerOptions[key](raw[key])]));
  const handleSize = size("handle_size", deps.sizes.handle_size, deps.sizes.min_handle_size, deps.sizes.max_handle_size);
  // The pieces are never thicker than the handle: a thicker one would stick out of it at the middle.
  const wanted = size("thickness", deps.sizes.thickness, deps.sizes.min_thickness, deps.sizes.max_thickness);
  const thickness = Math.min(wanted, handleSize);
  if (thickness < wanted) warn(`thickness ${wanted} is larger than handle_size ${handleSize} and was reduced to ${thickness}`);
  return {
    type: typeof raw.type === "string" ? raw.type : "custom:slabton-card",
    entity: raw.entity == null || raw.entity === "" ? null : deps.checkEntity(raw.entity, "entity"),
    mode: MODE.TRAVERSE,
    name: str(raw.name),
    icon: str(raw.icon),
    ...header,
    handle_size: handleSize,
    // Length of one arm beyond the handle, in px: its own option, whatever the size of the handle.
    arm_length: toNumber(raw.arm_length, TRAVERSE_DEFAULTS.arm_length, MIN_ARM_LENGTH, MAX_ARM_LENGTH),
    thickness,
    handle_shape: normalizeShape(raw.handle_shape),
    handle_effect: pickEnum(raw.handle_effect, HANDLE_EFFECTS, DEFAULT_HANDLE_EFFECT, "handle_effect"),
    allow_unavailable_actions: allowUnavailable(raw.allow_unavailable_actions),
    ...deps.normalizeLook(raw),
    // Short text on the handle at rest; it takes the place of the icon of the card.
    handle_text: str(raw.handle_text),
    traverse_arms: pickEnum(raw.traverseshift?.arms, ARM_CONTENTS, DEFAULT_ARMS, "traverseshift.arms"),
    traverse_knob: pickEnum(raw.traverseshift?.knob, KNOB_CONTENTS, DEFAULT_KNOB, "traverseshift.knob"),
    traverse: normalizeDirections(raw.traverseshift, { ...deps, cardEntity: raw.entity }),
  };
}

/** Length of one piece beyond the handle, in px. */
export const pieceLength = (config) => config.arm_length;

/** Width of the handle in px: an oval one is wider than high. */
export const knobWidth = (config) => (config.handle_shape === "oval" ? Math.round(config.handle_size * OVAL_RATIO) : config.handle_size);

/** Height of the cross in px: the handle plus a piece on each side. */
export function crossSize(config) {
  return config.handle_size + 2 * pieceLength(config);
}

/** Width of the cross in px: the handle (wider when oval) plus a piece on each side. */
export function crossWidth(config) {
  return knobWidth(config) + 2 * pieceLength(config);
}
