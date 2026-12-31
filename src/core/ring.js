// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * The ring of places round the handle of a dial card: geometry only, no DOM. Ten places lie on a ring just outside the handle: on a
 * rotiferashift one on each of the two cross arms and two in each of the four quarters between the arms (`ringGeometry`), on a planumshift
 * five in each half circle beside the bar (`halfRingGeometry`). Both share the radius, the outline of the band, the sectors and the room the
 * card keeps round its bar. A card sets the width of the band and the room a place needs along the arc; how the ring turns is its own.
 * Angles are in degrees, clockwise from the top, as seen from the middle of the handle.
 */

/** A ring has this many places: two on the cross arms and `PLACES_PER_QUARTER` in each of the four quarters. */
export const RING_PLACES = 10;
/** Places in each of the four quarters of the ring (the two cross arms carry one each). */
export const PLACES_PER_QUARTER = 2;
/** Free space in px between the rim of the handle and the band. */
export const RING_GAP_PX = 1;
/** Gap in px between the straight end of the band and the edge of the arm beside it, and the radius of the corners of the band (0: sharp). */
export const RING_BAND_GAP_PX = 1;
export const RING_BAND_ROUND_PX = 0;
/** Room in px kept free between the band and the edge of the card (0: the ring ends where the cross arms do). */
export const RING_EDGE_PX = 0;
/** The ring does not grow beyond this radius in px (a guard against a loop that cannot end). */
const MAX_RADIUS_PX = 2000;

export const toDegrees = (radians) => (radians * 180) / Math.PI;

/**
 * The radius of a ring round the handle of `size` whose free arcs hold their places: each arc spans `span` degrees between two straight ends
 * beside a bar and needs `need` px. Result: `radius`, `start` (degrees from the bar to the end of the free arc), `range` (the free part) and
 * the `band` (see `ringGeometry`).
 */
function fitRing(size, band, span, need) {
  const cut = size.thickness / 2 + RING_BAND_GAP_PX;
  const startOf = (radius) => toDegrees(Math.asin(Math.min(1, cut / radius)));
  const arcOf = (radius) => (radius * (Math.PI / 180) * (span - 2 * startOf(radius)));
  let radius = Math.max(cut + 1, size.handle / 2 + RING_GAP_PX + band / 2);
  while (arcOf(radius) < need && radius < MAX_RADIUS_PX) radius += 1;
  const start = startOf(radius);
  return { radius, start, range: span - 2 * start, band: { inner: radius - band / 2, outer: radius + band / 2, cut, round: RING_BAND_ROUND_PX } };
}

/** The middles of `count` places that share the free arc from `from` over `range` degrees evenly: each lies in the middle of its share. */
const placeCenters = (from, range, count) => Array.from({ length: count }, (_, index) => from + (range * (2 * index + 1)) / (2 * count));

/**
 * The ring of places round the handle of `size` (`handle`, `thickness`, px). `options`: `band` the width in px of the band the places lie in,
 * `placeMin` the room in px a place needs along the arc, at least (its text or icon). Result: `radius` of the middle of the band, `band`
 * (`inner` and `outer` radius, `cut` the distance of its straight ends from the middle line of the arm beside them, `round` the radius of its
 * corners), `start` and `range` (degrees: where the free part of a quarter begins and how wide it is) and `places`: the angle in degrees,
 * clockwise from the first cross arm, of each of the `RING_PLACES` places (0 and 180 are the two cross arms, the others lie in the quarters,
 * two each). The ring lies just outside the handle, and grows with the thickness of the bar until a quarter holds two places of `placeMin`.
 */
export function ringGeometry(size, { band, placeMin }) {
  const fit = fitRing(size, band, 90, PLACES_PER_QUARTER * placeMin);
  const centers = placeCenters(fit.start, fit.range, PLACES_PER_QUARTER);
  const mirrored = [...centers].reverse().map((angle) => 180 - angle);
  const places = [
    0, ...centers, ...mirrored, 180, ...centers.map((angle) => 180 + angle), ...[...centers].reverse().map((angle) => 360 - angle),
  ];
  return { ...fit, places };
}

/** Places in each half of a ring of two half circles (planumshift): above and below the bar. */
export const PLACES_PER_HALF = 5;
/** Middle of each half circle in degrees: first the one above the bar, then the one below. */
const HALF_MIDDLES = Object.freeze([0, 180]);

/**
 * A ring of two half circles round the handle, one on each side of the bar (no cross arms): like `ringGeometry`, but a half holds
 * `PLACES_PER_HALF` places in one free arc from one side of the bar to the other. `places` runs clockwise from the left end of the upper
 * half. `start` is the angle between the bar and the end of the free arc, `range` the free part of a half.
 */
