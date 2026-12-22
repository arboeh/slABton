// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Pure, dependency-free helpers. Everything that comes from the card config
 * passes through here before it reaches the DOM, CSS or a service call.
 */

const PREFIX = "slabton-card";

/** Log a prefixed warning. */
export function warn(message) {
  console.warn(`${PREFIX}: ${message}`);
}

/** Escape text for safe use in HTML text and attribute values. */
export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

export function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Trimmed non-empty string or null. */
export function str(value) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** `value.toFixed(decimals)` without the sign of a negative zero ("-0.0" -> "0.0"). */
export function fixedText(value, decimals) {
  const text = value.toFixed(decimals);
  return Number(text) === 0 ? text.replace("-", "") : text;
}

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

/** `bar.scale`: how a value maps onto the bar. */
export const BAR_SCALE_LINEAR = "linear";
export const BAR_SCALE_LOG = "log";
export const BAR_SCALES = Object.freeze([BAR_SCALE_LINEAR, BAR_SCALE_LOG]);

/** True when `scale` is the log scale and `min`..`max` can carry it (`min` above 0, `max` above `min`); anything else maps linearly. */
export function isLogScale(scale, min, max) {
  return scale === BAR_SCALE_LOG && min > 0 && max > min;
}

/**
 * Share of a log bar (from its start) kept for the values below `min`: 0 sits at the start of the bar, `min` at this share, and the
 * log scale runs from there to `max`. So an empty bar (0) and a bar at `min` differ, and nothing below `min` needs a log of 0.
 */
export const LOG_ZERO_SHARE = 0.05;

/**
 * Position 0..1 of `value` on `min`..`max` (a value outside sits on the nearest end). `scale` "log" spreads the decades evenly from
 * `min` (at `LOG_ZERO_SHARE`) to `max` (1); a value from 0 to `min` runs linearly over the first share, 0 or less gives 0. A range the
 * log scale cannot carry maps linearly, and so does an unknown `scale` (`normalizeConfig` validates it first). An empty range gives 0.
 */
export function valueToFraction(value, min, max, scale = BAR_SCALE_LINEAR) {
  if (!(max > min)) return 0;
  if (!isLogScale(scale, min, max)) return clamp((value - min) / (max - min), 0, 1);
  if (!(value > 0)) return 0;
  if (value < min) return (value / min) * LOG_ZERO_SHARE;
  return LOG_ZERO_SHARE + (1 - LOG_ZERO_SHARE) * clamp(Math.log(value / min) / Math.log(max / min), 0, 1);
}

/** Inverse of `valueToFraction`: the value at position `frac` (kept within 0..1) of `min`..`max`; on a log bar the first share gives 0..`min`. */
export function fractionToValue(frac, min, max, scale = BAR_SCALE_LINEAR) {
  const pos = clamp(frac, 0, 1);
  if (!isLogScale(scale, min, max)) return min + pos * (max - min);
  if (pos < LOG_ZERO_SHARE) return (pos / LOG_ZERO_SHARE) * min;
  if (pos === 1) return max;
  return min * (max / min) ** ((pos - LOG_ZERO_SHARE) / (1 - LOG_ZERO_SHARE));
}

/**
 * Position 0..1 of the fill origin (`bar.origin`) within `min`..`max`: `min` is the start, `center` the middle, a number
 * its place in the range (kept inside). An empty range gives 0 (no origin).
 */
export function originFraction(origin, min, max) {
  if (!(max > min) || origin === "min") return 0;
  if (origin === "center") return 0.5;
  return Number.isFinite(origin) ? clamp((origin - min) / (max - min), 0, 1) : 0;
}

