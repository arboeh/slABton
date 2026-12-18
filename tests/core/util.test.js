import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LOG_ZERO_SHARE,
  UNIT_CLOSE, UNIT_OPEN, axisFraction, clamp, escapeHtml, formatValue, fractionToValue, isLogScale, isPlainObject, isUnavailable, pickEnum,
  pointerToFraction, resolveHandlePosition, safeCss, safeUrl, splitUnit, str, stripUnitMarks, toNumber, valueToFraction,
} from "../../src/core/util.js";

afterEach(() => vi.restoreAllMocks());

describe("valueToFraction and fractionToValue", () => {
  it("map linearly by default and keep a value outside the range on the nearest end", () => {
    expect(valueToFraction(25, 0, 100)).toBe(0.25);
    expect(valueToFraction(-5, 0, 100)).toBe(0);
    expect(valueToFraction(500, 0, 100, "linear")).toBe(1);
    expect(fractionToValue(0.25, 0, 100)).toBe(25);
    expect(fractionToValue(2, 0, 100)).toBe(100);
    expect(fractionToValue(-1, 0, 100)).toBe(0);
  });

  it("give 0 for an empty range", () => {
    expect(valueToFraction(5, 10, 10)).toBe(0);
    expect(valueToFraction(5, 10, 0, "log")).toBe(0);
  });

  it("put every decade the same length apart on the log scale", () => {
    const at = (decades) => LOG_ZERO_SHARE + (1 - LOG_ZERO_SHARE) * (decades / 3);
    expect(valueToFraction(1, 1, 1000, "log")).toBeCloseTo(at(0), 10);
    expect(valueToFraction(10, 1, 1000, "log")).toBeCloseTo(at(1), 10);
    expect(valueToFraction(100, 1, 1000, "log")).toBeCloseTo(at(2), 10);
    expect(valueToFraction(1000, 1, 1000, "log")).toBe(1);
  });

  it("keep 0 at the start of a log bar and a value below min in the first share, nothing goes negative", () => {
    expect(valueToFraction(0.5, 1, 1000, "log")).toBeCloseTo(LOG_ZERO_SHARE / 2, 10);
    expect(valueToFraction(0, 1, 1000, "log")).toBe(0);
    expect(valueToFraction(-3, 1, 1000, "log")).toBe(0);
    expect(valueToFraction(1e6, 1, 1000, "log")).toBe(1);
  });

  it("are the inverse of each other on the log scale, with exact ends", () => {
    expect(fractionToValue(0, 1000, 150000, "log")).toBe(0);
    expect(fractionToValue(LOG_ZERO_SHARE, 1000, 150000, "log")).toBeCloseTo(1000, 6);
    expect(fractionToValue(LOG_ZERO_SHARE / 2, 1000, 150000, "log")).toBeCloseTo(500, 6);
    expect(fractionToValue(1, 1000, 150000, "log")).toBe(150000);
    expect(fractionToValue((1 + LOG_ZERO_SHARE) / 2, 1, 100, "log")).toBeCloseTo(10, 10);
    for (const value of [0, 400, 1000, 2500, 10000, 99999, 150000]) {
      expect(fractionToValue(valueToFraction(value, 1000, 150000, "log"), 1000, 150000, "log")).toBeCloseTo(value, 6);
    }
  });

  it("map linearly when the log scale cannot carry the range (min not above 0)", () => {
    expect(isLogScale("log", 0, 100)).toBe(false);
    expect(isLogScale("log", -5, 100)).toBe(false);
    expect(isLogScale("linear", 1, 100)).toBe(false);
    expect(isLogScale("log", 1, 100)).toBe(true);
    expect(valueToFraction(50, 0, 100, "log")).toBe(0.5);
    expect(fractionToValue(0.5, 0, 100, "log")).toBe(50);
  });
});

describe("escapeHtml", () => {
  it("escapes markup characters", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });

  it("returns an empty string for null and undefined", () => {
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
  });
});

describe("toNumber", () => {
  it("clamps into range", () => {
    expect(toNumber(500, 10, 0, 100)).toBe(100);
    expect(toNumber(-5, 10, 0, 100)).toBe(0);
  });

  it("falls back for missing or invalid values", () => {
    expect(toNumber(undefined, 10, 0, 100)).toBe(10);
    expect(toNumber("", 10, 0, 100)).toBe(10);
    expect(toNumber("abc", 10, 0, 100)).toBe(10);
  });

  it("accepts numeric strings", () => {
    expect(toNumber("42", 10, 0, 100)).toBe(42);
  });
});

