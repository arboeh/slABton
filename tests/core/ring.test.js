import { describe, expect, it } from "vitest";
import {
  FULL_RING_PLACES, PLACES_PER_QUARTER, RING_PLACES, TEXT_ARC_HALF_DEG, bandPath, fullRingForCount, fullRingGeometry, fullRingSectors,
  ringArcs, ringGeometry, ringSectors, sectorPath, segmentPath,
} from "../../src/core/ring.js";
import { RING_BAND_PX, RING_PLACE_MIN_PX, ringLayout } from "../../src/core/rotifera.js";

const SIZE = { handle: 60, thickness: 40 };
const geometry = (band, placeMin = 20, size = SIZE) => ringGeometry(size, { band, placeMin });

describe("ring geometry", () => {
  it("has ten places: two on the cross arms and two in each quarter", () => {
    expect(RING_PLACES).toBe(10);
    expect(PLACES_PER_QUARTER).toBe(2);
    const { places } = geometry(26);
    expect(places).toHaveLength(RING_PLACES);
    expect(places[0]).toBe(0);
    expect(places[5]).toBe(180);
  });

  it("puts the places of a quarter between its arms, in order", () => {
    const { places } = geometry(32);
    expect(places.every((angle, index) => index === 0 || angle > places[index - 1])).toBe(true);
    expect(places[2]).toBeLessThan(180);
    expect(places[9]).toBeLessThan(360);
  });

  it("takes the width of the band as a parameter", () => {
    const narrow = geometry(26, 20, { handle: 60, thickness: 10 });
    const wide = geometry(32, 20, { handle: 60, thickness: 10 });
    expect(narrow.band.outer - narrow.band.inner).toBe(26);
    expect(wide.band.outer - wide.band.inner).toBe(32);
    expect(wide.radius).toBeGreaterThan(narrow.radius);
  });

  it("grows the ring until a quarter holds two places of the minimum size", () => {
    const small = geometry(26, 10);
    const big = geometry(26, 40);
    expect(big.radius).toBeGreaterThan(small.radius);
    expect(big.radius * (Math.PI / 180) * big.range).toBeGreaterThanOrEqual(PLACES_PER_QUARTER * 40 - 1);
  });

  it("stays the geometry of the rotiferashift when it gets the values of the rotiferashift", () => {
    expect(ringLayout(SIZE)).toEqual(ringGeometry(SIZE, { band: RING_BAND_PX, placeMin: RING_PLACE_MIN_PX }));
  });

  it("gives the four quarters one band each, clear of the arms", () => {
    const layout = geometry(32);
    const arcs = ringArcs(layout);
    expect(arcs.map((arc) => arc.origin)).toEqual([0, 90, 180, 270]);
    for (const arc of arcs) expect(arc.to - arc.from).toBeCloseTo(layout.range, 6);
    for (const arc of arcs) expect(bandPath(layout, arc)).toMatch(/^M .* Z$/);
  });

  it("splits the circle into ten sectors that meet", () => {
    const sectors = ringSectors(geometry(32));
    expect(sectors).toHaveLength(RING_PLACES);
    sectors.slice(1).forEach(([from], index) => expect(from).toBe(sectors[index][1]));
    expect(sectors[0][0]).toBeCloseTo(-sectors[0][1], 6);
    expect(sectors[9][1]).toBeLessThan(360);
  });

  it("draws a sector as a closed path", () => {
    const layout = geometry(32);
    const [from, to] = ringSectors(layout)[1];
    expect(segmentPath(layout, from, to)).toMatch(/^M .* A .* L .* A .* Z$/);
  });
});

