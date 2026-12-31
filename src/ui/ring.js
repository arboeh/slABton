// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * What the cards with a ring round the handle (rotiferashift, planumshift) share in styles and markup: the room round the bar, the holder of
 * the ring that goes with the handle, and the text on a place. Below that what only the cross of a rotiferashift uses: the two arms across
 * the bar, their grooves and the cover that keeps the ring under them.
 * The ring of a card (its places, what they show and how they react) is the card's own. No state, no listeners; the markup holds no text of
 * the user.
 */

import { MODE } from "../core/constants.js";
import { PLACES_PER_QUARTER, RING_BAND_GAP_PX, TEXT_ARC_HALF_DEG, armReach, segmentPath } from "../core/ring.js";
import { knobWidth } from "../core/traverse.js";
import { SQUARE_RADIUS_PX } from "./traverse.js";

/** The size of the text on the ring in px: the default, the smallest, and the width of an average letter in em. */
export const RING_FONT_PX = 10;
export const RING_MIN_FONT_PX = 7;
const RING_LETTER_EM = 0.55;

/**
 * The outline of the arc a text runs on, in the frame of a place (its middle at the top of the ring): clockwise, or against it for `flip`
 * (the places in the lower half, so that their text reads upright). Shared by the rotiferashift and the orbisshift.
 */
export function textPath(radius, flip) {
  const rad = (TEXT_ARC_HALF_DEG * Math.PI) / 180;
  const left = `${(-radius * Math.sin(rad)).toFixed(1)} ${(-radius * Math.cos(rad)).toFixed(1)}`;
  const right = `${(radius * Math.sin(rad)).toFixed(1)} ${(-radius * Math.cos(rad)).toFixed(1)}`;
  return flip ? `M ${right} A ${radius} ${radius} 0 0 0 ${left}` : `M ${left} A ${radius} ${radius} 0 0 1 ${right}`;
}

/** How far in degrees a bridge reaches beyond the opening it closes, on each side, so no seam shows. */
const BRIDGE_OVERLAP_DEG = 2;

/**
 * The outline of the piece that closes the band of `ring` where an arm is gone or ends short, round the angle the arm points at. Exactly as
 * wide as the band (`segmentPath` is a px wider on each side, which would show as a step where the pieces meet).
 */
export function ringBridge(ring, angle) {
  const half = (Math.asin(Math.min(1, ring.band.cut / ring.band.inner)) * 180) / Math.PI + BRIDGE_OVERLAP_DEG;
  return segmentPath({ band: { inner: ring.band.inner + 1, outer: ring.band.outer - 1 } }, angle - half, angle + half);
}

/** The room a ring needs round the bar (the card sets the padding): the bar keeps its size, the card grows round it. */
export const ringFrameCss = () => `
    .tr-pad { display: flex; justify-content: center; box-sizing: border-box; }
    .tr-pad .tr-full { flex: 1 1 auto; }`;

/**
 * The holder of a ring: `under` stands at the rest place of the middle of the handle (`--rt-cx`, `--rt-cy`), `box` in it goes with the
 * handle (`--rt-kx`, `--rt-ky`, set by the card) as fast as it, unless it also has the class `fixed`.
 */
export const ringHolderCss = (under, box, fixed) => `
    ${under} { position: absolute; left: var(--rt-cx); top: var(--rt-cy); width: 0; height: 0; pointer-events: none; z-index: 2; }
    ${box} { position: absolute; left: 0; top: 0; width: 0; height: 0;
      transform: translate(var(--rt-kx, 0px), var(--rt-ky, 0px)); transition: transform 180ms ease-out; }
    ${box}.${fixed} { transform: none; }
    .tr:has(.knob.dragging) ${box} { transition: none; }`;

/** The cross arm buttons of one orientation, in focus order: the one to the previous level, then the one to the next. */
export const crossPiecesHtml = (axis) => [axis.previous, axis.next].map((direction) => (
  `<button type="button" class="pc pc-${direction} pc-x" data-dir="${direction}"><span class="pc-c"><ha-icon class="pc-i" hidden></ha-icon><span class="pc-t" hidden></span></span></button>`
)).join("");

