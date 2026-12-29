import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../src/ui/slabton-card.js";
import { PENDING_MS } from "../../src/core/planum.js";
import { normalizeConfig } from "../../src/core/config.js";
import { buildSchema } from "../../src/ui/editor.js";
import { planumCss, planumRingHtml } from "../../src/ui/planum.js";
import { LONG_PRESS_MS } from "../../src/ui/interaction.js";
import { createHass, makeState, pointer, withState } from "../helpers/mock-hass.js";

const LAMP = "light.lamp";
const PLUG = "switch.plug";
const SENSOR = "sensor.temperature";
const states = () => ({
  [LAMP]: makeState(LAMP, "on", { friendly_name: "Lamp" }),
  [PLUG]: makeState(PLUG, "off", { friendly_name: "Plug" }),
  [SENSOR]: makeState(SENSOR, "21.5", { friendly_name: "Temperature", unit_of_measurement: "°C" }),
});
/** Level A: lamp, plug and sensor on the first three places of the upper half ring (five per half). Level B: only the plug on the first place. */
const LEVELS = [
  { name: "A", icon: "mdi:alpha-a", items: [{ entity: LAMP, icon: "mdi:lightbulb" }, { entity: PLUG }, { entity: SENSOR }] },
  { name: "B", icon: "mdi:alpha-b", items: [{ entity: PLUG, icon: "mdi:power-plug", icon_off: "mdi:power-plug-off" }] },
];

let card;
let hass;

function mount(config = {}, initial = states()) {
  hass = createHass(initial);
  card = document.createElement("slabton-card");
  document.body.append(card);
  card.setConfig({ type: "custom:slabton-card", mode: "planum", levels: LEVELS, ...config });
  card.hass = hass;
  return card.shadowRoot;
}

const tap = (el) => {
  pointer(el, "pointerdown", {});
  pointer(el, "pointerup", {});
};
const seg = (shadow, slot) => shadow.querySelector(`.pl-seg[data-slot="${slot}"]`);
const events = (type) => card.dispatchEvent.mock.calls.map(([event]) => event).filter((event) => event.type === type);

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  card?.remove();
  card = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("planumshift render", () => {
  it("has no cross arms: only the two arms of the dial along the bar", () => {
    const shadow = mount();
    expect([...shadow.querySelectorAll(".pc")].map((el) => el.dataset.dir)).toEqual(["left", "right"]);
    expect(shadow.querySelectorAll(".tr-bg i")).toHaveLength(1);
    expect(shadow.querySelector(".k-path-x")).toBeNull();
    expect(shadow.querySelector(".knob")).not.toBeNull();
  });

  it("draws a fixed ring of two half circles with five places each", () => {
    const shadow = mount();
    expect(shadow.querySelectorAll(".pl-arcs clipPath path")).toHaveLength(2);
    expect([...shadow.querySelectorAll(".pl-seg")].map((el) => el.dataset.slot)).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
    expect([...shadow.querySelectorAll(".pl-ph")].map((el) => el.dataset.slot)).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
    expect(shadow.querySelector(".rf-dots")).toBeNull();
  });

  it("turns the half circles to left and right on a vertical bar", () => {
    const shadow = mount({ orientation: "vertical" });
    expect([...shadow.querySelectorAll(".pc")].map((el) => el.dataset.dir)).toEqual(["up", "down"]);
    expect(planumRingHtml(normalizeConfig({ mode: "planum", levels: LEVELS, orientation: "vertical" }))).toContain("rotate(270)");
  });

  it("shows the items of the start level on the ring", () => {
    const shadow = mount();
    expect(shadow.querySelector('.pl-ph[data-slot="0"] .pl-i').getAttribute("icon")).toBe("mdi:lightbulb");
    expect(seg(shadow, 0).classList.contains("pl-on")).toBe(true);
    expect(seg(shadow, 1).classList.contains("pl-on")).toBe(false);
    expect(seg(shadow, 1).getAttribute("aria-label")).toBe("Plug");
    expect(seg(shadow, 1).getAttribute("aria-pressed")).toBe("false");
    expect(seg(shadow, 2).getAttribute("aria-label")).toBe("Temperature");
    expect(seg(shadow, 2).hasAttribute("aria-pressed")).toBe(false);
  });

  it("leaves a place without an item empty and out of reach", () => {
    const shadow = mount();
    expect(seg(shadow, 3).classList.contains("pl-empty")).toBe(true);
    expect(seg(shadow, 3).hasAttribute("aria-label")).toBe(false);
    expect(seg(shadow, 3).getAttribute("aria-hidden")).toBe("true");
    expect(seg(shadow, 1).hasAttribute("aria-hidden")).toBe(false);
    expect(shadow.querySelector('.pl-ph[data-slot="3"] .pl-ic').hidden).toBe(true);
  });

  it("starts on start_level", () => {
    const shadow = mount({ start_level: 1 });
    expect(shadow.querySelector('.pl-ph[data-slot="0"] .pl-i').getAttribute("icon")).toBe("mdi:power-plug-off");
    expect(seg(shadow, 1).classList.contains("pl-empty")).toBe(true);
  });

  it("follows the states of its entities, on every level", () => {
    const shadow = mount();
    card.hass = withState(hass, PLUG, "on");
    expect(seg(shadow, 1).classList.contains("pl-on")).toBe(true);
    expect(seg(shadow, 1).getAttribute("aria-pressed")).toBe("true");
    card.hass = withState(hass, LAMP, "off");
    expect(seg(shadow, 0).classList.contains("pl-on")).toBe(false);
  });

  it("dims an item whose entity is not available and gives it no focus", () => {
    const shadow = mount({}, { ...states(), [PLUG]: makeState(PLUG, "unavailable", {}) });
    expect(seg(shadow, 1).classList.contains("pl-unavail")).toBe(true);
    expect(seg(shadow, 1).getAttribute("aria-disabled")).toBe("true");
    expect(seg(shadow, 1).getAttribute("tabindex")).toBe("-1");
  });

  it("writes no text of the user as markup", () => {
    const name = '<img src=x onerror="alert(1)">';
    const shadow = mount({ levels: [{ items: [null, { entity: PLUG, name }] }, { items: [] }] });
    expect(shadow.querySelector("img")).toBeNull();
    expect(seg(shadow, 1).getAttribute("aria-label")).toBe(name);
  });

  it("sizes the card for masonry and the sections grid", () => {
    mount();
    expect(card.getCardSize()).toBeGreaterThan(0);
    expect(card.getGridOptions()).toMatchObject({ rows: "auto" });
  });

  it("lets the colors of the buttons be set with CSS variables", () => {
    const css = planumCss();
    for (const name of ["on-color", "off-color", "mixed-color", "text-color", "on-text-color", "opacity", "mixed-opacity", "separator-color"]) {
      expect(css).toContain(`--slabton-ring-${name}`);
    }
    expect(css).not.toContain(".pc-x");
    mount({ styles: { "ring-on-color": "#ff0000" } });
    expect(card.shadowRoot.innerHTML + card.getAttribute("style")).toContain("--slabton-ring-on-color");
  });
});

