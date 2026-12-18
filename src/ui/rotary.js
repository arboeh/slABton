/*
 * Rotaryshift (mode `rotary`): DOM, styles and behaviour of the dial card. Two arms with a big handle in the middle; the handle is a
 * dial face: up to 8 options stand evenly round it (like the marks of a rotary switch) and the face turns the active one
 * towards the long arm, in line with it; there its label gives way to a lit sign (LED or arrow). A tap on the handle picks the next option of a select, a double tap the previous one, holding it runs through all options on; a slide
 * or a tap towards the long arm (in the direction of the dial) the next, towards the short arm the previous; then the handle falls
 * back. The active option also shows in the long arm. The bar, handle and gestures are those of the traverseshift (`traverse.js`,
 * `createCrossInteraction`); this module owns what is specific to the dial. The card element owns the hass, the action runner and
 * the lifecycle.
 */

import { CARD_CHROME_PX, GRID, GRID_COLUMN_GAP_PX, GRID_COLUMN_PX, GRID_MAX_COLUMNS, TRAVERSE_ICONS } from "../core/constants.js";
import { resolveLanguage, t } from "../core/i18n.js";
import {
  MAX_OPTIONS, dialAngle, ignoredOptions, optionIcon, optionLabel, optionsOf, rotaryHeight, rotaryWidth, stepOption,
} from "../core/rotary.js";
import { CROSS_AXIS, levelDotLayout, levelStep, rotiferaHeight, rotiferaWidth } from "../core/rotifera.js";
import { isUnavailable, warn } from "../core/util.js";
import { createCrossInteraction } from "./interaction.js";
import { headerHtml } from "./render.js";
import { LEVEL_ICON_FALLBACK, crossPathsHtml, crossPiecesHtml, dotsHtml, rotiferaCss, rotiferaGridOptions } from "./rotifera.js";
import { FIRE_MS, knobClass, traverseCss, traverseVars } from "./traverse.js";

/** How long the option the card sent stands in for the state, in ms; then the state shows again (the call failed or was refused). */
export const PENDING_MS = 3000;
/** A second tap on the handle within this many ms makes a double tap (previous option); a single tap waits this long. */
export const DOUBLE_TAP_MS = 280;
/** Height of the header line in px, for the card size. */
const HEADER_HEIGHT_PX = 36;
/** Place of the marks on the dial face, as parts of the handle size: centre of a label, its longest text, its usual text size. */
const LABEL_RADIUS = 0.305;
/** Icons are small and stand further out than texts (which run along the radius and would touch the rim). */
const ICON_RADIUS = 0.32;
const LABEL_EXTENT = 0.34;
const LABEL_FONT = 0.13;
/** Smallest text size on the dial in px, and the width of an average letter in em (letters are set tight, see the style). */
const MIN_LABEL_FONT_PX = 9;
const LETTER_EM = 0.5;
/** Direction of each arm seen from the middle of the handle, in degrees clockwise from the top: where the active option is turned to. */
const ARM_ANGLE = Object.freeze({ up: 0, right: 90, down: 180, left: -90 });
/** The two directions of an orientation: the one that steps back, the one that steps on. */
const AXIS = Object.freeze({ horizontal: { start: "left", end: "right" }, vertical: { start: "up", end: "down" } });

const hasHeader = (config) => config.header_position !== "none" && Boolean(config.name || config.icon);

/**
 * The arm the dial turns towards (long, with the label) and the one back (short), by the direction of the dial: `right` is clockwise, so
 * the long arm lies to the right (horizontal) or up (vertical); `left` to the left or down.
 */
function armsOf(config) {
  const axis = AXIS[config.orientation];
  const horizontal = config.orientation === "horizontal";
  const forward = (config.rotary.direction === "right") === horizontal ? axis.end : axis.start;
  return { forward, back: forward === axis.end ? axis.start : axis.end };
}

/** Angle at which the active option stands: that of the long arm, so its label reads on in line with the arm. */
const anchorOf = (config) => ARM_ANGLE[armsOf(config).forward];

/** Masonry units for `getCardSize` (a rotiferashift is higher: the cross arms; the dots lie round the handle and add nothing). */
export function rotaryCardSize(config, unitPx) {
  const height = config.levels ? rotiferaHeight(config) : rotaryHeight(config);
  return Math.ceil((height + CARD_CHROME_PX + (hasHeader(config) ? HEADER_HEIGHT_PX : 0)) / unitPx);
}

