import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../src/ui/slabton-card.js";
import { FIRE_MS, holdModeOf, traverseCardSize, traverseGridOptions, traverseVars } from "../../src/ui/traverse.js";
import { normalizeConfig } from "../../src/core/config.js";
import { LONG_PRESS_MS, REPEAT_MS } from "../../src/ui/interaction.js";
import { createHass, makeState, pointer } from "../helpers/mock-hass.js";

const LAMP = "light.lamp";
const toggle = { action: "toggle", entity: LAMP };
const service = (name) => ({ action: "perform-action", perform_action: `light.${name}`, target: { entity_id: LAMP } });

let card;
let hass;

function mount(config, states = { [LAMP]: makeState(LAMP, "on") }) {
  hass = createHass(states);
  card = document.createElement("slabton-card");
  document.body.append(card);
  card.setConfig({ type: "custom:slabton-card", mode: "traverse", ...config });
  card.hass = hass;
  return card.shadowRoot;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  card?.remove();
  card = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("traverseshift render", () => {
  it("draws four pieces in focus order, the handle and the bar", () => {
    const shadow = mount({});
    expect([...shadow.querySelectorAll(".pc")].map((el) => el.dataset.dir)).toEqual(["up", "right", "down", "left"]);
    expect(shadow.querySelector(".knob")).not.toBeNull();
    expect(shadow.querySelector(".tr-bg")).not.toBeNull();
  });

  it("labels the pieces with the name or the translation", () => {
    const shadow = mount({ traverseshift: { up: { name: "Brighter" } } });
    expect(shadow.querySelector(".pc-up").getAttribute("aria-label")).toBe("Brighter");
    expect(shadow.querySelector(".pc-left").getAttribute("aria-label")).toBe("Left");
  });

  it("names an arm with an icon and no text on hover (title); without icons there is none", () => {
    const shadow = mount({ traverseshift: { arms: "icon", up: { name: "Brighter" } } });
    expect(shadow.querySelector(".pc-up").getAttribute("title")).toBe("Brighter");
    expect(shadow.querySelector(".pc-left").getAttribute("title")).toBe("Left");
    card.remove();
    // The default shows no icon on the arms: nothing to name.
    const plain = mount({ traverseshift: { up: { name: "Brighter" } } });
    expect([...plain.querySelectorAll(".pc")].some((el) => el.hasAttribute("title"))).toBe(false);
  });

  it("translates the labels", () => {
    hass = createHass({}, { locale: { language: "de" } });
    card = document.createElement("slabton-card");
    document.body.append(card);
    card.setConfig({ mode: "traverse" });
    card.hass = hass;
    expect(card.shadowRoot.querySelector(".pc-up").getAttribute("aria-label")).toBe("Hoch");
  });

  it("marks a piece without action", () => {
    const shadow = mount({ traverseshift: { up: { tap_action: toggle } } });
    expect(shadow.querySelector(".pc-up").classList.contains("noact")).toBe(false);
    expect(shadow.querySelector(".pc-down").classList.contains("noact")).toBe(true);
    expect(shadow.querySelector(".pc-down").getAttribute("aria-disabled")).toBe("true");
    expect(shadow.querySelector(".pc-up").hasAttribute("aria-disabled")).toBe(false);
  });

  it("has an edge layer for each bar (styles: bar-border) and a border for the handle (styles: handle-border)", () => {
    const shadow = mount({ styles: { "bar-border": "2px solid red", "handle-border": "1px solid white" } });
    expect([...shadow.querySelectorAll(".tr-edge")].map((el) => el.className)).toEqual(["tr-edge h", "tr-edge v"]);
    const vars = traverseVars(normalizeConfig({ mode: "traverse", styles: { "bar-border": "2px solid red", "handle-border": "1px solid white" } }));
    expect(vars).toMatchObject({ "--slabton-bar-border": "2px solid red", "--slabton-handle-border": "1px solid white" });
    const css = shadow.querySelector("style").textContent;
    expect(css).toContain("border: var(--slabton-bar-border, none)");
    expect(css).toContain("border: var(--slabton-handle-border, none)");
  });

  it("raises the handle only with handle_effect: raised, flatter while it is dragged", () => {
    expect(mount({}).querySelector(".knob").classList.contains("raised")).toBe(false);
    card.remove();
    const shadow = mount({ handle_effect: "raised" });
    expect(shadow.querySelector(".knob").classList.contains("raised")).toBe(true);
    const css = shadow.querySelector("style").textContent;
    expect(css).toContain(".knob.raised.dragging, .knob.raised:active");
    expect(css).toContain("radial-gradient(circle at 32% 26%");
  });

  it("shows the card icon in the handle at rest", () => {
    const shadow = mount({ icon: "mdi:lamp" });
    expect(shadow.querySelector(".k-icon").getAttribute("icon")).toBe("mdi:lamp");
  });

  it("sets sizes and the shape radius as variables", () => {
    const round = traverseVars(normalizeConfig({ mode: "traverse", handle_size: 50, thickness: 30 }));
    expect(round).toMatchObject({ "--tr-handle": "50px", "--tr-piece": "20px", "--tr-thickness": "30px", "--tr-knob-w": "50px", "--tr-cross-w": "90px", "--tr-cross-h": "90px", "--tr-knob-radius": "50%" });
    expect(traverseVars(normalizeConfig({ mode: "traverse", handle_shape: "square" }))["--tr-knob-radius"]).toBe("8px");
    const oval = traverseVars(normalizeConfig({ mode: "traverse", handle_shape: "oval", handle_size: 50 }));
    expect(oval).toMatchObject({ "--tr-knob-radius": "9999px", "--tr-radius": "9999px", "--tr-knob-w": "80px", "--tr-cross-w": "120px", "--tr-cross-h": "90px" });
  });

  it("applies the variables to the card and drops them with the next config", () => {
    mount({ handle_size: 50 });
    expect(card.style.getPropertyValue("--tr-handle")).toBe("50px");
    card.setConfig({ mode: "traverse", handle_size: 60, bar_color: "red" });
    expect(card.style.getPropertyValue("--tr-handle")).toBe("60px");
    expect(card.style.getPropertyValue("--slabton-bar-color")).toBe("red");
    card.setConfig({ mode: "traverse" });
    expect(card.style.getPropertyValue("--slabton-bar-color")).toBe("");
  });

  it("sizes the card for masonry and the sections grid from the cross", () => {
    const config = normalizeConfig({ mode: "traverse", handle_size: 40 });
    expect(traverseCardSize(config, 50)).toBe(Math.ceil((80 + 26) / 50));
    expect(traverseCardSize({ ...config, name: "Pad" }, 50)).toBe(Math.ceil((80 + 26 + 36) / 50));
    const wide = traverseGridOptions(normalizeConfig({ mode: "traverse", handle_size: 120 }));
    expect(wide.columns).toBeGreaterThan(traverseGridOptions(config).columns - 1);
    expect(wide.min_columns).toBe(wide.columns);
  });

  it("goes through getCardSize and getGridOptions of the card", () => {
    mount({});
    expect(card.getCardSize()).toBeGreaterThan(0);
    expect(card.getGridOptions()).toMatchObject({ rows: "auto" });
  });
});

describe("traverseshift texts and icons", () => {
  const dirs = { up: { icon: "mdi:plus", text: "+" }, down: { text: "-" } };

  it("shows nothing on the arms by default", () => {
    const shadow = mount({ traverseshift: dirs });
    for (const el of shadow.querySelectorAll(".pc-i, .pc-t")) expect(el.hidden).toBe(true);
  });

  it("shows the icon or the text on the arms, never both", () => {
    let shadow = mount({ traverseshift: { arms: "icon", ...dirs } });
    expect(shadow.querySelector(".pc-up .pc-i").hidden).toBe(false);
    expect(shadow.querySelector(".pc-up .pc-i").getAttribute("icon")).toBe("mdi:plus");
    expect(shadow.querySelector(".pc-up .pc-t").hidden).toBe(true);
    card.remove();
    shadow = mount({ traverseshift: { arms: "text", ...dirs } });
    expect(shadow.querySelector(".pc-up .pc-t").textContent).toBe("+");
    expect(shadow.querySelector(".pc-up .pc-i").hidden).toBe(true);
    // An arm without a text shows its icon instead, so it does not stay empty.
    expect(shadow.querySelector(".pc-left .pc-t").hidden).toBe(true);
    expect(shadow.querySelector(".pc-left .pc-i").getAttribute("icon")).toBe("mdi:chevron-left");
  });

  it("shows the text of the handle at rest instead of the icon", () => {
    const shadow = mount({ icon: "mdi:lamp", handle_text: "OK" });
    expect(shadow.querySelector(".k-text").textContent).toBe("OK");
    expect(shadow.querySelector(".k-text").hidden).toBe(false);
    expect(shadow.querySelector(".k-icon").hidden).toBe(true);
  });

  it("shows the icon of the handle at rest without a text", () => {
    const shadow = mount({ icon: "mdi:lamp" });
    expect(shadow.querySelector(".k-icon").getAttribute("icon")).toBe("mdi:lamp");
    expect(shadow.querySelector(".k-text").hidden).toBe(true);
  });

  it("shows the text of a direction on the moving handle with knob: text, and the icon where it has none", () => {
    const shadow = mount({ handle_text: "OK", traverseshift: { knob: "text", up: { tap_action: toggle, text: "+" }, down: { tap_action: toggle } } });
    const knob = shadow.querySelector(".knob");
    pointer(shadow.querySelector(".pc-up"), "pointerdown", {});
    expect(shadow.querySelector(".k-text").textContent).toBe("+");
    expect(shadow.querySelector(".k-icon").hidden).toBe(true);
    pointer(shadow.querySelector(".pc-up"), "pointerup", {});
    expect(shadow.querySelector(".k-text").textContent).toBe("OK");
    pointer(shadow.querySelector(".pc-down"), "pointerdown", {});
    expect(shadow.querySelector(".k-text").hidden).toBe(true);
    expect(shadow.querySelector(".k-icon").getAttribute("icon")).toBe("mdi:chevron-down");
    expect(knob).not.toBeNull();
  });

  it("keeps the icon on the moving handle with knob: icon, even where a direction has a text", () => {
    const shadow = mount({ traverseshift: { up: { tap_action: toggle, text: "+" } } });
    pointer(shadow.querySelector(".pc-up"), "pointerdown", {});
    expect(shadow.querySelector(".k-text").hidden).toBe(true);
    expect(shadow.querySelector(".k-icon").getAttribute("icon")).toBe("mdi:chevron-up");
  });
});

describe("traverseshift actions", () => {
  it("runs the action of the tapped piece and lights the piece and the handle", () => {
    const shadow = mount({ traverseshift: { up: { tap_action: toggle } } });
    const up = shadow.querySelector(".pc-up");
    pointer(up, "pointerdown", {});
    pointer(up, "pointerup", {});
    expect(hass.callService).toHaveBeenCalledWith("homeassistant", "toggle", { entity_id: LAMP }, undefined);
    expect(up.classList.contains("fire")).toBe(true);
    expect(shadow.querySelector(".knob").classList.contains("fire")).toBe(true);
    vi.advanceTimersByTime(FIRE_MS);
    expect(up.classList.contains("fire")).toBe(false);
  });

  it("does nothing on a piece without action", () => {
    const shadow = mount({ traverseshift: { up: { tap_action: toggle } } });
    const down = shadow.querySelector(".pc-down");
    pointer(down, "pointerdown", {});
    pointer(down, "pointerup", {});
    expect(hass.callService).not.toHaveBeenCalled();
    expect(down.classList.contains("fire")).toBe(false);
  });

  it("slides the handle, shows the direction icon, runs on release and falls back", () => {
    const shadow = mount({ icon: "mdi:lamp", traverseshift: { right: { tap_action: service("turn_on"), icon: "mdi:plus" } } });
    const knob = shadow.querySelector(".knob");
    pointer(knob, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(knob, "pointermove", { clientX: 20, clientY: 2 });
    expect(shadow.querySelector(".k-icon").getAttribute("icon")).toBe("mdi:plus");
    expect(knob.style.getPropertyValue("--tr-x")).toBe("20px");
    expect(knob.classList.contains("dragging")).toBe(true);
    pointer(knob, "pointermove", { clientX: 300, clientY: 2 });
    expect(knob.style.getPropertyValue("--tr-x")).toBe("20px");
    pointer(knob, "pointerup", { clientX: 300, clientY: 2 });
    expect(hass.callService).toHaveBeenCalledWith("light", "turn_on", {}, { entity_id: LAMP });
    expect(knob.style.getPropertyValue("--tr-x")).toBe("0px");
    expect(shadow.querySelector(".k-icon").getAttribute("icon")).toBe("mdi:lamp");
    expect(knob.classList.contains("dragging")).toBe(false);
  });

  it("moves the handle all the way while a piece is pressed", () => {
    const shadow = mount({ traverseshift: { down: { tap_action: toggle } } });
    pointer(shadow.querySelector(".pc-down"), "pointerdown", {});
    expect(shadow.querySelector(".knob").style.getPropertyValue("--tr-y")).toBe("20px");
    expect(shadow.querySelector(".k-icon").getAttribute("icon")).toBe("mdi:chevron-down");
  });

  it("repeats the tap action while a piece is held", () => {
    const shadow = mount({ traverseshift: { up: { tap_action: service("turn_on") } } });
    const up = shadow.querySelector(".pc-up");
    pointer(up, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS);
    vi.advanceTimersByTime(REPEAT_MS * 2);
    // The first call at the end of the long press, then one per interval: none of them may fall to the 250 ms dedupe of _call.
    expect(hass.callService.mock.calls.length).toBe(3);
    pointer(up, "pointerup", {});
    const count = hass.callService.mock.calls.length;
    vi.advanceTimersByTime(REPEAT_MS * 5);
    expect(hass.callService.mock.calls.length).toBe(count);
  });

  it("runs the hold action once instead of repeating", () => {
    const shadow = mount({ traverseshift: { up: { tap_action: toggle, hold_action: { action: "perform-action", perform_action: "light.turn_off", target: { entity_id: LAMP } } } } });
    pointer(shadow.querySelector(".pc-up"), "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS + REPEAT_MS * 4);
    expect(hass.callService).toHaveBeenCalledTimes(1);
    expect(hass.callService).toHaveBeenCalledWith("light", "turn_off", {}, { entity_id: LAMP });
  });

  it("answers an arrow key on the cross", () => {
    const shadow = mount({ traverseshift: { left: { tap_action: toggle } } });
    shadow.querySelector(".pc-up").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true }));
    expect(hass.callService).toHaveBeenCalledWith("homeassistant", "toggle", { entity_id: LAMP }, undefined);
  });

  it("runs a card without entity", () => {
    const shadow = mount({ traverseshift: { up: { tap_action: service("turn_on") } } }, {});
    pointer(shadow.querySelector(".pc-up"), "pointerdown", {});
    pointer(shadow.querySelector(".pc-up"), "pointerup", {});
    expect(hass.callService).toHaveBeenCalled();
  });
});

