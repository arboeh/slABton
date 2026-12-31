import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../src/ui/slabton-card.js";
import { normalizeConfig } from "../../src/core/config.js";
import { PENDING_MS } from "../../src/core/orbis.js";
import { DOUBLE_TAP_MS, LONG_PRESS_MS } from "../../src/ui/interaction.js";
import { orbisCss, orbisMarkup } from "../../src/ui/orbis.js";
import { createHass, makeState, pointer, withState } from "../helpers/mock-hass.js";

const SELECT = "input_select.scene";
const OPTIONS = ["Off", "Eco", "Comfort", "Boost"];
const select = (state = "Eco", options = OPTIONS) => ({ [SELECT]: makeState(SELECT, state, { friendly_name: "Scene", options }) });

let card;
let hass;

function mount(config = {}, initial = select()) {
  hass = createHass(initial);
  card = document.createElement("slabton-card");
  document.body.append(card);
  card.setConfig({ type: "custom:slabton-card", mode: "orbis", entity: SELECT, ...config });
  card.hass = hass;
  return card.shadowRoot;
}

const tap = (el) => {
  pointer(el, "pointerdown", {});
  pointer(el, "pointerup", {});
};
const seg = (shadow, slot) => shadow.querySelector(`.ob-seg[data-slot="${slot}"]`);
const holder = (shadow, slot) => shadow.querySelector(`.ob-ph[data-slot="${slot}"]`);
const events = (type) => card.dispatchEvent.mock.calls.map(([event]) => event).filter((event) => event.type === type);
const led = (shadow) => shadow.querySelector(".k-hand").style.getPropertyValue("--ob-led");
/** A tap on the handle counts after the time a second tap could still make it a double tap. */
const tapKnob = (shadow) => {
  tap(shadow.querySelector(".knob"));
  vi.advanceTimersByTime(DOUBLE_TAP_MS + 10);
};
const sent = () => hass.callService.mock.calls.map(([domain, service, data]) => `${domain}.${service}:${data.option}`);

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  card?.remove();
  card = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("orbis render", () => {
  it("draws a handle and a ring of twelve places, no bar and no arms", () => {
    const shadow = mount();
    expect([...shadow.querySelectorAll(".ob-seg")].map((el) => el.dataset.slot)).toEqual(Array.from({ length: 12 }, (_, i) => String(i)));
    expect(shadow.querySelectorAll(".ob-ph")).toHaveLength(12);
    expect(shadow.querySelector(".knob")).not.toBeNull();
    expect(shadow.querySelector(".pc")).toBeNull();
    expect(shadow.querySelector(".tr-bg")).toBeNull();
  });

  it("puts the first place on top and the others clockwise, 30 degrees apart", () => {
    const shadow = mount();
    expect(holder(shadow, 0).style.getPropertyValue("--ob-a")).toBe("0.0deg");
    expect(holder(shadow, 1).style.getPropertyValue("--ob-a")).toBe("30.0deg");
    expect(holder(shadow, 11).style.getPropertyValue("--ob-a")).toBe("330.0deg");
  });

  it("shows the options on the first places and lights the active one", () => {
    const shadow = mount();
    expect(holder(shadow, 0).querySelector(".ob-tx").textContent).toBe("Off");
    expect(holder(shadow, 3).querySelector(".ob-tx").textContent).toBe("Boost");
    expect(seg(shadow, 1).classList.contains("ob-on")).toBe(true);
    expect(seg(shadow, 0).classList.contains("ob-on")).toBe(false);
    expect(seg(shadow, 1).getAttribute("aria-pressed")).toBe("true");
    expect(seg(shadow, 0).getAttribute("aria-label")).toBe("Off");
  });

  it("leaves the places without an option empty, faint and out of reach", () => {
    const shadow = mount();
    for (const slot of [4, 11]) {
      expect(seg(shadow, slot).classList.contains("ob-empty")).toBe(true);
      expect(seg(shadow, slot).getAttribute("aria-hidden")).toBe("true");
      expect(holder(shadow, slot).querySelector(".ob-ic").hidden).toBe(true);
    }
    tap(seg(shadow, 4));
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("shows a LED on the handle that points at the active place, not the text or icon of the option", () => {
    const shadow = mount();
    expect(shadow.querySelector(".k-led")).not.toBeNull();
    expect(shadow.querySelector(".k-hand").hidden).toBe(false);
    expect(led(shadow)).toBe("30deg");
    expect(shadow.querySelector(".k-sign")).toBeNull();
    expect(shadow.querySelector(".k-axis")).not.toBeNull();
    expect(shadow.querySelector(".k-sr").textContent).toBe("Eco");
  });

  it("hides the LED while the state is none of the options", () => {
    const shadow = mount({}, select("Other"));
    expect(shadow.querySelector(".k-hand").hidden).toBe(true);
  });

  it("runs the places counter-clockwise with `orbis.direction: left`", () => {
    const shadow = mount({ orbis: { direction: "left" } });
    expect(holder(shadow, 0).style.getPropertyValue("--ob-a")).toBe("0.0deg");
    expect(holder(shadow, 1).style.getPropertyValue("--ob-a")).toBe("330.0deg");
    expect(led(shadow)).toBe("-30deg");
  });

  it("turns the LED on in the direction of the step, also over the empty places", () => {
    for (const [direction, expected] of [["right", "360deg"], ["left", "-360deg"]]) {
      const shadow = mount({ orbis: { direction } }, select("Boost"));
      tapKnob(shadow);
      expect(led(shadow)).toBe(expected);
      card.remove();
    }
  });

  it("turns the LED back on a double tap, also the long way", () => {
    for (const [direction, expected] of [["right", "-360deg"], ["left", "360deg"]]) {
      const shadow = mount({ orbis: { direction } }, select("Off"));
      const knob = shadow.querySelector(".knob");
      tap(knob);
      tap(knob);
      // Back from the first option to the last one of four: 270 degrees against the direction of the places.
      expect(led(shadow)).toBe(expected === "-360deg" ? "-270deg" : "270deg");
      card.remove();
    }
  });

  it("turns the LED the shorter way on a change from outside, across the top", () => {
    const options = Array.from({ length: 12 }, (_, i) => `o${i}`);
    const shadow = mount({}, select("o0", options));
    card.hass = withState(hass, SELECT, "o11");
    expect(led(shadow)).toBe("-30deg");
  });

  it("keeps an unsafe `orbis.sign_color` out of the style", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const shadow = mount({ orbis: { sign_color: "red; position: fixed" } });
    expect(shadow.querySelector(".ob").getAttribute("style")).not.toContain("fixed");
  });

  it("sets the color of the LED with `orbis.sign_color`", () => {
    const shadow = mount({ orbis: { sign_color: "red" } });
    expect(shadow.querySelector(".ob").style.getPropertyValue("--ob-sign-color")).toBe("red");
  });

  it("takes labels and icons of the options, an icon wins over the text with show: icon", () => {
    const shadow = mount({ orbis: { show: "icon", labels: { Off: "Aus" }, icons: { Off: "mdi:power", Eco: "mdi:leaf" } } });
    expect(holder(shadow, 0).querySelector(".ob-i").getAttribute("icon")).toBe("mdi:power");
    expect(holder(shadow, 0).querySelector(".ob-tx").hidden).toBe(true);
    // Seven letters do not fit the band: the text is cut, the full one stays on the place.
    expect(holder(shadow, 2).querySelector(".ob-tx").textContent).toBe("Comfo\u2026");
    expect(seg(shadow, 2).getAttribute("aria-label")).toBe("Comfort");
    expect(seg(shadow, 0).querySelector("title").textContent).toBe("Aus");
  });

  it("never turns the text of the user into markup", () => {
    const evil = '<img src=x onerror="alert(1)">';
    const shadow = mount({ orbis: { labels: { Eco: evil } } });
    expect(shadow.querySelector(".ob img")).toBeNull();
    expect(holder(shadow, 1).querySelector(".ob-tx").textContent).toContain("<img");
    const html = orbisMarkup(normalizeConfig({ mode: "orbis", entity: SELECT, name: evil }));
    expect(html).not.toContain("<img");
  });

  it("keeps the line height of the text on a place (a cut text stays readable)", () => {
    expect(orbisCss()).toMatch(/\.ob-tx\s*\{[^}]*line-height: 1\.3/);
  });

  it("colors the active place and the handle with the color of its option and lets it blink", () => {
    const shadow = mount({ orbis: { states: { Eco: { color: "green", animation: "pulse", icon: "mdi:leaf" } } } });
    expect(seg(shadow, 1).classList.contains("ob-rule")).toBe(true);
    expect(seg(shadow, 1).style.getPropertyValue("--ob-rc")).toBe("green");
    expect(seg(shadow, 1).classList.contains("ob-pulse")).toBe(true);
    expect(shadow.querySelector(".root").style.getPropertyValue("--slabton-handle-color")).toBe("green");
    expect(holder(shadow, 1).querySelector(".ob-i").getAttribute("icon")).toBe("mdi:leaf");
    // Only the active option counts: a state of another option leaves the rest alone.
    expect(seg(shadow, 0).classList.contains("ob-rule")).toBe(false);
  });

  it("sizes the card from the ring", () => {
    mount();
    expect(card.getCardSize()).toBeGreaterThanOrEqual(3);
    expect(card.getGridOptions().columns).toBeGreaterThanOrEqual(3);
  });
});

describe("orbis actions", () => {
  it("sends the option of a tapped place", () => {
    const shadow = mount();
    tap(seg(shadow, 2));
    expect(sent()).toEqual(["input_select.select_option:Comfort"]);
    expect(hass.callService.mock.calls[0][3]).toEqual({ entity_id: SELECT });
  });

  it("uses select.select_option for a select entity", () => {
    const entity = "select.scene";
    const shadow = mount({ entity }, { [entity]: makeState(entity, "Eco", { options: OPTIONS }) });
    tap(seg(shadow, 0));
    expect(hass.callService.mock.calls[0].slice(0, 2)).toEqual(["select", "select_option"]);
  });

  it("does nothing on the place of the active option", () => {
    const shadow = mount();
    tap(seg(shadow, 1));
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("holds the option it sent in place of the state until the state comes back, then lets go", () => {
    const shadow = mount();
    tap(seg(shadow, 3));
    expect(seg(shadow, 3).classList.contains("ob-on")).toBe(true);
    expect(seg(shadow, 1).classList.contains("ob-on")).toBe(false);
    card.hass = withState(hass, SELECT, "Boost");
    vi.advanceTimersByTime(PENDING_MS + 10);
    expect(seg(shadow, 3).classList.contains("ob-on")).toBe(true);
  });

  it("shows the state again when it never came back", () => {
    const shadow = mount();
    tap(seg(shadow, 3));
    vi.advanceTimersByTime(PENDING_MS + 10);
    expect(seg(shadow, 1).classList.contains("ob-on")).toBe(true);
    expect(seg(shadow, 3).classList.contains("ob-on")).toBe(false);
  });

  it("steps to the next option on a tap on the handle", () => {
    const shadow = mount();
    tapKnob(shadow);
    expect(sent()).toEqual(["input_select.select_option:Comfort"]);
  });

  it("goes from the last option to the first on a tap on the handle", () => {
    const shadow = mount({}, select("Boost"));
    tapKnob(shadow);
    expect(sent()).toEqual(["input_select.select_option:Off"]);
  });

  it("steps back on a double tap on the handle, from the first option to the last", () => {
    for (const [state, expected] of [["Eco", "Off"], ["Off", "Boost"]]) {
      const shadow = mount({}, select(state));
      tap(shadow.querySelector(".knob"));
      tap(shadow.querySelector(".knob"));
      vi.advanceTimersByTime(DOUBLE_TAP_MS + 10);
      expect(sent()).toEqual([`input_select.select_option:${expected}`]);
      card.remove();
    }
  });

  it("swaps the arrow keys with `orbis.direction: left`", () => {
    const shadow = mount({ orbis: { direction: "left" } });
    shadow.querySelector(".knob").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true }));
    expect(sent()).toEqual(["input_select.select_option:Comfort"]);
  });

  it("opens more-info when the handle is held, and sends nothing", () => {
    const shadow = mount();
    vi.spyOn(card, "dispatchEvent");
    pointer(shadow.querySelector(".knob"), "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS + 10);
    pointer(shadow.querySelector(".knob"), "pointerup", {});
    expect(events("hass-more-info")).toHaveLength(1);
    expect(events("hass-more-info")[0].detail).toMatchObject({ entityId: SELECT });
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("steps with the arrow keys of the handle", () => {
    const shadow = mount();
    const key = (name) => shadow.querySelector(".knob").dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
    key("ArrowRight");
    expect(sent()).toEqual(["input_select.select_option:Comfort"]);
    vi.advanceTimersByTime(400);
    // The option the card sent stands in for the state: the way back leads from Comfort to Eco.
    key("ArrowLeft");
    expect(sent().at(-1)).toBe("input_select.select_option:Eco");
  });

  it("sends nothing and fades the ring while the entity is unavailable", () => {
    const shadow = mount({}, { [SELECT]: makeState(SELECT, "unavailable", {}) });
    expect(shadow.querySelector(".root").classList.contains("blocked")).toBe(true);
    tap(seg(shadow, 0));
    tap(shadow.querySelector(".knob"));
    vi.spyOn(card, "dispatchEvent");
    pointer(shadow.querySelector(".knob"), "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS + 10);
    pointer(shadow.querySelector(".knob"), "pointerup", {});
    expect(hass.callService).not.toHaveBeenCalled();
    expect(events("hass-more-info")).toHaveLength(0);
  });

  it("works again when the entity comes back", () => {
    const shadow = mount({}, { [SELECT]: makeState(SELECT, "unavailable", {}) });
    card.hass = withState(hass, SELECT, "Eco", { options: OPTIONS });
    expect(shadow.querySelector(".root").classList.contains("blocked")).toBe(false);
    tap(seg(shadow, 0));
    expect(sent()).toEqual(["input_select.select_option:Off"]);
  });
});

describe("orbis options", () => {
  const many = Array.from({ length: 14 }, (_, index) => `Option ${index + 1}`);

  it("shows twelve places and says once that the rest was cut", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const shadow = mount({}, select("Option 1", many));
    expect(shadow.querySelectorAll(".ob-seg")).toHaveLength(12);
    expect(seg(shadow, 11).getAttribute("aria-label")).toBe("Option 12");
    card.hass = withState(hass, SELECT, "Option 2", { options: many });
    const notes = warn.mock.calls.filter(([text]) => String(text).includes("more options than an orbis shows"));
    expect(notes).toHaveLength(1);
    expect(notes[0][0]).toContain("2 ignored");
  });

  it("keeps a text of six letters whole", () => {
    const shadow = mount({}, select("Garden", ["Garden"]));
    expect(holder(shadow, 0).querySelector(".ob-tx").textContent).toBe("Garden");
  });

  it("stays quiet with exactly twelve options", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mount({}, select("Option 1", many.slice(0, 12)));
    expect(warn).not.toHaveBeenCalled();
  });

  it("has no action at all without options", () => {
    const shadow = mount({}, select("Eco", []));
    expect(shadow.querySelector(".root").classList.contains("blocked")).toBe(true);
    tap(shadow.querySelector(".knob"));
    expect(hass.callService).not.toHaveBeenCalled();
  });
});

describe("orbis pending handle tap", () => {
  it("is dropped by a tap on a place", () => {
    const shadow = mount();
    tap(shadow.querySelector(".knob"));
    tap(seg(shadow, 3));
    vi.advanceTimersByTime(DOUBLE_TAP_MS * 2);
    expect(sent()).toEqual(["input_select.select_option:Boost"]);
  });

  it("is dropped by a tap on the active place", () => {
    const shadow = mount();
    tap(shadow.querySelector(".knob"));
    tap(seg(shadow, 1));
    vi.advanceTimersByTime(DOUBLE_TAP_MS * 2);
    expect(sent()).toEqual([]);
  });

  it("sends nothing after the card is gone", () => {
    const shadow = mount();
    tap(shadow.querySelector(".knob"));
    card.remove();
    vi.advanceTimersByTime(DOUBLE_TAP_MS * 2);
    expect(sent()).toEqual([]);
  });
});

describe("orbis rules", () => {
  const rule = { entity: "climate.a", attribute: "hvac_action", value: "cooling", color: "blue", animation: "blink" };
  const config = { orbis: { states: { Eco: { rules: [rule] } } } };
  const climate = (hvac) => makeState("climate.a", "cool", { hvac_action: hvac });
  const initial = (state = "Eco") => ({ ...select(state), "climate.a": climate("idle") });
  const run = () => { card.hass = { ...hass, states: { ...hass.states, "climate.a": climate("cooling") } }; };

  it("turns the active place when the entity of a rule changes: segment, icon and handle", () => {
    const shadow = mount(config, initial());
    expect(seg(shadow, 1).classList.contains("ob-rule")).toBe(false);
    run();
    expect(seg(shadow, 1).style.getPropertyValue("--ob-rc")).toBe("blue");
    expect(seg(shadow, 1).classList.contains("ob-blink")).toBe(true);
    expect(holder(shadow, 1).classList.contains("ob-blink")).toBe(true);
    expect(shadow.querySelector(".root").style.getPropertyValue("--slabton-handle-color")).toBe("blue");
  });

  it("leaves the place alone while another option is active", () => {
    const shadow = mount(config, initial("Off"));
    run();
    expect(seg(shadow, 1).classList.contains("ob-rule")).toBe(false);
    expect(holder(shadow, 1).classList.contains("ob-blink")).toBe(false);
  });
});

describe("orbis hold_action", () => {
  const holdKnob = (shadow) => {
    const knob = shadow.querySelector(".knob");
    pointer(knob, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS + 10);
    pointer(knob, "pointerup", {});
    vi.advanceTimersByTime(DOUBLE_TAP_MS * 2);
  };

  it("runs on holding the handle instead of more-info, without a step", () => {
    const shadow = mount({ hold_action: { action: "perform-action", perform_action: "script.turn_on", target: { entity_id: "script.cool_run" } } });
    vi.spyOn(card, "dispatchEvent");
    holdKnob(shadow);
    expect(hass.callService.mock.calls.map(([domain, service]) => `${domain}.${service}`)).toEqual(["script.turn_on"]);
    expect(events("hass-more-info")).toHaveLength(0);
  });

  it("does nothing with action none", () => {
    const shadow = mount({ hold_action: { action: "none" } });
    vi.spyOn(card, "dispatchEvent");
    holdKnob(shadow);
    expect(hass.callService).not.toHaveBeenCalled();
    expect(events("hass-more-info")).toHaveLength(0);
  });
});

describe("orbis hold_action of an option", () => {
  const script = (name) => ({ action: "perform-action", perform_action: `script.${name}` });
  const holdKnob = (shadow) => {
    const knob = shadow.querySelector(".knob");
    pointer(knob, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS + 10);
    pointer(knob, "pointerup", {});
  };
  const services = () => hass.callService.mock.calls.map(([domain, service]) => `${domain}.${service}`);
  const config = { hold_action: script("fallback"), orbis: { states: { Eco: { hold_action: script("eco_run") }, Boost: { hold_action: { action: "none" } } } } };

  it("runs the one of the active option, else the one of the card", () => {
    for (const [state, expected] of [["Eco", ["script.eco_run"]], ["Off", ["script.fallback"]], ["Boost", []]]) {
      const shadow = mount(config, select(state));
      holdKnob(shadow);
      expect(services()).toEqual(expected);
      card.remove();
    }
  });

  it("follows the option the card has just sent", () => {
    const shadow = mount(config, select("Off"));
    tap(seg(shadow, 1));
    holdKnob(shadow);
    expect(services()).toEqual(["input_select.select_option", "script.eco_run"]);
  });
});

describe("orbis hold after a tap, and actions that cannot run", () => {
  const script = (name) => ({ action: "perform-action", perform_action: `script.${name}` });
  const hold = (knob) => {
    pointer(knob, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS + 10);
    pointer(knob, "pointerup", {});
    vi.advanceTimersByTime(DOUBLE_TAP_MS * 2);
  };
  const services = () => hass.callService.mock.calls.map(([domain, service]) => `${domain}.${service}`);

  it("holds for the option shown: a tap just before is dropped", () => {
    const shadow = mount({ orbis: { states: { Eco: { hold_action: script("eco") }, Comfort: { hold_action: script("comfort") } } } });
    const knob = shadow.querySelector(".knob");
    tap(knob);
    hold(knob);
    expect(services()).toEqual(["script.eco"]);
  });

  it.each([{ action: "cycle" }, { action: "cycle_back" }, { action: "toggle" }, { action: "fire-dom-event" }])(
    "does nothing and says so for $action, without falling back to the card", (action) => {
      const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const shadow = mount({ hold_action: script("card"), orbis: { states: { Eco: { hold_action: action } } } });
      hold(shadow.querySelector(".knob"));
      expect(services()).toEqual([]);
      expect(spy.mock.calls.flat().join(" ")).toContain("orbis.states.Eco.hold_action");
    });

  it("toggles the entity it names", () => {
    const shadow = mount({ hold_action: { action: "toggle", entity: "input_boolean.run" } });
    hold(shadow.querySelector(".knob"));
    expect(services()).toEqual(["homeassistant.toggle"]);
  });

  it("does nothing while the select is unavailable", () => {
    const shadow = mount({ hold_action: script("card") }, select("unavailable"));
    hold(shadow.querySelector(".knob"));
    expect(services()).toEqual([]);
  });
});
