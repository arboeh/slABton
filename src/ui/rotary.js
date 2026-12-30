// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Rotaryshift (mode `rotary`): DOM, styles and behaviour of the dial card. Two arms with a big handle in the middle; the handle is a
 * dial face: up to 8 options stand evenly round it (like the marks of a rotary switch) and the face turns the active one
 * towards the long arm, in line with it; there its label gives way to a lit sign (LED or arrow). A tap on the handle picks the next option of a select, a double tap the previous one, holding it runs through all options on; a slide
 * or a tap towards the long arm (in the direction of the dial) the next, towards the short arm the previous; then the handle falls
 * back. On a handle of `DIRECT_MIN_HANDLE_PX` or more, a tap on the sector of another option selects it at once (`direct_select`). The active option also shows in the long arm. The bar, handle and gestures are those of the traverseshift (`traverse.js`,
 * `createCrossInteraction`); this module owns what is specific to the dial. The card element owns the hass, the action runner and
 * the lifecycle.
 */

import { saveLevel } from "../core/remember.js";
import { MODE, TRAVERSE_ICONS } from "../core/constants.js";
import { resolveLanguage, t } from "../core/i18n.js";
import { fanPath, levelBadge, levelColor, levelIcon, planumOptions, planumSources } from "../core/planum.js";
import {
  DIRECT_MIN_HANDLE_PX, MAX_OPTIONS, dialAngle, dialHit, ignoredOptions, optionIcon, optionLabel, optionsOf, stepOption,
} from "../core/rotary.js";
import { LEVEL_PLACES,
  CROSS_AXIS, LEVEL_ARM, LEVEL_ARM_ANGLE, levelRule, levelSign, levelStep, levelTurn, oppositeLevel, ringOf, slotAngle, PLACE_COLORS,
} from "../core/rotifera.js";
import { RULE_ANIMATIONS } from "../core/rules.js";
import { isUnavailable, warn } from "../core/util.js";
import { hintText, setHint } from "./hint.js";
import { createCrossInteraction } from "./interaction.js";
import { openRing } from "./rotifera.js";
import {
  AXIS, LABEL_EXTENT, LABEL_FONT, MIN_LABEL_FONT_PX, anchorOf, armsOf, dialMark, fillFrom, rotaryMarkup,
} from "./rotary-view.js";
import { mountPlanumItems } from "./planum.js";
import { armEnds, fitRingText, placeWidth, setIcon } from "./ring.js";
import { FIRE_MS, traverseCss } from "./traverse.js";

// The numbers of the card (size, grid, custom properties) are in `rotary-view.js`; they are part of this module's interface.
export { rotaryCardSize, rotaryGridOptions, rotaryVars } from "./rotary-view.js";

