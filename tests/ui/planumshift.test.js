import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../src/ui/slabton-card.js";
import { PENDING_MS, fanPath } from "../../src/core/planum.js";
import { normalizeConfig } from "../../src/core/config.js";
import { dialAngle } from "../../src/core/rotary.js";
import { buildSchema } from "../../src/ui/editor.js";
import { planumCss, planumRingHtml } from "../../src/ui/planum.js";
import { rotaryCss } from "../../src/ui/rotary.js";
import { underArms } from "../../src/ui/ring.js";
import { LONG_PRESS_MS } from "../../src/ui/interaction.js";
import { createHass, makeState, mockRect, pointer, withState } from "../helpers/mock-hass.js";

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
    expect(shadow.querySelectorAll(".pl-arcs clipPath path:not(.pl-bridge)")).toHaveLength(2);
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

describe("planumshift rules (states)", () => {
  const DOOR = "binary_sensor.door";
  /** Level A: a sensor with a threshold rule (orange from 20, red from 30 first) and a plug that is gray while it is off. Level B: a lamp with a badge. */
  const RULED = [
    {
      name: "A",
      icon: "mdi:alpha-a",
      items: [
        { entity: SENSOR, icon: "mdi:thermometer", states: [{ from: 30, color: "red", icon: "mdi:fire", animation: "blink" }, { from: 20, color: "orange", animation: "pulse" }] },
        { entity: PLUG, icon: "mdi:power-plug", states: [{ value: "off", color: "gray" }] },
      ],
    },
    { name: "B", icon: "mdi:alpha-b", items: [{ entity: LAMP, icon: "mdi:lightbulb", states: [{ value: "off", color: "crimson", badge: true }] }] },
  ];
  const lampOff = () => ({ ...states(), [LAMP]: makeState(LAMP, "off", { friendly_name: "Lamp" }) });
  const holder = (shadow, slot) => shadow.querySelector(`.pl-ph[data-slot="${slot}"]`);
  /** The piece of the fan of the level `index` (all levels have one, a hidden one is not drawn). */
  const piece = (shadow, index) => shadow.querySelectorAll(".k-fan path")[index];
  const shown = (shadow) => [...shadow.querySelectorAll(".k-fan path")].flatMap((el, index) => (el.hasAttribute("hidden") ? [] : [index]));

  it("fills the button with the color of the rule that fits and lights its icon", () => {
    const shadow = mount({ levels: RULED });
    expect(seg(shadow, 0).classList.contains("pl-rule")).toBe(true);
    expect(seg(shadow, 0).style.getPropertyValue("--pl-rc")).toBe("orange");
    expect(holder(shadow, 0).classList.contains("pl-ruled")).toBe(true);
    expect(seg(shadow, 1).style.getPropertyValue("--pl-rc")).toBe("gray");
  });

  it("follows the state: the first rule that fits wins, and none fitting leaves the button as it was", () => {
    const shadow = mount({ levels: RULED });
    card.hass = withState(hass, SENSOR, "35");
    expect(seg(shadow, 0).style.getPropertyValue("--pl-rc")).toBe("red");
    expect(holder(shadow, 0).querySelector(".pl-i").getAttribute("icon")).toBe("mdi:fire");
    card.hass = withState(hass, SENSOR, "10");
    expect(seg(shadow, 0).classList.contains("pl-rule")).toBe(false);
    expect(seg(shadow, 0).style.getPropertyValue("--pl-rc")).toBe("");
    expect(holder(shadow, 0).classList.contains("pl-ruled")).toBe(false);
    expect(holder(shadow, 0).querySelector(".pl-i").getAttribute("icon")).toBe("mdi:thermometer");
  });

  it("runs the animation of the rule on the button, and stops it with the rule", () => {
    const shadow = mount({ levels: RULED });
    expect(seg(shadow, 0).classList.contains("pl-pulse")).toBe(true);
    expect(seg(shadow, 0).classList.contains("pl-blink")).toBe(false);
    card.hass = withState(hass, SENSOR, "35");
    expect(seg(shadow, 0).classList.contains("pl-pulse")).toBe(false);
    expect(seg(shadow, 0).classList.contains("pl-blink")).toBe(true);
    card.hass = withState(hass, SENSOR, "10");
    expect(seg(shadow, 0).classList.contains("pl-blink")).toBe(false);
  });

  it("reads an entity of its own for a rule and redraws when it changes", () => {
    const levels = [{ items: [{ entity: LAMP, icon: "mdi:lightbulb", states: [{ entity: DOOR, value: "on", color: "red" }] }] }, { items: [] }];
    const shadow = mount({ levels }, { ...states(), [DOOR]: makeState(DOOR, "off") });
    expect(seg(shadow, 0).classList.contains("pl-rule")).toBe(false);
    expect(card._entities().sort()).toEqual([DOOR, LAMP].sort());
    card.hass = withState(hass, DOOR, "on");
    expect(seg(shadow, 0).style.getPropertyValue("--pl-rc")).toBe("red");
  });

  it("keeps the animation and the color out of the markup of the user: a rule color the card does not accept is dropped", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const levels = [{ items: [{ entity: LAMP, states: [{ value: "on", color: "red; background: url(https://x.test/a.png)" }] }] }, { items: [] }];
    const shadow = mount({ levels });
    expect(seg(shadow, 0).style.getPropertyValue("--pl-rc")).toBe("");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("color is not accepted"));
  });

  it("marks a level that needs attention with a piece of the fan in the middle of the handle, also when it is not the active one", () => {
    const shadow = mount({ levels: RULED }, lampOff());
    expect(shadow.querySelectorAll(".k-fan path")).toHaveLength(2);
    expect(shown(shadow)).toEqual([1]);
    expect(piece(shadow, 1).style.getPropertyValue("--bd")).toBe("crimson");
    card.hass = withState(hass, LAMP, "on");
    expect(shown(shadow)).toEqual([]);
  });

  it("draws the piece of the active level, too, in the default color without a color in the rule", () => {
    const levels = [{ name: "A", icon: "mdi:alpha-a", items: [{ entity: PLUG, states: [{ value: "off", badge: true }] }] }, { name: "B", icon: "mdi:alpha-b", items: [] }];
    const shadow = mount({ levels });
    expect(shown(shadow)).toEqual([0]);
    expect(piece(shadow, 0).style.getPropertyValue("--bd")).toBe("");
  });

  it("gives every level that needs attention its own piece, each in the color of its rule", () => {
    const alarm = (color) => [{ entity: PLUG, states: [{ value: "off", badge: true, ...(color ? { color } : {}) }] }];
    const levels = [
      { name: "A", icon: "mdi:alpha-a", items: alarm("orange") },
      { name: "B", icon: "mdi:alpha-b", items: [] },
      { name: "C", icon: "mdi:alpha-c", items: alarm("purple") },
      { name: "D", icon: "mdi:alpha-d", items: alarm(null) },
    ];
    const shadow = mount({ levels });
    expect(shadow.querySelectorAll(".k-fan path")).toHaveLength(4);
    expect(shown(shadow)).toEqual([0, 2, 3]);
    expect([0, 2, 3].map((index) => piece(shadow, index).style.getPropertyValue("--bd"))).toEqual(["orange", "purple", ""]);
    expect(new Set([...shadow.querySelectorAll(".k-fan path")].map((el) => el.getAttribute("d"))).size).toBe(4);
  });

  it("points each piece where the mark of its level stands on the dial, and turns with the dial", () => {
    const shadow = mount({ levels: RULED }, lampOff());
    expect(piece(shadow, 1).getAttribute("d")).toBe(fanPath(-1 * dialAngle(1, 2), 2));
    expect(piece(shadow, 0).getAttribute("d")).toBe(fanPath(-1 * dialAngle(0, 2), 2));
    expect(shadow.querySelector(".k-fan").getAttribute("viewBox")).toBe("-50 -50 100 100");
    expect(rotaryCss()).toMatch(/\.k-fan \{[^}]*transform: rotate\(var\(--rt-rot, 0deg\)\)/);
  });

  it("keeps the dot of the axis in the middle of the handle, with no icon of the card there", () => {
    const shadow = mount({ icon: "mdi:lamp", levels: RULED }, lampOff());
    expect(shadow.querySelector(".k-sign")).toBeNull();
    expect(shadow.querySelector(".knob > .k-axis")).not.toBeNull();
    expect(shadow.querySelector(".k-icon")).toBeNull();
  });

  it("says that center_icon was removed and shows the dot all the same", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const shadow = mount({ icon: "mdi:lamp", center_icon: true });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("center_icon was removed in 2.1.0"));
    expect(shadow.querySelector(".k-sign")).toBeNull();
    expect(shadow.querySelector(".knob > .k-axis")).not.toBeNull();
  });

  it("draws the fan on a planumshift only, with no dot on the marks", () => {
    const shadow = mount({ levels: RULED }, lampOff());
    expect(shadow.querySelector(".o-b")).toBeNull();
    card.remove();
    hass = createHass({ "input_select.s": makeState("input_select.s", "a", { options: ["a", "b"] }) });
    card = document.createElement("slabton-card");
    document.body.append(card);
    card.setConfig({ type: "custom:slabton-card", mode: "rotary", entity: "input_select.s" });
    card.hass = hass;
    expect(card.shadowRoot.querySelector(".k-fan")).toBeNull();
  });

  it("tells the levels that need attention to screen readers", () => {
    const shadow = mount({ levels: RULED }, lampOff());
    expect(shadow.querySelector(".k-sr").textContent).toBe("A. Needs attention: B");
    card.hass = withState(hass, LAMP, "on");
    expect(shadow.querySelector(".k-sr").textContent).toBe("A");
    card.hass = createHass(lampOff(), { locale: { language: "de" } });
    expect(shadow.querySelector(".k-sr").textContent).toBe("A. Achtung: B");
  });

  it("changes the icon of a level on the dial and in the long arm with the state of an entity", () => {
    const levels = [
      { name: "Cam", icon: "mdi:cctv", states: [{ entity: DOOR, value: "on", icon: "mdi:door-open" }], items: [] },
      { name: "B", icon: "mdi:alpha-b", items: [] },
    ];
    const shadow = mount({ levels }, { ...states(), [DOOR]: makeState(DOOR, "off") });
    const dialIcon = () => shadow.querySelector('.k-opt[data-option="0"] ha-icon.o-i').getAttribute("icon");
    expect(dialIcon()).toBe("mdi:cctv");
    expect(shadow.querySelector(".pc-right .pc-i").getAttribute("icon")).toBe("mdi:cctv");
    card.hass = withState(hass, DOOR, "on");
    expect(dialIcon()).toBe("mdi:door-open");
    expect(shadow.querySelector(".pc-right .pc-i").getAttribute("icon")).toBe("mdi:door-open");
    card.hass = withState(hass, DOOR, "off");
    expect(dialIcon()).toBe("mdi:cctv");
  });

  it("styles the rules: the color of the rule fills the button, the fan has a color variable and a light line between its pieces, and the animations stop on reduced motion", () => {
    const css = planumCss();
    expect(css).toContain(".pl-seg.pl-rule { fill: var(--pl-rc);");
    expect(css).toMatch(/\.k-fan path \{[^}]*fill: var\(--bd, var\(--slabton-badge-color, var\(--error-color[^}]*stroke: #fff/);
    expect(css).toContain(".k-fan path[hidden] { display: none; }");
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{[^}]*animation: none/);
  });
});

