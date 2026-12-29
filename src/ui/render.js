// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * DOM construction and view updates. The structure is built once per config;
 * afterwards only CSS variables, attributes and text content change, so the
 * handle element (and its pointer capture) survives every state update.
 */

import { animationClass, chargeClass, playsOnChange, restartAnimation } from "./animations.js";
import { HANDLE_NONE, SWITCH_SLOTS } from "../core/config.js";
import { doubleGradientLine, doubleLabelSides, gradientCss, scaleDirection, segmentGradientCss } from "../core/double.js";
import {
  CHARGE_FLOW, DEFAULT_TEXT_PLACEMENT, DOUBLE_SIDES, HANDLE_TEXT_SIZE_VAR, LABEL_MIN_GAP_PX, MODE, READ_ONLY_MODES, SCALE_BOUND, TARGET_CENTER, UNAVAILABLE_ICON, ZERO_COLLISION_TICKS,
  isZeroPoint,
} from "../core/constants.js";
import { axisFraction, escapeHtml, fixedText, splitUnit, stripUnitMarks } from "../core/util.js";
import { setHint } from "./hint.js";

const SWITCH_POS = { start: 0, mid: 0.5, end: 1 };
const ON_STATES = ["on", "open", "unlocked", "home"];

export function headerHtml(config) {
  const showIcon = Boolean(config.icon) && config.header_icon_position !== "none";
  if (config.header_position === "none" || (!config.name && !showIcon)) return "";
  const icon = showIcon ? '<ha-icon class="header-icon"></ha-icon>' : "";
  const title = config.name ? `<span class="title">${escapeHtml(config.name)}</span>` : "";
  const side = showIcon && config.header_icon_position === "right" ? " icon-right" : "";
  const align = config.header_align === "start" ? "" : ` align-${config.header_align}`;
  return `<div class="header${side}${align}">${icon}${title}</div>`;
}

function switchesHtml(config) {
  const slots = SWITCH_SLOTS.filter((slot) => config.switches[slot]);
  if (!slots.length) return "";
  const buttons = slots
    .map((slot) => `<button type="button" class="sw sw-${slot}" data-slot="${slot}"><ha-icon></ha-icon></button>`)
    .join("");
  return `<div class="switches">${buttons}</div>`;
}

/**
 * Stickshift layer: the points and the gate segments are added at runtime (see `renderPoints`), because the states of an entity (`options`, `hvac_modes`) are not known when the config is read.
 */
function stickshiftHtml(config) {
  if (!config.stickshift) return "";
  return `<div class="sx sxs-${config.stickshift.shape}"></div>`;
}

/**
 * Segment layer of `bar.segments`: one element, the segments are drawn by CSS (gradients cut by a mask) from
 * `--slabton-seg-n`, `--slabton-seg-gap` and the active count `--slabton-seg-k` (see `segmentsActive`).
 */
function segmentsHtml(config) {
  return config.bar_segments ? '<div class="segs" aria-hidden="true"></div>' : "";
}

/**
 * Active segments `[from, to)` of a bar whose fill starts at `originPos` (`bar.origin`) and ends at `fillPos`: the segments
 * between the two edges, whichever lies first. Without an origin (0) this is `[0, segmentsActive]`.
 */
export function segmentsRange(count, originPos, fillPos) {
  const a = segmentsActive(count, Number.isFinite(originPos) ? originPos : 0);
  const b = segmentsActive(count, fillPos);
  return { from: Math.min(a, b), to: Math.max(a, b) };
}

/** Whole segments that count as active at `fillPos` (0..1): rounded, never outside 0..count. */
export function segmentsActive(count, fillPos) {
  if (!Number.isFinite(fillPos)) return 0;
  return Math.min(count, Math.max(0, Math.round(fillPos * count)));
}

/** True when the scale's ticks stand outside the bar (`ticks_placement` is "outside"). */
const ticksOutside = (config) => config.scale?.ticksPlacement === "outside";

/** True when the scale's labels stand outside the bar (they exist and `labels_placement` is "outside"). */
const labelsOutside = (config) => Boolean(config.scale?.labels?.length) && config.scale.labelsPlacement === "outside";

/** Side of the ticks and labels outside: the side `scale.position` points to; centred scales use the start side. */
const outsideSide = (config) => (config.scale.position === "end" ? "end" : "start");

/** One tick mark per division plus the closing one (`scale.ticks + 1`). */
const tickSpansHtml = (config) => '<span class="tick"></span>'.repeat(config.scale.ticks + 1);

/**
 * Container of the `scale:` block in the bar; the tick positions are set after rendering (see `placeTicks`).
 * Ticks outside or hidden leave it without ticks; it stays only as the home of labels inside, otherwise it is not
 * rendered.
 */
function scaleHtml(config) {
  if (!config.scale) return "";
  const position = `sc-${config.scale.position}`;
  if (config.scale.ticksPlacement !== "inside") {
    const labelsInside = config.scale.labels?.length && !labelsOutside(config);
    return labelsInside ? `<div class="scale ${position} tk-out" aria-hidden="true"></div>` : "";
  }
  return `<div class="scale ${position}" aria-hidden="true">${tickSpansHtml(config)}</div>`;
}

const targetOutside = (config) => config.target?.placement === "outside";

/**
 * The mark hangs from the edge that faces the bar: inside the bar the start side is the low edge (top / left) of the
 * track and the mark grows inwards, outside the bar it is the other way round (the track lies beside the bar). The centered
 * mark (`a-mid`) hangs from no edge: it stands in the middle across the bar and reaches both edges.
 */
function targetMarkHtml(config) {
  if (config.target.placement === TARGET_CENTER) return '<span class="tgt-mark a-mid" hidden></span>';
  const low = (config.target.position === "start") !== targetOutside(config);
  return `<span class="tgt-mark ${low ? "a-lo" : "a-hi"}" hidden></span>`;
}

/**
 * The `target:` mark inside the bar: a track like the scale's with one mark that `updateTarget` places and shows. Under
 * the handle (before the rail), hidden until the target has a value.
 */
function targetHtml(config) {
  if (!config.target || targetOutside(config)) return "";
  return `<div class="tgt" aria-hidden="true">${targetMarkHtml(config)}</div>`;
}

/** The `target:` mark outside the bar: a track beside it, nearest to the bar (before the ticks and labels outside). */
function outsideTargetHtml(config) {
  if (!targetOutside(config)) return "";
  return `<div class="tgt-out tg-${config.target.position}" aria-hidden="true">${targetMarkHtml(config)}</div>`;
}

/** Container of the ticks outside the bar (beside it, between bar and labels). */
function outsideTicksHtml(config) {
  if (!ticksOutside(config)) return "";
  return `<div class="scale-ticks tk-${outsideSide(config)}" aria-hidden="true">${tickSpansHtml(config)}</div>`;
}

