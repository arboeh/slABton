// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Rotiferashift (mode `rotifera`): what the cross adds to the dial of `rotary.js`: two cross arms that switch the level, the ring of places
 * round the handle that shows the levels, and their styles. The dial, its gestures and the level state live in `mountRotary` (it reads
 * `config.levels`); this module holds the parts that are pure markup and CSS, so that `rotary.js` stays the one place of the dial.
 * The markup holds no text of the user: names, icons and options are put in with `textContent` / `setAttribute` by the card.
 */

import { gridOptionsForWidth } from "../core/rotary.js";
import {
  PETAL_GAP_PX, PETAL_LENGTH_PX, PLACES_PER_QUARTER, PLACE_COLORS, RING_BAND_PX, bandPath, ringArcs, ringOf, ringPoint, ringSectors, rotiferaWidth, segmentPath,
} from "../core/rotifera.js";

/** Half the angle in degrees the arc a text runs on covers on each side of the middle of its place (the text is centered on it). */
const TEXT_ARC_HALF_DEG = 40;
/** The size of the text on the ring in px: the default, the smallest, and the width of an average letter in em. */
export const RING_FONT_PX = 10;
export const RING_MIN_FONT_PX = 7;
const RING_LETTER_EM = 0.55;
/** Width in px of a petal (across), and the size in px of an icon on the ring. */
const PETAL_WIDTH_PX = 22;
const RING_ICON_PX = 20;
/** How long the ring takes to turn to another level, in ms (the same as the dial face of `rotary.js`). */

let ringSerial = 0;

/** The cross arm buttons of one orientation, in focus order: the one to the previous level, then the one to the next. */
export const crossPiecesHtml = (axis) => [axis.previous, axis.next].map((direction) => (
  `<button type="button" class="pc pc-${direction} pc-x" data-dir="${direction}"><span class="pc-c"><ha-icon class="pc-i" hidden></ha-icon><span class="pc-t" hidden></span></span></button>`
)).join("");

/** The grooves of the way across the bar, one on each side of the handle (they go with their arm): the same groove as along the bar. */
export const crossPathsHtml = (axis) => [axis.previous, axis.next].map((direction) => `<div class="k-path k-path-x k-path-${direction}"></div>`).join("")
  + ["tl", "tr", "bl", "br"].map((corner) => `<i class="k-fl k-fl-${corner}"></i>`).join("");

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

/** The outline of the arc a text runs on, in the frame of a place (its middle at the top of the ring): clockwise, or against it for `flip`. */
function textPath(radius, flip) {
  const rad = (TEXT_ARC_HALF_DEG * Math.PI) / 180;
  const left = `${(-radius * Math.sin(rad)).toFixed(1)} ${(-radius * Math.cos(rad)).toFixed(1)}`;
  const right = `${(radius * Math.sin(rad)).toFixed(1)} ${(-radius * Math.cos(rad)).toFixed(1)}`;
  return flip ? `M ${right} A ${radius} ${radius} 0 0 0 ${left}` : `M ${left} A ${radius} ${radius} 0 0 1 ${right}`;
}

/** One place of the ring: its text on an arc, its icon, and the petal that shows the value of the level. The card fills them in. */
const placeHtml = (index, id) => `<div class="rf-place" data-level="${index}" style="--rf-a: 0deg">`
  + `<svg class="rf-t" width="1" height="1"><text class="rf-tx" text-anchor="middle" dy="0.35em"><textPath href="#${id}-n" startOffset="50%"></textPath></text></svg>`
  + '<span class="rf-ic" hidden><ha-icon class="rf-i"></ha-icon></span><span class="rf-hit"></span>'
  + '<span class="rf-petal" hidden><span class="rf-pc"><ha-icon class="rf-pi" hidden></ha-icon><span class="rf-pt" hidden></span></span></span></div>';

/**
 * The mask of the ring (an SVG path): the four fields between the arms, each ending `cut` px before the middle line of an arm. Whatever of the
 * ring would show on an arm (a text that turns past it, the band when it follows the handle) is cut off: the ring lies under the arms. A mask
 * and not the stacking order, because the arms are translucent.
 */
const underArms = (cut, far = 2000) => [[1, -1], [1, 1], [-1, 1], [-1, -1]]
  .map(([x, y]) => `M ${x * cut} ${y * cut} H ${x * far} V ${y * far} H ${x * cut} Z`).join(" ");

/**
 * The ring round the handle: ten segments of band (one per place, with a separator between the two of a quarter) seen through the four
 * quarters between the arms, and one place for each level, each at its angle (`--rf-a`, set by
 * the card) on the ring of radius `--rf-r`. Only for the eye: the level is told in the status text. Sits at the rest place of the handle.
 */