describe("full ring (orbis)", () => {
  const full = (band = 26, placeMin = 24, handle = 100) => fullRingGeometry({ handle }, { band, placeMin });

  it("has twelve places, 30 degrees apart, the first one on top", () => {
    expect(FULL_RING_PLACES).toBe(12);
    const { places, step } = full();
    expect(step).toBe(30);
    expect(places).toHaveLength(12);
    expect(places[0]).toBe(0);
    expect(places[3]).toBe(90);
    expect(places[11]).toBe(330);
  });

  it("lies just outside the handle", () => {
    const { band, radius } = full(26, 24, 100);
    expect(band.inner).toBeGreaterThanOrEqual(50);
    expect(band.outer - band.inner).toBeCloseTo(26, 6);
    expect(radius).toBeCloseTo((band.inner + band.outer) / 2, 6);
  });

  it("grows until a place is wide enough along the arc", () => {
    const small = full(26, 24, 20);
    const roomy = full(26, 60, 20);
    expect(roomy.radius).toBeGreaterThan(small.radius);
    expect(roomy.radius * (Math.PI / 180) * roomy.step).toBeGreaterThanOrEqual(60);
  });

  it("covers the whole circle with sectors that meet", () => {
    const sectors = fullRingSectors(full());
    expect(sectors).toHaveLength(12);
    sectors.slice(1).forEach(([from], index) => expect(from).toBeCloseTo(sectors[index][1], 6));
    expect(sectors[0][0]).toBe(-15);
    expect(sectors[11][1]).toBe(345);
  });

  it("draws a sector as a closed path as wide as the band", () => {
    const layout = full();
    const path = sectorPath(layout, -15, 15);
    expect(path).toMatch(/^M .* A .* L .* A .* Z$/);
    expect(path).toContain(`A ${layout.band.outer.toFixed(1)} ${layout.band.outer.toFixed(1)} 0 0 1`);
    expect(path).toContain(`A ${layout.band.inner.toFixed(1)} ${layout.band.inner.toFixed(1)} 0 0 0`);
  });

  it("has an arc for the text of 80 degrees", () => {
    expect(TEXT_ARC_HALF_DEG).toBe(40);
  });
});

describe("full ring shared by a number of places (orbis)", () => {
  const base = fullRingGeometry({ handle: 100 }, { band: 26, placeMin: 24 });

  it.each([1, 2, 3, 4, 6, 12])("shares the circle evenly between %i places, the first on top", (count) => {
    const ring = fullRingForCount(base, count);
    expect(ring.places).toHaveLength(count);
    expect(ring.step).toBeCloseTo(360 / count, 9);
    expect(ring.places[0]).toBe(0);
    expect(ring.places.at(-1)).toBeCloseTo(360 - 360 / count, 9);
    const sectors = fullRingSectors(ring);
    sectors.slice(1).forEach(([from], index) => expect(from).toBeCloseTo(sectors[index][1], 6));
    expect(sectors.at(-1)[1] - sectors[0][0]).toBeCloseTo(360, 6);
  });

  it("keeps the radius and the band of the ring (the card does not change its size)", () => {
    for (const count of [1, 2, 5, 12]) {
      const ring = fullRingForCount(base, count);
      expect(ring.radius).toBe(base.radius);
      expect(ring.band).toEqual(base.band);
    }
  });

  it("takes fewer than one place for one", () => {
    expect(fullRingForCount(base, 0)).toEqual(fullRingForCount(base, 1));
    expect(fullRingForCount(base, -3).places).toEqual([0]);
  });

  it("draws one place as the whole band: two circles that run the other way round, the middle stays open", () => {
    const [[from, to]] = fullRingSectors(fullRingForCount(base, 1));
    const path = sectorPath(base, from, to);
    expect(path).toMatch(/^M .* Z M .* Z$/);
    expect(path).not.toContain(" L ");
    expect(path.match(/ A /g)).toHaveLength(4);
    expect(path).toContain(`M 0 -${base.band.outer.toFixed(1)} A ${base.band.outer.toFixed(1)} ${base.band.outer.toFixed(1)} 0 1 1 0 ${base.band.outer.toFixed(1)}`);
    expect(path).toContain(`M 0 -${base.band.inner.toFixed(1)} A ${base.band.inner.toFixed(1)} ${base.band.inner.toFixed(1)} 0 1 0 0 ${base.band.inner.toFixed(1)}`);
  });

  it("draws two places as half rings", () => {
    const sectors = fullRingSectors(fullRingForCount(base, 2));
    expect(sectors).toEqual([[-90, 90], [90, 270]]);
    const path = sectorPath(base, ...sectors[0]);
    expect(path).toMatch(/^M .* A .* L .* A .* Z$/);
    expect(path).toContain(`${base.band.outer.toFixed(1)} 0 0 1`);
  });

  it("marks an arc of more than half a circle as a large arc", () => {
    const path = sectorPath(base, -100, 100);
    expect(path).toContain(`${base.band.outer.toFixed(1)} ${base.band.outer.toFixed(1)} 0 1 1`);
    expect(path).toContain(`${base.band.inner.toFixed(1)} ${base.band.inner.toFixed(1)} 0 1 0`);
  });
});