/** Container of the labels outside the bar; the labels are added after rendering (see `placeLabels`). */
function outsideLabelsHtml(config) {
  return labelsOutside(config) ? `<div class="scale-labels lbl-${outsideSide(config)}" aria-hidden="true"></div>` : "";
}

/** Tick positions are rounded to four decimals: far below a pixel on any bar. */
const TICK_PRECISION = 1e4;

/**
 * Position (0..1 along the scale track, the handle-centre travel, like the fill edge) of tick `index`, mirrored like the handle itself.
 * The ticks divide the bar evenly, except on a log bar (`scale.positions`): they stand at the powers of ten.
 */
function tickEdge(config, index) {
  const horizontal = config.orientation === "horizontal";
  const edge = axisFraction(config.scale.positions?.[index] ?? index / config.scale.ticks, horizontal, config.direction === "rtl");
  return String(Math.round(edge * TICK_PRECISION) / TICK_PRECISION);
}

/** Put every tick at its share of the scale track, mirrored like the handle itself. */
function placeTicks(shadow, config) {
  if (!config.scale) return;
  shadow.querySelectorAll(".scale .tick, .scale-ticks .tick").forEach((tick, i) => {
    tick.style.setProperty("--slabton-tick-e", tickEdge(config, i));
  });
}

/** Tolerance for a position that lies on a whole tick. */
const ON_TICK_EPSILON = 1e-6;

/**
 * Extra tick at the zero point: the scale's ticks divide the range evenly, 0 usually lies between two of them, and a zero label
 * without a mark would float. Added next to the ticks (inside or outside the bar), only when ticks are shown. `position` is the
 * zero point in ticks (null: unknown yet, hidden). A zero that lies on a tick needs no extra mark.
 * @returns {HTMLElement | null}
 */
function placeZeroTick(shadow, config, position) {
  const mode = config.scale?.ticksPlacement;
  if (mode !== "inside" && mode !== "outside") return null;
  if (!config.scale.labels?.some((label) => label.zero)) return null;
  const container = shadow.querySelector(mode === "outside" ? ".scale-ticks" : ".scale");
  if (!container) return null;
  const tick = shadow.ownerDocument.createElement("span");
  tick.className = "tick tick-zero";
  container.appendChild(tick);
  moveZeroTick(config, tick, position);
  return tick;
}

/** Put the zero tick at `position` (in ticks), hide it for an unknown position or one that lies on a tick of the scale. */
function moveZeroTick(config, tick, position) {
  const onTick = !Number.isFinite(position) || Math.abs(position - Math.round(position)) < ON_TICK_EPSILON;
  tick.hidden = onTick;
  if (!onTick) tick.style.setProperty("--slabton-tick-e", tickEdge(config, position));
}

/**
 * Add the tick labels (`scale.labels`): plain text, on the same track as the ticks (in the scale, or in the
 * container beside the bar for labels outside).
 * The label of the zero point carries the class `zero`.
 * @returns {{bound: string, el: HTMLElement, tick?: number}[]} the labels whose text follows the bar entity's range (see `updateView`)
 */
function placeLabels(shadow, config) {
  const scale = shadow.querySelector(labelsOutside(config) ? ".scale-labels" : ".scale");
  const labels = config.scale?.labels;
  const bound = [];
  if (!scale || !labels?.length) return bound;
  for (const { index, text, zero, optional, bound: name, tick } of labels) {
    const label = shadow.ownerDocument.createElement("span");
    label.className = zero ? "tick-label zero" : "tick-label";
    if (optional) label.dataset.opt = "";
    label.textContent = text;
    label.style.setProperty("--slabton-tick-e", tickEdge(config, index));
    // The zero point of a range the entity brings is unknown until its attributes arrive.
    if (name === SCALE_BOUND.ZERO) label.hidden = true;
    scale.appendChild(label);
    const entry = name ? { bound: name, el: label, ...(tick === undefined ? {} : { tick }) } : null;
    if (entry) bound.push(entry);
    // The zero tick of a range the entity brings follows the zero label (its place is not known yet).
    if (zero) {
      const zeroTick = placeZeroTick(shadow, config, entry ? NaN : index);
      if (zeroTick && entry) entry.zeroTick = zeroTick;
    }
  }
  return bound;
}

/**
 * Thin the labels of the mode "all" to the room the bar has: the ends and the zero point always show, of the others every n-th
 * (the smallest n that leaves `LABEL_MIN_GAP_PX` between all shown labels). Hidden labels keep their place (`visibility`), so they
 * can be measured again after a resize. Layout is read only when the bar length or a label text changed since the last run.
 */
export function thinLabels(refs, config) {
  const labels = refs.optionalLabels;
  // A card without layout (not shown yet, or no browser) cannot be measured: the labels stay as they are until it has.
  if (!labels?.length || !refs.bar.offsetWidth) return;
  const all = [...refs.root.querySelectorAll(".tick-label")].filter((el) => !el.hidden);
  const horizontal = config.orientation === "horizontal";
  const key = `${horizontal ? refs.bar.offsetWidth : refs.bar.offsetHeight}|${all.map((el) => el.textContent).join(",")}`;
  if (key === refs.thinKey) return;
  refs.thinKey = key;
  for (const el of labels) el.classList.remove("thin");
  // Every label is measured once; the search below only compares the numbers.
  const spans = new Map(all.map((el) => {
    const box = el.getBoundingClientRect();
    return [el, horizontal ? [box.left, box.right] : [box.top, box.bottom]];
  }));
  const fits = (kept) => {
    const sorted = kept.map((el) => spans.get(el)).sort((a, b) => a[0] - b[0]);
    return sorted.every((box, i) => i === 0 || box[0] - sorted[i - 1][1] >= LABEL_MIN_GAP_PX);
  };
  // The zero point is always fixed, also when the entity's range made an optional label the one at 0.
  const isFixed = (el) => !("opt" in el.dataset) || el.classList.contains("zero");
  const fixed = all.filter(isFixed);
  const optional = all.filter((el) => !isFixed(el));
  const apply = (shown) => { for (const el of optional) el.classList.toggle("thin", !shown.includes(el)); };
  // The fixed labels alone already collide: no optional label can help.
  if (!fits(fixed)) return apply([]);
  for (let step = 1; step <= optional.length; step += 1) {
    for (let phase = 0; phase < step; phase += 1) {
      const shown = optional.filter((_, i) => i % step === phase);
      if (fits([...fixed, ...shown])) return apply(shown);
    }
  }
  apply([]);
}

// --- analog dial ------------------------------------------------------------
// The SVG is built from constants and loop numbers only; no config string reaches the markup.