/** The grooves of the way across the bar, one on each side of the handle (they go with their arm): the same groove as along the bar. */
export const crossPathsHtml = (axis) => [axis.previous, axis.next].map((direction) => `<div class="k-path k-path-x k-path-${direction}"></div>`).join("")
  + ["tl", "tr", "bl", "br"].map((corner) => `<i class="k-fl k-fl-${corner}"></i>`).join("");

/** An icon element shows `icon`, or is hidden without one. */
export function setIcon(el, icon) {
  el.hidden = !icon;
  if (icon) el.setAttribute("icon", icon);
  else el.removeAttribute("icon");
}

/** Width in px of one place of a quarter along the arc (a quarter shares its free part evenly between its places). */
export const placeWidth = (ring) => (ring.radius * Math.PI * ring.range) / (180 * PLACES_PER_QUARTER);

/**
 * The text of a place, set to fit its width: the size shrinks down to `RING_MIN_FONT_PX`, then the text is cut and ends with an ellipsis.
 * `width` in px, `base` the size it starts from.
 */
export function fitRingText(text, width, base = RING_FONT_PX) {
  const letters = [...text];
  const size = Math.max(RING_MIN_FONT_PX, Math.min(base, width / (Math.max(1, letters.length) * RING_LETTER_EM)));
  // A text that was shrunk to the width fits it exactly: a hair of tolerance keeps rounding from cutting it.
  if (letters.length * size * RING_LETTER_EM <= width + 0.01) return { text, size };
  const keep = Math.max(1, Math.floor(width / (size * RING_LETTER_EM)) - 1);
  return { text: `${letters.slice(0, keep).join("")}\u2026`, size };
}

/**
 * The mask of the ring (an SVG path): the four fields between the arms, each ending `cut` px before the middle line of an arm. Whatever of the
 * ring would show on an arm (a text that turns past it, the band when it follows the handle) is cut off: the ring lies under the arms. A mask
 * and not the stacking order, because the arms are translucent. `open` names the arms that are gone ("up", "right", "down", "left"): the mask
 * lets the ring through on their side. `ends` names the arms that end inside the ring (`armEnds`): the mask follows their round end.
 */
export function underArms(cut, open = [], ends = {}, far = 2000) {
  const fields = [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([x, y]) => `M ${x * cut} ${y * cut} H ${x * far} V ${y * far} H ${x * cut} Z`);
  const strips = open.map((direction) => {
    const [x, y] = ARM_VECTORS[direction];
    return x === 0 ? `M ${-cut} ${y * cut} H ${cut} V ${y * far} H ${-cut} Z` : `M ${x * cut} ${-cut} H ${x * far} V ${cut} H ${x * cut} Z`;
  });
  const caps = Object.entries(ends).filter(([direction]) => !open.includes(direction)).map(([direction, end]) => armCap(direction, end, cut, far));
  return [...fields, ...strips, ...caps].join(" ");
}

/** The part of the way of an arm that lies beyond its round end: from `RING_BAND_GAP_PX` off the end outwards. */
function armCap(direction, { length, radius }, cut, far) {
  const tip = length + RING_BAND_GAP_PX;
  const round = Math.min(radius + RING_BAND_GAP_PX, cut);
  const [x, y] = ARM_VECTORS[direction];
  // Drawn for an arm to the right (u along the arm, v across) and turned to where the arm points.
  // One decimal; `+ 0` turns -0 into 0.
  const at = (u, v) => `${Math.round((u * x - v * y) * 10) / 10 + 0} ${Math.round((u * y + v * x) * 10) / 10 + 0}`;
  const corner = `A ${round} ${round} 0 0 0`;
  return `M ${at(tip - round, -cut)} L ${at(far, -cut)} L ${at(far, cut)} L ${at(tip - round, cut)} `
    + `${corner} ${at(tip, cut - round)} L ${at(tip, round - cut)} ${corner} ${at(tip - round, -cut)} Z`;
}