/** Coerce to a finite number within [min, max]; `fallback` when missing or invalid. */
export function toNumber(value, fallback, min, max) {
  if (value == null || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? clamp(n, min, max) : fallback;
}

/** CSS functions that can load a resource; colors and gradients never need them. */
const CSS_RESOURCE_RE = /javascript:|expression|@import|\b(?:-webkit-)?(?:url|image-set|image|src|element|paint|cross-fade)\s*\(/i;

/**
 * Validate a CSS value. Rejects characters that could break out of a
 * declaration, quotes and "://" (no remote strings), and every CSS function
 * that can load a resource (url, image-set, src, ...).
 */
export function safeCss(value, fallback = null) {
  if (typeof value !== "string" || !value.trim()) return fallback;
  const trimmed = value.trim();
  if (/[;{}<>`\\"']/.test(trimmed) || trimmed.includes("://")) return fallback;
  if (CSS_RESOURCE_RE.test(trimmed)) return fallback;
  return trimmed;
}

/** Only http(s) URLs may be opened. Returns the URL or null. */
export function safeUrl(url) {
  if (typeof url !== "string" || !url.trim()) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return url.trim();
    warn(`blocked url with protocol '${parsed.protocol}'`);
  } catch {
    warn("invalid url_path provided");
  }
  return null;
}

/** Return `value` when allowed, `fallback` when missing, throw otherwise. */
export function pickEnum(value, allowed, fallback, key) {
  if (value == null || value === "") return fallback;
  if (!allowed.includes(value)) {
    throw new Error(`${PREFIX}: invalid ${key} "${String(value)}" (allowed: ${allowed.join(", ")})`);
  }
  return value;
}

/**
 * Map a logical position (0 = start of the value range, 1 = end) to the
 * fraction measured from the left (horizontal) or top (vertical) edge.
 * Horizontal ltr grows to the right, vertical grows upwards; rtl reverses.
 * The mapping is its own inverse.
 */
export function axisFraction(pos, horizontal, reversed) {
  if (horizontal) return reversed ? 1 - pos : pos;
  return reversed ? pos : 1 - pos;
}

/** Convert a pointer coordinate to a logical position (0..1). */
export function pointerToFraction({ coord, start, size, handleLen, horizontal, reversed }) {
  if (!(size > 0)) return 0;
  const edge = clamp((coord - start - handleLen / 2) / size, 0, 1);
  return axisFraction(edge, horizontal, reversed);
}

/** Resolve the handle position (0..1) for the configured placement. */
export function resolveHandlePosition(config, valuePos, isOn) {
  switch (config.handle_position) {
    case "fixed": return clamp(config.fixed_position / 100, 0, 1);
    case "switch": return isOn ? 1 : 0;
    case "start": return 0;
    case "mid": return 0.5;
    case "end": return 1;
    default: return valuePos;
  }
}

/**
 * Private-use characters that fence the unit inside a formatted value ("23.5" + UNIT_OPEN + " °C" + UNIT_CLOSE). Text stays plain
 * text; only `splitUnit` (rendering) turns the fenced part into an element, everything else takes `stripUnitMarks`.
 */
export const UNIT_OPEN = "";
export const UNIT_CLOSE = "";
const UNIT_MARK_RE = /[]/g;
const UNIT_SPAN_RE = /([^]*)/g;

/** `text` without unit marks: what a screen reader, a title or a length count must see. */
export function stripUnitMarks(text) {
  return String(text ?? "").replace(UNIT_MARK_RE, "");
}

/**
 * Parts of a formatted text: `[{ text, unit }]`, `unit` true for the fenced part. Empty parts are left out; a stray mark
 * (no pair) is dropped. The parts joined give `stripUnitMarks(text)`.
 */
export function splitUnit(text) {
  const source = String(text ?? "");
  const parts = [];
  let last = 0;
  for (const match of source.matchAll(UNIT_SPAN_RE)) {
    parts.push({ text: stripUnitMarks(source.slice(last, match.index)), unit: false });
    parts.push({ text: match[1], unit: true });
    last = match.index + match[0].length;
  }
  parts.push({ text: stripUnitMarks(source.slice(last)), unit: false });
  return parts.filter((part) => part.text !== "");
}

/**
 * Format a number with decimals and optional unit. The unit (with its separating space) is fenced by unit marks, so the
 * display can show it smaller; a mark inside the unit itself is removed (it comes from the config or the entity).
 */
export function formatValue(value, decimals, unit) {
  const text = value.toFixed(decimals);
  const clean = stripUnitMarks(unit).trim();
  if (!clean) return text;
  const separator = /^[°%]/.test(clean) ? "" : " ";
  return `${text}${UNIT_OPEN}${separator}${clean}${UNIT_CLOSE}`;
}

/** Numeric state of an entity; NaN for a missing, empty or non-numeric state. */
export function parseNumericState(stateObj) {
  const raw = stateObj?.state;
  if (typeof raw !== "string" || raw.trim() === "") return NaN;
  return Number(raw);
}

/** Why an entity is unavailable: `missing`, `unavailable`, `unknown`, or null when its state is usable. */
export function unavailableReason(stateObj) {
  if (!stateObj) return "missing";
  if (stateObj.state === "unavailable") return "unavailable";
  if (stateObj.state === "unknown") return "unknown";
  return null;
}

export function isUnavailable(stateObj) {
  return unavailableReason(stateObj) !== null;
}