const DIAL_HOURS = 12;
const DEGREES_PER_HOUR = 30;
const DIAL_NUMBER_HOURS = Object.freeze({ quarters: [12, 3, 6, 9], all: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] });
/** Radius of the numbers with and without tick marks, in viewBox units (the dial spans -50..50). */
const DIAL_NUMBERS_RADIUS = Object.freeze({ withTicks: 30, withoutTicks: 37 });
const DIAL_PRECISION = 100;

const isAnalog = (config) => config.clock.display === "analog";
/** `handle_shape: none`: the handle only shows its text or icon, it is no control. */
const isDisplayOnly = (config) => config.handle_shape === HANDLE_NONE;
const roundDial = (n) => Math.round(n * DIAL_PRECISION) / DIAL_PRECISION;

function dialTicksSvg() {
  return Array.from({ length: DIAL_HOURS }, (_, hour) => {
    const quarter = hour % 3 === 0;
    return `<line class="dial-tick${quarter ? " quarter" : ""}" y1="-47" y2="${quarter ? -39 : -43}" transform="rotate(${hour * DEGREES_PER_HOUR})"/>`;
  }).join("");
}

function dialNumbersSvg(numbers, radius) {
  return (DIAL_NUMBER_HOURS[numbers] ?? []).map((hour) => {
    const angle = ((hour % DIAL_HOURS) * DEGREES_PER_HOUR * Math.PI) / 180;
    return `<text class="dial-num" x="${roundDial(radius * Math.sin(angle))}" y="${roundDial(-radius * Math.cos(angle))}">${hour}</text>`;
  }).join("");
}

/** Dial of the analog clock: ticks, numbers, three hands (rotated by `updateDial`) and the hub. */
function dialHtml(config) {
  const { face, seconds } = config.clock;
  const radius = face.ticks ? DIAL_NUMBERS_RADIUS.withTicks : DIAL_NUMBERS_RADIUS.withoutTicks;
  const secondHand = seconds ? '<g class="hand hand-second"><line y1="9" y2="-38"/></g>' : "";
  return '<svg class="dial" viewBox="-50 -50 100 100" aria-hidden="true" focusable="false">'
    + `${face.ticks ? dialTicksSvg() : ""}${dialNumbersSvg(face.numbers, radius)}`
    + '<g class="hand hand-hour"><line y1="4" y2="-24"/></g><g class="hand hand-minute"><line y1="4" y2="-35"/></g>'
    + `${secondHand}<circle class="dial-hub" r="2.6"/></svg>`;
}

/** The hand elements of the dial (the seconds hand only exists with `clock.seconds`), or null for a digital clock. */
function dialRefs(q, config) {
  if (!isAnalog(config)) return null;
  return { hour: q(".hand-hour"), minute: q(".hand-minute"), second: q(".hand-second") };
}

function rotateHand(hand, degrees) {
  if (!hand || !Number.isFinite(degrees)) return;
  hand.setAttribute("transform", `rotate(${roundDial(degrees)})`);
}

/** Turn the hands to the view's angles: only `transform` attributes change, never the structure. */
function updateDial(dial, angles) {
  if (!dial || !angles) return;
  rotateHand(dial.hour, angles.hour);
  rotateHand(dial.minute, angles.minute);
  rotateHand(dial.second, angles.second);
}

/** True when the handle's text stands beside the bar instead of in the handle (`handle_text_position: outside` or `outside-fixed`). */
export const handleTextOutside = (config) => config.handle_text_position !== "inside";

/** True when that text keeps a place along the bar (`outside-fixed`, set by `handle_text_align`) instead of following the handle. */
export const handleTextFixed = (config) => config.handle_text_position === "outside-fixed";

/** True when that text has an action of its own (`handle_text_*_action`): it gets a touch target (`.h-hit`) next to it. */
export const handleTextHasHit = (config) => handleTextOutside(config) && Boolean(config.handle_text_actions);

/**
 * Side of the bar (`start` = above / left, `end` = below / right) the handle text outside stands on: `handle_text_side` when it is set
 * (`start` / `end`), else the horizontal bar's top, the vertical bar's right side, unless scale ticks, scale labels or the target mark
 * outside already use it, then the other side.
 */
export function handleTextSide(config) {
  if (config.double) return config.double.text_side;
  if (config.handle_text_side === "start" || config.handle_text_side === "end") return config.handle_text_side;
  const preferred = config.orientation === "horizontal" ? "start" : "end";
  const taken = new Set();
  if (ticksOutside(config) || labelsOutside(config)) taken.add(outsideSide(config));
  if (targetOutside(config)) taken.add(config.target.position);
  if (!taken.has(preferred)) return preferred;
  return preferred === "start" ? "end" : "start";
}

/** Root classes of the bar text placement: only a side other than the centered default gets one (`bt-a-*`, `bt-v-*`). */
function barTextClasses(config) {
  if (!config.bar_text) return [];
  const classes = [];
  if (config.bar_text_align && config.bar_text_align !== DEFAULT_TEXT_PLACEMENT) classes.push(`bt-a-${config.bar_text_align}`);
  if (config.bar_text_valign && config.bar_text_valign !== DEFAULT_TEXT_PLACEMENT) classes.push(`bt-v-${config.bar_text_valign}`);
  return classes;
}

export function rootClasses(config) {
  const horizontal = config.orientation === "horizontal";
  const classes = [
    "root",
    horizontal ? "o-h" : "o-v",
    `dir-${config.direction}`,
    `shape-${config.handle_shape}`,
    animationClass(config.animation),
  ];
  if (config.direction === "rtl") classes.push("rev");
  const ownAttribute = config.mode === MODE.STATE && config.bar_own_attribute;
  if (!config.drag || ownAttribute || READ_ONLY_MODES.includes(config.mode)) classes.push("nodrag");
  if (config.allow_unavailable_actions) classes.push("allow-actions");
  if (config.bar_state_color) classes.push("bar-state");
  if (config.bar_track_from_fill) classes.push("track-fill");
  // The fill (or the segments) run through the color points of `bar.gradient`; the points are set by `updateGradient`.
  if (config.bar_gradient) classes.push("grad");
  // Rounded value end of the fill (the double bar's two fills too): not where the fill is not one bar (segments, stickshift).
  if (config.bar_fill_rounded && !config.bar_segments && !config.stickshift) classes.push("fill-round");
  // A handle text size from `styles:` lets the text of a handle without a shape stand over the bar (see handleTextSizeCss).
  if (config.styles?.[HANDLE_TEXT_SIZE_VAR] != null) classes.push("ht-size");
  if (config.stickshift) classes.push("sx-on");
  // Nothing of the handle shows (no shape, and no text or icon in it: none, or the text stands outside the bar): the centered bar text has nothing to dodge.
  if (config.handle_shape === HANDLE_NONE && (config.handle_content === "none" || handleTextOutside(config))) classes.push("no-handle");
  if (config.bar_segments) classes.push("seg-on");
  if (config.double) classes.push("dbl", `dbl-${config.double.text_baseline}`);
  classes.push(...barTextClasses(config));
  return classes.join(" ");
}

