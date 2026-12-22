// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Rotiferashift (mode `rotifera`): what the cross adds to the dial of `rotary.js`: two cross arms that switch the level, the dots that
 * show which level is on, and their styles. The dial, its gestures and the level state live in `mountRotary` (it reads `config.levels`);
 * this module holds the parts that are pure markup and CSS, so that `rotary.js` stays the one place of the dial.
 */

import { gridOptionsForWidth } from "../core/rotary.js";
import { LEVEL_HALO_PX, LEVEL_LIT_SCALE, bandPath, rotiferaWidth } from "../core/rotifera.js";

/** Icon of a cross arm whose level has none of its own. */
export const LEVEL_ICON_FALLBACK = "mdi:layers-outline";

/** The cross arm buttons of one orientation, in focus order: the one to the previous level, then the one to the next. */
export const crossPiecesHtml = (axis) => [axis.previous, axis.next].map((direction) => (
  `<button type="button" class="pc pc-${direction} pc-x" data-dir="${direction}"><span class="pc-c"><ha-icon class="pc-i" hidden></ha-icon></span></button>`
)).join("");

/** The grooves of the way across the bar, one on each side of the handle (they go with their arm): the same groove as along the bar. */
export const crossPathsHtml = (axis) => [axis.previous, axis.next].map((direction) => `<div class="k-path k-path-x k-path-${direction}"></div>`).join("")
  + ["tl", "tr", "bl", "br"].map((corner) => `<i class="k-fl k-fl-${corner}"></i>`).join("");

/** The band behind the marks of one quarter: a piece of a ring with sharp corners, its ends parallel to the arms beside it. */
const arcHtml = (ring, arc) => `<path class="rf-arc" data-quarter="${arc.quarter}" stroke-width="${2 * ring.band.round}" d="${bandPath(ring, arc)}"></path>`;

/**
 * The marks round the handle: one per level at its angle (`--rf-a`) on the ring of radius `--rf-r` (see `levelDotLayout`), the active one lit
 * (by the card), and a line behind each quarter of the arc. A mark is a dot, or with `icons` a holder for the icon of the level (the card sets
 * the icon). Nothing without a ring (`level_dots: hide`). Only for the eye: the level is told in the status text.
 * Marks and bands know their quarter (`data-quarter`): the card colors the lit mark and the band of its quarter with the color of the level.
 */
export function dotsHtml(ring, icons = false) {
  if (!ring) return "";
  const marks = ring.angles.map((angle, index) => {
    const style = `--rf-a: ${angle.toFixed(1)}deg`;
    const quarter = `data-quarter="${ring.quarters[index]}"`;
    return icons
      ? `<span class="rf-dot rf-icon" ${quarter} style="${style}"><ha-icon class="rf-i"></ha-icon></span>`
      : `<i class="rf-dot" ${quarter} style="${style}"></i>`;
  });
  const lines = ring.arcs.map((arc) => arcHtml(ring, arc));
  return `<div class="rf-dots${icons ? " rf-icons" : ""}" style="--rf-r: ${ring.radius.toFixed(1)}px; --rf-dot: ${ring.mark}px" aria-hidden="true"><svg class="rf-arcs" width="1" height="1">${lines.join("")}</svg>${marks.join("")}</div>`;
}

/** Sections grid of a rotiferashift: columns wide enough for the bar with its cross arms, at least the default. */
export const rotiferaGridOptions = (config) => gridOptionsForWidth(rotiferaWidth(config));

/**
 * Styles of the cross, added to those of the dial. The cross arms stand at the middle of the handle (`--rt-mid`, along the bar) and
 * reach `--rt-cross` beyond it on both sides; the handle sits that far in from the edge across the bar. The scoping `.tr-x.tr-h` /
 * `.tr-x.tr-v` outweighs the rules of the dial, which know only the two arms along the bar.
 */
