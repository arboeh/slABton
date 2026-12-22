// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Text placeholders for `bar_text` and `timer.info`. Deliberately not a
 * template language: a fixed list of names in single curly braces, replaced
 * by plain strings. No expressions, no Jinja, no HTML. Callers must put the
 * result into the DOM with `textContent` only.
 */

import { MODE } from "./constants.js";
import { stripUnitMarks } from "./util.js";

const BASE = ["name", "state", "value"];
const TIMER = [...BASE, "remaining", "remaining_text", "days", "hours", "minutes", "seconds", "elapsed", "target"];

/** Placeholder names allowed per mode. */
export const PLACEHOLDERS = Object.freeze({
  [MODE.STATE]: BASE,
  [MODE.LOCK]: BASE,
  [MODE.VALUE]: BASE,
  [MODE.COUNTER]: BASE,
  [MODE.TIMER]: TIMER,
  [MODE.CLOCK]: [...BASE, "time"],
});

/** Text shown for an allowed placeholder without a value. */
export const EMPTY_VALUE = "–";

/** `{name}` but not `{{name}}` (a Jinja-style token stays literal text). */
const TOKEN_RE = /(?<!\{)\{([A-Za-z_][A-Za-z0-9_]*)\}(?!\})/g;

const allowedFor = (mode) => PLACEHOLDERS[mode] ?? BASE;

/** Names used in `text` that are not allowed in `mode` (duplicates removed). */
export function unknownPlaceholders(text, mode) {
  if (typeof text !== "string") return [];
  const allowed = allowedFor(mode);
  const unknown = new Set();
  for (const match of text.matchAll(TOKEN_RE)) {
    if (!allowed.includes(match[1])) unknown.add(match[1]);
  }
  return [...unknown];
}

/** Placeholder whose value carries the fenced unit (see `formatValue`): the only one that keeps unit marks. */
const UNIT_PLACEHOLDER = "value";

/**
 * Replace allowed placeholders with `values[name]` (`null`/`undefined` ->
 * "–"). Names outside the mode's list stay in the text unchanged.
 * Unit marks never come from the template or from a value other than `{value}`: a user (or an entity name) cannot fence text as a unit.
 */
export function renderTemplate(text, values, mode) {
  if (typeof text !== "string" || text === "") return "";
  const allowed = allowedFor(mode);
  return stripUnitMarks(text).replace(TOKEN_RE, (token, name) => {
    if (!allowed.includes(name)) return token;
    const value = Object.hasOwn(values ?? {}, name) ? values[name] : null;
    if (value == null || value === "") return EMPTY_VALUE;
    return name === UNIT_PLACEHOLDER ? String(value) : stripUnitMarks(value);
  });
}