/** Text elements are filled with textContent only, never with markup. Unit marks never show (only `setUnitText` draws a unit). */
function setText(el, text) {
  const value = stripUnitMarks(text);
  el.hidden = value === "";
  el.textContent = value;
}

/** Text last written by `setUnitText` per element: an unchanged text leaves the DOM alone (no flicker, no lost selection). */
const unitTexts = new WeakMap();

/**
 * Fill `el` with a text whose unit is fenced by unit marks: text nodes and a `.unit` span per fenced part, built with the DOM
 * API (never markup). `wrap` puts the parts into one span first, for a flex container whose children would otherwise become
 * separate flex items (the space of a unit would be lost). `textContent` of `el` is the text without marks.
 */
function setUnitText(el, text, wrap = false) {
  const value = text ?? "";
  if (unitTexts.get(el) === value) return;
  unitTexts.set(el, value);
  const doc = el.ownerDocument;
  const nodes = splitUnit(value).map((part) => {
    if (!part.unit) return doc.createTextNode(part.text);
    const unit = doc.createElement("span");
    unit.className = "unit";
    unit.textContent = part.text;
    return unit;
  });
  if (!wrap) {
    el.replaceChildren(...nodes);
    return;
  }
  const run = doc.createElement("span");
  run.append(...nodes);
  el.replaceChildren(run);
}

const DOUBLE_KEYS = DOUBLE_SIDES;
const DOUBLE_SIDE_CLASS = { start: "d-s", end: "d-e" };

/** Color of a side without its own (the default of its `.d-fill` rule), for the track of `bar_track_from_fill`. */
const DOUBLE_DEFAULT_COLOR = { start: "var(--slabton-fill-color, var(--primary-color, #03a9f4))", end: "var(--accent-color, #ff9800)" };
/**
 * `double:` the two bars of the fill layer (they replace the single fill). A side with a `gradient` gets the class `d-grad`: its bar is
 * the whole bar cut to its span, so the gradient can lie over the range of its half (see `updateDouble`).
 */
const doubleFillsHtml = (config) => DOUBLE_KEYS.map((key) => {
  const gradient = config.double[key].gradient ? " d-grad" : "";
  return `<div class="d-fill ${DOUBLE_SIDE_CLASS[key]}${gradient}"></div>`;
}).join("");

/**
 * `double:` the zero mark, the value text of each side (in the bar or beside it), the label of each side that has one (`label_text`,
 * always beside the bar, on the bar side `lb-start` / `lb-end`) and the touch target of each side.
 */
function doubleMarksHtml(config) {
  const place = config.double.text_position === "outside" ? "d-out" : "d-in";
  const texts = DOUBLE_KEYS.map((key) => `<span class="d-text ${place} ${DOUBLE_SIDE_CLASS[key]}" hidden></span>`).join("");
  const labels = DOUBLE_KEYS.filter((key) => config.double[key].label)
    .map((key) => `<span class="d-text d-lbl lb-${config.double[key].label.side} ${DOUBLE_SIDE_CLASS[key]}" hidden></span>`).join("");
  const hits = DOUBLE_KEYS.map((key) => `<span class="d-hit ${DOUBLE_SIDE_CLASS[key]}" role="button" tabindex="0"></span>`).join("");
  return `<div class="d-zero" aria-hidden="true"></div>${texts}${labels}${hits}`;
}

/** Stage classes for the room the labels need beside the bar (`dl-start` above / left, `dl-end` below / right), with a leading space, or "". */
const doubleLabelStageClass = (config) => (config.double ? doubleLabelSides(config.double).map((side) => ` dl-${side}`).join("") : "");

/** Element references of the `double:` layers, or null without the option (`labels`: a side without a label has null). */
function doubleRefs(q, config) {
  if (!config.double) return null;
  const pick = (kind) => Object.fromEntries(DOUBLE_KEYS.map((key) => [key, q(`.${kind}.${DOUBLE_SIDE_CLASS[key]}`)]));
  return { fills: pick("d-fill"), texts: pick("d-text:not(.d-lbl)"), labels: pick("d-lbl"), hits: pick("d-hit") };
}