export function halfRingGeometry(size, { band, placeMin }) {
  const fit = fitRing(size, band, 180, PLACES_PER_HALF * placeMin);
  const places = HALF_MIDDLES.flatMap((middle) => placeCenters(middle - fit.range / 2, fit.range, PLACES_PER_HALF).map((angle) => (angle + 360) % 360));
  return { ...fit, places };
}

/** The two bands of a ring of half circles (`halfRingGeometry`), for `bandPath`: from one side of the bar to the other. */
export const halfRingArcs = () => HALF_MIDDLES.map((middle) => ({ origin: middle - 90, direction: 1, span: 180 }));

/** The sectors of the two halves, one per place, as angles in degrees; the outer ones reach the bar (`halfBandPath` clips them). */
export function halfRingSectors(layout) {
  const share = layout.range / PLACES_PER_HALF;
  return HALF_MIDDLES.flatMap((middle) => Array.from({ length: PLACES_PER_HALF }, (_, index) => [
    index === 0 ? middle - 90 : middle - layout.range / 2 + index * share,
    index === PLACES_PER_HALF - 1 ? middle + 90 : middle - layout.range / 2 + (index + 1) * share,
  ]));
}

/** A full ring (orbis) has this many places, evenly round the circle: the first on top, then clockwise. */
export const FULL_RING_PLACES = 12;

/**
 * A closed ring of `count` places round the handle (orbis, no bar, no arms): the places share the whole circle evenly, each `step` degrees
 * wide, the first one centered on the top. Like `ringGeometry` it grows until a place is `placeMin` px wide along the arc. Result: `radius` of
 * the middle of the band, `band` (`inner` and `outer` radius), `step` and `places` (the angle of the middle of each place, clockwise from the top).
 */
export function fullRingGeometry(size, { band, placeMin, count = FULL_RING_PLACES }) {
  const step = 360 / count;
  let radius = size.handle / 2 + RING_GAP_PX + band / 2;
  while (radius * (Math.PI / 180) * step < placeMin && radius < MAX_RADIUS_PX) radius += 1;
  return {
    radius,
    step,
    band: { inner: radius - band / 2, outer: radius + band / 2 },
    places: Array.from({ length: count }, (_, index) => index * step),
  };
}

/**
 * The ring of `ring` (`fullRingGeometry`) shared by `count` places instead: the same radius and band (the card keeps its size), each place
 * `360 / count` degrees wide, the first centered on the top. Fewer than one place counts as one: a closed ring.
 */
export function fullRingForCount(ring, count) {
  const places = Math.max(1, count);
  const step = 360 / places;
  return { ...ring, step, places: Array.from({ length: places }, (_, index) => index * step) };
}

/** The sectors of a full ring, one per place, as angles in degrees: each one reaches half a step to both sides of its place. */
export const fullRingSectors = (layout) => layout.places.map((angle) => [angle - layout.step / 2, angle + layout.step / 2]);

/** A closed circle of `radius` round the middle, from the top, `sweep` 1 clockwise or 0 against it (two halves: one arc cannot close a circle). */
const circlePath = (radius, sweep) => {
  const r = radius.toFixed(1);
  return `M 0 -${r} A ${r} ${r} 0 1 ${sweep} 0 ${r} A ${r} ${r} 0 1 ${sweep} 0 -${r} Z`;
};

/**
 * The outline of one sector (`fullRingSectors`) of a full ring: a piece of the band from `from` to `to` degrees, as wide as the band.
 * A sector of 360 degrees (one place) is the whole band: two circles that run the other way round, so the middle stays open.
 */
export function sectorPath(layout, from, to) {
  const { inner, outer } = layout.band;
  if (to - from >= 360) return `${circlePath(outer, 1)} ${circlePath(inner, 0)}`;
  const large = to - from > 180 ? 1 : 0;
  return `M ${ringPoint(outer, from)} A ${outer.toFixed(1)} ${outer.toFixed(1)} 0 ${large} 1 ${ringPoint(outer, to)}`
    + ` L ${ringPoint(inner, to)} A ${inner.toFixed(1)} ${inner.toFixed(1)} 0 ${large} 0 ${ringPoint(inner, from)} Z`;
}

/** Half the angle in degrees the arc a text runs on covers on each side of the middle of its place (the text is centered on it). */
export const TEXT_ARC_HALF_DEG = 40;

/** The four bands of the ring, one per quarter (clockwise from the top right): the quarter and the arm it starts at. */
export const ringArcs = (layout) => [0, 1, 2, 3].map((quarter) => {
  const origin = 90 * quarter;
  return { quarter, origin, direction: 1, from: origin + layout.start, to: origin + 90 - layout.start };
});

