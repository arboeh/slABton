import { describe, expect, it } from "vitest";
import {
  PLACES_PER_QUARTER, RING_PLACES, bandPath, ringArcs, ringGeometry, ringSectors, segmentPath,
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