describe("traverseshift unavailable entity", () => {
  const config = { entity: LAMP, traverseshift: { up: { tap_action: toggle } } };

  it("blocks the actions and marks the pieces", () => {
    const shadow = mount(config, { [LAMP]: makeState(LAMP, "unavailable") });
    pointer(shadow.querySelector(".pc-up"), "pointerdown", {});
    pointer(shadow.querySelector(".pc-up"), "pointerup", {});
    expect(hass.callService).not.toHaveBeenCalled();
    expect(shadow.querySelector(".root").classList.contains("blocked")).toBe(true);
    expect(shadow.querySelector(".pc-up").getAttribute("aria-disabled")).toBe("true");
  });

  it("runs them with allow_unavailable_actions", () => {
    const shadow = mount({ ...config, allow_unavailable_actions: true }, { [LAMP]: makeState(LAMP, "unavailable") });
    pointer(shadow.querySelector(".pc-up"), "pointerdown", {});
    pointer(shadow.querySelector(".pc-up"), "pointerup", {});
    expect(hass.callService).toHaveBeenCalled();
  });

  it("lifts the block when the entity comes back", () => {
    const shadow = mount(config, { [LAMP]: makeState(LAMP, "unavailable") });
    card.hass = createHass({ [LAMP]: makeState(LAMP, "on") });
    expect(shadow.querySelector(".root").classList.contains("blocked")).toBe(false);
  });
});

describe("holdModeOf", () => {
  it("is once with a hold action, repeat with only a tap action, else none", () => {
    const config = normalizeConfig({ mode: "traverse", traverseshift: { up: { tap_action: toggle }, down: { hold_action: toggle } } });
    expect(holdModeOf(config, "up")).toBe("repeat");
    expect(holdModeOf(config, "down")).toBe("once");
    expect(holdModeOf(config, "left")).toBe("none");
  });
});