/**
 * The outline (an SVG path, from the rest place of the handle) of one band, `arc` of `ringArcs` (a quarter) or `halfRingArcs` (a half, its
 * `span` is 180 degrees): a piece of a ring with slightly rounded corners (stroke `2 * band.round` wide, round joins). Its two ends are
 * straight lines parallel to the arms beside it, `band.cut` px from their middle line, so that the band keeps clear of the bars.
 */
export function bandPath(layout, arc) {
  // The outline is drawn `round` px inside and stroked `2 * round` wide with round joins: the corners get that radius, the ends stay straight.
  const { round } = layout.band;
  const inner = layout.band.inner + round;
  const outer = layout.band.outer - round;
  const cut = layout.band.cut + round;
  const sweep = arc.direction > 0 ? 1 : 0;
  const point = (radius, offset) => {
    const radians = ((arc.origin + arc.direction * offset) * Math.PI) / 180;
    return `${(radius * Math.sin(radians)).toFixed(1)} ${(-radius * Math.cos(radians)).toFixed(1)}`;
  };
  const near = (radius) => toDegrees(Math.asin(Math.min(1, cut / radius)));
  const far = (radius) => Math.max(near(radius), (arc.span ?? 90) - near(radius));
  return `M ${point(outer, near(outer))} A ${outer.toFixed(1)} ${outer.toFixed(1)} 0 0 ${sweep} ${point(outer, far(outer))}`
    + ` L ${point(inner, far(inner))} A ${inner.toFixed(1)} ${inner.toFixed(1)} 0 0 ${1 - sweep} ${point(inner, near(inner))} Z`;
}

/**
 * The ten sectors of the band at rest, one per place, as angles in degrees from the first arm in the way the places count. Together they
 * cover the full circle, so the ring stays whole while it turns: the two places on the cross arms are as wide as what the arm covers, the
 * places of a quarter share the rest, and at the side arms two sectors meet under the arm.
 */
export function ringSectors(layout) {
  const edge = toDegrees(Math.asin(Math.min(1, layout.band.cut / layout.band.outer)));
  const bounds = [-edge, edge, 45, 90, 135, 180 - edge, 180 + edge, 225, 270, 315, 360 - edge];
  return bounds.slice(1).map((to, index) => [bounds[index], to]);
}

/** A point of the ring (SVG coordinates from the middle of the handle) at `degrees`, clockwise from the top. */
export const ringPoint = (radius, degrees) => {
  const radians = (degrees * Math.PI) / 180;
  return `${(radius * Math.sin(radians)).toFixed(1)} ${(-radius * Math.cos(radians)).toFixed(1)}`;
};

/** The outline of a sector of the band from `from` to `to` degrees, a px wider than the band: the quarters (`bandPath`) clip it. */
export function segmentPath(layout, from, to) {
  const inner = layout.band.inner - 1;
  const outer = layout.band.outer + 1;
  return `M ${ringPoint(outer, from)} A ${outer.toFixed(1)} ${outer.toFixed(1)} 0 0 1 ${ringPoint(outer, to)}`
    + ` L ${ringPoint(inner, to)} A ${inner.toFixed(1)} ${inner.toFixed(1)} 0 0 0 ${ringPoint(inner, from)} Z`;
}

/** How far the two arms of the bar reach from the middle of the handle at rest, in px: `start` (left or top) and `end`. */
export function armReach(config, knob) {
  // The arm the dial turns to is the long one: the handle rests `back` (or `arm`) px from the start of the bar.
  const forwardIsEnd = (config.rotary.direction === "right") === (config.orientation === "horizontal");
  const start = (forwardIsEnd ? config.back_arm_length : config.arm_length) + knob / 2;
  const end = (forwardIsEnd ? config.arm_length : config.back_arm_length) + knob / 2;
  return { start, end };
}

/**
 * Room in px a card keeps round its bar so that a ring reaching `reach` px from the middle of the handle fits: `{ top, right, bottom, left }`.
 * `held` is what the card already has across the bar, from the middle of the handle; `knob` the width of the handle.
 */
export function ringPad(config, { reach, held, knob }) {
  const horizontal = config.orientation === "horizontal";
  const { start, end } = armReach(config, knob);
  const room = (have) => Math.max(0, Math.ceil(reach - have));
  const [across, before, after] = [room(held), room(start), room(end)];
  return horizontal ? { top: across, right: after, bottom: across, left: before } : { top: before, right: across, bottom: after, left: across };
}