/** Sections grid: columns wide enough for the dial, at least the default. */
export function rotaryGridOptions(config) {
  if (config.levels) return rotiferaGridOptions(config);
  const needed = rotaryWidth(config) + CARD_CHROME_PX;
  const columns = Math.ceil((needed + GRID_COLUMN_GAP_PX) / (GRID_COLUMN_PX + GRID_COLUMN_GAP_PX));
  const wide = Math.min(GRID_MAX_COLUMNS, Math.max(GRID.vertical.columns, columns));
  return { ...GRID.vertical, columns: wide, min_columns: wide };
}

/** Where the arm meets the circle of the handle, seen from the middle of the handle: the arm is as thick as `thickness`, so it is a bit before the rim at its corners; a handle moved `sideways` off the arm (a level step) meets it sooner. */
function fillFrom(config, sideways) {
  const radius = config.handle_size / 2;
  const reach = Math.abs(sideways) + config.thickness / 2;
  return `${Math.max(0, Math.floor(Math.sqrt(Math.max(0, radius ** 2 - reach ** 2))) - 1)}px`;
}

/** CSS custom properties: those of the cross (same names, so its styles apply), sized to the strip; the length of both arms. */
export function rotaryVars(config) {
  const vars = traverseVars({ ...config, styles: {} });
  const forwardIsEnd = armsOf(config).forward === AXIS[config.orientation].end;
  vars["--rt-start"] = `${forwardIsEnd ? config.back_arm_length : config.arm_length}px`;
  vars["--rt-end"] = `${forwardIsEnd ? config.arm_length : config.back_arm_length}px`;
  // The way the axis can go while the handle slides: from the end of the short reach to the end of the long one, through the middle.
  const reach = { before: forwardIsEnd ? config.back_arm_length : config.arm_length, after: forwardIsEnd ? config.arm_length : config.back_arm_length };
  vars["--rt-path-before"] = `${reach.before}px`;
  vars["--rt-path-len"] = `${reach.before + reach.after}px`;
  // The fill starts where the arm meets the round handle at rest.
  vars["--rt-fill-from"] = fillFrom(config, 0);
  const radius = config.handle_size / 2;
  vars["--rt-text-in"] = `${Math.max(0, config.arm_length - radius) + 6}px`;
  if (config.rotary.sign_color) vars["--rt-sign-color"] = config.rotary.sign_color;
  if (config.rotary.arm_font_size) vars["--rt-arm-font"] = `${config.rotary.arm_font_size}px`;
  // A rotiferashift (it has `levels`) adds a cross arm on each side of the bar: the handle sits `--rt-cross` in from the edge across it.
  vars["--tr-cross-w"] = `${config.levels ? rotiferaWidth(config) : rotaryWidth(config)}px`;
  vars["--tr-cross-h"] = `${config.levels ? rotiferaHeight(config) : rotaryHeight(config)}px`;
  if (config.levels) vars["--rt-cross"] = `${config.level_arm_length}px`;
  return { ...vars, ...config.styles };
}