/** Build the card DOM inside `shadow` and return element references. */
export function renderCard(shadow, config, css) {
  const header = headerHtml(config);
  const top = config.header_position !== "bottom" ? header : "";
  const bottom = config.header_position === "bottom" ? header : "";
  const horizontal = config.orientation === "horizontal";
  const hasInfo = config.mode === MODE.TIMER && Boolean(config.timer.info);
  const info = hasInfo ? '<div class="info" hidden></div>' : "";
  const barText = config.bar_text ? '<div class="bar-text" hidden></div>' : "";
  // Outwards from the bar: ticks, then labels, on the side `scale.position` points to.
  const outsideLabels = outsideLabelsHtml(config);
  const outsideTicks = outsideTicksHtml(config);
  const side = outsideLabels || outsideTicks ? outsideSide(config) : "";
  const labelClass = outsideLabels ? ` lbl-out lbl-${side}` : "";
  const tickClass = outsideTicks ? ` tk-out tk-${side}` : "";
  const targetOut = outsideTargetHtml(config);
  const targetClass = targetOut ? ` tg-out tg-${config.target.position}` : "";
  const textOut = handleTextOutside(config);
  const textClass = textOut ? ` ht-out ht-${handleTextSide(config)}` : "";
  const stageClass = `stage${hasInfo ? " has-info" : ""}${labelClass}${tickClass}${targetClass}${textClass}${doubleLabelStageClass(config)}`;
  // Handle text outside: a label beside the bar, not a child of the handle. It sits on the carrier and follows the handle, or
  // (outside-fixed) on the bar at its place along it.
  const fixedText = handleTextFixed(config);
  const insideText = textOut ? "" : '<span class="h-text" hidden></span>';
  const followText = textOut && !fixedText ? '<span class="h-text h-out" hidden></span>' : "";
  const placedText = fixedText ? `<span class="h-text h-out h-fixed h-a-${config.handle_text_align}" hidden></span>` : "";
  // Touch target of that text when it has an action: an invisible copy of the text (so it is as wide) that grows to the minimum size
  // away from the bar. It sits before the handle (and, fixed, before the bar's other layers), so the handle and the bar rank above it.
  const hasHit = handleTextHasHit(config);
  const hitAttrs = 'role="button" tabindex="0" hidden';
  const followHit = hasHit && !fixedText ? `<span class="h-out h-hit" ${hitAttrs}></span>` : "";
  const placedHit = hasHit && fixedText ? `<span class="h-out h-fixed h-a-${config.handle_text_align} h-hit" ${hitAttrs}></span>` : "";
  // Away from the bar: labels, ticks, target (the target stands nearest to it).
  const outsideBefore = (side === "start" ? outsideLabels + outsideTicks : "") + (config.target?.position === "start" ? targetOut : "");
  const outsideAfter = (config.target?.position === "end" ? targetOut : "") + (side === "end" ? outsideTicks + outsideLabels : "");
  shadow.innerHTML = `
    <style>${css}</style>
    <ha-card${config.card_frame === false ? ' class="no-frame"' : ""}>
      <div class="${rootClasses(config)}">
        ${top}
        <div class="${stageClass}">
          ${horizontal ? "" : info}
          ${outsideBefore}
          <div class="bar">
            <div class="fill-clip">${config.double ? doubleFillsHtml(config) : '<div class="fill"></div>'}</div>
            ${segmentsHtml(config)}
            ${scaleHtml(config)}
            ${targetHtml(config)}
            ${barText}
            ${placedText}${placedHit}
            ${horizontal ? info : ""}
            ${switchesHtml(config)}
            ${stickshiftHtml(config)}
            <div class="rail"><div class="carrier">${followHit}
              <div class="handle"${isDisplayOnly(config) ? "" : ' tabindex="0"'}>
                <div class="content"><ha-icon class="h-icon"></ha-icon>${insideText}${isAnalog(config) ? dialHtml(config) : ""}</div>
              </div>
              ${followText}
            </div></div>
            ${config.double ? doubleMarksHtml(config) : ""}
          </div>
          ${outsideAfter}
        </div>
        ${bottom}
      </div>
    </ha-card>`;

  const q = (selector) => shadow.querySelector(selector);
  placeTicks(shadow, config);
  const boundLabels = placeLabels(shadow, config);
  const switches = {};
  for (const button of shadow.querySelectorAll(".sw")) {
    const slot = button.dataset.slot;
    switches[slot] = button;
    button.style.setProperty(
      "--slabton-sw-e",
      String(axisFraction(SWITCH_POS[slot], horizontal, config.direction === "rtl")),
    );
    button.querySelector("ha-icon").setAttribute("icon", config.switches[slot].icon);
    if (config.switches[slot].name) button.setAttribute("aria-label", config.switches[slot].name);
  }
  const headerIcon = q(".header-icon");
  if (headerIcon && config.icon) headerIcon.setAttribute("icon", config.icon);
  const textHit = q(".h-hit");
  // The target is the one to read (a button named after the text): the visible copy stays out of the reading order.
  if (textHit) q(".h-text").setAttribute("aria-hidden", "true");

  return {
    root: q(".root"),
    rail: q(".rail"),
    handle: q(".handle"),
    bar: q(".bar"),
    segs: q(".segs"),
    content: q(".content"),
    icon: q(".h-icon"),
    text: q(".h-text"),
    textHit,
    dial: dialRefs(q, config),
    barText: q(".bar-text"),
    target: q(".tgt-mark"),
    double: doubleRefs(q, config),
    info: q(".info"),
    boundLabels,
    optionalLabels: [...shadow.querySelectorAll(".tick-label[data-opt]")],
    switches,
    sx: q(".sx"),
    points: [],
    pointSignature: null,
    signature: null,
  };
}

/** The structure of the points (values and names); a change of it rebuilds them. */
export function stickshiftSignature(states) {
  return states.map((s) => [s.value, s.label, ...(s.momentary ? ["momentary"] : [])].join("\u0001")).join("\u0002");
}

/** What a point shows (icon, text, color): a change of it only redraws the content, the button stays. */
const pointDisplayKey = (s) => [s.icon, s.text, s.label, s.value, s.color].join("\u0001");

/** Hover text of a point that shows an icon and no text: its label (a media key: its translated name), else its value. */
const pointHint = (state) => (state.icon ? (state.label ?? state.value) : null);

/** Content of a point: the state's icon, else its text, label or value. Text only, never markup. */
function pointContent(doc, state) {
  const el = state.icon ? doc.createElement("ha-icon") : doc.createElement("span");
  if (state.icon) {
    el.setAttribute("icon", state.icon);
  } else {
    el.className = "sx-text";
    el.textContent = state.text ?? state.label ?? state.value;
  }
  // The color travels as a variable: styles.js pulls it toward the text color so dark colors stay readable on dark cards.
  if (state.color) el.style.setProperty("--slabton-sx-c", state.color);
  return el;
}

/**
 * (Re)build the stickshift points, one button per state, evenly spread on the handle-centre track and mirrored like the
 * handle itself. The old buttons go (their listeners are removed by the card). Stores them in `refs.points`.
 * @returns {HTMLButtonElement[]} the new buttons, in state order
 */
export function renderPoints(refs, config, states) {
  const { sx } = refs;
  if (!sx) return [];
  sx.querySelectorAll(".sx-pt, .sx-seg").forEach((old) => old.remove());
  const doc = sx.ownerDocument;
  const horizontal = config.orientation === "horizontal";
  const reversed = config.direction === "rtl";
  const last = Math.max(1, states.length - 1);
  if (config.stickshift.gate.visible) {
    // One segment per pair of neighbours, from point edge to point edge (the CSS takes half a point off each end).
    for (let i = 0; i < states.length - 1; i += 1) {
      const [a, b] = [i / last, (i + 1) / last].map((f) => axisFraction(f, horizontal, reversed)).sort((x, y) => x - y);
      const seg = doc.createElement("div");
      seg.className = "sx-seg";
      seg.setAttribute("aria-hidden", "true");
      seg.style.setProperty("--slabton-sx-a", String(a));
      seg.style.setProperty("--slabton-sx-b", String(b));
      sx.appendChild(seg);
    }
  }
  refs.points = states.map((state, i) => {
    const button = doc.createElement("button");
    button.type = "button";
    button.className = state.momentary ? "sx-pt momentary" : "sx-pt";
    button.setAttribute("aria-label", state.label ?? state.value);
    setHint(button, pointHint(state));
    button.style.setProperty("--slabton-sx-e", String(axisFraction(i / last, horizontal, reversed)));
    button.appendChild(pointContent(doc, state));
    sx.appendChild(button);
    return button;
  });
  refs.pointSignature = stickshiftSignature(states);
  refs.pointDisplay = states.map(pointDisplayKey);
  return refs.points;
}

/** Redraw the content of the points whose icon, text or color changed (the buttons, focus and gestures stay). */
export function updatePointContent(refs, states) {
  if (!refs.sx) return;
  const doc = refs.sx.ownerDocument;
  refs.points.forEach((button, i) => {
    const key = pointDisplayKey(states[i]);
    if (refs.pointDisplay[i] === key) return;
    refs.pointDisplay[i] = key;
    button.replaceChildren(pointContent(doc, states[i]));
    setHint(button, pointHint(states[i]));
  });
}