describe("safeCss", () => {
  it("accepts colors and variables", () => {
    expect(safeCss(" red ")).toBe("red");
    expect(safeCss("var(--primary-color)")).toBe("var(--primary-color)");
    expect(safeCss("#ff0000")).toBe("#ff0000");
  });

  it("rejects declaration breakouts and urls", () => {
    expect(safeCss("red; background: blue")).toBeNull();
    expect(safeCss("red}")).toBeNull();
    expect(safeCss("url(http://x)")).toBeNull();
    expect(safeCss("javascript:alert(1)")).toBeNull();
    expect(safeCss("expression(1)")).toBeNull();
  });

  it("rejects functions and strings that load remote resources", () => {
    expect(safeCss('image-set("https://x/p.png" 1x)')).toBeNull();
    expect(safeCss("-webkit-image-set(foo 1x)")).toBeNull();
    expect(safeCss("src(var(--x))")).toBeNull();
    expect(safeCss("image(red)")).toBeNull();
    expect(safeCss("element(#id)")).toBeNull();
    expect(safeCss("paint(x)")).toBeNull();
    expect(safeCss("cross-fade(a, b)")).toBeNull();
    expect(safeCss("https://evil.example/x")).toBeNull();
    expect(safeCss("red 'x'")).toBeNull();
  });

  it("still accepts gradients, color functions and calc", () => {
    expect(safeCss("linear-gradient(90deg, red, blue)")).toBe("linear-gradient(90deg, red, blue)");
    expect(safeCss("color-mix(in srgb, red 40%, blue)")).toBe("color-mix(in srgb, red 40%, blue)");
    expect(safeCss("calc(100% - 4px)")).toBe("calc(100% - 4px)");
    expect(safeCss("rgb(0 128 255 / 50%)")).toBe("rgb(0 128 255 / 50%)");
  });

  it("returns the fallback for non-strings", () => {
    expect(safeCss(5, "x")).toBe("x");
    expect(safeCss("", "x")).toBe("x");
  });
});

describe("safeUrl", () => {
  it("allows http and https", () => {
    expect(safeUrl("https://example.com/a")).toBe("https://example.com/a");
    expect(safeUrl("http://example.com")).toBe("http://example.com");
  });

  it("blocks other protocols and garbage", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("not a url")).toBeNull();
    expect(safeUrl("")).toBeNull();
    expect(safeUrl(5)).toBeNull();
  });
});

describe("pickEnum", () => {
  it("returns value, fallback, or throws", () => {
    expect(pickEnum("a", ["a", "b"], "b", "k")).toBe("a");
    expect(pickEnum(undefined, ["a", "b"], "b", "k")).toBe("b");
    expect(() => pickEnum("z", ["a", "b"], "b", "k")).toThrow(/invalid k "z" \(allowed: a, b\)/);
  });
});

describe("small helpers", () => {
  it("str trims and rejects empty", () => {
    expect(str("  x ")).toBe("x");
    expect(str("   ")).toBeNull();
    expect(str(3)).toBeNull();
  });

  it("isPlainObject", () => {
    expect(isPlainObject({})).toBe(true);
    expect(isPlainObject([])).toBe(false);
    expect(isPlainObject(null)).toBe(false);
  });

  it("clamp", () => {
    expect(clamp(5, 0, 1)).toBe(1);
  });

  it("isUnavailable", () => {
    expect(isUnavailable(undefined)).toBe(true);
    expect(isUnavailable({ state: "unavailable" })).toBe(true);
    expect(isUnavailable({ state: "unknown" })).toBe(true);
    expect(isUnavailable({ state: "on" })).toBe(false);
  });

  it("formatValue places the unit", () => {
    expect(formatValue(21.456, 1, "°C")).toBe(`21.5${UNIT_OPEN}°C${UNIT_CLOSE}`);
    expect(formatValue(55, 0, "%")).toBe(`55${UNIT_OPEN}%${UNIT_CLOSE}`);
    expect(formatValue(120, 0, "W")).toBe(`120${UNIT_OPEN} W${UNIT_CLOSE}`);
    expect(formatValue(3, 2, null)).toBe("3.00");
    expect(formatValue(3, 0, "")).toBe("3");
  });

  it("formatValue drops unit marks that come from the unit itself", () => {
    expect(formatValue(3, 0, `${UNIT_OPEN}x${UNIT_CLOSE}`)).toBe(`3${UNIT_OPEN} x${UNIT_CLOSE}`);
    expect(formatValue(3, 0, `${UNIT_OPEN}${UNIT_CLOSE}`)).toBe("3");
  });
});