/**
 * The arms whose round end lies inside a ring of the outer radius `outer`, by direction: how far each reaches from the middle of the handle
 * and the radius of its corners. A long arm that takes the width of the card (`bar_length: full`) is never one of them.
 */
export function armEnds(config, ring) {
  const horizontal = config.orientation === "horizontal";
  const radius = config.handle_shape === "square" ? SQUARE_RADIUS_PX : config.thickness / 2;
  const knob = knobWidth(config);
  const { start, end } = armReach(config, knob);
  const arms = horizontal ? { left: start, right: end } : { up: start, down: end };
  if (config.mode === MODE.ROTIFERA) {
    const across = config.level_arm_length + (horizontal ? config.handle_size : knob) / 2;
    Object.assign(arms, horizontal ? { up: across, down: across } : { left: across, right: across });
  }
  if (horizontal && config.bar_length === "full") delete arms[config.rotary.direction];
  return Object.fromEntries(Object.entries(arms)
    .filter(([, length]) => length + RING_BAND_GAP_PX - Math.min(radius + RING_BAND_GAP_PX, ring.band.cut) < ring.band.outer)
    .map(([direction, length]) => [direction, { length, radius }]));
}

/** Where each arm points, from the middle of the handle. */
const ARM_VECTORS = Object.freeze({ up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] });

/**
 * Styles of the cross, added to those of the dial. The cross arms stand at the middle of the handle (`--rt-mid`, along the bar) and
 * reach `--rt-cross` beyond it on both sides; the handle sits that far in from the edge across the bar. The scoping `.tr-x.tr-h` /
 * `.tr-x.tr-v` outweighs the rules of the dial, which know only the two arms along the bar.
 */