/**
 * Mark the point of the active state (`aria-current`, `.active`); the covered point leaves the tab order. An action
 * point (`.momentary`) is never the active one (its index is never `activeIndex`), so it stays in the tab order.
 * `blocked`: the entity cannot be set (unavailable), the points look clickable but do nothing.
 */
export function updatePoints(refs, activeIndex, blocked = false) {
  refs.points.forEach((button, i) => {
    if (blocked) button.setAttribute("aria-disabled", "true");
    else button.removeAttribute("aria-disabled");
    const active = i === activeIndex;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
    button.tabIndex = active ? -1 : 0;
  });
}

/** Display-only handle (`handle_shape: none`): an image with the value as its label, no slider and no tab stop. */
function setDisplayRole(handle, config, view) {
  for (const name of [
    "aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-valuetext", "aria-orientation", "aria-checked",
    "aria-disabled", "aria-description", "tabindex",
  ]) handle.removeAttribute(name);
  handle.setAttribute("role", "img");
  const name = config.name ?? config.entity ?? "slABton";
  const shown = view.unavailable && view.unavailableText ? view.unavailableText : view.ariaText;
  handle.setAttribute("aria-label", shown == null ? name : `${name}: ${shown}`);
}

function setRole(handle, config, view) {
  if (isDisplayOnly(config)) {
    setDisplayRole(handle, config, view);
    return;
  }
  if (config.mode === MODE.LOCK) {
    handle.setAttribute("role", "switch");
    handle.setAttribute("aria-checked", String(!view.locked));
  } else {
    handle.setAttribute("role", "slider");
    handle.setAttribute("aria-valuemin", "0");
    handle.setAttribute("aria-valuemax", "100");
    handle.setAttribute("aria-valuenow", String(view.ariaNow));
    handle.setAttribute("aria-orientation", config.orientation);
  }
  const valueText = view.unavailable && view.unavailableText ? view.unavailableText : view.ariaText;
  if (valueText != null) handle.setAttribute("aria-valuetext", String(valueText));
  // The role "switch" (lock mode) has no aria-valuetext, so the reason also goes into aria-description.
  if (view.unavailable && view.unavailableText) handle.setAttribute("aria-description", view.unavailableText);
  else handle.removeAttribute("aria-description");
  handle.setAttribute("aria-label", config.name ?? config.entity ?? "slABton");
  handle.setAttribute("aria-disabled", String(Boolean(view.blocked ?? view.unavailable) && !config.allow_unavailable_actions));
  // Stays focusable while locked: a tap (Enter / Space) opens more-info of the unavailable entity.
  handle.setAttribute("tabindex", "0");
}

/** Tooltip with the reason on the whole card (the handle alone would be too small a target). */
function setUnavailableTitle(root, view) {
  if (view.unavailable && view.unavailableText) root.setAttribute("title", view.unavailableText);
  else root.removeAttribute("title");
}

/** Touch target of the handle text outside the bar: the same text (so the same width), its name without unit marks; hidden with the text. */
function setTextHit(hit, label, hidden) {
  if (!hit) return;
  hit.hidden = hidden;
  setUnitText(hit, label);
  hit.setAttribute("aria-label", stripUnitMarks(label ?? ""));
}

function setContent(refs, config, view) {
  const { icon, text, handle } = refs;
  const kind = config.handle_content;
  // An unavailable entity shows the warning icon whatever `handle_content` says, otherwise the lock stays unexplained.
  const warning = Boolean(view.unavailable);
  const showIcon = warning || (kind === "icon" && Boolean(view.icon));
  // The dial replaces the text of the handle.
  const label = warning || refs.dial ? "" : kind === "position" ? view.positionText : kind === "text" ? view.text : "";
  icon.hidden = !showIcon;
  if (showIcon) icon.setAttribute("icon", warning ? UNAVAILABLE_ICON : view.icon);
  // The handle is filled with the state color (--slabton-handle-fill) and the CSS picks a light or dark icon for it.
  // With `handle_color` the fill is that color, so the icon keeps the state color on it.
  const filled = !config.handle_color;
  if (showIcon && !warning && view.iconColor && !filled) icon.style.setProperty("color", view.iconColor);
  else icon.style.removeProperty("color");
  // Without an icon color of its own (no stickshift, no zone) the handle takes the color of the state, like the fill.
  const fillColor = view.iconColor ?? view.color;
  if (filled && !warning && fillColor) handle.style.setProperty("--slabton-handle-fill", fillColor);
  else handle.style.removeProperty("--slabton-handle-fill");
  text.hidden = label === "" || label == null;
  setUnitText(text, label);
  setTextHit(refs.textHit, label, text.hidden);
  // Length of the text in characters (without unit marks): the CSS shrinks the handle font size until it fits.
  handle.style.setProperty("--slabton-chars", String(Math.max(1, [...stripUnitMarks(label)].length)));
}

/** Place the target marker (position 0..1 along the bar, mirrored like the handle) or hide it without a position. */
function updateTarget(refs, config, view) {
  const mark = refs.target;
  if (!mark) return;
  const shown = Number.isFinite(view.targetPos);
  mark.hidden = !shown;
  if (!shown) return;
  const edge = axisFraction(view.targetPos, config.orientation === "horizontal", config.direction === "rtl");
  mark.style.setProperty("--slabton-tgt-e", String(Math.round(edge * TICK_PRECISION) / TICK_PRECISION));
}

/** Number rounded to four decimals for a CSS variable (far below a pixel on any bar). */
const cssFraction = (n) => String(Math.round(n * TICK_PRECISION) / TICK_PRECISION);

/**
 * `double:` the place of a side's text within its half, as `[along the bar, across the bar]` (`start` | `center` | `end`, the screen sides:
 * left / top, middle, right / bottom). `text_align` is left / right, `text_valign` top / bottom, so along a horizontal bar it is `text_align`,
 * along a vertical one `text_valign`. A side's own `text_align` replaces the block's. `auto`: along the bar an inside text stands at the outer end of its half (`edge`: `lo` = left / top),
 * an outside text is centered; across the bar always centered.
 */
function doubleTextPlaces(config, edge, sideAlign) {
  const horizontal = config.orientation === "horizontal";
  const { text_align: blockAlign, text_valign: valign, text_position: position } = config.double;
  const align = sideAlign ?? blockAlign;
  const along = horizontal ? align : valign;
  const across = horizontal ? valign : align;
  const autoAlong = position === "outside" ? "center" : (edge === "lo" ? "start" : "end");
  return [along === "auto" ? autoAlong : along, across === "auto" ? "center" : across];
}