export function rotaryCss() {
  return `${traverseCss()}
    /* The two arms differ in length (the long one carries the label): the handle sits at the end of the start arm. */
    .tr-h .knob { top: 0; left: var(--rt-start); }
    .tr-v .knob { left: 0; top: var(--rt-start); }
    .pc-left { width: calc(var(--rt-start) + var(--tr-knob-w) / 2); }
    .pc-right { width: calc(var(--rt-end) + var(--tr-knob-w) / 2); }
    .pc-up { height: calc(var(--rt-start) + var(--tr-handle) / 2); }
    .pc-down { height: calc(var(--rt-end) + var(--tr-handle) / 2); }
    .pc-left .pc-c { width: var(--rt-start); }
    .pc-right .pc-c { width: var(--rt-end); }
    .pc-up .pc-c { height: var(--rt-start); }
    .pc-down .pc-c { height: var(--rt-end); }
    /* bar_length full (horizontal): the bar is as wide as the card, the long arm takes the surplus; handle and short arm keep their place at their end. */
    .tr.tr-full { width: 100%; min-width: var(--tr-cross-w); }
    .tr.tr-full-right .pc-right { left: calc(var(--rt-start) + var(--tr-knob-w) / 2); width: auto; }
    .tr.tr-full-right .pc-right .pc-c { left: calc(var(--tr-knob-w) / 2); width: auto; }
    .tr.tr-full-left .knob { left: calc(100% - var(--rt-end) - var(--tr-knob-w)); }
    .tr.tr-full-left .pc-left { right: calc(var(--rt-end) + var(--tr-knob-w) / 2); width: auto; }
    .tr.tr-full-left .pc-left .pc-c { right: calc(var(--tr-knob-w) / 2); width: auto; }
    .tr.tr-full-left .k-path { left: calc(100% - var(--rt-end) - var(--tr-knob-w) / 2 - var(--rt-path-before)); }
    /* The dial face on the handle: the marks stand around the middle at their angle, the face turns the active one towards the long arm. */
    .k-dial { position: absolute; inset: 0; pointer-events: none; transform: rotate(var(--rt-rot, 0deg)); transition: transform 320ms cubic-bezier(0.3, 0.7, 0.2, 1); }
    .k-opt {
      position: absolute; left: 50%; top: 50%; display: flex; align-items: center; justify-content: center; white-space: nowrap; line-height: 1;
      opacity: 0.85; font-size: max(${MIN_LABEL_FONT_PX}px, calc(var(--tr-handle) * ${LABEL_FONT})); font-weight: 700; letter-spacing: -0.04em;
      --mdc-icon-size: calc(var(--tr-handle) * 0.2); transition: opacity 150ms;
    }
    /* The icon of an option stands upright whatever the mark's angle and the turn of the face: it turns back by both, on the same curve as the face. */
    .k-opt .o-i { transform: rotate(calc(-1 * var(--rt-rot, 0deg) - var(--mark-rot, 0deg))); transition: transform 320ms cubic-bezier(0.3, 0.7, 0.2, 1); }
    .k-opt .o-t { min-width: 0; max-width: calc(var(--tr-handle) * ${LABEL_EXTENT}); overflow: hidden; text-overflow: clip; }
    .k-opt .o-s { display: none; }
    /* The active option gives its label to the sign: a lit LED or an arrow that points at the arm. */
    .k-opt.on { opacity: 1; }
    .k-opt.on > :not(.o-s) { display: none; }
    .k-opt.on .o-s { display: block; }
    .o-s { color: var(--rt-sign-color, currentColor); }
    .o-s.led { width: calc(var(--tr-handle) * 0.1); height: calc(var(--tr-handle) * 0.1); border-radius: 50%; background: currentColor;
      box-shadow: 0 0 calc(var(--tr-handle) * 0.09) calc(var(--tr-handle) * 0.035) currentColor; }
    .o-s.arrow { --mdc-icon-size: calc(var(--tr-handle) * 0.24); line-height: 0; }
    .k-opt.flip .o-s.arrow { transform: rotate(180deg); }
    .root.blocked .o-s.led { opacity: 0.4; box-shadow: none; }
    .k-sign { position: relative; z-index: 1; --mdc-icon-size: calc(var(--tr-handle) * 0.2); }
    .k-sign[hidden] { display: none; }
    /* The active option as text for screen readers (the status role reads its content, not a label). */
    .k-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    /* The way of the axis: a groove in the arms, darker than their color, behind the handle; always there, so a slide does not bring it out of nothing. */
    .k-path { position: absolute; pointer-events: none; border-radius: 9999px; background: rgba(0, 0, 0, 0.2); }
    .tr-h .k-path { height: max(4px, calc(var(--tr-thickness) * 0.14)); top: calc(var(--tr-cross-h) / 2 - max(4px, calc(var(--tr-thickness) * 0.14)) / 2);
      left: calc(var(--rt-start) + var(--tr-knob-w) / 2 - var(--rt-path-before)); width: var(--rt-path-len); }
    .tr-v .k-path { width: max(4px, calc(var(--tr-thickness) * 0.14)); left: calc(var(--tr-cross-w) / 2 - max(4px, calc(var(--tr-thickness) * 0.14)) / 2);
      top: calc(var(--rt-start) + var(--tr-handle) / 2 - var(--rt-path-before)); height: var(--rt-path-len); }
    /* The axis the dial turns on: a dot in the middle that does not turn; the card icon, when there is one, takes its place. */
    .k-axis { position: absolute; left: 50%; top: 50%; width: calc(var(--tr-handle) * 0.07); height: calc(var(--tr-handle) * 0.07); transform: translate(-50%, -50%);
      border-radius: 50%; background: currentColor; opacity: 0.9; box-shadow: 0 0 0 calc(var(--tr-handle) * 0.02) rgba(0, 0, 0, 0.18); pointer-events: none; }
    .k-sign:not([hidden]) ~ .k-axis { display: none; }
    /* The active option sits in the free part of the long arm; text and icon side by side, text shortened if it does not fit. */
    /* The long arm, the one that shows the active option, is filled in the color of the handle with the theme's text color on it. */
    .pc.pc-on, .pc.pc-on:hover { background: var(--slabton-handle-color, var(--primary-color, #03a9f4)); color: var(--slabton-handle-icon-color, var(--text-primary-color, #fff)); }
    .pc.pc-on:hover { filter: brightness(1.08); }
    /* The fill starts where the round handle at rest meets the arm (a hair under it, so no gap shows), not at its middle. A handle that slides
       away from the arm (--rt-slide, signed, along the bar) takes the start of the fill with it: the fill reaches under the handle, which covers it. */
    .knob { z-index: 2; }
    .pc.pc-on { z-index: 1; --rt-reach: calc(var(--rt-fill-from) + var(--rt-away, 0px)); transition: clip-path 180ms ease-out; }
    .pc.pc-on::before { content: ""; position: absolute; background: inherit; pointer-events: none; }
    .pc-right.pc-on::before, .pc-left.pc-on::before { top: 0; bottom: 0; width: var(--rt-path-before); }
    .pc-up.pc-on::before, .pc-down.pc-on::before { left: 0; right: 0; height: var(--rt-path-before); }
    .pc-right.pc-on::before { right: 100%; } .pc-left.pc-on::before { left: 100%; }
    .pc-down.pc-on::before { bottom: 100%; } .pc-up.pc-on::before { top: 100%; }
    /* --rt-away: how far the handle has slid off the arm (signed so that it only ever shortens the start of the fill). */
    .pc-right.pc-on, .pc-down.pc-on { --rt-away: min(0px, var(--rt-slide, 0px)); }
    .pc-left.pc-on, .pc-up.pc-on { --rt-away: calc(-1 * max(0px, var(--rt-slide, 0px))); }
    .pc-right.pc-on { clip-path: inset(0 0 0 var(--rt-reach)); }
    .pc-left.pc-on { clip-path: inset(0 var(--rt-reach) 0 0); }
    .pc-down.pc-on { clip-path: inset(var(--rt-reach) 0 0 0); }
    .pc-up.pc-on { clip-path: inset(0 0 var(--rt-reach) 0); }
    .tr:has(.knob.dragging) .pc.pc-on { transition: none; }
    .pc-c { padding: 0 6px; box-sizing: border-box; overflow: hidden; }
    /* The short arm only carries an arrow: no padding, so it sits in the middle of the part that shows. Its size is that of the other modes. */
    .pc-back .pc-c { padding: 0; }
    /* The text keeps clear of the way of the axis: it takes the part of the arm beyond the end of that way. */
    .pc-on.pc-right .pc-c { padding-left: var(--rt-text-in); } .pc-on.pc-left .pc-c { padding-right: var(--rt-text-in); }
    .pc-on.pc-down .pc-c { padding-top: var(--rt-text-in); } .pc-on.pc-up .pc-c { padding-bottom: var(--rt-text-in); }
    .pc-left .pc-c, .pc-right .pc-c { flex-direction: row; gap: 5px; }
    .pc-up .pc-c, .pc-down .pc-c { gap: 5px; }
    .pc-t { min-width: 0; overflow: hidden; text-overflow: ellipsis; font-size: var(--rt-arm-font, calc(var(--tr-thickness) * 0.36)); font-weight: 600; }
    .tr-v .pc-t { writing-mode: vertical-rl; transform: rotate(180deg); }
    .pc-c.arrive { animation: slabton-rt-arrive 220ms ease-out; }
    .tr-v .pc-c.arrive { animation-name: slabton-rt-arrive-v; }
    /* The text comes out of the handle: the handle lies left of the right arm and below the upper arm, so from there the move runs the other way. */
    .pc-left .pc-c.arrive { animation-name: slabton-rt-arrive-rev; }
    .pc-up .pc-c.arrive { animation-name: slabton-rt-arrive-v-rev; }
    @keyframes slabton-rt-arrive { from { transform: translateX(-70%); opacity: 0; } to { transform: none; opacity: 1; } }
    @keyframes slabton-rt-arrive-rev { from { transform: translateX(70%); opacity: 0; } to { transform: none; opacity: 1; } }
    @keyframes slabton-rt-arrive-v { from { transform: translateY(-70%); opacity: 0; } to { transform: none; opacity: 1; } }
    @keyframes slabton-rt-arrive-v-rev { from { transform: translateY(70%); opacity: 0; } to { transform: none; opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .k-dial, .k-opt, .k-opt .o-i { transition: none; } .pc-c.arrive { animation: none; } }`;
}