const SVG_NS = "http://www.w3.org/2000/svg";
/** How long the option the card sent stands in for the state, in ms; then the state shows again (the call failed or was refused). */
export const PENDING_MS = 3000;
/** A second tap on the handle within this many ms makes a double tap (previous option); a single tap waits this long. */
export const DOUBLE_TAP_MS = 280;
/** How long the dial face takes to turn to another option, in ms; meanwhile the ring takes no tap. */
export const SPIN_MS = 320;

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
    .k-dial { position: absolute; inset: 0; pointer-events: none; transform: rotate(var(--rt-rot, 0deg)); transition: transform ${SPIN_MS}ms cubic-bezier(0.3, 0.7, 0.2, 1); }
    /* The fan of a planumshift (one piece for each level that needs attention) turns with the face; see planumCss for its look. */
    .k-fan { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; transform: rotate(var(--rt-rot, 0deg));
      transition: transform ${SPIN_MS}ms cubic-bezier(0.3, 0.7, 0.2, 1); }
    .k-opt {
      position: absolute; left: 50%; top: 50%; display: flex; align-items: center; justify-content: center; white-space: nowrap; line-height: 1;
      opacity: 0.85; font-size: max(${MIN_LABEL_FONT_PX}px, calc(var(--tr-handle) * ${LABEL_FONT})); font-weight: 700; letter-spacing: -0.04em;
      --mdc-icon-size: calc(var(--tr-handle) * 0.2); transition: opacity 150ms;
    }
    /* The icon of an option stands upright whatever the mark's angle and the turn of the face: it turns back by both, on the same curve as the face. */
    .k-opt .o-i { transform: rotate(calc(-1 * var(--rt-rot, 0deg) - var(--mark-rot, 0deg))); transition: transform ${SPIN_MS}ms cubic-bezier(0.3, 0.7, 0.2, 1); }
    .k-opt .o-t { line-height: 1.3; min-width: 0; max-width: calc(var(--tr-handle) * ${LABEL_EXTENT}); overflow: hidden; text-overflow: clip; }
    .k-opt.turned .o-t { transform: rotate(180deg); }
    .k-opt .o-s { display: none; }
    /* The active option gives its label to the sign: a lit LED or an arrow that points at the arm. */
    .k-opt.on { opacity: 1; }
    .k-opt.on > :not(.o-s) { display: none; }
    .k-opt.on .o-s { display: block; }
    /* A mouse over a mark that a tap selects (the card sets .pick): a hand instead of the grab of the handle. */
    .knob.pick:not(.dragging) { cursor: pointer; }
    .o-s { color: var(--rt-sign-color, currentColor); }
    .o-s.led { width: calc(var(--tr-handle) * 0.1); height: calc(var(--tr-handle) * 0.1); border-radius: 50%; background: currentColor;
      box-shadow: 0 0 calc(var(--tr-handle) * 0.09) calc(var(--tr-handle) * 0.035) currentColor; }
    .o-s.arrow { --mdc-icon-size: calc(var(--tr-handle) * 0.24); line-height: 0; }
    .k-opt.flip .o-s.arrow { transform: rotate(180deg); }
    .root.blocked .o-s.led { opacity: 0.4; box-shadow: none; }
    /* The active option as text for screen readers (the status role reads its content, not a label). */
    .k-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    /* The way of the axis: a groove in the arms, darker than their color, behind the handle; always there, so a slide does not bring it out of nothing. */
    .k-path { position: absolute; pointer-events: none; border-radius: 9999px; background: rgba(0, 0, 0, 0.2); }
    .tr-h .k-path { height: max(4px, calc(var(--tr-thickness) * 0.14)); top: calc(var(--tr-cross-h) / 2 - max(4px, calc(var(--tr-thickness) * 0.14)) / 2);
      left: calc(var(--rt-start) + var(--tr-knob-w) / 2 - var(--rt-path-before)); width: var(--rt-path-len); }
    .tr-v .k-path { width: max(4px, calc(var(--tr-thickness) * 0.14)); left: calc(var(--tr-cross-w) / 2 - max(4px, calc(var(--tr-thickness) * 0.14)) / 2);
      top: calc(var(--rt-start) + var(--tr-handle) / 2 - var(--rt-path-before)); height: var(--rt-path-len); }
    /* The axis the dial turns on: a dot in the middle that does not turn. */
    .k-axis { position: absolute; left: 50%; top: 50%; width: calc(var(--tr-handle) * 0.07); height: calc(var(--tr-handle) * 0.07); transform: translate(-50%, -50%);
      border-radius: 50%; background: currentColor; opacity: 0.9; box-shadow: 0 0 0 calc(var(--tr-handle) * 0.02) rgba(0, 0, 0, 0.18); pointer-events: none; }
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
    /* The inner end of the long arm is square: where the fill reaches under the handle or into the crossing no round corner shows. */
    .pc-right.pc-on { border-radius: 0 var(--tr-radius) var(--tr-radius) 0; } .pc-left.pc-on { border-radius: var(--tr-radius) 0 0 var(--tr-radius); }
    .pc-down.pc-on { border-radius: 0 0 var(--tr-radius) var(--tr-radius); } .pc-up.pc-on { border-radius: var(--tr-radius) var(--tr-radius) 0 0; }
    .pc-right.pc-on { clip-path: inset(0 0 0 var(--rt-reach)); }
    .pc-left.pc-on { clip-path: inset(0 var(--rt-reach) 0 0); }
    .pc-down.pc-on { clip-path: inset(var(--rt-reach) 0 0 0); }
    .pc-up.pc-on { clip-path: inset(0 0 var(--rt-reach) 0); }
    .tr:has(.knob.dragging) .pc.pc-on { transition: none; }
    .pc-c { padding: 0 6px; box-sizing: border-box; overflow: hidden; }
    /* The short arm only carries an arrow: no padding, so it sits in the middle of the part that shows. Its size is that of the other modes. */
    .pc-back .pc-c { padding: 0; }
    /* ...and it sits where the icons of the cross arms sit: in a square box (as thick as the arm, so concentric with the round end) at the outer end,
       not in the middle of the whole arm: the same distance from the round end whatever the length of the arm. */
    .tr { --rt-icon-in: var(--slabton-arm-icon-inset, calc(var(--tr-thickness) / 2)); --rt-text-end: var(--slabton-arm-text-inset, calc(var(--tr-thickness) / 2)); --rt-end-box: calc(var(--rt-icon-in) * 2); }
    .pc-back.pc-left .pc-c { width: min(var(--rt-start), var(--rt-end-box)); }
    .pc-back.pc-right .pc-c { width: min(var(--rt-end), var(--rt-end-box)); }
    .pc-back.pc-up .pc-c { height: min(var(--rt-start), var(--rt-end-box)); }
    .pc-back.pc-down .pc-c { height: min(var(--rt-end), var(--rt-end-box)); }
    /* The text of the long arm stands at the outer end too: it ends half a thickness from the round end (as the middle of an icon does) and runs
       inwards; the padding on the inner side keeps it clear of the way of the axis (--rt-text-in). */
    .pc-on.pc-right .pc-c { padding-left: var(--rt-text-in); padding-right: var(--rt-text-end); justify-content: flex-end; }
    .pc-on.pc-left .pc-c { padding-right: var(--rt-text-in); padding-left: var(--rt-text-end); justify-content: flex-start; }
    .pc-on.pc-down .pc-c { padding-top: var(--rt-text-in); padding-bottom: var(--rt-text-end); justify-content: flex-end; }
    .pc-on.pc-up .pc-c { padding-bottom: var(--rt-text-in); padding-top: var(--rt-text-end); justify-content: flex-start; }
    /* A text that does not fit into that part (the card sets .wide, see fitArmText) takes the whole free arm, from the rim of the handle at rest
       to 6 px from the end: the handle only covers it while it is slid. */
    .pc-on.pc-right .pc-c.wide { padding-left: 6px; } .pc-on.pc-left .pc-c.wide { padding-right: 6px; }
    .pc-on.pc-down .pc-c.wide { padding-top: 0; } .pc-on.pc-up .pc-c.wide { padding-bottom: 0; }
    /* Still cut (.tight): the text gives up its distance from the round end as well and keeps 6 px. */
    .pc-on.pc-right .pc-c.tight { padding-right: 6px; } .pc-on.pc-left .pc-c.tight { padding-left: 6px; }
    .pc-on.pc-down .pc-c.tight { padding-bottom: 6px; } .pc-on.pc-up .pc-c.tight { padding-top: 6px; }
    /* The active arm with an icon and no text: the icon sits like the one of the short arm, its middle --rt-icon-in from the round end
       (an icon is 24px unless set, so half of it is taken off). */
    .pc-on.pc-right .pc-c.iconly { padding-right: max(0px, calc(var(--rt-icon-in) - 12px)); } .pc-on.pc-left .pc-c.iconly { padding-left: max(0px, calc(var(--rt-icon-in) - 12px)); }
    .pc-on.pc-down .pc-c.iconly { padding-bottom: max(0px, calc(var(--rt-icon-in) - 12px)); } .pc-on.pc-up .pc-c.iconly { padding-top: max(0px, calc(var(--rt-icon-in) - 12px)); }
    .pc-left .pc-c, .pc-right .pc-c { flex-direction: row; gap: 5px; }
    .pc-up .pc-c, .pc-down .pc-c { gap: 5px; }
    .pc-t { min-width: 0; line-height: 1.3; overflow: hidden; text-overflow: ellipsis; font-size: var(--rt-arm-font, calc(var(--tr-thickness) * 0.36)); font-weight: 600; }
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
    @media (prefers-reduced-motion: reduce) { .k-dial, .k-fan, .k-opt, .k-opt .o-i { transition: none; } .pc-c.arrive { animation: none; } }`;
}

/** The middle of the handle that shows no hover text, as a part of the handle. */
const HINT_CENTER_PART = 0.18;

/** Build the dial inside `shadow` and bind its gestures. Same contract as `mountTraverse`. */
export function mountRotary(shadow, config, host) {
  const axis = AXIS[config.orientation];
  const directions = [axis.start, axis.end];
  const { forward, back } = armsOf(config);
  const { wrap } = config.rotary;
  const delta = { [forward]: 1, [back]: -1 };
  const reachOf = (direction) => (direction === forward ? config.arm_length : config.back_arm_length);
  const horizontal = config.orientation === "horizontal";
  // A level is what the dial shows: the select, the texts and icons of its options and the hold action. A rotaryshift has one level, made of
  // the options of the card; a rotiferashift has `levels`, and a cross (two more arms across the bar) that switches between them.
  // A planumshift has `levels`, too, but no selects: the options of its dial are the levels themselves (a level is a page of the ring, see
  // `mountPlanumItems`), turning the dial switches the page and sends nothing; it has no cross arms.
  const planum = config.mode === MODE.PLANUM;
  const levels = planum ? null : (config.levels ?? null);
  const planeOptions = planum ? planumOptions(config) : null;
  // The levels of a planumshift take their icon from the states (`levels[].states`): its sources are made again with each hass.
  let sources = planum ? planumSources(config) : (levels ?? [{ entity: config.entity, ...config.rotary, hold_action: config.hold_action }]);
  const cross = levels ? CROSS_AXIS[config.orientation] : null;
  const crossDirections = cross ? [cross.previous, cross.next] : [];
  let levelIndex = levels || planum ? config.start_level : 0;
  const level = () => sources[levelIndex];
  shadow.innerHTML = rotaryMarkup(config, rotaryCss());
  const root = shadow.querySelector(".root");
  const track = shadow.querySelector(".tr");
  const knob = shadow.querySelector(".knob");
  const dial = shadow.querySelector(".k-dial");
  // The fan of a planumshift: a piece round the middle for each level that needs attention (null on the other modes).
  const fan = shadow.querySelector(".k-fan");
  const items = planum ? mountPlanumItems(shadow, config, host) : null;
  // The ring of a rotiferashift: the box with the places of the levels (one each, in the order of the levels).
  const ringBox = shadow.querySelector(".rf-dots");
  const places = [...shadow.querySelectorAll(".rf-place")];
  const segments = [...shadow.querySelectorAll(".rf-seg")];
  const ring = levels ? ringOf(config) : null;
  // The cross arm that carries the active level, the angle it stands at and the way the places run round the ring.
  const activeArm = cross ? LEVEL_ARM[config.orientation][config.level_arm_side] : null;
  const armAngle = activeArm ? LEVEL_ARM_ANGLE[activeArm] : 0;
  const way = levelSign(config.level_direction);
  shadow.querySelectorAll(".rf-frame").forEach((frame) => frame.setAttribute("transform", `rotate(${armAngle}) scale(${way} 1)`));
  // How many places the ring has turned since the start: the places of the levels are counted from the active one.
  let ringTurn = 0;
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
  const timers = new Set();
  let stateObj;
  let blocked = false;
  let lang = "en";
  let pending = null;
  let tapTimer = null;
  // Where the mouse rests on the handle (client px), for its cursor.
  let hover = null;
  let shown = null;
  let faceKey = null;
  let turn = 0;
  // When the face comes to rest after its last turn; the first position is set without one.
  let spinEnd = 0;
  let placed = false;
  let hass = null;
  // Entities that have more options than the dial turns through: said once each.
  const warnedIgnored = new Set();

  const options = () => planeOptions ?? optionsOf(stateObj);
  /** The option shown: the one the card sent while the state has not come back, else the state; on a planumshift the active level. */
  const current = () => (planum ? String(levelIndex) : (pending?.option ?? stateObj?.state ?? ""));
  const labelOf = (option) => (option ? optionLabel(option, level().labels) : "");

  /** What `option` shows as: its icon with `show: icon` (when it has one), else its text. Never both. */
  function partsOf(option) {
    const icon = level().show === "icon" ? optionIcon(option, level().icons) : null;
    return { icon, text: icon ? "" : labelOf(option) };
  }

  /** The name of the level at `index`: its own, else the name of its select, else its number. */
  const levelName = (index) => sources[index].name ?? hass?.states?.[sources[index].entity]?.attributes?.friendly_name ?? String(index + 1);
  /** The badge of the level `index` of a planumshift (`{ color }`), or null: none on the other modes. */
  const badgeOf = (index) => (planum ? levelBadge(config.levels[index], hass?.states) : null);
  /** What the status says: the active option; with levels the level in front of it; a planumshift adds the levels that carry a badge. */
  function spoken() {
    if (levels) return t(lang, "rotifera.status", { level: levelName(levelIndex), option: labelOf(current()) });
    if (!planum) return labelOf(current());
    const flagged = sources.flatMap((_, index) => (badgeOf(index) ? [levelName(index)] : []));
    return flagged.length === 0 ? labelOf(current()) : `${labelOf(current())}. ${t(lang, "planum.attention", { levels: flagged.join(", ") })}`;
  }
  /** Index of the level behind the cross arm `direction`, or null at the end of the levels. */
  const neighbourOf = (direction) => (cross ? levelStep(levelIndex, direction === cross.next ? 1 : -1, sources.length, config.level_wrap) : null);
  const isCross = (direction) => crossDirections.includes(direction);

  /** The long arm shows `option` as icon or text; with nothing to show it keeps the arrow of its direction. */
  function showArm(option) {
    const { icon, text } = partsOf(option);
    armText.hidden = !text;
    armText.textContent = text;
    setIcon(armIcon, icon ?? (text ? null : TRAVERSE_ICONS[forward]));
    armBox.classList.toggle("iconly", !text);
    // An arm that shows an icon only says what it shows when the mouse rests on it.
    setHint(pieces[forward], text || !option ? null : labelOf(option));
    if (option === shown) return;
    shown = option;
    armBox.classList.remove("arrive");
    void armBox.offsetWidth; // restart the move from the handle into the arm
    armBox.classList.add("arrive");
  }

  /**
   * The text of the long arm waits beyond the way of the handle (`--rt-text-in`), which leaves room for few letters. A text that is cut there
   * takes the whole free arm instead (`.wide`), and if that is not enough it also gives up its distance from the round end (`.tight`); only a text
   * that is cut even then keeps its ellipsis. No layout (a detached card): nothing to do.
   */
  function fitArmText() {
    armBox.classList.remove("wide", "tight");
    if (armText.hidden) return;
    const isCut = () => (horizontal ? armText.scrollWidth > armText.clientWidth : armText.scrollHeight > armText.clientHeight);
    for (const step of ["wide", "tight"]) {
      if (!isCut()) return;
      armBox.classList.add(step);
    }
  }

  /**
   * What the mark of `option` shows. A level of a planumshift also brings its icon along for the case that its name does not fit, and its
   * name is then set as small as it takes instead of being cut.
   */
  function markParts(option) {
    const parts = partsOf(option);
    return planum ? { ...parts, level: true, fallbackIcon: levelIcon(config.levels[Number(option)], hass?.states) } : parts;
  }

  /** The face has one mark per option; it is built again only when the options (or their texts) change. */
  function buildFace() {
    const list = options();
    // The icons are part of the key: the icon of a level can change with a state (`levels[].states` of a planumshift).
    const marks = list.map(markParts);
    const key = list.map((option, index) => `${option}\u0001${marks[index].icon ?? ""}\u0001${marks[index].fallbackIcon ?? ""}`).join("\u0000");
    if (key === faceKey) return;
    faceKey = key;
    const doc = shadow.ownerDocument;
    dial.replaceChildren(...list.map((option, index) => dialMark(doc, config, { option, index, count: list.length, parts: marks[index], spin })));
  }

  /** No text on the face stands on its head: one that would read from right to left (or downwards) after the turn is turned round in place. */
  function keepUpright() {
    for (const el of dial.children) {
      const angle = (((Number.parseFloat(el.style.getPropertyValue("--mark-rot")) + turn) % 360) + 360) % 360;
      el.classList.toggle("turned", angle >= 90 && angle < 270);
    }
  }

  /** Turn the dial face so that the mark of `option` stands on the side of the long arm (the short way round). */
  function showKnob(option) {
    for (const el of dial.children) el.classList.toggle("on", el.dataset.option === option);
    const list = options();
    const index = list.indexOf(option);
    if (index >= 0) {
      const target = anchor + spin * dialAngle(index, list.length);
      const next = target + 360 * Math.round((turn - target) / 360);
      if (placed && next !== turn) spinEnd = Date.now() + SPIN_MS;
      placed = true;
      turn = next;
      knob.style.setProperty("--rt-rot", `${turn}deg`);
    }
    keepUpright();
    knob.querySelector(".k-sr").textContent = spoken();
    paintCursor();
  }

  /** The pieces of the fan, one for each level (built once, or again when the number of levels changes); `paintBadges` shows the ones needed. */
  let fanPieces = [];
  function buildFan(count) {
    fanPieces = Array.from({ length: count }, (_, index) => {
      const piece = shadow.ownerDocument.createElementNS(SVG_NS, "path");
      // The piece points where the mark of its level stands on the face (the fan turns with the face).
      piece.setAttribute("d", fanPath(-spin * dialAngle(index, count), count));
      piece.setAttribute("hidden", "");
      return piece;
    });
    fan.replaceChildren(...fanPieces);
  }

  /** A planumshift: the piece of a level that needs attention shows in the middle of the handle, in the direction of its mark, active level or not. */
  function paintBadges() {
    if (!planum || !fan) return;
    const count = options().length;
    if (fanPieces.length !== count) buildFan(count);
    fanPieces.forEach((piece, index) => {
      const flagged = badgeOf(index);
      piece.toggleAttribute("hidden", !flagged);
      if (flagged?.color) piece.style.setProperty("--bd", flagged.color);
      else piece.style.removeProperty("--bd");
    });
  }

  /** A planumshift: the color of the active level takes the handle; without one the card keeps its own (`handle_color`, theme). */
  function paintLevelColor() {
    if (!planum) return;
    const color = levelColor(config.levels[levelIndex], hass?.states);
    if (color) root.style.setProperty("--slabton-handle-color", color);
    else root.style.removeProperty("--slabton-handle-color");
  }

  function render() {
    buildFace();
    paintBadges();
    paintLevelColor();
    showKnob(current());
    showArm(current());
    fitArmText();
  }

  function labelPieces() {
    for (const direction of directions) {
      const el = pieces[direction];
      const label = t(lang, direction === forward ? "rotary.next" : "rotary.previous");
      el.setAttribute("aria-label", label);
      // The short arm only carries an arrow; the long arm says what it shows (see `showArm`).
      if (direction !== forward) setHint(el, label);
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
    flash(pieces[direction]);
    send(option);
  }

  /** A planumshift: the dial turned to another level. Nothing is sent (a level is a page of the card); the ring shows its items. */
  function selectLevel(index) {
    if (!Number.isInteger(index) || index < 0 || index >= sources.length || index === levelIndex) return;
    levelIndex = index;
    saveLevel(config, index);
    flash(knob);
    render();
    items.setLevel(index);
  }

  /** Send `option` to the select of the level; it stands in for the state until that reports it back. */
  function send(option) {
    if (planum) {
      selectLevel(Number(option));
      return;
    }
    const mine = { option };
    pending = mine;
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (pending !== mine) return;
      pending = null;
      render();
    }, PENDING_MS);
    timers.add(timer);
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

  /** A cross arm shows the level that stands on it: its icon, else its name as text; an empty place leaves the arm empty. */
  function paintArm(el, index) {
    const icon = index == null ? null : sources[index].icon;
    const text = index == null || icon ? "" : levelName(index);
    setIcon(el.querySelector(".pc-i"), icon);
    const label = el.querySelector(".pc-t");
    label.hidden = !text;
    label.textContent = text;
    setHint(el, icon ? levelName(index) : null);
  }

  /** The rule of `states:` of the level at `index` that fits now (a rotiferashift), or null. */
  const ruleOf = (index) => (levels && index < sources.length ? levelRule(sources[index], hass?.states) : null);

  /**
   * The place of the level `index` shows its icon or, without one, its name as text on the arc of the ring (set to fit the place). The text goes
   * in with `textContent`, never as markup.
   */
  function paintPlace(index) {
    const place = places[index];
    // The icon of a rule that fits takes the place of the icon of the level (`levels[].states`).
    const icon = ruleOf(index)?.icon ?? sources[index].icon;
    const holder = place.querySelector(".rf-ic");
    holder.hidden = !icon;
    const mark = holder.querySelector(".rf-i");
    if (icon) mark.setAttribute("icon", icon);
    else mark.removeAttribute("icon");
    place.toggleAttribute("data-icon", Boolean(icon));
    const { text, size } = icon ? { text: "", size: 0 } : fitRingText(levelName(index), placeWidth(ring));
    place.querySelector("textPath").textContent = text;
    const label = place.querySelector(".rf-tx");
    label.setAttribute("font-size", size.toFixed(1));
    // The size the text was fitted to is its largest: a smaller `--slabton-ring-font-size` is kept.
    label.style.setProperty("font-size", `min(var(--slabton-ring-font-size, ${size.toFixed(1)}px), ${size.toFixed(1)}px)`);
    // Only a place that a tap reaches (`direct_select`) has a mouse target, so only it can say what it is: "Level: option".
    setHint(place.querySelector(".rf-hit"), config.rotary.direct_select && icon ? hintText(levelName(index), levelState(index)) : null);
  }

  /** The option the select of the level `index` has set, as the dial shows it; null without a usable state. */
  function levelState(index) {
    const { entity, labels } = sources[index];
    const stateObj = hass?.states?.[entity];
    if (!stateObj || isUnavailable(stateObj)) return null;
    // A label of the config goes first, else the option as Home Assistant shows it.
    const own = Object.hasOwn(labels, stateObj.state);
    return (own ? null : hass.formatEntityState?.(stateObj)) ?? optionLabel(stateObj.state, labels);
  }

  /**
   * The value an inactive level has set, on the petal of its place (`level_values: show`): its option as icon or text, like the dial shows it.
   * A level without a usable state (unavailable, or an option it does not list) has no petal.
   */
  function paintPetal(index) {
    const petal = places[index].querySelector(".rf-petal");
    const { entity, show, icons, labels } = sources[index];
    const stateObj = hass?.states?.[entity];
    const option = config.level_values === "show" && stateObj && !isUnavailable(stateObj) && optionsOf(stateObj).includes(stateObj.state) ? stateObj.state : null;
    petal.hidden = option == null;
    if (option == null) return;
    const icon = show === "icon" ? optionIcon(option, icons) : null;
    setIcon(petal.querySelector(".rf-pi"), icon);
    const text = petal.querySelector(".rf-pt");
    text.hidden = Boolean(icon);
    text.textContent = icon ? "" : optionLabel(option, labels);
  }

  /**
   * Put every place at its angle: the level `index` is `index - start - ringTurn` places from the active arm, clockwise (`level_direction: ltr`) or
   * against it. The ring turns at once, without a transition.
   */
  function renderRing() {
    if (!ringBox) return;
    // The sectors of the band stand still (by place); each takes the color of the level that is on it now.
    segments.forEach((segment, slot) => {
      const level = (((slot + config.start_level + ringTurn) % LEVEL_PLACES) + LEVEL_PLACES) % LEVEL_PLACES;
      segment.dataset.color = String(PLACE_COLORS[level]);
      // A rule of the level on it (`levels[].states`) fills it with its color, and can make it fade or flash.
      const rule = ruleOf(level);
      segment.classList.toggle("rf-ruled", Boolean(rule?.color));
      if (rule?.color) segment.style.setProperty("--rf-rc", rule.color);
      else segment.style.removeProperty("--rf-rc");
      for (const name of RULE_ANIMATIONS) segment.classList.toggle(`rf-${name}`, rule?.animation === name);
    });
    places.forEach((place, index) => {
      place.classList.toggle("rf-ruled", Boolean(ruleOf(index)?.color));
      const slot = index - config.start_level - ringTurn;
      const angle = armAngle + way * slotAngle(ring, slot);
      const wrapped = ((angle % 360) + 360) % 360;
      const onArm = ((slot % 10) + 10) % 10;
      const below = wrapped > 90 && wrapped < 270;
      place.style.setProperty("--rf-a", `${angle.toFixed(1)}deg`);
      place.dataset.slot = String(onArm);
      place.classList.toggle("rf-arm", onArm === 0 || onArm === 5);
      place.classList.toggle("rf-active", index === levelIndex);
      place.classList.toggle("rf-flip", wrapped > 180);
      place.querySelector("textPath").setAttribute("href", `#${ringBox.dataset.ring}-${below ? "f" : "n"}`);
    });
  }

  /**
   * Show the ring turning by `count` places (+ forward): everything already stands at its new place, so band, separators and places start
   * turned back by that much and turn to rest together, as one piece. The icons turn against it and stay upright.
   */
  function spinRing(count) {
    if (!ringBox || !count || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const turnAngle = way * count * (360 / LEVEL_PLACES);
    const timing = { duration: SPIN_MS, easing: "cubic-bezier(0.3, 0.7, 0.2, 1)" };
    const spin = (element, from, to) => element.animate?.([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], timing);
    ringBox.querySelectorAll(".rf-spin").forEach((part) => spin(part, turnAngle, 0));
    places.forEach((place) => {
      const angle = Number.parseFloat(place.style.getPropertyValue("--rf-a"));
      spin(place.querySelector(".rf-ic"), -angle - turnAngle, -angle);
      // The level that moves onto an arm rides along until it gets there.
      if (place.classList.contains("rf-arm")) place.animate?.([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], timing);
    });
  }

  /**
   * Fill the cross arms (the active one carries the active level, the other the level half a ring away; an arm at the end of the levels is
   * dimmed) and put the places of the ring where they belong.
   */
  function renderCross() {
    if (!cross) return;
    const other = crossDirections.find((direction) => direction !== activeArm);
    const onArm = { [activeArm]: levelIndex, [other]: oppositeLevel(levelIndex, sources.length) };
    const gone = [];
    for (const direction of crossDirections) {
      const el = pieces[direction];
      const index = neighbourOf(direction);
      const toPrevious = direction === cross.previous;
      // At the end of the levels an arm that carries no level stays out of the picture altogether (with its groove, the piece of the bar
      // across and the corners at its side): the bar ends flush there. The arm of the active level stays, dimmed.
      const cut = index == null && onArm[direction] == null && direction !== activeArm;
      const groove = shadow.querySelector(`.k-path-${direction}`);
      el.classList.toggle("limit", index == null);
      el.classList.toggle("cut", cut);
      if (cut) el.setAttribute("aria-hidden", "true");
      else el.removeAttribute("aria-hidden");
      el.classList.toggle("pc-active", direction === activeArm);
      groove.classList.toggle("limit", index == null);
      // No way to go there: the groove and the corners of the crossing go on that side, also under the arm of the active level.
      groove.classList.toggle("cut", index == null);
      track.classList.toggle(`tr-end-${direction}`, index == null);
      track.classList.toggle(`tr-cut-${direction}`, cut);
      if (cut) gone.push(direction);
      paintArm(el, onArm[direction]);
      el.setAttribute("aria-label", index == null ? "" : t(lang, toPrevious ? "rotifera.previous" : "rotifera.next", { name: levelName(index) }));
      if (index == null) el.setAttribute("aria-disabled", "true");
      else el.removeAttribute("aria-disabled");
      el.tabIndex = index == null ? -1 : 0;
    }
    openRing(shadow, ring, gone, armEnds(config, ring));
    places.forEach((_, index) => {
      paintPlace(index);
      paintPetal(index);
    });
    renderRing();
  }

  /** Update the state of the active level from the last hass: its entity, the pending option, whether the dial can be used. */
  function syncState() {
    // A planumshift reads no select: its dial is never unavailable.
    if (planum) {
      blocked = false;
      root.classList.remove("blocked");
      return;
    }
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

  /** Switch to the level `index`: its select takes the dial and the ring turns `places` places on; nothing is sent. */
  function switchLevel(index, count) {
    dropTap();
    // What belonged to the old level (an option sent and not yet reported back, the face, the text of the arm) does not carry over.
    pending = null;
    shown = null;
    faceKey = null;
    ringTurn += count;
    levelIndex = index;
    saveLevel(config, index);
    flash(knob);
    syncState();
    labelPieces();
    render();
    renderCross();
    spinRing(count);
  }

  /** Switch to the level behind the cross arm `direction`. At the end of the levels nothing happens. */
  function changeLevel(direction) {
    const index = neighbourOf(direction);
    if (index == null) return;
    flash(pieces[direction]);
    switchLevel(index, levelTurn(levelIndex, index, direction === cross.next ? 1 : -1));
  }

  /** A level tapped on the ring (`direct_select`): switch to it. With `level_wrap` the ring takes the short way round. */
  function pickLevel(event) {
    const place = event.target.closest(".rf-place");
    if (!place || !config.rotary.direct_select) return;
    const index = Number(place.dataset.level);
    if (index === levelIndex) return;
    let steps = index - levelIndex;
    if (config.level_wrap && Math.abs(steps) > LEVEL_PLACES / 2) steps -= Math.sign(steps) * LEVEL_PLACES;
    switchLevel(index, steps);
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
    // The band and the marks of the levels belong to the handle: they slide with it, across the bar and along it.
    knob.parentElement.style.setProperty("--rt-kx", `${horizontal ? move : sideways}px`);
    knob.parentElement.style.setProperty("--rt-ky", `${horizontal ? sideways : move}px`);
    // The handle slid out along the long arm: the fill starts at the corner of the crossing then, as it does across the bar (no gray gap
    // between the crossing and the round rest position of the handle). A slide towards the short arm is handled by --rt-away in the CSS.
    const outward = Math.max(0, move * (forward === axis.end ? 1 : -1));
    knob.parentElement.style.setProperty("--rt-fill-from", fillFrom(config, sideways || outward));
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

  /**
   * Index of the mark in whose sector `x` / `y` (client px) lies. Null in the middle of the handle, and where no tap selects at all: on a
   * handle that is too small or with `direct_select: false`.
   */
  function markAt(x, y) {
    if (!config.rotary.direct_select || config.handle_size < DIRECT_MIN_HANDLE_PX) return null;
    return sectorAt(x, y);
  }

  /** Index of the mark whose sector `x` / `y` (client px) lies in, whether or not a tap selects it; null in the middle and without layout. */
  function sectorAt(x, y, center) {
    const rect = knob.getBoundingClientRect();
    // No layout (a detached card): the marks are nowhere.
    if (!rect.width) return null;
    return dialHit({
      dx: x - rect.left - rect.width / 2, dy: y - rect.top - rect.height / 2, size: rect.width, count: options().length, spin, turn, center,
    });
  }

  /** The mouse rests on the mark of an option that shows an icon only: the handle names it (the marks themselves take no pointer). */
  function paintHint() {
    // Only the very middle names nothing: on a small handle the icons stand inside the part a tap keeps for stepping.
    const index = hover ? sectorAt(hover.x, hover.y, HINT_CENTER_PART * config.handle_size) : null;
    const option = index == null ? undefined : options()[index];
    setHint(knob, option !== undefined && dial.children[index]?.querySelector(".o-i") ? labelOf(option) : null);
  }

  /**
   * The option a tap at `x` / `y` selects directly: the one of the mark under it. Null for a tap that steps instead: see `markAt`, and the
   * sector of the active option (where the sign is).
   */
  function directOption(x, y) {
    const index = markAt(x, y);
    const option = index == null ? null : options()[index];
    return option === current() ? null : option;
  }

  /** A hand while the mouse rests where a tap selects; the face may turn under a resting mouse, so this runs with each turn too. */
  function paintCursor() {
    knob.classList.toggle("pick", !blocked && hover != null && directOption(hover.x, hover.y) != null);
    paintHint();
  }

  /**
   * A tap on the handle: on the mark of another option it selects that one at once. Else one tap steps on once the double-tap time has
   * passed, a second tap within it steps back instead.
   */
  function handleTap(x, y) {
    // While the face still turns, what is under the finger is not what was aimed at: a tap on the ring does nothing.
    if (Date.now() < spinEnd && markAt(x, y) != null) return;
    const option = directOption(x, y);
    if (option != null) {
      dropTap();
      if (!blocked) send(option);
      return;
    }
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

  knob.addEventListener("pointermove", (event) => {
    hover = { x: event.clientX, y: event.clientY };
    paintCursor();
  });
  knob.addEventListener("pointerleave", () => {
    hover = null;
    paintCursor();
  });

  ringBox?.addEventListener("click", pickLevel);

  labelPieces();
  render();
  renderCross();
  // The arms slide only after the first paint: the card does not animate in from its starting state.
  if (cross) requestAnimationFrame(() => shadow.querySelector(".tr")?.classList.add("rf-ready"));
  // The first render may come before the card is laid out: measure the text of the arm again after the first paint.
  requestAnimationFrame(fitArmText);
  // The card changes size (a narrower column, a resized window): the cut of the arm text is measured again. Only a change of the size of the
  // card counts (not of the text), so the classes `wide` / `tight` that fitArmText sets cannot start a loop. No ResizeObserver (a test
  // environment): the text is measured with each render only.
  let lastSize = "";
  const resizeObserver = typeof ResizeObserver === "function"
    ? new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const size = `${Math.round(width)}x${Math.round(height)}`;
      const isFirst = lastSize === "";
      if (size === lastSize) return;
      lastSize = size;
      // The first report only tells the starting size; the first measure was done after the first paint.
      if (!isFirst) fitArmText();
    })
    : null;
  resizeObserver?.observe(root);

  return {
    update(next) {
      hass = next;
      lang = resolveLanguage(next);
      if (planum) sources = planumSources(config, next?.states);
      syncState();
      labelPieces();
      render();
      renderCross();
      items?.update(next);
    },
    cancel() {
      // The card left the page (or lost the gesture): a tap still waiting for its double does not step on afterwards.
      dropTap();
      interaction.cancel();
      resizeObserver?.disconnect();
    },
    /** The card is back on the page: watch its size again (the first report is the size it has, so nothing is measured twice). */
    resume() {
      resizeObserver?.observe(root);
    },
    destroy() {
      resizeObserver?.disconnect();
      interaction.destroy();
      items?.destroy();
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
    },
  };
}