export function ringHtml(config) {
  const ring = ringOf(config);
  ringSerial += 1;
  const id = `rf${ringSerial}`;
  const quarters = ringArcs(ring).map((arc) => `<path class="rf-arc" data-quarter="${arc.quarter}" d="${bandPath(ring, arc)}"></path>`);
  // Sectors and separators are drawn for an arm at the top and places counting clockwise; the card turns and mirrors the frame.
  const sectors = ringSectors(ring);
  const segments = sectors.map(([from, to], slot) => `<path class="rf-seg" data-color="${PLACE_COLORS[slot]}" d="${segmentPath(ring, from, to)}"></path>`);
  const separators = sectors.map(([, to]) => `<path class="rf-sep" d="M ${ringPoint(ring.band.inner - 1, to)} L ${ringPoint(ring.band.outer + 1, to)}"></path>`);
  const turning = (parts) => `<g class="rf-spin"><g class="rf-frame">${parts.join("")}</g></g>`;
  const bands = `<clipPath id="${id}-c">${quarters.join("")}</clipPath>`
    + `<g class="rf-segs" clip-path="url(#${id}-c)">${turning(segments)}</g><g class="rf-seps" clip-path="url(#${id}-c)">${turning(separators)}</g>`;
  const paths = `<defs><path id="${id}-n" d="${textPath(ring.radius, false)}"></path><path id="${id}-f" d="${textPath(ring.radius, true)}"></path></defs>`;
  const places = config.levels.map((_, index) => placeHtml(index, id));
  const fixed = config.level_ring === "fixed" ? " rf-fixed" : "";
  const values = config.level_values === "show" ? " rf-values" : "";
  const pick = config.rotary.direct_select ? " rf-pick" : "";
  return `<div class="rf-under" style="--rf-cut: '${underArms(ring.band.cut)}'">`
    + `<div class="rf-dots${fixed}${values}${pick}" data-ring="${id}" style="--rf-r: ${ring.radius.toFixed(1)}px; --rf-band: ${RING_BAND_PX}px" aria-hidden="true">`
    + `<svg class="rf-arcs" width="1" height="1">${paths}${bands}</svg><div class="rf-spin">${places.join("")}</div></div></div>`;
}

/** Sections grid of a rotiferashift: columns wide enough for the bar with its cross arms and the ring, at least the default. */
export const rotiferaGridOptions = (config) => gridOptionsForWidth(rotiferaWidth(config));

/**
 * Styles of the cross, added to those of the dial. The cross arms stand at the middle of the handle (`--rt-mid`, along the bar) and
 * reach `--rt-cross` beyond it on both sides; the handle sits that far in from the edge across the bar. The scoping `.tr-x.tr-h` /
 * `.tr-x.tr-v` outweighs the rules of the dial, which know only the two arms along the bar.
 */
