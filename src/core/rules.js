// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Rules (`states:`) of a ring place or a level: a list, the first rule that fits wins. A rule says when it applies (`value`: a state, or
 * `from`: a number the state reaches) and what it changes (`color`, `icon`, `animation`, `badge`). Used by the planumshift (items, level icons)
 * and the rotiferashift (levels on the ring). `normalizeRules` reads the config; `matchRule` is pure: it gets the states of Home Assistant.
 * No templates: a rule compares text or a number, nothing is evaluated.
 */

import { isPlainObject, pickEnum, safeCss, str, warn } from "./util.js";

/** What a rule can make a place do besides its color: fade in and out, or flash. */
export const RULE_ANIMATIONS = Object.freeze(["pulse", "blink"]);
/** A list of rules has this many rules at most; more are ignored. */
export const MAX_RULES = 10;

/** Options of a rule that say what it changes (the others, `entity`, `value` and `from`, say when it applies). */
export const RULE_EFFECTS = Object.freeze(["color", "icon", "animation", "badge"]);
const CONDITION_KEYS = ["entity", "attribute", "value", "from"];

/** The text a `value` compares with: a text as it is, a number as its text, a YAML boolean (`on` / `off`) as "on" / "off". */
function valueText(value) {
  if (typeof value === "string") return value.trim() === "" ? null : value;
  if (typeof value === "boolean") return value ? "on" : "off";
  return typeof value === "number" && Number.isFinite(value) ? String(value) : null;
}

/** The number a state is, or null: only a text that reads as a finite number counts ("", "unavailable" and "unknown" do not). */
function numberOf(state) {
  if (typeof state !== "string" || state.trim() === "") return null;
  const number = Number(state);
  return Number.isFinite(number) ? number : null;
}

/** One rule: the condition (`entity`, and `value` or `from`) and the effects its place allows (`allowed`). */
function normalizeRule(raw, key, { allowed, entityRequired, deps }) {
  if (!isPlainObject(raw)) throw new Error(`slabton-card: ${key} must be a map`);
  for (const option of Object.keys(raw)) {
    if (!CONDITION_KEYS.includes(option) && !allowed.includes(option)) warn(`${key}.${option} is not a known option and was ignored`);
  }
  const hasEntity = raw.entity != null && raw.entity !== "";
  if (entityRequired && !hasEntity) throw new Error(`slabton-card: ${key}.entity is required`);
  const attribute = str(raw.attribute);
  if (raw.attribute != null && raw.attribute !== "" && !attribute) throw new Error(`slabton-card: ${key}.attribute must be a text`);
  if (attribute && !hasEntity) throw new Error(`slabton-card: ${key}.attribute needs an entity`);
  const hasValue = raw.value != null;
  const hasFrom = raw.from != null;
  if (hasValue === hasFrom) throw new Error(`slabton-card: ${key} needs exactly one of value and from`);
  let value = null;
  let from = null;
  if (hasValue) {
    value = valueText(raw.value);
    if (value == null) throw new Error(`slabton-card: ${key}.value must be a text, a number or on / off`);
  } else {
    from = numberOf(typeof raw.from === "number" ? String(raw.from) : raw.from);
    if (from == null) throw new Error(`slabton-card: ${key}.from must be a number`);
  }
  const color = allowed.includes("color") ? safeCss(raw.color, null) : null;
  if (raw.color != null && allowed.includes("color") && color == null) warn(`${key}.color is not accepted as a color and was ignored`);
  let badge = false;
  if (allowed.includes("badge") && raw.badge != null) {
    if (typeof raw.badge === "boolean") badge = raw.badge;
    else warn(`${key}.badge must be true or false and was ignored`);
  }
  return {
    entity: hasEntity ? deps.checkEntity(raw.entity, `${key}.entity`) : null,
    attribute: attribute || null,
    value,
    from,
    color,
    icon: allowed.includes("icon") ? str(raw.icon) : null,
    animation: allowed.includes("animation") ? pickEnum(raw.animation, RULE_ANIMATIONS, null, `${key}.animation`) : null,
    badge,
  };
}

/**
 * `states` of a place: a list of rules (none without it).
 * @param {unknown} raw - the `states` option
 * @param {string} key - its name in messages, for example `levels[0].items[2].states`
 * @param {{ deps: object, allowed?: string[], entityRequired?: boolean }} options - `deps.checkEntity`; `allowed`: the effects this place
 *   knows (default all of `RULE_EFFECTS`); `entityRequired`: a rule must name its entity (a level icon has no entity of its own)
 */
export function normalizeRules(raw, key, { deps, allowed = RULE_EFFECTS, entityRequired = false }) {
  if (raw == null) return [];
  if (!Array.isArray(raw)) throw new Error(`slabton-card: ${key} must be a list of rules`);
  if (raw.length > MAX_RULES) warn(`${key} has ${raw.length} rules; the first ${MAX_RULES} are used`);
  return raw.slice(0, MAX_RULES).map((rule, index) => normalizeRule(rule, `${key}[${index}]`, { allowed, entityRequired, deps }));
}

/** The entities the rules read (those with an `entity` of their own), once each. */
export const ruleEntities = (rules) => [...new Set(rules.flatMap((rule) => (rule.entity ? [rule.entity] : [])))];

/** Does the state `state` (text, or undefined without one) fit the rule? A `from` needs a number that reaches it. */
function ruleHolds(rule, state) {
  if (state == null) return false;
  if (rule.from != null) {
    const number = numberOf(state);
    return number != null && number >= rule.from;
  }
  return String(state) === rule.value;
}

/** What a rule with an `entity` compares: its state, or the attribute it names (numbers and on / off as text). */
function entityValue(rule, states) {
  const stateObj = states?.[rule.entity];
  if (!rule.attribute) return stateObj?.state;
  return valueText(stateObj?.attributes?.[rule.attribute]) ?? undefined;
}

/**
 * The first rule of `rules` that fits, or null. A rule with an `entity` reads the state of that entity; without one a `value` reads
 * `subject.own` (what the place is: the state of its entity, or the status of a group) and a `from` reads `subject.first` (the state of its
 * first entity). Order counts: a higher threshold goes first.
 * @param {object[]} rules - `normalizeRules`
 * @param {{ own?: string, first?: string }} subject
 * @param {object} states - `hass.states`
 */
export function matchRule(rules, subject, states) {
  for (const rule of rules) {
    const own = rule.from == null ? subject.own : subject.first;
    if (ruleHolds(rule, rule.entity ? entityValue(rule, states) : own)) return rule;
  }
  return null;
}