describe("planumshift hover texts", () => {
  const title = (el) => el.querySelector("title")?.textContent ?? null;

  it("names a place that shows an icon: its name and its state", () => {
    const shadow = mount();
    expect(title(seg(shadow, 0))).toBe("Lamp: on");
    card.hass = withState(hass, LAMP, "off");
    expect(title(seg(shadow, 0))).toBe("Lamp: off");
  });

  it("says the state of a display item with its unit", () => {
    const shadow = mount({ levels: [{ items: [{ entity: SENSOR, icon: "mdi:thermometer" }] }, { items: [] }] });
    expect(title(seg(shadow, 0))).toBe("Temperature: 21.5 °C");
  });

  it("gives no hover text to a place that shows text, or to an empty one", () => {
    const shadow = mount();
    expect(title(seg(shadow, 1))).toBeNull();
    expect(title(seg(shadow, 2))).toBeNull();
    expect(title(seg(shadow, 3))).toBeNull();
  });

  it("names a place that only has an action, without a state", () => {
    const item = { name: "Go", icon: "mdi:play", tap_action: { action: "navigate", navigation_path: "/a" } };
    const shadow = mount({ levels: [{ items: [item] }, { items: [] }] });
    expect(title(seg(shadow, 0))).toBe("Go");
  });

  it("translates the state of a switch", () => {
    const shadow = mount();
    card.hass = createHass(states(), { locale: { language: "de" } });
    expect(title(seg(shadow, 0))).toBe("Lamp: an");
  });

  it("keeps the hover text as text: a name with markup stays a text", () => {
    const name = '<img src=x onerror="alert(1)">';
    const shadow = mount({ levels: [{ items: [{ entity: LAMP, icon: "mdi:lightbulb", name }] }, { items: [] }] });
    expect(shadow.querySelector("img")).toBeNull();
    expect(title(seg(shadow, 0))).toBe(`${name}: on`);
  });

  it("names the arrow of the short arm and an icon of the long arm", () => {
    const shadow = mount();
    expect(shadow.querySelector(".pc-left").getAttribute("title")).toBe("Previous");
    expect(shadow.querySelector(".pc-right").getAttribute("title")).toBe("A");
  });

  it("names the mark of an icon under the mouse on the dial", () => {
    const shadow = mount();
    const knob = shadow.querySelector(".knob");
    mockRect(knob, { width: 140, height: 140 });
    // Level A is the active one and stands at the long arm (right); level B is opposite, on the left.
    pointer(knob, "pointermove", { clientX: 15, clientY: 70 });
    expect(knob.getAttribute("title")).toBe("B");
    pointer(knob, "pointerleave", {});
    expect(knob.hasAttribute("title")).toBe(false);
  });
});

