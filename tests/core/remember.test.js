import { afterEach, describe, expect, it, vi } from "vitest";
import { saveLevel, withRememberedLevel } from "../../src/core/remember.js";

const config = (extra = {}) => ({
  mode: "planum", remember_level: true, start_level: 0, levels: [{ name: "A" }, { name: "B" }, { name: "C" }], ...extra,
});

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("remember_level", () => {
  it("starts at start_level while nothing is stored", () => {
    expect(withRememberedLevel(config({ start_level: 1 })).start_level).toBe(1);
  });

  it("starts at the saved level, without changing the config", () => {
    const original = config();
    saveLevel(original, 2);
    expect(withRememberedLevel(original).start_level).toBe(2);
    expect(original.start_level).toBe(0);
  });

  it("neither saves nor reads without remember_level", () => {
    saveLevel(config({ remember_level: false }), 2);
    expect(localStorage.length).toBe(0);
    saveLevel(config(), 2);
    expect(withRememberedLevel(config({ remember_level: false })).start_level).toBe(0);
  });

  it("keeps the level of cards with other names or another mode apart", () => {
    saveLevel(config(), 2);
    expect(withRememberedLevel(config({ mode: "rotifera" })).start_level).toBe(0);
    expect(withRememberedLevel(config({ levels: [{ name: "A" }, { name: "X" }, { name: "C" }] })).start_level).toBe(0);
  });

  it.each(["", "x", "-1", "3", "1.5"])("ignores the stored value %j", (value) => {
    saveLevel(config(), 1);
    localStorage.setItem(localStorage.key(0), value);
    expect(withRememberedLevel(config()).start_level).toBe(0);
  });

  it("works without a usable storage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
    expect(() => saveLevel(config(), 2)).not.toThrow();
    expect(withRememberedLevel(config({ start_level: 1 })).start_level).toBe(1);
  });
});