export function crossCss() {
  return `${ringFrameCss()}
    /* Where the cross lies along the bar: the middle of the handle (the bar is not symmetric: a long and a short arm). */
    .tr-x.tr-h { --rt-mid: calc(var(--rt-start) + var(--tr-knob-w) / 2); }
    .tr-x.tr-h.tr-full-left { --rt-mid: calc(100% - var(--rt-end) - var(--tr-knob-w) / 2); }
    .tr-x.tr-v { --rt-mid: calc(var(--rt-start) + var(--tr-handle) / 2); }
    .tr-x.tr-h .knob { top: var(--rt-cross); }
    .tr-x.tr-v .knob { left: var(--rt-cross); }
    /* The bar across: the same strip as the bar along, through the middle of the handle. */
    .tr-x.tr-h .tr-bg .v, .tr-x.tr-h .tr-edge.v { left: calc(var(--rt-mid) - var(--tr-thickness) / 2); right: auto; width: var(--tr-thickness); }
    .tr-x.tr-v .tr-bg .h, .tr-x.tr-v .tr-edge.h { top: calc(var(--rt-mid) - var(--tr-thickness) / 2); bottom: auto; height: var(--tr-thickness); }
    /* The cross arms. */
    .tr-x.tr-h .pc-up, .tr-x.tr-h .pc-down { left: calc(var(--rt-mid) - var(--tr-thickness) / 2); height: calc(var(--rt-cross) + var(--tr-handle) / 2); }
    .tr-x.tr-v .pc-left, .tr-x.tr-v .pc-right { top: calc(var(--rt-mid) - var(--tr-thickness) / 2); width: calc(var(--rt-cross) + var(--tr-knob-w) / 2); }
    /* Where the two grooves cross: the inner corners are rounded by a fillet each (a quarter ring in the color of the groove). */
    .tr-x { --rt-gw: max(4px, calc(var(--tr-thickness) * 0.14)); --rt-gr: calc(var(--rt-gw) * 1.3); }
    .tr-x.tr-h { --rt-cx: var(--rt-mid); --rt-cy: calc(var(--rt-cross) + var(--tr-handle) / 2); }
    .tr-x.tr-v { --rt-cx: calc(var(--rt-cross) + var(--tr-knob-w) / 2); --rt-cy: var(--rt-mid); }
    .k-fl { position: absolute; pointer-events: none; width: var(--rt-gr); height: var(--rt-gr); --kf: rgba(0, 0, 0, 0.2); }
    .k-fl-tl { left: calc(var(--rt-cx) - var(--rt-gw) / 2 - var(--rt-gr)); top: calc(var(--rt-cy) - var(--rt-gw) / 2 - var(--rt-gr));
      background: radial-gradient(circle at 0 0, transparent calc(var(--rt-gr) - 0.8px), var(--kf) var(--rt-gr)); }
    .k-fl-tr { left: calc(var(--rt-cx) + var(--rt-gw) / 2); top: calc(var(--rt-cy) - var(--rt-gw) / 2 - var(--rt-gr));
      background: radial-gradient(circle at 100% 0, transparent calc(var(--rt-gr) - 0.8px), var(--kf) var(--rt-gr)); }
    .k-fl-bl { left: calc(var(--rt-cx) - var(--rt-gw) / 2 - var(--rt-gr)); top: calc(var(--rt-cy) + var(--rt-gw) / 2);
      background: radial-gradient(circle at 0 100%, transparent calc(var(--rt-gr) - 0.8px), var(--kf) var(--rt-gr)); }
    .k-fl-br { left: calc(var(--rt-cx) + var(--rt-gw) / 2); top: calc(var(--rt-cy) + var(--rt-gw) / 2);
      background: radial-gradient(circle at 100% 100%, transparent calc(var(--rt-gr) - 0.8px), var(--kf) var(--rt-gr)); }
    /* What a cross arm shows: the icon of the level on its place, or its name as text, in a square box at the outer end (--rt-end-box, set by
       --slabton-arm-icon-inset), concentric with the round end, the same distance from it whatever the length of the arm; a very short arm
       shortens the box to the arm. */
    .tr-x.tr-h .pc-up .pc-c, .tr-x.tr-h .pc-down .pc-c { height: min(var(--rt-cross), var(--rt-end-box)); }
    .tr-x.tr-v .pc-left .pc-c, .tr-x.tr-v .pc-right .pc-c { width: min(var(--rt-cross), var(--rt-end-box)); }
    /* A short cross arm is shorter than the icon of a thick bar: the icon shrinks to the box instead of being cut by it. */
    .pc-x .pc-i { --mdc-icon-size: min(calc(var(--tr-thickness) * 0.65), var(--rt-cross), var(--rt-end-box)); }
    .tr-x .pc-x .pc-c { padding: 0 1px; }
    /* The name of a level as text in its arm: small, cut where it does not fit; across a vertical bar the arms run left and right, so it reads along them. */
    .pc-x .pc-t { font-size: var(--rt-arm-font, calc(var(--tr-thickness) * 0.26)); max-width: 100%; text-align: center; }
    .tr-x.tr-v .pc-x .pc-t { writing-mode: horizontal-tb; transform: none; }
    /* The way across: a groove from the middle of the handle as far as the handle can go (--rt-cross), as along the bar. It starts at the edge of
       the groove along the bar, not in its middle (two grooves over each other would darken the crossing), and is round only at its outer end. */
    .k-path-x { width: var(--rt-gw); height: var(--rt-gw); }
    .tr-x.tr-h .k-path-x { left: calc(var(--rt-mid) - var(--rt-gw) / 2); width: var(--rt-gw); height: calc(var(--rt-cross) - var(--rt-gw) / 2); }
    .tr-x.tr-h .k-path-up { top: calc(var(--tr-handle) / 2); border-radius: 9999px 9999px 0 0; }
    .tr-x.tr-h .k-path-down { top: calc(var(--rt-cross) + var(--tr-handle) / 2 + var(--rt-gw) / 2); border-radius: 0 0 9999px 9999px; }
    .tr-x.tr-v .k-path-x { top: calc(var(--rt-mid) - var(--rt-gw) / 2); height: var(--rt-gw); width: calc(var(--rt-cross) - var(--rt-gw) / 2); }
    .tr-x.tr-v .k-path-left { left: calc(var(--tr-knob-w) / 2); border-radius: 9999px 0 0 9999px; }
    .tr-x.tr-v .k-path-right { left: calc(var(--rt-cross) + var(--tr-knob-w) / 2 + var(--rt-gw) / 2); border-radius: 0 9999px 9999px 0; }
    /* The cross arms take no tint on hover or click: it would lie over the track and the crossing as a darker patch (the knob flashes instead). */
    .pc.pc-x:hover, .pc.pc-x.fire { background: transparent; animation: none; }
    /* The filled arm of the active level starts where the fill of the long arm does: at the side of the bar, not in the middle of the crossing. */
    .tr-x.tr-h .pc-up.pc-active { clip-path: inset(0 0 calc(var(--tr-thickness) / 2) 0); }
    .tr-x.tr-h .pc-down.pc-active { clip-path: inset(calc(var(--tr-thickness) / 2) 0 0 0); }
    .tr-x.tr-v .pc-left.pc-active { clip-path: inset(0 calc(var(--tr-thickness) / 2) 0 0); }
    .tr-x.tr-v .pc-right.pc-active { clip-path: inset(0 0 0 calc(var(--tr-thickness) / 2)); }
    /* The arm of the active level is filled in the color of the level (the handle's color unless --slabton-level-active-color says otherwise). */
    .pc.pc-x.pc-active, .pc.pc-x.pc-active:hover { background: var(--slabton-level-active-color, var(--slabton-handle-color, var(--primary-color, #03a9f4)));
      color: var(--slabton-level-active-text-color, var(--slabton-handle-icon-color, var(--text-primary-color, #fff))); }
    .pc-x.pc-active { z-index: 1; }
    /* At the end of the levels (without level_wrap) the arm stays, dimmed and without action. */
    .pc-x, .k-path-x { transition: opacity 160ms ease-out; }
    .pc-x.limit, .k-path-x.limit { opacity: 0.4; }
    .pc-x.limit { cursor: default; }
    /* An arm at the end of the levels that carries no level (the card sets .cut, and .tr-cut-<direction> on the cross) is not dimmed but gone:
       with its groove, the piece of the bar across on its side (the bar ends flush with the bar along) and the two corners of the crossing there.
       The card keeps its size and the ring stays: only what is drawn changes. The arm of the active level always stays. */
    .pc-x.cut, .k-path-x.cut { opacity: 0; }
    .pc-x.cut { pointer-events: none; }
    .tr-x.tr-cut-up { --rt-cut-t: calc((var(--tr-cross-h) - var(--tr-thickness)) / 2); }
    .tr-x.tr-cut-down { --rt-cut-b: calc((var(--tr-cross-h) - var(--tr-thickness)) / 2); }
    .tr-x.tr-cut-left { --rt-cut-l: calc((var(--tr-cross-w) - var(--tr-thickness)) / 2); }
    .tr-x.tr-cut-right { --rt-cut-r: calc((var(--tr-cross-w) - var(--tr-thickness)) / 2); }
    .tr-x.tr-h .tr-bg .v, .tr-x.tr-h .tr-edge.v { clip-path: inset(var(--rt-cut-t, 0px) 0 var(--rt-cut-b, 0px) 0); }
    .tr-x.tr-v .tr-bg .h, .tr-x.tr-v .tr-edge.h { clip-path: inset(0 var(--rt-cut-r, 0px) 0 var(--rt-cut-l, 0px)); }
    .tr-end-up .k-fl-tl, .tr-end-up .k-fl-tr, .tr-end-down .k-fl-bl, .tr-end-down .k-fl-br,
    .tr-end-left .k-fl-tl, .tr-end-left .k-fl-bl, .tr-end-right .k-fl-tr, .tr-end-right .k-fl-br { opacity: 0; }
    .tr-x .tr-bg i, .tr-x .tr-edge { transition: clip-path 160ms ease-out; }
    .k-fl { transition: opacity 160ms ease-out; }
    /* The first render does not animate (.tr starts without .rf-ready): the cross arms stand as they are at once. */
    .tr-x:not(.rf-ready) .pc-x, .tr-x:not(.rf-ready) .k-path-x, .tr-x:not(.rf-ready) .tr-bg i, .tr-x:not(.rf-ready) .tr-edge,
    .tr-x:not(.rf-ready) .k-fl { transition: none; }`;
}
