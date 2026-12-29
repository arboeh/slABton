import { afterEach, describe, expect, it, vi } from "vitest";
import "../../src/ui/slabton-card.js";
import { normalizeConfig } from "../../src/core/config.js";
import { createHass, makeState } from "../helpers/mock-hass.js";

const select = (id, options) => makeState(id, options[0], { options });
const states = () => ({
  "input_select.a": select("input_select.a", ["one", "two"]),
  "input_select.b": select("input_select.b", ["red", "blue"]),
  "switch.plug": makeState("switch.plug", "off", { friendly_name: "Plug" }),
  "light.lamp": makeState("light.lamp", "on", { friendly_name: "Lamp" }),
});
const PLANUM = {
  mode: "planum",
  levels: [{ name: "A", items: [{ entity: "light.lamp" }] }, { name: "B", items: [{ entity: "switch.plug" }] }],
};
const ROTIFERA = {
  mode: "rotifera",
  levels: [{ name: "A", entity: "input_select.a" }, { name: "B", entity: "input_select.b" }],
};

const cards = [];

function mount(config) {
  const card = document.createElement("slabton-card");
  cards.push(card);
  document.body.append(card);
  card.setConfig({ type: "custom:slabton-card", ...config });
  card.hass = createHass(states());
  return card.shadowRoot;
}

const key = (shadow, name) => shadow.querySelector(".root").dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
/** The place of the planumshift ring that shows the first item of the active level. */
const firstPlace = (shadow) => shadow.querySelector('.pl-seg[data-slot="0"]').getAttribute("aria-label");
const activePlace = (shadow) => shadow.querySelector(".rf-place.rf-active").dataset.level;

afterEach(() => {
  for (const card of cards.splice(0)) card.remove();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("remember_level in the card", () => {
  it("is off by default and warns about anything but true or false", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(normalizeConfig({ ...PLANUM }).remember_level).toBe(false);
    expect(normalizeConfig({ ...ROTIFERA, remember_level: "yes" }).remember_level).toBe(false);
    expect(warn.mock.calls.flat().join(" ")).toContain("remember_level");
  });

  it("warns on a rotaryshift, which has no levels", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    normalizeConfig({ mode: "rotary", entity: "input_select.a", remember_level: true });
    expect(warn.mock.calls.flat().join(" ")).toContain("remember_level");
  });

  it("shows the level last dialed on a planumshift again", () => {
    const config = { ...PLANUM, remember_level: true };
    const shadow = mount(config);
    const first = firstPlace(shadow);
    key(shadow, "ArrowRight");
    const second = firstPlace(shadow);
    expect(second).not.toBe(first);
    expect(firstPlace(mount(config))).toBe(second);
  });

  it("shows the level last chosen on a rotiferashift again, with the ring turned to it", () => {
    const config = { ...ROTIFERA, remember_level: true };
    const shadow = mount(config);
    key(shadow, "ArrowUp");
    const again = mount(config);
    expect(activePlace(again)).toBe("1");
    expect(again.querySelector(".rf-place.rf-active").dataset.slot).toBe("0");
  });

  it("forgets the level after a reload without remember_level", () => {
    const shadow = mount(ROTIFERA);
    key(shadow, "ArrowUp");
    expect(activePlace(mount(ROTIFERA))).toBe("0");
  });
});