/**
 * `double:` the place of a label within its half, as `[along the bar, across the bar]` (see `doubleTextPlaces`): a label always stands
 * beside the bar, so `auto` centers it and there is no choice across the bar. `align` runs along the bar in both orientations; the
 * label's own `align` replaces the one of the block.
 */
function doubleLabelPlaces(config, label) {
  const along = label.align ?? config.double.label_align;
  return [along === "auto" ? "center" : along, "center"];
}

/** `double:` the label of a side: its half of the bar, place, text color and text (hidden while empty). */
function updateDoubleLabel(el, config, key, side, place) {
  el.style.setProperty("--slabton-d-from", cssFraction(place.from));
  el.style.setProperty("--slabton-d-to", cssFraction(place.to));
  el.dataset.at = place.edge;
  const [along, across] = doubleLabelPlaces(config, config.double[key].label);
  el.dataset.ax = along;
  el.dataset.cx = across;
  setOrRemoveVar(el, "--slabton-d-tc", side.textColor);
  el.hidden = stripUnitMarks(side.labelText ?? "") === "";
  setUnitText(el, side.labelText, true);
}

/**
 * `double:` the gradient of one side (`gradient` of the side, class `d-grad` on its fill): over the range of the side, from the zero point
 * to the outer end of its half, in the coordinates of the whole bar (its fill is the whole bar cut to its span).
 */
function updateDoubleGradient(fill, config, key, place) {
  const side = config.double[key];
  if (!side.gradient) return;
  const line = doubleGradientLine(place, config.orientation === "horizontal");
  setOrRemoveVar(fill, "--slabton-d-grad", gradientCss(side.gradient, { min: side.min, max: side.max, scale: side.scale }, line));
}

/**
 * `double:` places both bars, the zero mark, the value texts and the touch targets from the view's geometry (physical fractions
 * from the left / top edge, see `doubleGeometry`) and gives each side its color and text color (thresholds). A side without a
 * color keeps the default of its CSS rule.
 */
function updateDouble(refs, config, view) {
  const parts = refs.double;
  if (!parts || !view.double) return;
  const { sides, geometry } = view.double;
  refs.root.style.setProperty("--slabton-d-zp", cssFraction(geometry.zero));
  DOUBLE_KEYS.forEach((key, index) => {
    const side = sides[index];
    const place = geometry[key];
    const fill = parts.fills[key];
    fill.style.setProperty("--slabton-d-lo", cssFraction(place.lo));
    fill.style.setProperty("--slabton-d-hi", cssFraction(place.hi));
    setOrRemoveVar(fill, "--slabton-d-c", side.color);
    updateDoubleGradient(fill, config, key, place);
    fill.dataset.at = place.edge;
    refs.root.style.setProperty(place.edge === "lo" ? "--slabton-d-cl" : "--slabton-d-ch", side.color ?? DOUBLE_DEFAULT_COLOR[key]);
    const text = parts.texts[key];
    for (const el of [text, parts.hits[key]]) {
      el.style.setProperty("--slabton-d-from", cssFraction(place.from));
      el.style.setProperty("--slabton-d-to", cssFraction(place.to));
    }
    text.dataset.at = place.edge;
    const [along, across] = doubleTextPlaces(config, place.edge, config.double[key].text_align);
    text.dataset.ax = along;
    text.dataset.cx = across;
    setOrRemoveVar(text, "--slabton-d-tc", side.textColor);
    text.hidden = stripUnitMarks(side.label) === "";
    setUnitText(text, side.label, true);
    if (parts.labels?.[key]) updateDoubleLabel(parts.labels[key], config, key, side, place);
    parts.hits[key].setAttribute("aria-label", [side.name, stripUnitMarks(side.text)].filter(Boolean).join(": "));
  });
}

/** Set a CSS variable on `el`, or remove it for an empty value. */
function setOrRemoveVar(el, name, value) {
  if (value) el.style.setProperty(name, value);
  else el.style.removeProperty(name);
}

/** Write `text` into a label when it changed. */
function setLabelText(el, text) {
  if (text != null && el.textContent !== text) el.textContent = text;
}

/**
 * Label between the ends or at the zero point of a range the bar entity brings (`range`: its min, max and decimals).
 * A tick label shows the value of its tick ("0" with the zero mark when that is 0); the zero label stands at the value 0,
 * and is hidden while the range does not reach from below to above 0.
 */
function updateRangeLabel(config, { bound, el, tick, zeroTick }, range) {
  const { min, max, decimals } = range;
  const valid = max > min;
  if (bound === SCALE_BOUND.ZERO) {
    el.hidden = !(valid && min < 0 && max > 0);
    const position = el.hidden ? NaN : (config.scale.ticks * (0 - min)) / (max - min);
    if (!el.hidden) el.style.setProperty("--slabton-tick-e", tickEdge(config, position));
    if (zeroTick) moveZeroTick(config, zeroTick, position);
    return;
  }
  const value = min + (tick * (max - min)) / config.scale.ticks;
  const zero = valid && isZeroPoint(value, min, max);
  el.classList.toggle("zero", zero);
  setLabelText(el, !valid ? "" : (zero ? "0" : fixedText(value, decimals)));
}

/**
 * Scale labels that show the range of the bar entity: the ends from the texts the card computed (`view.scaleLabels`), the
 * ticks between them and the zero point from the range itself (`view.scaleRange`). Without a view of the range they stay as they are.
 */
function updateBoundLabels(refs, config, view) {
  if (!refs.boundLabels?.length) return;
  for (const label of refs.boundLabels) {
    if (label.bound === SCALE_BOUND.MIN || label.bound === SCALE_BOUND.MAX) setLabelText(label.el, view.scaleLabels?.[label.bound]);
    else if (view.scaleRange) updateRangeLabel(config, label, view.scaleRange);
  }
  if (view.scaleRange) yieldEndLabels(config, refs.boundLabels, view.scaleRange);
}

/**
 * An end label right next to the zero label (closer than `ZERO_COLLISION_TICKS`) gives way to it, as for a fixed range: with a range from
 * the bar entity that is only known now. Both stay when the range does not span 0.
 */
function yieldEndLabels(config, boundLabels, { min, max }) {
  if (!boundLabels.some((label) => label.bound === SCALE_BOUND.ZERO)) return;
  const spans = max > min && min < 0 && max > 0;
  const zero = spans ? (config.scale.ticks * (0 - min)) / (max - min) : null;
  for (const { bound, el } of boundLabels) {
    if (bound === SCALE_BOUND.MIN) el.hidden = zero !== null && zero < ZERO_COLLISION_TICKS;
    else if (bound === SCALE_BOUND.MAX) el.hidden = zero !== null && config.scale.ticks - zero < ZERO_COLLISION_TICKS;
  }
}