export function rotiferaCss() {
  return `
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
    /* Without a cross arm on a side (end of the levels) there is no groove, so no corner on that side. */
    .tr-x.tr-h.no-up .k-fl-tl, .tr-x.tr-h.no-up .k-fl-tr, .tr-x.tr-h.no-down .k-fl-bl, .tr-x.tr-h.no-down .k-fl-br,
    .tr-x.tr-v.no-left .k-fl-tl, .tr-x.tr-v.no-left .k-fl-bl, .tr-x.tr-v.no-right .k-fl-tr, .tr-x.tr-v.no-right .k-fl-br { opacity: 0; }
    .k-fl { transition: opacity 160ms ease-out; }
    /* What an arm shows: the icon of the level behind it, as big as the arrow of the short arm along the bar. It sits in a square box at the outer
       end (--rt-end-box, set by --slabton-arm-icon-inset), concentric with the round end, the same distance from it whatever the length of the
       arm; a very short arm shortens the box to the arm. */
    .tr-x.tr-h .pc-up .pc-c, .tr-x.tr-h .pc-down .pc-c { height: min(var(--rt-cross), var(--rt-end-box)); }
    .tr-x.tr-v .pc-left .pc-c, .tr-x.tr-v .pc-right .pc-c { width: min(var(--rt-cross), var(--rt-end-box)); }
    /* A short cross arm (down to level_arm_length 16) is shorter than the icon of a thick bar: the icon shrinks to the box instead of being cut by it. */
    .pc-x .pc-i { --mdc-icon-size: min(calc(var(--tr-thickness) * 0.65), var(--rt-cross), var(--rt-end-box)); }
    /* The way across: a groove from the middle of the handle as far as the handle can go (--rt-cross), as along the bar. It starts at the edge of
       the groove along the bar, not in its middle (two grooves over each other would darken the crossing), and is round only at its outer end. */
    .k-path-x { width: var(--rt-gw); height: var(--rt-gw); }
    .tr-x.tr-h .k-path-x { left: calc(var(--rt-mid) - var(--rt-gw) / 2); width: var(--rt-gw); height: calc(var(--rt-cross) - var(--rt-gw) / 2); }
    .tr-x.tr-h .k-path-up { top: calc(var(--tr-handle) / 2); border-radius: 9999px 9999px 0 0; }
    .tr-x.tr-h .k-path-down { top: calc(var(--rt-cross) + var(--tr-handle) / 2 + var(--rt-gw) / 2); border-radius: 0 0 9999px 9999px; }
    .tr-x.tr-v .k-path-x { top: calc(var(--rt-mid) - var(--rt-gw) / 2); height: var(--rt-gw); width: calc(var(--rt-cross) - var(--rt-gw) / 2); }
    .tr-x.tr-v .k-path-left { left: calc(var(--tr-knob-w) / 2); border-radius: 9999px 0 0 9999px; }
    .tr-x.tr-v .k-path-right { left: calc(var(--rt-cross) + var(--tr-knob-w) / 2 + var(--rt-gw) / 2); border-radius: 0 9999px 9999px 0; }
    /* At the end of the levels the arm is gone: no arm, no groove, and the strip across stops at the middle of the handle. */
    .pc-x, .k-path-x { transition: opacity 160ms ease-out, transform 160ms ease-out, visibility 0s; }
    /* The cross arms take no tint on hover or click: it would lie over the track and the crossing as a darker patch (the knob flashes instead). */
    .pc.pc-x:hover, .pc.pc-x.fire { background: transparent; animation: none; }
    .pc-x.gone, .k-path-x.gone { opacity: 0; visibility: hidden; pointer-events: none; transition: opacity 160ms ease-out, transform 160ms ease-out, visibility 0s 160ms; }
    /* The slide: a gone arm and groove move a little towards the handle while they fade out (not on the first render: .tr starts without .rf-ready). */
    .tr-x.tr-h .pc-up.gone, .tr-x.tr-h .k-path-up.gone { transform: translateY(8px); }
    .tr-x.tr-h .pc-down.gone, .tr-x.tr-h .k-path-down.gone { transform: translateY(-8px); }
    .tr-x.tr-v .pc-left.gone, .tr-x.tr-v .k-path-left.gone { transform: translateX(8px); }
    .tr-x.tr-v .pc-right.gone, .tr-x.tr-v .k-path-right.gone { transform: translateX(-8px); }
    .tr-x:not(.rf-ready) .pc-x, .tr-x:not(.rf-ready) .k-path-x, .tr-x:not(.rf-ready) .k-fl { transition: none; }
    .tr-x.tr-h.no-up .tr-bg .v, .tr-x.tr-h.no-up .tr-edge.v { top: calc(var(--rt-cross) + var(--tr-handle) / 2); }
    .tr-x.tr-h.no-down .tr-bg .v, .tr-x.tr-h.no-down .tr-edge.v { bottom: calc(var(--rt-cross) + var(--tr-handle) / 2); }
    .tr-x.tr-v.no-left .tr-bg .h, .tr-x.tr-v.no-left .tr-edge.h { left: calc(var(--rt-cross) + var(--tr-knob-w) / 2); }
    .tr-x.tr-v.no-right .tr-bg .h, .tr-x.tr-v.no-right .tr-edge.h { right: calc(var(--rt-cross) + var(--tr-knob-w) / 2); }
    /* The dots: one per level on an arc round the handle, at its place of rest (--rt-cx, --rt-cy). The ring lies just outside the handle, beside the bars
       (never on one: the radius and the first angle come from levelDotLayout). They take no room: only transform and opacity change. */
    .rf-dots { position: absolute; left: var(--rt-cx); top: var(--rt-cy); width: 0; height: 0; pointer-events: none;
      --rf-dot: 8px; z-index: 2; transform: translate(var(--rt-kx, 0px), var(--rt-ky, 0px)); transition: transform 180ms ease-out; }
    /* The band and the marks go with the handle when it slides across the bar to another level (--rt-kx, --rt-ky, set by the card), as fast as it. */
    .tr:has(.knob.dragging) .rf-dots { transition: none; }
    /* The halo in the color of the card keeps a dot readable where it lies over an arm. */
    .rf-dot { position: absolute; left: calc(var(--rf-dot) / -2); top: calc(var(--rf-dot) / -2); width: var(--rf-dot); height: var(--rf-dot); border-radius: 50%;
      background: currentColor; opacity: 0.5; box-shadow: 0 0 0 ${LEVEL_HALO_PX}px var(--card-background-color, #fff);
      transform: rotate(var(--rf-a)) translateY(calc(-1 * var(--rf-r))) scale(var(--rf-s, 1)); transition: opacity 150ms, transform 150ms, color 150ms; }
    /* The lit dot is bigger, but grows round its middle: the middles of all dots stay on the same ring. It takes the color of its level
       (--rf-c, set by the card from \`levels[].color\`), the band behind its quarter too; without a color both keep the color of the text. */
    .rf-dot.on { opacity: 1; --rf-s: ${LEVEL_LIT_SCALE}; color: var(--rf-c, currentColor); }
    /* With level_dots: icons a mark is the icon of its level: without the dot and its halo, the others dimmed as the dots are. The size of a mark
       (--rf-dot, set by the card from the thickness of the bar) and so the band behind them goes with the bar. */
    .rf-dot.rf-icon { display: flex; align-items: center; justify-content: center; background: none; box-shadow: none; border-radius: 0; --mdc-icon-size: var(--rf-dot); }
    /* The mark turns with its angle on the ring; the icon turns back by the same angle, so it stands upright (0 degrees). */
    .rf-icon .rf-i { display: flex; transform: rotate(calc(-1 * var(--rf-a))); }
    /* The band behind the marks of a quarter follows the ring; its ends are straight, parallel to the arms. It is only a guide, so it stays faint. */
    .rf-arcs { position: absolute; left: 0; top: 0; overflow: visible; }
    .rf-arc { fill: currentColor; stroke: currentColor; stroke-linejoin: round; opacity: 0.16; transition: color 150ms; }
    .rf-arc.on { color: var(--rf-c, currentColor); }
    @media (prefers-reduced-motion: reduce) { .rf-dot, .rf-dots, .rf-arc, .pc-x, .k-path-x, .k-fl { transition: none !important; } }`;
}