describe("planumshift level names that do not fit on a small handle", () => {
  const named = [
    { name: "Garden", icon: "mdi:flower", items: [] },
    { name: "door", icon: "mdi:door", items: [] },
    { name: "Basement", items: [] },
  ];
  const mark = (shadow, index) => shadow.querySelector(`.k-opt[data-option="${index}"]`);

  it("shows the icon of the level instead of a name that would be cut, and names it on hover", () => {
    const shadow = mount({ handle_size: 60, planumshift: { show: "text" }, levels: named, start_level: 1 });
    expect(mark(shadow, 0).querySelector(".o-i").getAttribute("icon")).toBe("mdi:flower");
    expect(mark(shadow, 0).querySelector(".o-t")).toBeNull();
    expect(mark(shadow, 1).querySelector(".o-t").textContent).toBe("door");
    const knob = shadow.querySelector(".knob");
    mockRect(knob, { width: 60, height: 60 });
    // Level 1 (active) stands on the right, the two others a third of the dial away from it.
    // 19 px from the middle, where the icon stands: inside the middle a tap keeps for stepping.
    const titles = [14, 46].map((y) => {
      pointer(knob, "pointermove", { clientX: 21, clientY: y });
      return knob.getAttribute("title");
    });
    expect(titles).toContain("Garden");
  });

  it("sets the name of a level without an icon small enough to stay whole", () => {
    const shadow = mount({ handle_size: 60, planumshift: { show: "text" }, levels: named });
    const text = mark(shadow, 2).querySelector(".o-t");
    expect(Number.parseFloat(text.style.fontSize)).toBeCloseTo((0.34 * 60) / (8 * 0.5), 1);
  });

  it("keeps the name where it fits", () => {
    const shadow = mount({ handle_size: 100, planumshift: { show: "text" }, levels: named });
    expect(mark(shadow, 0).querySelector(".o-t").textContent).toBe("Garden");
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

describe("planumshift colors of levels and places", () => {
  const DOOR = "binary_sensor.door";
  const levels = [
    {
      name: "A",
      color: "green",
      states: [{ entity: DOOR, value: "on", color: "red" }],
      items: [{ entity: LAMP, icon: "mdi:lightbulb" }, { entity: PLUG, color: "blue" }, { entity: SENSOR, states: [{ from: 20, color: "orange" }] }],
    },
    { name: "B", items: [{ entity: PLUG }] },
  ];
  const withDoor = (door) => ({ ...states(), [DOOR]: makeState(DOOR, door, {}) });
  const root = (shadow) => shadow.querySelector(".root");
  const tint = (shadow, slot) => seg(shadow, slot).style.getPropertyValue("--pl-tint");

  it("colors the handle and the ring with the color of the active level; a place with its own keeps it", () => {
    const shadow = mount({ levels }, withDoor("off"));
    expect(root(shadow).style.getPropertyValue("--slabton-handle-color")).toBe("green");
    expect([tint(shadow, 0), tint(shadow, 1)]).toEqual(["green", "blue"]);
    expect(seg(shadow, 2).style.getPropertyValue("--pl-rc")).toBe("orange");
  });

  it("follows the state, and lets go of the color on a level without one", () => {
    const shadow = mount({ levels }, withDoor("off"));
    card.hass = createHass(withDoor("on"));
    expect(root(shadow).style.getPropertyValue("--slabton-handle-color")).toBe("red");
    expect([tint(shadow, 0), tint(shadow, 1)]).toEqual(["red", "blue"]);
    card.remove();
    const plain = mount({ levels, start_level: 1 }, withDoor("on"));
    expect(root(plain).style.getPropertyValue("--slabton-handle-color")).toBe("");
    expect(tint(plain, 0)).toBe("");
  });

  it("names the state in the hover text as Home Assistant shows it", () => {
    hass = createHass(states());
    hass.formatEntityState = (stateObj) => `HA ${stateObj.state}`;
    card = document.createElement("slabton-card");
    document.body.append(card);
    card.setConfig({ type: "custom:slabton-card", mode: "planum", levels: LEVELS });
    card.hass = hass;
    expect(seg(card.shadowRoot, 0).querySelector("title").textContent).toBe("Lamp: HA on");
  });
});

describe("planumshift ring round a short arm", () => {
  const clip = (shadow) => shadow.querySelector(".pl-under").style.getPropertyValue("--pl-cut");

  it("spares the round end of an arm in the mask, a gap away from it", () => {
    // The arm ends 70 px from the middle: with 1 px gap 71, and the corner of radius 22 + 1 starts 23 px before.
    expect(underArms(23, [], { right: { length: 70, radius: 22 } })).toContain("M 48 -23 L 2000 -23 L 2000 23 L 48 23 A 23 23 0 0 0 71 0 L 71 0 A 23 23 0 0 0 48 -23 Z");
    expect(underArms(23, [], { left: { length: 70, radius: 22 } })).toContain("M -48 23 L -2000 23");
  });

  it("closes the ring round the short arm and masks it there; the long arm stays as it was", () => {
    const shadow = mount({ handle_size: 100 });
    expect(clip(shadow)).toContain(" A ");
    expect([...shadow.querySelectorAll(".pl-bridge")].map((el) => el.dataset.dir)).toEqual(["left"]);
  });

  it("turns with a vertical bar", () => {
    const shadow = mount({ handle_size: 100, orientation: "vertical" });
    expect([...shadow.querySelectorAll(".pl-bridge")].map((el) => el.dataset.dir)).toHaveLength(1);
    expect(clip(shadow)).toContain(" A ");
  });

  it("leaves the ring alone when both arms reach past it", () => {
    const shadow = mount({ handle_size: 100, back_arm_length: 200, arm_length: 200 });
    expect(clip(shadow)).toBe("");
    expect(shadow.querySelectorAll(".pl-bridge")).toHaveLength(0);
  });
});