/** True when the bar shows a fill between its origin and `fillPos` (with `bar.segments`: at least one whole segment). */
function hasVisibleFill(config, fillPos, originPos) {
  if (!Number.isFinite(fillPos)) return false;
  if (!config.bar_segments) return fillPos !== originPos;
  const { from, to } = segmentsRange(config.bar_segments.count, originPos, fillPos);
  return to > from;
}

/**
 * Charge flow (`bar.charging_entity`): the root class `chg` (charging) or `dchg` (discharging) lets the CSS run the band over
 * the fill. Only for a readable value and a fill that shows something: an empty bar or an unreadable value stays calm, and
 * a card without the option never gets a class (`view.chargeFlow` is missing then).
 */
function updateChargeFlow(root, config, view, fillPos, originPos) {
  const running = !view.unavailable && hasVisibleFill(config, fillPos, originPos) ? view.chargeFlow : null;
  for (const flow of Object.values(CHARGE_FLOW)) root.classList.toggle(chargeClass(flow), running === flow);
}

/**
 * `bar.gradient`: the gradient of the fill (`--slabton-grad` on the root) and, with segments, the hard-stop one of the segment layer
 * (`--slabton-seg-grad`). It lies over the range of the bar, so the color hangs on the value; the clip of the fill does the rest. The
 * range is the one the bar entity brings (`view.gradientRange`, else `view.scaleRange`), else the configured `min` / `max`.
 */
function updateGradient(refs, config, view) {
  const stops = config.bar_gradient;
  if (!stops) return;
  const range = { ...(view.gradientRange ?? view.scaleRange ?? { min: config.min, max: config.max }), scale: config.bar_scale };
  const direction = scaleDirection(config.orientation === "horizontal", config.direction === "rtl");
  setOrRemoveVar(refs.root, "--slabton-grad", gradientCss(stops, range, { direction }));
  if (refs.segs) setOrRemoveVar(refs.segs, "--slabton-seg-grad", segmentGradientCss(stops, range, { direction, count: config.bar_segments.count }));
}

/**
 * Apply a view model to the DOM.
 * @param {object} refs - result of renderCard
 * @param {object} config - resolved config
 * @param {import("../core/modes/state.js").ModeView} view - mode view model
 * @param {{dragPos?: number|null}} [options] - live drag position override
 */
export function updateView(refs, config, view, options = {}) {
  const { root, handle, content } = refs;
  const horizontal = config.orientation === "horizontal";
  const reversed = config.direction === "rtl";
  const dragging = options.dragPos != null;
  const handlePos = dragging ? options.dragPos : view.pos;
  const fillPos = dragging ? options.dragPos : view.fillPos;

  root.style.setProperty("--slabton-p", String(fillPos));
  // Fill origin (`bar.origin`): 0 = the fill starts at the bar start, as without the option.
  const originPos = Number.isFinite(view.originPos) ? view.originPos : 0;
  root.classList.toggle("org", originPos > 0);
  if (originPos > 0) root.style.setProperty("--slabton-o", String(originPos));
  else root.style.removeProperty("--slabton-o");
  if (config.bar_segments) {
    const { from, to } = segmentsRange(config.bar_segments.count, originPos, fillPos);
    root.style.setProperty("--slabton-seg-k", String(to));
    root.style.setProperty("--slabton-seg-from", String(from));
  }
  const edge = axisFraction(handlePos, horizontal, reversed);
  root.style.setProperty("--slabton-e", String(edge));
  // The bar and fill take the bar color (a threshold of a separate bar value), else the color of the state.
  const activeColor = view.barColor ?? view.color;
  if (activeColor) root.style.setProperty("--slabton-active-color", activeColor);
  else root.style.removeProperty("--slabton-active-color");
  // Text color of the threshold (`thresholds[].text_color`); the explicit text variables still win (styles.js).
  if (view.textColor) root.style.setProperty("--slabton-threshold-text", view.textColor);
  else root.style.removeProperty("--slabton-threshold-text");
  root.classList.toggle("unavailable", Boolean(view.unavailable));
  // `blocked` (gestures locked) can differ from `unavailable` (hint only): a bar attribute that cannot be read.
  root.classList.toggle("blocked", Boolean(view.blocked ?? view.unavailable));
  root.classList.toggle("expired", Boolean(view.expired));
  updateChargeFlow(root, config, view, fillPos, originPos);
  updateGradient(refs, config, view);
  setUnavailableTitle(root, view);

  if (refs.barText) {
    refs.barText.hidden = stripUnitMarks(view.barText) === "";
    setUnitText(refs.barText, view.barText, true);
  }
  if (refs.info) {
    setText(refs.info, view.info);
    refs.info.classList.toggle("info-right", edge < 0.5);
  }

  updateBoundLabels(refs, config, view);
  thinLabels(refs, config);
  updateTarget(refs, config, view);
  updateDouble(refs, config, view);
  setRole(handle, config, view);

  // Timer and clock text changes every second; only the icon (state) change replays an animation.
  const ticks = config.mode === MODE.TIMER || config.mode === MODE.CLOCK;
  const signature = ticks ? `${view.icon}` : `${view.icon}|${view.text}|${view.positionText}`;
  const changed = refs.signature !== null && refs.signature !== signature;
  setContent(refs, config, view);
  updateDial(refs.dial, view.dial);
  refs.signature = signature;
  if (changed && playsOnChange(config.animation)) {
    restartAnimation(config.animation === "fade" ? content : handle);
  }
}

/** Entry of `states` that matches the state of `stateObj`, else null (missing, unavailable or unknown state). */
export function matchState(states, stateObj) {
  if (!states?.length || !stateObj) return null;
  return states.find((entry) => entry.value === stateObj.state) ?? null;
}

/** Handle zone (start, mid, end) of a logical position 0..1: thirds of the bar. */
export function zoneOf(pos) {
  if (!(pos >= 0)) return "start";
  return pos < 1 / 3 ? "start" : pos <= 2 / 3 ? "mid" : "end";
}

export function updateSwitches(refs, config, hass) {
  for (const slot of Object.keys(refs.switches)) {
    const sw = config.switches[slot];
    const stateObj = sw.entity ? hass?.states?.[sw.entity] : null;
    const button = refs.switches[slot];
    button.classList.toggle("active", Boolean(stateObj && ON_STATES.includes(stateObj.state)));
    const entry = matchState(sw.states, stateObj);
    const icon = button.querySelector("ha-icon");
    const wanted = entry?.icon ?? sw.icon;
    if (icon.getAttribute("icon") !== wanted) icon.setAttribute("icon", wanted);
    if (entry?.color) icon.style.setProperty("color", entry.color);
    else icon.style.removeProperty("color");
    const label = entry?.label ?? sw.name;
    if (label) button.setAttribute("aria-label", label);
    else button.removeAttribute("aria-label");
  }
}