/** Build the dial inside `shadow` and bind its gestures. Same contract as `mountTraverse`. */
export function mountRotary(shadow, config, host) {
  const axis = AXIS[config.orientation];
  const directions = [axis.start, axis.end];
  const { forward, back } = armsOf(config);
  const { wrap, sign: signKind, dial_font_size: dialFont } = config.rotary;
  const delta = { [forward]: 1, [back]: -1 };
  const reachOf = (direction) => (direction === forward ? config.arm_length : config.back_arm_length);
  const horizontal = config.orientation === "horizontal";
  // bar_length full (horizontal only; a vertical one stays auto in the config): the long arm takes the width of the card.
  const full = horizontal && config.bar_length === "full";
  // A level is what the dial shows: the select, the texts and icons of its options and the hold action. A rotaryshift has one level, made of
  // the options of the card; a rotiferashift has `levels`, and a cross (two more arms across the bar) that switches between them.
  const levels = config.levels ?? null;
  const sources = levels ?? [{ entity: config.entity, ...config.rotary, hold_action: config.hold_action }];
  const cross = levels ? CROSS_AXIS[config.orientation] : null;
  const crossDirections = cross ? [cross.previous, cross.next] : [];
  let levelIndex = levels ? config.start_level : 0;
  const level = () => sources[levelIndex];
  // The dots of the levels: an arc round the handle that starts at the long arm (the active one); none with `hide`.
  const dotRing = levels && config.level_dots !== "hide"
    ? levelDotLayout(levels.length, ARM_ANGLE[forward], config.orientation, config.level_dots_side,
      { handle: config.handle_size, thickness: config.thickness, arm: config.level_arm_length })
    : null;
  const piece = (direction) => `<button type="button" class="pc pc-${direction}${direction === forward ? " pc-on" : " pc-back"}" data-dir="${direction}"><span class="pc-c"><ha-icon class="pc-i"></ha-icon><span class="pc-t" hidden></span></span></button>`;
  shadow.innerHTML = `
    <style>${rotaryCss()}${levels ? rotiferaCss() : ""}</style>
    <ha-card${config.card_frame === false ? ' class="no-frame"' : ""}>
      <div class="root">
        ${headerHtml(config)}
        <div class="tr ${horizontal ? "tr-h" : "tr-v"}${levels ? " tr-x" : ""}${full ? ` tr-full tr-full-${forward === axis.end ? "right" : "left"}` : ""}">
          <div class="tr-bg"><i class="${horizontal ? "h" : "v"}"></i>${levels ? `<i class="${horizontal ? "v" : "h"}"></i>` : ""}</div>
          ${directions.map(piece).join("")}
          ${cross ? crossPiecesHtml(cross) : ""}
          <i class="tr-edge ${horizontal ? "h" : "v"}"></i>${levels ? `<i class="tr-edge ${horizontal ? "v" : "h"}"></i>` : ""}
          <div class="k-path"></div>${cross ? crossPathsHtml(cross) : ""}
          ${dotsHtml(dotRing)}
          <div class="${knobClass(config)}" role="status"><div class="k-dial" aria-hidden="true"></div><ha-icon class="k-icon k-sign" hidden></ha-icon><i class="k-axis"></i><span class="k-sr"></span></div>
        </div>
      </div>
    </ha-card>`;
  const root = shadow.querySelector(".root");
  const knob = shadow.querySelector(".knob");
  const dial = shadow.querySelector(".k-dial");
  const sign = shadow.querySelector(".k-sign");
  const dots = [...shadow.querySelectorAll(".rf-dot")];
  const pieces = Object.fromEntries([...directions, ...crossDirections].map((direction) => [direction, shadow.querySelector(`.pc-${direction}`)]));
  const armBox = shadow.querySelector(`.pc-${forward} .pc-c`);
  const armIcon = armBox.querySelector(".pc-i");
  const armText = armBox.querySelector(".pc-t");
  const headerIcon = shadow.querySelector(".header-icon");
  if (headerIcon && config.icon) headerIcon.setAttribute("icon", config.icon);
  shadow.querySelector(`.pc-${back} .pc-i`).setAttribute("icon", TRAVERSE_ICONS[back]);

  const anchor = anchorOf(config);
  // The dial turns the way of its direction (right: clockwise, to the next option), so the options stand round it the other way.
  const spin = config.rotary.direction === "right" ? 1 : -1;
  // In the middle of the handle: the card's own icon, upright.
  if (config.icon) {
    sign.setAttribute("icon", config.icon);
    sign.hidden = false;
  }
  const timers = new Set();
  let stateObj;
  let blocked = false;
  let lang = "en";
  let pending = null;
  let tapTimer = null;
  let shown = null;
  let faceKey = null;
  let turn = 0;
  let hass = null;
  // Entities that have more options than the dial turns through: said once each.
  const warnedIgnored = new Set();

  const options = () => optionsOf(stateObj);
  /** The option shown: the one the card sent while the state has not come back, else the state. */
  const current = () => pending?.option ?? stateObj?.state ?? "";
  const labelOf = (option) => (option ? optionLabel(option, level().labels) : "");

  const setIcon = (el, icon) => {
    el.hidden = !icon;
    if (icon) el.setAttribute("icon", icon);
    else el.removeAttribute("icon");
  };

  /** What `option` shows as: its icon with `show: icon` (when it has one), else its text. Never both. */
  function partsOf(option) {
    const icon = level().show === "icon" ? optionIcon(option, level().icons) : null;
    return { icon, text: icon ? "" : labelOf(option) };
  }

  /** The name of the level at `index`: its own, else the name of its select, else its number. */
  const levelName = (index) => sources[index].name ?? hass?.states?.[sources[index].entity]?.attributes?.friendly_name ?? String(index + 1);
  /** What the status says: the active option; with levels the level in front of it. */
  const spoken = () => (levels ? t(lang, "rotifera.status", { level: levelName(levelIndex), option: labelOf(current()) }) : labelOf(current()));
  /** Index of the level behind the cross arm `direction`, or null at the end of the levels. */
  const neighbourOf = (direction) => (cross ? levelStep(levelIndex, direction === cross.next ? 1 : -1, sources.length) : null);
  const isCross = (direction) => crossDirections.includes(direction);

  /** The long arm shows `option` as icon or text; with nothing to show it keeps the arrow of its direction. */
  function showArm(option) {
    const { icon, text } = partsOf(option);
    armText.hidden = !text;
    armText.textContent = text;
    setIcon(armIcon, icon ?? (text ? null : TRAVERSE_ICONS[forward]));
    if (option === shown) return;
    shown = option;
    armBox.classList.remove("arrive");
    void armBox.offsetWidth; // restart the move from the handle into the arm
    armBox.classList.add("arrive");
  }

  /** One mark of the dial face (a span): its text or icon along its radius, and the sign that takes its place while it is the active one. */
  function markOf(option, index, count) {
    const size = config.handle_size;
    const angle = -spin * dialAngle(index, count);
    const rad = (angle * Math.PI) / 180;
    const doc = shadow.ownerDocument;
    const item = doc.createElement("span");
    item.className = "k-opt";
    item.dataset.option = option;
    const { icon, text } = partsOf(option);
    if (icon) {
      const el = doc.createElement("ha-icon");
      el.className = "o-i";
      el.setAttribute("icon", icon);
      item.append(el);
    } else {
      const el = doc.createElement("span");
      el.className = "o-t";
      el.textContent = text;
      // A long text is set smaller to fit its place on the radius.
      const base = dialFont ?? LABEL_FONT * size;
      const fit = (LABEL_EXTENT * size) / (Math.max(1, [...text].length) * LETTER_EM);
      if (dialFont || fit < base) el.style.fontSize = `${Math.min(base, Math.max(MIN_LABEL_FONT_PX, fit)).toFixed(1)}px`;
      item.append(el);
    }
    if (signKind === "arrow") {
      const el = doc.createElement("ha-icon");
      el.className = "o-s arrow";
      el.setAttribute("icon", "mdi:arrow-right");
      item.append(el);
    } else {
      const el = doc.createElement("i");
      el.className = "o-s led";
      item.append(el);
    }
    // The text runs along the radius, outwards; with the long arm to the left (or below when vertical) it runs inwards, so it reads upright.
    // Vertical text always reads upwards (bottom to top), so it runs inwards when the long arm is below.
    const inwards = armsOf(config).forward === (horizontal ? axis.start : axis.end);
    item.classList.toggle("flip", inwards);
    const radius = icon ? ICON_RADIUS : LABEL_RADIUS;
    const x = (radius * size * Math.sin(rad)).toFixed(1);
    const y = (-radius * size * Math.cos(rad)).toFixed(1);
    const markRot = angle - 90 + (inwards ? 180 : 0);
    item.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${angle - 90}deg)${inwards ? " rotate(180deg)" : ""}`;
    // The icon turns back by the angle of its mark (and, in CSS, by the turn of the face), so it always stands upright.
    item.style.setProperty("--mark-rot", `${markRot}deg`);
    return item;
  }

  /** The face has one mark per option; it is built again only when the options (or their texts) change. */
  function buildFace() {
    const list = options();
    const key = list.join("\u0000");
    if (key === faceKey) return;
    faceKey = key;
    dial.replaceChildren(...list.map((option, index) => markOf(option, index, list.length)));
  }

  /** Turn the dial face so that the mark of `option` stands on the side of the long arm (the short way round). */
  function showKnob(option) {
    for (const el of dial.children) el.classList.toggle("on", el.dataset.option === option);
    const list = options();
    const index = list.indexOf(option);
    if (index >= 0) {
      const target = anchor + spin * dialAngle(index, list.length);
      turn = target + 360 * Math.round((turn - target) / 360);
      knob.style.setProperty("--rt-rot", `${turn}deg`);
    }
    knob.querySelector(".k-sr").textContent = spoken();
  }

  function render() {
    buildFace();
    showKnob(current());
    showArm(current());
  }

  function labelPieces() {
    for (const direction of directions) {
      const el = pieces[direction];
      el.setAttribute("aria-label", t(lang, direction === forward ? "rotary.next" : "rotary.previous"));
      if (blocked) el.setAttribute("aria-disabled", "true");
      else el.removeAttribute("aria-disabled");
    }
  }

  function flash(el) {
    el.classList.remove("fire");
    void el.offsetWidth; // restart the animation on a quick second step
    el.classList.add("fire");
    const timer = setTimeout(() => {
      el.classList.remove("fire");
      timers.delete(timer);
    }, FIRE_MS);
    timers.add(timer);
  }

  const targetOf = (direction) => stepOption(options(), current(), delta[direction], wrap);

  /** Drop a tap on the handle that still waits for its double. */
  function dropTap() {
    if (!tapTimer) return;
    clearTimeout(tapTimer);
    timers.delete(tapTimer);
    tapTimer = null;
  }

  /** Select the next (`+1`) or previous option: from the option the card sent last, so quick steps do not wait for the state. */
  function step(direction) {
    if (blocked || !(Object.hasOwn(delta, direction))) return;
    // Another way of stepping (an arm, a slide) answers a tap on the handle that still waits for its double: that tap is dropped.
    dropTap();
    const option = targetOf(direction);
    if (option == null) return;
    const mine = { option };
    pending = mine;
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (pending !== mine) return;
      pending = null;
      render();
    }, PENDING_MS);
    timers.add(timer);
    flash(pieces[direction]);
    flash(knob);
    const { entity } = level();
    host.run({
      action: "perform-action",
      perform_action: `${entity.split(".")[0]}.select_option`,
      data: { option },
      target: { entity_id: entity },
    });
    render();
  }

  /** Fill the cross arms (the icon of the level behind each; at the end of the levels the arm is gone) and light the dot of the level. */
  function renderCross() {
    if (!cross) return;
    const tr = shadow.querySelector(".tr");
    for (const direction of crossDirections) {
      const el = pieces[direction];
      const index = neighbourOf(direction);
      const toPrevious = direction === cross.previous;
      el.classList.toggle("gone", index == null);
      shadow.querySelector(`.k-path-${direction}`).classList.toggle("gone", index == null);
      tr.classList.toggle(`no-${direction}`, index == null);
      if (index != null) setIcon(el.querySelector(".pc-i"), sources[index].icon ?? LEVEL_ICON_FALLBACK);
      el.setAttribute("aria-label", index == null ? "" : t(lang, toPrevious ? "rotifera.previous" : "rotifera.next", { name: levelName(index) }));
      el.tabIndex = index == null ? -1 : 0;
    }
    dots.forEach((dot, index) => dot.classList.toggle("on", index === levelIndex));
  }

  /** Update the state of the active level from the last hass: its entity, the pending option, whether the dial can be used. */
  function syncState() {
    const { entity } = level();
    stateObj = hass?.states?.[entity];
    if (pending && stateObj?.state === pending.option) pending = null;
    blocked = (!config.allow_unavailable_actions && isUnavailable(stateObj)) || options().length === 0;
    if (!warnedIgnored.has(entity) && ignoredOptions(stateObj) > 0) {
      warnedIgnored.add(entity);
      warn(`${entity} has more options than a rotaryshift turns through: the first ${MAX_OPTIONS} are used, ${ignoredOptions(stateObj)} ignored`);
    }
    root.classList.toggle("blocked", blocked);
  }

  /** Switch to the level behind the cross arm `direction`: its select takes the dial; nothing is sent. At the end of the levels nothing happens. */
  function changeLevel(direction) {
    const index = neighbourOf(direction);
    if (index == null) return;
    dropTap();
    // What belonged to the old level (an option sent and not yet reported back, the face, the text of the arm) does not carry over.
    pending = null;
    shown = null;
    faceKey = null;
    levelIndex = index;
    flash(pieces[direction]);
    flash(knob);
    syncState();
    labelPieces();
    render();
    renderCross();
  }

  /** A direction fired (tap, slide release, key, repeat): a cross arm switches the level, an arm along the bar steps the option. */
  const fire = (direction) => (isCross(direction) ? changeLevel(direction) : step(direction));

  /**
   * The handle follows `direction` (by the finger, or all the way for a press): along the bar it turns the dial to the option it would pick,
   * across the bar (a rotiferashift, with a level behind it) it only moves.
   */
  function preview(direction, dx, dy) {
    const along = Object.hasOwn(delta, direction);
    const across = isCross(direction) && neighbourOf(direction) != null;
    const valid = along || across;
    const follows = valid && (dx !== 0 || dy !== 0);
    knob.classList.toggle("dragging", follows);
    let move = 0;
    if (along) move = (direction === axis.end ? 1 : -1) * (follows ? Math.min(reachOf(direction), Math.abs(horizontal ? dx : dy)) : reachOf(direction));
    let sideways = 0;
    if (across) sideways = (direction === "down" || direction === "right" ? 1 : -1) * (follows ? Math.min(config.level_arm_length, Math.abs(horizontal ? dy : dx)) : config.level_arm_length);
    knob.style.setProperty("--tr-x", `${horizontal ? move : sideways}px`);
    knob.style.setProperty("--tr-y", `${horizontal ? sideways : move}px`);
    knob.parentElement.style.setProperty("--rt-slide", `${move}px`);
    knob.parentElement.style.setProperty("--rt-fill-from", fillFrom(config, sideways));
    // While the handle moves the dial turns to the option it would pick, the arm keeps the one that is set.
    const target = along ? targetOf(direction) : null;
    showKnob(target ?? current());
  }

  /** The hold action of the long arm: it runs instead of the steps. */
  function holdAction(direction) {
    const action = level().hold_action;
    if (blocked || direction !== forward || !action) return;
    flash(pieces[direction]);
    flash(knob);
    host.run(action);
  }

  /** A tap on the handle: one tap steps on once the double-tap time has passed, a second tap within it steps back instead. */
  function handleTap() {
    if (tapTimer) {
      dropTap();
      step(back);
      return;
    }
    tapTimer = setTimeout(() => {
      timers.delete(tapTimer);
      tapTimer = null;
      step(forward);
    }, DOUBLE_TAP_MS);
    timers.add(tapTimer);
  }

  const interaction = createCrossInteraction({
    handle: knob,
    pieces,
    root,
    // Holding the long arm runs `hold_action` once when there is one; without it (and on the short arm) the hold steps on.
    // A cross arm has no hold: holding it does nothing (the level is no action that could repeat).
    holdMode: (direction) => (blocked || !(Object.hasOwn(delta, direction)) ? "none" : direction === forward && level().hold_action ? "once" : "repeat"),
    onPreview: preview,
    onFire: fire,
    onHandleTap: handleTap,
    onHandleHold: () => step(forward),
    onHold: holdAction,
  });

  labelPieces();
  render();
  renderCross();
  // The arms slide only after the first paint: the card does not animate in from its starting state.
  if (cross) requestAnimationFrame(() => shadow.querySelector(".tr")?.classList.add("rf-ready"));

  return {
    update(next) {
      hass = next;
      lang = resolveLanguage(next);
      syncState();
      labelPieces();
      render();
      renderCross();
    },
    cancel() {
      // The card left the page (or lost the gesture): a tap still waiting for its double does not step on afterwards.
      dropTap();
      interaction.cancel();
    },
    destroy() {
      interaction.destroy();
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
    },
  };
}