export function rotiferaCss() {
  return `
    /* The room the ring needs round the bar (the card sets the padding): the bar keeps its size, the card grows round it. */
    .tr-pad { display: flex; justify-content: center; box-sizing: border-box; }
    .tr-pad .tr-full { flex: 1 1 auto; }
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
    /* The first render does not animate (.tr starts without .rf-ready): the cross arms stand as they are at once. */
    .tr-x:not(.rf-ready) .pc-x, .tr-x:not(.rf-ready) .k-path-x { transition: none; }
    /* The ring: one place for each level, on a ring round the handle at its place of rest (--rt-cx, --rt-cy), the four bands behind them, one per
       quarter between the arms (never on a bar: the radius and the angles come from ringLayout). The places take no room: only transform and opacity
       change; they turn with the ring, and the band and the places go with the handle when it slides across (level_ring: follow). */
    .rf-under { position: absolute; left: var(--rt-cx); top: var(--rt-cy); width: 0; height: 0; pointer-events: none; z-index: 2;
      clip-path: path(var(--rf-cut)); }
    .rf-dots { position: absolute; left: 0; top: 0; width: 0; height: 0;
      transform: translate(var(--rt-kx, 0px), var(--rt-ky, 0px)); transition: transform 180ms ease-out; }
    .rf-dots.rf-fixed { transform: none; }
    /* The band and the places go with the handle when it slides across the bar to another level (--rt-kx, --rt-ky, set by the card), as fast as it. */
    .tr:has(.knob.dragging) .rf-dots { transition: none; }
    /* The band: faint, one segment per place in four color groups; the colors belong to the levels and turn with them, as one ring. */
    .rf-arcs { position: absolute; left: 0; top: 0; overflow: visible; }
    .rf-segs { opacity: var(--slabton-ring-opacity, 0.16); }
    .rf-seg { fill: var(--rf-qc, currentColor); }
    .rf-seg[data-color="1"] { --rf-qc: var(--slabton-ring-color-1, currentColor); }
    .rf-seg[data-color="2"] { --rf-qc: var(--slabton-ring-color-2, currentColor); }
    .rf-seg[data-color="3"] { --rf-qc: var(--slabton-ring-color-3, currentColor); }
    .rf-seg[data-color="4"] { --rf-qc: var(--slabton-ring-color-4, currentColor); }
    .rf-sep { stroke: var(--slabton-ring-separator-color, var(--ha-card-background, var(--card-background-color, #fff))); stroke-width: 1px; }
    /* A place sits at the middle of the ring and turns to its angle; what it holds is moved out to the radius. A place on a cross arm is empty (the arm shows it). */
    /* The ring turns as one rigid piece (.rf-spin, animated by the card): parts gliding each on its own would lag behind each other. */
    div.rf-spin { position: absolute; left: 0; top: 0; width: 0; height: 0; }
    .rf-place { position: absolute; left: 0; top: 0; width: 0; height: 0; transform: rotate(var(--rf-a)); opacity: 1;
      color: var(--slabton-ring-text-color, currentColor); }
    .rf-place.rf-arm { opacity: 0; }
    /* The text of a place runs on the arc of the ring, upright at the top and (the path run the other way round) at the bottom. */
    .rf-t { position: absolute; left: 0; top: 0; overflow: visible; }
    .rf-tx { fill: currentColor; font-weight: 600; opacity: 0.85; }
    .rf-place[data-icon] .rf-t { display: none; }
    /* The icon of a place stands upright whatever the angle of the place: it turns back by the same angle. */
    .rf-ic { position: absolute; left: calc(${RING_ICON_PX}px / -2); top: calc(-1 * var(--rf-r) - ${RING_ICON_PX}px / 2); width: ${RING_ICON_PX}px; height: ${RING_ICON_PX}px;
      display: flex; align-items: center; justify-content: center; --mdc-icon-size: ${RING_ICON_PX}px; opacity: 0.85;
      transform: rotate(calc(-1 * var(--rf-a))); }
    .rf-ic[hidden], .rf-petal[hidden], .rf-pc [hidden] { display: none; }
    /* Direct selection: a tap on a level of the ring (its place in the band, or its petal) switches to it. */
    .rf-hit { display: none; position: absolute; left: calc(var(--rf-band) / -2); top: calc(-1 * var(--rf-r) - var(--rf-band) / 2);
      width: var(--rf-band); height: var(--rf-band); border-radius: 50%; }
    .rf-pick .rf-hit { display: block; }
    .rf-pick .rf-hit, .rf-pick .rf-petal { pointer-events: auto; cursor: pointer; }
    .rf-pick .rf-place.rf-arm .rf-hit, .rf-pick .rf-place.rf-active .rf-hit { display: none; }
    /* The petal: a short arm out from the place, narrower than a cross arm, straight towards the ring and round at its outer end, with the value the level has set. Only with level_values: show. */
    .rf-petal { position: absolute; left: calc(var(--slabton-petal-width, ${PETAL_WIDTH_PX}px) / -2);
      top: calc(-1 * (var(--rf-r) + var(--rf-band) / 2 + ${PETAL_GAP_PX}px + var(--slabton-petal-length, ${PETAL_LENGTH_PX}px)));
      width: var(--slabton-petal-width, ${PETAL_WIDTH_PX}px); height: var(--slabton-petal-length, ${PETAL_LENGTH_PX}px); box-sizing: border-box; overflow: hidden;
      border-radius: 9999px 9999px 0 0; background: var(--slabton-petal-color, color-mix(in srgb, currentColor 14%, transparent));
      color: var(--slabton-petal-text-color, currentColor); }
    .rf-place.rf-arm .rf-petal, .rf-place.rf-active .rf-petal { display: none; }
    /* What a petal holds runs along it, outwards (inwards on the left half, so that it reads upright). */
    .rf-pc { position: absolute; left: 50%; top: 50%; display: flex; align-items: center; justify-content: center; white-space: nowrap;
      width: var(--slabton-petal-length, ${PETAL_LENGTH_PX}px); height: var(--slabton-petal-width, ${PETAL_WIDTH_PX}px);
      margin: calc(var(--slabton-petal-width, ${PETAL_WIDTH_PX}px) / -2) 0 0 calc(var(--slabton-petal-length, ${PETAL_LENGTH_PX}px) / -2);
      transform: rotate(-90deg); font-size: 10px; font-weight: 600; --mdc-icon-size: 14px; }
    .rf-place.rf-flip .rf-pc { transform: rotate(90deg); }
    .rf-pt { overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
    @media (prefers-reduced-motion: reduce) { .rf-dots, .pc-x, .k-path-x, .k-fl { transition: none !important; } }`;
}
