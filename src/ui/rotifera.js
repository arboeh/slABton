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
  PETAL_GAP_PX, PETAL_LENGTH_PX, PLACE_COLORS, bandPath, ringArcs, ringOf, ringPoint, ringSectors, rotiferaWidth, segmentPath,
} from "../core/rotifera.js";
import { RING_FONT_PX, RING_MIN_FONT_PX, crossCss, crossPathsHtml, crossPiecesHtml, fitRingText, ringBridge, underArms, ringHolderCss } from "./ring.js";

// The cross arms, the text on a place and the styles of the cross are shared with the planumshift (`ring.js`).
export { RING_FONT_PX, RING_MIN_FONT_PX, crossPathsHtml, crossPiecesHtml, fitRingText };

/** Half the angle in degrees the arc a text runs on covers on each side of the middle of its place (the text is centered on it). */
const TEXT_ARC_HALF_DEG = 40;
/** Width in px of a petal (across), and the size in px of an icon on the ring. */
const PETAL_WIDTH_PX = 22;
const RING_ICON_PX = 20;
/** The angle each arm points at, in degrees clockwise from the top. */
const ARM_ANGLES = Object.freeze({ up: 0, right: 90, down: 180, left: 270 });

let ringSerial = 0;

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
  const bands = `<clipPath id="${id}-c">${quarters.join("")}${bridgesHtml(ring).join("")}</clipPath>`
    + `<g class="rf-segs" clip-path="url(#${id}-c)">${turning(segments)}</g><g class="rf-seps" clip-path="url(#${id}-c)">${turning(separators)}</g>`;
  const paths = `<defs><path id="${id}-n" d="${textPath(ring.radius, false)}"></path><path id="${id}-f" d="${textPath(ring.radius, true)}"></path></defs>`;
  const places = config.levels.map((_, index) => placeHtml(index, id));
  const fixed = config.level_ring === "fixed" ? " rf-fixed" : "";
  const values = config.level_values === "show" ? " rf-values" : "";
  const pick = config.rotary.direct_select ? " rf-pick" : "";
  return `<div class="rf-under" style="--rf-cut: '${underArms(ring.band.cut)}'">`
    + `<div class="rf-dots${fixed}${values}${pick}" data-ring="${id}" style="--rf-r: ${ring.radius.toFixed(1)}px; --rf-band: ${config.ring_band}px" aria-hidden="true">`
    + `<svg class="rf-arcs" width="1" height="1">${paths}${bands}</svg><div class="rf-spin">${places.join("")}</div></div></div>`;
}

/**
 * The pieces of the clip of the band that close it where an arm can be missing, one per direction; closed (not drawn) until `openRing`.
 */
function bridgesHtml(ring) {
  return Object.entries(ARM_ANGLES)
    .map(([direction, angle]) => `<path class="rf-bridge rf-closed" data-dir="${direction}" d="${ringBridge(ring, angle)}"></path>`);
}

/** Close the ring where the arms `open` are gone or end inside it (`ends`): the band is bridged there and the mask of the ring lets it through. */
export function openRing(shadow, ring, open, ends = {}) {
  for (const bridge of shadow.querySelectorAll(".rf-bridge")) bridge.classList.toggle("rf-closed", !open.includes(bridge.dataset.dir) && !ends[bridge.dataset.dir]);
  shadow.querySelector(".rf-under").style.setProperty("--rf-cut", `'${underArms(ring.band.cut, open, ends)}'`);
}

/** Sections grid of a rotiferashift: columns wide enough for the bar with its cross arms and the ring, at least the default. */
export const rotiferaGridOptions = (config) => gridOptionsForWidth(rotiferaWidth(config));

/**
 * Styles of a rotiferashift: those of the cross (`crossCss`: the arms across the bar, shared with the planumshift) and the ring of the levels
 * round the handle.
 */
export function rotiferaCss() {
  return `${crossCss()}
    /* The ring: one place for each level, on a ring round the handle at its place of rest (--rt-cx, --rt-cy), the four bands behind them, one per
       quarter between the arms (never on a bar: the radius and the angles come from ringLayout). The places take no room: only transform and opacity
       change; they turn with the ring, and the band and the places go with the handle when it slides across (level_ring: follow). */
    ${ringHolderCss(".rf-under", ".rf-dots", "rf-fixed")}
    .rf-under { clip-path: path(var(--rf-cut)); }
    /* The band: faint, one segment per place in four color groups; the colors belong to the levels and turn with them, as one ring. */
    .rf-arcs { position: absolute; left: 0; top: 0; overflow: visible; }
    .rf-bridge.rf-closed { display: none; }
    .rf-seg { fill: var(--rf-qc, currentColor); fill-opacity: var(--slabton-ring-opacity, 0.16); }
    /* A rule of the level on it (levels[].states): its color fills the segment in full, it can fade (pulse) or flash (blink). */
    .rf-seg.rf-ruled { fill: var(--rf-rc); fill-opacity: 1; }
    .rf-seg.rf-pulse { animation: slabton-rf-pulse 1.6s ease-in-out infinite; }
    .rf-seg.rf-blink { animation: slabton-rf-blink 1s steps(1, end) infinite; }
    @keyframes slabton-rf-pulse { 50% { opacity: 0.45; } }
    @keyframes slabton-rf-blink { 50% { opacity: 0.15; } }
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
    .rf-place.rf-ruled { color: var(--slabton-ring-on-text-color, var(--slabton-handle-icon-color, var(--text-primary-color, #fff))); }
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
    .rf-pt { line-height: 1.3; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
    @media (prefers-reduced-motion: reduce) { .rf-dots, .pc-x, .k-path-x, .k-fl, .tr-x .tr-bg i, .tr-x .tr-edge { transition: none !important; } .rf-seg { animation: none !important; } }`;
}