describe("unit marks", () => {
  it("stripUnitMarks gives the plain text", () => {
    expect(stripUnitMarks(formatValue(21.5, 1, "°C"))).toBe("21.5°C");
    expect(stripUnitMarks(formatValue(120, 0, "W"))).toBe("120 W");
    expect(stripUnitMarks(`a${UNIT_OPEN}b`)).toBe("ab");
    expect(stripUnitMarks(null)).toBe("");
    expect(stripUnitMarks(undefined)).toBe("");
  });

  it("splitUnit separates the fenced unit from the number", () => {
    expect(splitUnit(formatValue(21.5, 1, "°C"))).toEqual([{ text: "21.5", unit: false }, { text: "°C", unit: true }]);
    expect(splitUnit(formatValue(120, 0, "W"))).toEqual([{ text: "120", unit: false }, { text: " W", unit: true }]);
  });

  it("splitUnit keeps text around and between units, and joins back to the plain text", () => {
    const text = `a ${UNIT_OPEN}x${UNIT_CLOSE} b ${UNIT_OPEN}y${UNIT_CLOSE}!`;
    const parts = splitUnit(text);
    expect(parts.map((part) => part.unit)).toEqual([false, true, false, true, false]);
    expect(parts.map((part) => part.text).join("")).toBe(stripUnitMarks(text));
  });

  it("splitUnit gives one plain part for text without a unit, nothing for empty text", () => {
    expect(splitUnit("42")).toEqual([{ text: "42", unit: false }]);
    expect(splitUnit("")).toEqual([]);
    expect(splitUnit(undefined)).toEqual([]);
  });

  it("splitUnit drops a stray mark without a partner", () => {
    expect(splitUnit(`5${UNIT_OPEN}x`)).toEqual([{ text: "5x", unit: false }]);
    expect(splitUnit(`5${UNIT_CLOSE}`)).toEqual([{ text: "5", unit: false }]);
  });
});

describe("axisFraction", () => {
  it("horizontal grows to the right, rtl reverses", () => {
    expect(axisFraction(0.25, true, false)).toBe(0.25);
    expect(axisFraction(0.25, true, true)).toBe(0.75);
  });

  it("vertical grows upwards, rtl reverses", () => {
    expect(axisFraction(0.25, false, false)).toBe(0.75);
    expect(axisFraction(0.25, false, true)).toBe(0.25);
  });
});

describe("pointerToFraction", () => {
  const base = { start: 100, size: 200, handleLen: 40, horizontal: true, reversed: false };

  it("maps the pointer onto the travel range", () => {
    expect(pointerToFraction({ ...base, coord: 120 })).toBe(0);
    expect(pointerToFraction({ ...base, coord: 220 })).toBe(0.5);
    expect(pointerToFraction({ ...base, coord: 320 })).toBe(1);
  });

  it("clamps outside the range", () => {
    expect(pointerToFraction({ ...base, coord: 0 })).toBe(0);
    expect(pointerToFraction({ ...base, coord: 999 })).toBe(1);
  });

  it("respects rtl and vertical orientation", () => {
    expect(pointerToFraction({ ...base, coord: 120, reversed: true })).toBe(1);
    expect(pointerToFraction({ ...base, coord: 120, horizontal: false })).toBe(1);
  });

  it("returns 0 for an unmeasured rail", () => {
    expect(pointerToFraction({ ...base, size: 0, coord: 50 })).toBe(0);
  });
});

describe("resolveHandlePosition", () => {
  const cfg = (handle_position, fixed_position = 50) => ({ handle_position, fixed_position });

  it("follows the value for flex", () => {
    expect(resolveHandlePosition(cfg("flex"), 0.3, true)).toBe(0.3);
  });

  it("supports fixed, switch, start, mid and end", () => {
    expect(resolveHandlePosition(cfg("fixed", 25), 0.9, true)).toBe(0.25);
    expect(resolveHandlePosition(cfg("switch"), 0.1, true)).toBe(1);
    expect(resolveHandlePosition(cfg("switch"), 0.9, false)).toBe(0);
    expect(resolveHandlePosition(cfg("start"), 0.9, true)).toBe(0);
    expect(resolveHandlePosition(cfg("mid"), 0.9, true)).toBe(0.5);
    expect(resolveHandlePosition(cfg("end"), 0.1, true)).toBe(1);
  });
});

describe("originFraction", () => {
  it("is 0 for min, an empty range and unusable values", async () => {
    const { originFraction } = await import("../../src/core/util.js");
    expect(originFraction("min", -100, 100)).toBe(0);
    expect(originFraction("center", 5, 5)).toBe(0);
    expect(originFraction("center", 10, 0)).toBe(0);
    expect(originFraction(undefined, 0, 100)).toBe(0);
    expect(originFraction("x", 0, 100)).toBe(0);
  });

  it("gives the middle for center and the place of a number, kept inside the range", async () => {
    const { originFraction } = await import("../../src/core/util.js");
    expect(originFraction("center", -100, 100)).toBe(0.5);
    expect(originFraction("center", 0, 255)).toBe(0.5);
    expect(originFraction(0, -10, 40)).toBeCloseTo(0.2);
    expect(originFraction(-50, 0, 100)).toBe(0);
    expect(originFraction(500, 0, 100)).toBe(1);
  });
});
