import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../src/ui/slabton-card.js";
import { normalizeConfig } from "../../src/core/config.js";
import { PENDING_MS } from "../../src/core/orbis.js";
import { DOUBLE_TAP_MS, LONG_PRESS_MS } from "../../src/ui/interaction.js";
import { NUDGE_MS, orbisCss, orbisMarkup } from "../../src/ui/orbis.js";
import { createHass, makeState, pointer, withState } from "../helpers/mock-hass.js";

const SELECT = "input_select.scene";
const OPTIONS = ["Off", "Eco", "Comfort", "Boost"];
const select = (state = "Eco", options = OPTIONS) => ({ [SELECT]: makeState(SELECT, state, { friendly_name: "Scene", options }) });
/** `count` options called `o0`, `o1`, ... */
const names = (count) => Array.from({ length: count }, (_, index) => `o${index}`);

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
/** The slots of the ring that are drawn. */
const drawn = (shadow) => [...shadow.querySelectorAll(".ob-seg:not(.ob-off)")].map((el) => Number(el.dataset.slot));
const angle = (shadow, slot) => holder(shadow, slot).style.getPropertyValue("--ob-a");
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
  it("draws a handle and a ring of twelve places for twelve options, no bar and no arms", () => {
    const shadow = mount({}, select("o0", names(12)));
    expect([...shadow.querySelectorAll(".ob-seg")].map((el) => el.dataset.slot)).toEqual(Array.from({ length: 12 }, (_, i) => String(i)));
    expect(shadow.querySelectorAll(".ob-ph")).toHaveLength(12);
    expect(drawn(shadow)).toEqual(Array.from({ length: 12 }, (_, i) => i));
    expect(shadow.querySelector(".knob")).not.toBeNull();
    expect(shadow.querySelector(".pc")).toBeNull();
    expect(shadow.querySelector(".tr-bg")).toBeNull();
  });

  it("puts the first place on top and the others clockwise, 30 degrees apart, with twelve options", () => {
    const shadow = mount({}, select("o0", names(12)));
    expect(angle(shadow, 0)).toBe("0.0deg");
    expect(angle(shadow, 1)).toBe("30.0deg");
    expect(angle(shadow, 11)).toBe("330.0deg");
  });

  it("shares the whole circle between the options: with four options each place is 90 degrees wide", () => {
    const shadow = mount();
    expect(drawn(shadow)).toEqual([0, 1, 2, 3]);
    expect([0, 1, 2, 3].map((slot) => angle(shadow, slot))).toEqual(["0.0deg", "90.0deg", "180.0deg", "270.0deg"]);
    // Four sectors of 90 degrees: each one a closed piece of the band, none a full ring.
    for (const slot of [0, 1, 2, 3]) expect(seg(shadow, slot).getAttribute("d")).toMatch(/^M .* A .* L .* A .* Z$/);
  });

  it.each([1, 2, 3, 4, 5, 6, 8, 11, 12])("draws %i places for %i options and no empty ones", (count) => {
    const shadow = mount({}, select("o0", names(count)));
    expect(drawn(shadow)).toEqual(Array.from({ length: count }, (_, i) => i));
    for (let slot = 0; slot < count; slot += 1) expect(angle(shadow, slot)).toBe(`${((slot * 360) / count).toFixed(1)}deg`);
    for (let slot = count; slot < 12; slot += 1) {
      expect(seg(shadow, slot).classList.contains("ob-off")).toBe(true);
      expect(holder(shadow, slot).classList.contains("ob-off")).toBe(true);
    }
    for (let slot = 0; slot < count; slot += 1) expect(seg(shadow, slot).classList.contains("ob-empty")).toBe(false);
  });

  it("closes the ring with one option: one place, the whole band", () => {
    const shadow = mount({}, select("Only", ["Only"]));
    expect(drawn(shadow)).toEqual([0]);
    expect(seg(shadow, 0).getAttribute("d")).toMatch(/^M .* Z M .* Z$/);
    expect(seg(shadow, 0).getAttribute("d")).not.toContain(" L ");
    expect(angle(shadow, 0)).toBe("0.0deg");
    expect(led(shadow)).toBe("0deg");
  });

  it("splits the ring in two half rings with two options, the second one at the bottom", () => {
    const shadow = mount({}, select("A", ["A", "B"]));
    expect(drawn(shadow)).toEqual([0, 1]);
    expect(angle(shadow, 1)).toBe("180.0deg");
    expect(seg(shadow, 0).getAttribute("d")).toMatch(/^M .* A .* L .* A .* Z$/);
    expect(seg(shadow, 0).getAttribute("d")).not.toBe(seg(shadow, 1).getAttribute("d"));
  });

  it("keeps the size of the card whatever the number of options", () => {
    const sizes = [1, 2, 4, 12].map((count) => {
      const shadow = mount({}, select("o0", names(count)));
      const size = shadow.querySelector(".ob").style.getPropertyValue("--ob-size");
      const radius = shadow.querySelector(".ob").style.getPropertyValue("--ob-r");
      card.remove();
      return `${size} ${radius}`;
    });
    expect(new Set(sizes).size).toBe(1);
  });

  it("draws the ring again when the number of options changes", () => {
    const shadow = mount({}, select("o0", names(4)));
    expect(drawn(shadow)).toEqual([0, 1, 2, 3]);
    const before = seg(shadow, 1).getAttribute("d");
    card.hass = withState(hass, SELECT, "o0", { options: names(6) });
    expect(drawn(shadow)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(angle(shadow, 1)).toBe("60.0deg");
    expect(seg(shadow, 1).getAttribute("d")).not.toBe(before);
    expect(led(shadow)).toBe("0deg");
    card.hass = withState(hass, SELECT, "o1", { options: names(3) });
    expect(drawn(shadow)).toEqual([0, 1, 2]);
    expect(angle(shadow, 2)).toBe("240.0deg");
    expect(led(shadow)).toBe("120deg");
    card.hass = withState(hass, SELECT, "o1", { options: names(4) });
    expect(seg(shadow, 1).getAttribute("d")).toBe(before);
  });

  it("shows one faint, closed ring without options", () => {
    const shadow = mount({}, select("Eco", []));
    expect(drawn(shadow)).toEqual([0]);
    expect(seg(shadow, 0).classList.contains("ob-empty")).toBe(true);
    expect(seg(shadow, 0).getAttribute("d")).toMatch(/^M .* Z M .* Z$/);
    expect(shadow.querySelector(".k-hand").hidden).toBe(true);
    // The options come: the ring is divided.
    card.hass = withState(hass, SELECT, "Eco", { options: OPTIONS });
    expect(drawn(shadow)).toEqual([0, 1, 2, 3]);
    expect(seg(shadow, 0).classList.contains("ob-empty")).toBe(false);
  });

  it("takes the slots without an option out of the layout with `display: none`, and they take no taps", () => {
    const shadow = mount();
    expect(orbisCss()).toMatch(/\.ob-off\s*\{[^}]*display: none/);
    tap(seg(shadow, 6));
    expect(hass.callService).not.toHaveBeenCalled();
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

  it("leaves the slots without an option out of the ring: not drawn, out of reach of taps and keys", () => {
    const shadow = mount();
    for (const slot of [4, 11]) {
      expect(seg(shadow, slot).classList.contains("ob-off")).toBe(true);
      expect(seg(shadow, slot).getAttribute("aria-hidden")).toBe("true");
      expect(seg(shadow, slot).getAttribute("tabindex")).toBe("-1");
      expect(holder(shadow, slot).classList.contains("ob-off")).toBe(true);
      expect(holder(shadow, slot).querySelector(".ob-ic").hidden).toBe(true);
    }
    tap(seg(shadow, 4));
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("shows a LED on the handle that points at the active place, not the text or icon of the option", () => {
    const shadow = mount();
    expect(shadow.querySelector(".k-led")).not.toBeNull();
    expect(shadow.querySelector(".k-hand").hidden).toBe(false);
    expect(led(shadow)).toBe("90deg");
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
    expect(angle(shadow, 0)).toBe("0.0deg");
    expect(angle(shadow, 1)).toBe("270.0deg");
    expect(led(shadow)).toBe("-90deg");
    card.remove();
    const twelve = mount({ orbis: { direction: "left" } }, select("o0", names(12)));
    expect(angle(twelve, 1)).toBe("330.0deg");
    expect(led(twelve)).toBe("0deg");
  });

  it("turns the LED on in the direction of the step, over the top from the last place to the first", () => {
    for (const [direction, expected] of [["right", "0deg"], ["left", "0deg"]]) {
      // The LED starts at the last place (270 degrees clockwise, 90 degrees counter-clockwise) and goes on the way of the step.
      const shadow = mount({ orbis: { direction } }, select("Boost"));
      expect(led(shadow)).toBe(direction === "right" ? "-90deg" : "90deg");
      tapKnob(shadow);
      expect(led(shadow)).toBe(expected);
      card.remove();
    }
  });

  it("turns the LED on across the top from the last place to the first with twelve options", () => {
    const shadow = mount({}, select("o11", names(12)));
    expect(led(shadow)).toBe("-30deg");
    tapKnob(shadow);
    expect(led(shadow)).toBe("0deg");
  });

  it("turns the LED back on a double tap, the way of the step, across the top", () => {
    for (const [direction, expected] of [["right", "-90deg"], ["left", "90deg"]]) {
      const shadow = mount({ orbis: { direction } }, select("Off"));
      const knob = shadow.querySelector(".knob");
      tap(knob);
      tap(knob);
      // Back from the first option to the last one of four: 90 degrees against the direction of the places.
      expect(led(shadow)).toBe(expected);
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
    // A place with an icon shows no text on the arc.
    expect(holder(shadow, 0).querySelector(".ob-tx").textContent).toBe("");
    expect(holder(shadow, 0).classList.contains("ob-icon")).toBe(true);
    expect(holder(shadow, 2).classList.contains("ob-icon")).toBe(false);
    // The text of a place without an icon is kept whole when it fits the arc of the place.
    expect(holder(shadow, 2).querySelector(".ob-tx").textContent).toBe("Comfort");
    expect(seg(shadow, 0).querySelector("title").textContent).toBe("Aus");
  });

  it("cuts a text that is longer than the arc of its place, the full one stays on the place", () => {
    const shadow = mount({}, select("o1", ["o0", "o1", "Comfortable mode", ...names(12).slice(3, 12)]));
    const text = holder(shadow, 2).querySelector(".ob-tx").textContent;
    expect(text.endsWith("\u2026")).toBe(true);
    expect(text.length).toBeLessThan("Comfortable mode".length);
    expect(seg(shadow, 2).getAttribute("aria-label")).toBe("Comfortable mode");
    expect(seg(shadow, 2).querySelector("title").textContent).toBe("Comfortable mode");
  });

  it("gives a wide place (few options) the whole text path, but no more", () => {
    const long = "Comfortable mode of the house";
    const two = mount({}, select("Off", ["Off", long]));
    const cut = holder(two, 1).querySelector(".ob-tx").textContent;
    // 29 letters do not fit the 80 degrees of the path (about 85 px) even at the smallest size: cut, with the full text on the place.
    expect(cut.endsWith("\u2026")).toBe(true);
    expect(seg(two, 1).querySelector("title").textContent).toBe(long);
    card.remove();
    // A text that fits the path stays whole, though the place is 180 degrees wide.
    const fits = mount({}, select("Off", ["Off", "Comfortable mode"]));
    expect(holder(fits, 1).querySelector(".ob-tx").textContent).toBe("Comfortable mode");
  });

  it("keeps a word of seven letters whole on the default ring of twelve", () => {
    const shadow = mount({}, select("Morning", ["Morning", ...names(11)]));
    expect(holder(shadow, 0).querySelector(".ob-tx").textContent).toBe("Morning");
  });

  it("sizes the text by the arc of a place: a longer arc (a bigger ring) takes a longer text", () => {
    const options = ["Afternoon", ...names(11)];
    const small = mount({}, select("Afternoon", options));
    const cut = holder(small, 0).querySelector(".ob-tx").textContent;
    card.remove();
    const big = mount({ handle_size: 140 }, select("Afternoon", options));
    expect(cut.endsWith("\u2026")).toBe(true);
    expect(holder(big, 0).querySelector(".ob-tx").textContent).toBe("Afternoon");
  });

  it("gives the same text more room when the ring has fewer places", () => {
    const text = "Afternoon";
    const crowded = mount({}, select(text, [text, ...names(11)]));
    expect(holder(crowded, 0).querySelector(".ob-tx").textContent.endsWith("\u2026")).toBe(true);
    card.remove();
    const roomy = mount({}, select(text, [text, "o1", "o2", "o3"]));
    expect(holder(roomy, 0).querySelector(".ob-tx").textContent).toBe(text);
  });

  it("sets the text on an arc of the ring, one for each place, with the place (not the page) turned", () => {
    const shadow = mount({}, select("o0", names(12)));
    for (const slot of [0, 3, 11]) {
      const node = holder(shadow, slot);
      expect(node.querySelector("svg.ob-t text.ob-tx textPath")).not.toBeNull();
      expect(node.querySelector("textPath").getAttribute("href")).toMatch(/^#ob\d+-n$/);
    }
    // The paths the texts run on are defined once, in the ring.
    const id = shadow.querySelector(".ob").dataset.ring;
    expect(shadow.querySelector(`#${id}-n`)).not.toBeNull();
    expect(shadow.querySelector(`#${id}-f`)).not.toBeNull();
    expect(shadow.querySelector(`#${id}-n`).getAttribute("d")).not.toBe(shadow.querySelector(`#${id}-f`).getAttribute("d"));
  });

  it("runs the text of the places in the lower half the other way round, so that it reads upright", () => {
    for (const direction of ["right", "left"]) {
      const shadow = mount({ orbis: { direction } }, select("o0", names(12)));
      const id = shadow.querySelector(".ob").dataset.ring;
      // The places at 120 to 240 degrees (slots 4 to 8) are below; the ones at 90 and 270 (slots 3 and 9) run as at the top.
      const flipped = Array.from({ length: 12 }, (_, slot) => holder(shadow, slot).querySelector("textPath").getAttribute("href") === `#${id}-f`);
      expect(flipped).toEqual([false, false, false, false, true, true, true, true, true, false, false, false]);
      card.remove();
    }
  });

  it.each([
    [1, [false]],
    [2, [false, true]],
    [3, [false, true, true]],
    [4, [false, false, true, false]],
    [5, [false, false, true, true, false]],
    [6, [false, false, true, true, true, false]],
    [8, [false, false, false, true, true, true, false, false]],
  ])("takes the path of the text of each place by its angle with %i options", (count, expected) => {
    for (const direction of ["right", "left"]) {
      const shadow = mount({ orbis: { direction } }, select("o0", names(count)));
      const id = shadow.querySelector(".ob").dataset.ring;
      const flipped = expected.map((_, slot) => holder(shadow, slot).querySelector("textPath").getAttribute("href") === `#${id}-f`);
      // The places run the other way round with `left`: the slot at 120 degrees stands at 240 and the like, which is the same half.
      const mirrored = [expected[0], ...expected.slice(1).reverse()];
      expect(flipped).toEqual(direction === "right" ? expected : mirrored);
      card.remove();
    }
  });

  it("takes the path of a place again when the number of options changes", () => {
    const shadow = mount({}, select("o0", names(12)));
    const id = shadow.querySelector(".ob").dataset.ring;
    expect(holder(shadow, 2).querySelector("textPath").getAttribute("href")).toBe(`#${id}-n`);
    card.hass = withState(hass, SELECT, "o0", { options: names(3) });
    // Three options: the place 2 stands at 240 degrees, in the lower half.
    expect(holder(shadow, 2).querySelector("textPath").getAttribute("href")).toBe(`#${id}-f`);
  });

  it("keeps the icon of a place upright, turned back by the angle of its place", () => {
    expect(orbisCss()).toMatch(/\.ob-ic\s*\{[^}]*transform: rotate\(calc\(-1 \* var\(--ob-a\)\)\)/);
  });

  it("takes the text of a place on the arc as text, never as markup", () => {
    const shadow = mount({ orbis: { labels: { Eco: "<b>x</b>" } } });
    expect(shadow.querySelector(".ob b")).toBeNull();
    expect(holder(shadow, 1).querySelector("textPath").textContent).toBe("<b>x</b>"); // kept as text
    card.remove();
    const crowded = mount({ orbis: { labels: { o1: "<b>x</b>" } } }, select("o0", names(12)));
    expect(crowded.querySelector(".ob b")).toBeNull();
    expect(holder(crowded, 1).querySelector("textPath").textContent).toBe("<b>x</\u2026"); // cut to the arc of one of twelve places, kept as text
  });

  it("never turns the text of the user into markup", () => {
    const evil = '<img src=x onerror="alert(1)">';
    const shadow = mount({ orbis: { labels: { Eco: evil } } });
    expect(shadow.querySelector(".ob img")).toBeNull();
    expect(holder(shadow, 1).querySelector(".ob-tx").textContent).toContain("<img");
    const html = orbisMarkup(normalizeConfig({ mode: "orbis", entity: SELECT, name: evil }));
    expect(html).not.toContain("<img");
  });

  it("sets the text of a place in the color of the ring and lights it with the place", () => {
    const css = orbisCss();
    expect(css).toMatch(/\.ob-tx\s*\{[^}]*fill: currentColor/);
    expect(css).toMatch(/\.ob-ph\.ob-lit\s*\{[^}]*--slabton-ring-on-text-color/);
  });

  it("lets the text of the active place pulse and blink with it", () => {
    const shadow = mount({ orbis: { states: { Eco: { animation: "pulse" } } } });
    expect(holder(shadow, 1).classList.contains("ob-pulse")).toBe(true);
    expect(orbisCss()).toMatch(/\.ob-ph\.ob-pulse \.ob-t/);
    expect(orbisCss()).toMatch(/\.ob-ph\.ob-blink \.ob-t/);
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

describe("orbis handle nudge", () => {
  const nudged = (shadow) => shadow.querySelector(".knob").classList.contains("nudge");
  /** The way the handle is pushed, in px, and the share of the handle it is. */
  const way = (shadow) => {
    const knob = shadow.querySelector(".knob");
    const handle = parseFloat(shadow.querySelector(".ob").style.getPropertyValue("--ob-handle"));
    const px = (name) => parseFloat(knob.style.getPropertyValue(name));
    return { x: px("--ob-nx") / handle, y: px("--ob-ny") / handle };
  };

  it("draws the middle dot with a dark halo ring, as the rotaryshift does", () => {
    expect(orbisCss()).toMatch(/\.ob \.k-axis\s*\{[^}]*box-shadow: 0 0 0 calc\(var\(--ob-handle\) \* 0\.02\) rgba\(0, 0, 0, 0\.18\)/);
  });

  it.each([
    [0, 0, -1],
    [1, 1, 0],
    [2, 0, 1],
    [3, -1, 0],
  ])("pushes the handle towards the place %i of four: 12 percent of the handle", (slot, x, y) => {
    const shadow = mount();
    tap(seg(shadow, slot));
    expect(nudged(shadow)).toBe(true);
    expect(way(shadow).x).toBeCloseTo(x * 0.12, 3);
    expect(way(shadow).y).toBeCloseTo(y * 0.12, 3);
  });

  it("pushes towards the place at its angle with twelve options", () => {
    const shadow = mount({}, select("o0", names(12)));
    tap(seg(shadow, 1));
    expect(way(shadow).x).toBeCloseTo(0.12 * Math.sin(Math.PI / 6), 3);
    expect(way(shadow).y).toBeCloseTo(-0.12 * Math.cos(Math.PI / 6), 3);
  });

  it("pushes the other way round with `orbis.direction: left`", () => {
    const shadow = mount({ orbis: { direction: "left" } });
    tap(seg(shadow, 1));
    // The second place stands at 270 degrees: on the left.
    expect(way(shadow).x).toBeCloseTo(-0.12, 3);
    expect(way(shadow).y).toBeCloseTo(0, 3);
  });

  it("scales the way with the size of the handle", () => {
    const shadow = mount({ handle_size: 100 });
    tap(seg(shadow, 1));
    expect(parseFloat(shadow.querySelector(".knob").style.getPropertyValue("--ob-nx"))).toBeCloseTo(12, 2);
  });

  it("nudges on the place of the active option too, and sends nothing", () => {
    const shadow = mount();
    tap(seg(shadow, 1));
    expect(nudged(shadow)).toBe(true);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("nudges and sends the option of another place", () => {
    const shadow = mount();
    tap(seg(shadow, 3));
    expect(nudged(shadow)).toBe(true);
    expect(sent()).toEqual(["input_select.select_option:Boost"]);
  });

  it("springs back after the nudge", () => {
    const shadow = mount();
    tap(seg(shadow, 2));
    vi.advanceTimersByTime(NUDGE_MS - 10);
    expect(nudged(shadow)).toBe(true);
    vi.advanceTimersByTime(20);
    expect(nudged(shadow)).toBe(false);
  });

  it("starts the nudge over on a quick second tap, towards the new place", () => {
    const shadow = mount();
    tap(seg(shadow, 0));
    vi.advanceTimersByTime(NUDGE_MS - 50);
    tap(seg(shadow, 2));
    vi.advanceTimersByTime(100);
    // The end of the first nudge has passed, the second one still runs.
    expect(nudged(shadow)).toBe(true);
    expect(way(shadow).y).toBeCloseTo(0.12, 3);
    vi.advanceTimersByTime(NUDGE_MS);
    expect(nudged(shadow)).toBe(false);
  });

  it("nudges on Enter on a place too", () => {
    const shadow = mount();
    seg(shadow, 3).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(nudged(shadow)).toBe(true);
    expect(sent()).toEqual(["input_select.select_option:Boost"]);
  });

  it("does not nudge on a tap, a double tap or a hold of the handle", () => {
    const shadow = mount();
    const knob = shadow.querySelector(".knob");
    tapKnob(shadow);
    expect(nudged(shadow)).toBe(false);
    tap(knob);
    tap(knob);
    vi.advanceTimersByTime(DOUBLE_TAP_MS + 10);
    expect(nudged(shadow)).toBe(false);
    pointer(knob, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS + 10);
    pointer(knob, "pointerup", {});
    expect(nudged(shadow)).toBe(false);
  });

  it("does not nudge on a tap on a slot without an option", () => {
    const shadow = mount();
    tap(seg(shadow, 6));
    expect(nudged(shadow)).toBe(false);
  });

  it("does not nudge while the select is unavailable or has no options", () => {
    const off = mount({}, { [SELECT]: makeState(SELECT, "unavailable", {}) });
    tap(seg(off, 0));
    expect(nudged(off)).toBe(false);
    card.remove();
    const none = mount({}, select("Eco", []));
    tap(seg(none, 0));
    expect(nudged(none)).toBe(false);
  });

  it("does not nudge on a change from outside", () => {
    const shadow = mount();
    card.hass = withState(hass, SELECT, "Boost");
    expect(nudged(shadow)).toBe(false);
  });

  it("leaves the centring of the handle alone: the nudge runs on `translate`, not `transform`", () => {
    const css = orbisCss();
    const keyframes = css.match(/@keyframes slabton-ob-nudge[^]*?\}\s*\}/)?.[0] ?? "";
    expect(keyframes).toMatch(/translate: 0 0[^}]*\}[^}]*translate: var\(--ob-nx/);
    expect(keyframes).not.toContain("transform");
    expect(css).toMatch(/\.ob \.knob\.nudge\s*\{[^}]*animation: slabton-ob-nudge 260ms/);
  });

  it("is off with `prefers-reduced-motion`", () => {
    expect(orbisCss()).toMatch(/prefers-reduced-motion: reduce\)[^`]*\.ob \.knob\.nudge/);
  });

  it("drops the timer of the nudge when the card is gone", () => {
    const shadow = mount();
    tap(seg(shadow, 2));
    card.remove();
    expect(() => vi.advanceTimersByTime(NUDGE_MS + 10)).not.toThrow();
  });
});

describe("orbis options", () => {
  const many = Array.from({ length: 14 }, (_, index) => `Option ${index + 1}`);

  it("shows twelve places and says once that the rest was cut", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const shadow = mount({}, select("Option 1", many));
    expect(shadow.querySelectorAll(".ob-seg")).toHaveLength(12);
    expect(drawn(shadow)).toEqual(Array.from({ length: 12 }, (_, i) => i));
    expect(seg(shadow, 11).getAttribute("aria-label")).toBe("Option 12");
    card.hass = withState(hass, SELECT, "Option 2", { options: many });
    const notes = warn.mock.calls.filter(([text]) => String(text).includes("more options than an orbis shows"));
    expect(notes).toHaveLength(1);
    expect(notes[0][0]).toContain("2 ignored");
  });

  it("keeps a text of six letters whole", () => {
    const shadow = mount({}, select("Garden", ["Garden", ...names(11)]));
    expect(holder(shadow, 0).querySelector(".ob-tx").textContent).toBe("Garden");
  });

  it("stays quiet with exactly twelve options", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mount({}, select("Option 1", many.slice(0, 12)));
    expect(warn).not.toHaveBeenCalled();
  });

  it("has nothing to step to with a single option: a tap and a double tap send nothing", () => {
    const shadow = mount({}, select("Only", ["Only"]));
    tapKnob(shadow);
    const knob = shadow.querySelector(".knob");
    tap(knob);
    tap(knob);
    vi.advanceTimersByTime(DOUBLE_TAP_MS + 10);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("runs no hold action when the select became unavailable while the handle was held", () => {
    const shadow = mount();
    vi.spyOn(card, "dispatchEvent");
    const knob = shadow.querySelector(".knob");
    pointer(knob, "pointerdown", {});
    card.hass = withState(hass, SELECT, "unavailable");
    vi.advanceTimersByTime(LONG_PRESS_MS + 10);
    pointer(knob, "pointerup", {});
    expect(events("hass-more-info")).toHaveLength(0);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("has no action at all without options", () => {
    const shadow = mount({}, select("Eco", []));
    expect(shadow.querySelector(".root").classList.contains("blocked")).toBe(true);
    tap(shadow.querySelector(".knob"));
    tap(seg(shadow, 0));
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

describe("orbis rebuilt by a new config", () => {
  it("drops the old ring with its pending tap", () => {
    const shadow = mount();
    tap(shadow.querySelector(".knob"));
    card.setConfig({ type: "custom:slabton-card", mode: "orbis", entity: SELECT, handle_size: 120 });
    vi.advanceTimersByTime(DOUBLE_TAP_MS + 10);
    expect(sent()).toEqual([]);
  });
});