describe("planumshift ring and handle", () => {
  it("slides the ring with the handle unless level_ring is fixed", () => {
    expect(mount().querySelector(".pl-ring").classList.contains("pl-fixed")).toBe(false);
    expect(planumCss()).toContain("translate(var(--rt-kx");
    card.remove();
    expect(mount({ level_ring: "fixed" }).querySelector(".pl-ring").classList.contains("pl-fixed")).toBe(true);
  });
});

describe("planumshift actions", () => {
  const serviceCall = () => JSON.stringify(hass.callService.mock.calls.at(-1));

  it("switches a switch item with a tap and shows the state it expects at once", () => {
    const shadow = mount();
    tap(seg(shadow, 1));
    expect(hass.callService).toHaveBeenCalledTimes(1);
    expect(serviceCall()).toContain("turn_on");
    expect(serviceCall()).toContain(PLUG);
    expect(seg(shadow, 1).classList.contains("pl-on")).toBe(true);
  });

  it("falls back to the real state when the call did not change it within PENDING_MS", () => {
    const shadow = mount();
    tap(seg(shadow, 1));
    vi.advanceTimersByTime(PENDING_MS - 1);
    expect(seg(shadow, 1).classList.contains("pl-on")).toBe(true);
    vi.advanceTimersByTime(2);
    expect(seg(shadow, 1).classList.contains("pl-on")).toBe(false);
  });

  it("keeps the state once it arrived, and the next tap switches off", () => {
    const shadow = mount();
    tap(seg(shadow, 1));
    card.hass = withState(hass, PLUG, "on");
    vi.advanceTimersByTime(PENDING_MS * 2);
    expect(seg(shadow, 1).classList.contains("pl-on")).toBe(true);
    tap(seg(shadow, 1));
    expect(serviceCall()).toContain("turn_off");
  });

  it("switches a lit item off", () => {
    const shadow = mount();
    tap(seg(shadow, 0));
    expect(serviceCall()).toContain("turn_off");
    expect(serviceCall()).toContain(LAMP);
  });

  it("opens more-info on a tap of a display item and on holding a switch item", () => {
    const shadow = mount();
    vi.spyOn(card, "dispatchEvent");
    tap(seg(shadow, 2));
    expect(events("hass-more-info")).toHaveLength(1);
    expect(events("hass-more-info")[0].detail).toMatchObject({ entityId: SENSOR });
    pointer(seg(shadow, 1), "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS + 10);
    pointer(seg(shadow, 1), "pointerup", {});
    expect(events("hass-more-info")).toHaveLength(2);
    expect(events("hass-more-info")[1].detail).toMatchObject({ entityId: PLUG });
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("does nothing on an item that is not available", () => {
    const shadow = mount({}, { ...states(), [PLUG]: makeState(PLUG, "unavailable", {}) });
    tap(seg(shadow, 1));
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("does nothing on an empty place", () => {
    const shadow = mount();
    tap(seg(shadow, 3));
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("runs the own tap_action of an item instead of switching it", () => {
    const shadow = mount({ levels: [{ items: [null, { entity: PLUG, tap_action: { action: "navigate", navigation_path: "/lovelace/1" } }] }, { items: [] }] });
    const dispatched = vi.spyOn(window, "dispatchEvent");
    tap(seg(shadow, 1));
    expect(hass.callService).not.toHaveBeenCalled();
    expect(dispatched.mock.calls.some(([event]) => event.type === "location-changed")).toBe(true);
  });
});

describe("planumshift levels", () => {
  it("steps to the next level with the long arm along the bar and shows its items", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-right"));
    expect(hass.callService).not.toHaveBeenCalled();
    expect(shadow.querySelector('.pl-ph[data-slot="0"] .pl-i').getAttribute("icon")).toBe("mdi:power-plug-off");
    expect(seg(shadow, 1).classList.contains("pl-empty")).toBe(true);
    expect(seg(shadow, 2).classList.contains("pl-empty")).toBe(true);
  });

  it("forgets what an item expected when the level changes", () => {
    const shadow = mount({ levels: [{ items: [null, { entity: PLUG }] }, { items: [null, { entity: PLUG }] }] });
    tap(seg(shadow, 1));
    expect(seg(shadow, 1).classList.contains("pl-on")).toBe(true);
    tap(shadow.querySelector(".pc-right"));
    expect(seg(shadow, 1).classList.contains("pl-on")).toBe(false);
  });

  it("does not turn the ring: the places stay where they are on every level", () => {
    const shadow = mount();
    const before = [...shadow.querySelectorAll(".pl-ph")].map((el) => el.style.getPropertyValue("--pl-a"));
    tap(shadow.querySelector(".pc-right"));
    expect([...shadow.querySelectorAll(".pl-ph")].map((el) => el.style.getPropertyValue("--pl-a"))).toEqual(before);
  });
});

describe("planumshift config and editor", () => {
  it("watches the entities of the items of every level", () => {
    mount();
    expect(card._entities().sort()).toEqual([LAMP, PLUG, SENSOR].sort());
  });

  it("offers no entity field in the form: the levels and items are YAML", () => {
    const names = buildSchema({ mode: "planum", levels: LEVELS }).flatMap((field) => [field.name, ...(field.schema ?? []).map((inner) => inner.name)]);
    expect(names).toContain("mode");
    expect(names).toContain("orientation");
    expect(names).not.toContain("entity");
    expect(names).not.toContain("level_values");
  });
});

describe("clipped texts keep their descenders", () => {
  it("gives every text that cuts off its overflow a line box higher than the font", () => {
    const shadow = mount();
    const css = [...shadow.querySelectorAll("style")].map((style) => style.textContent).join("\n");
    for (const selector of [".pc-t", ".k-opt .o-t", ".pl-tx"]) {
      const rule = css.split("\n").find((line) => line.trim().startsWith(`${selector} {`) && line.includes("overflow: hidden"));
      expect(rule, selector).toContain("line-height: 1.3");
    }
  });
});

describe("planumshift rebuild", () => {
  it("drops the pending state and the listeners of the old ring", () => {
    const shadow = mount();
    // Past the frames of the first paint: only the timers of a tap are counted.
    vi.advanceTimersByTime(100);
    const old = seg(shadow, 1);
    tap(old);
    expect(hass.callService).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(1);

    card.setConfig({ type: "custom:slabton-card", mode: "planum", levels: LEVELS });
    // The frames of the new card pass; the pending state of the old one would outlast them.
    vi.advanceTimersByTime(100);
    expect(vi.getTimerCount()).toBe(0);
    tap(old);
    expect(hass.callService).toHaveBeenCalledTimes(1);
  });
});
