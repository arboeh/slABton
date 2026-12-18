import { afterEach, describe, expect, it, vi } from "vitest";
import "../../src/ui/slabton-card.js";
import { normalizeConfig } from "../../src/core/config.js";
import { renderCard, rootClasses, segmentsActive, segmentsRange, thinLabels, updateSwitches, updateView, zoneOf } from "../../src/ui/render.js";
import { doubleGeometry } from "../../src/core/double.js";
import { buildCss } from "../../src/ui/styles.js";
import * as stateMode from "../../src/core/modes/state.js";
import * as lockMode from "../../src/core/modes/lock.js";
import * as valueMode from "../../src/core/modes/value.js";
import { CHARGE_FLOW } from "../../src/core/constants.js";
import { UNIT_CLOSE, UNIT_OPEN } from "../../src/core/util.js";
import { createHass, makeState, withState } from "../helpers/mock-hass.js";

function setup(extra = {}) {
  const config = normalizeConfig({ entity: "input_select.mode", ...extra });
  const host = document.createElement("div");
  const shadow = host.attachShadow({ mode: "open" });
  const refs = renderCard(shadow, config, buildCss());
  return { config, shadow, refs };
}

const modeState = makeState("input_select.mode", "on", { options: ["off", "auto", "on"] });

/** `read(element)` for every element matching `selector` in the shadow root. */
const mapAll = (shadow, selector, read) => [...shadow.querySelectorAll(selector)].map(read);
const textOf = (el) => el.textContent;
const edgeOf = (el) => el.style.getPropertyValue("--slabton-tick-e");

describe("root classes track-fill and ht-size", () => {
  const classesOf = (extra = {}) => rootClasses(normalizeConfig({ entity: "sensor.x", mode: "value", ...extra })).split(" ");

  it("adds track-fill only with bar_track_from_fill", () => {
    expect(classesOf()).not.toContain("track-fill");
    expect(classesOf({ bar_track_from_fill: true })).toContain("track-fill");
  });

  it("drops track-fill when bar_color wins", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(classesOf({ bar_track_from_fill: true, bar_color: "#eee" })).not.toContain("track-fill");
  });

  it("adds ht-size only when styles: sets the handle text size", () => {
    expect(classesOf()).not.toContain("ht-size");
    expect(classesOf({ styles: { "handle-text-size": "24px" } })).toContain("ht-size");
    expect(classesOf({ styles: { "--slabton-handle-text-size": "24px" } })).toContain("ht-size");
    expect(classesOf({ styles: { "button-size": "24px" } })).not.toContain("ht-size");
  });

  it("puts the classes on the rendered root", () => {
    const { shadow } = setup({ entity: "sensor.x", mode: "value", bar_track_from_fill: true, styles: { "handle-text-size": "24px" } });
    expect(shadow.querySelector(".root").classList.contains("track-fill")).toBe(true);
    expect(shadow.querySelector(".root").classList.contains("ht-size")).toBe(true);
  });
});

describe("threshold text color on the root", () => {
  it("sets and clears --slabton-threshold-text from view.textColor", () => {
    const { config, refs } = setup({ entity: "sensor.x", mode: "value", min: 0, max: 100, thresholds: [{ from: 0, color: "green", text_color: "darkgreen" }, { from: 50, color: "red" }] });
    updateView(refs, config, valueMode.view(config, makeState("sensor.x", "20")));
    expect(refs.root.style.getPropertyValue("--slabton-threshold-text")).toBe("darkgreen");
    updateView(refs, config, valueMode.view(config, makeState("sensor.x", "unavailable")));
    expect(refs.root.style.getPropertyValue("--slabton-threshold-text")).toBe("");
  });
});

describe("threshold color on the root", () => {
  it("sets --slabton-active-color from the view color", () => {
    const { config, refs } = setup({ entity: "sensor.x", mode: "value", min: 0, max: 100, thresholds: [{ from: 0, color: "green" }, { from: 50, color: "red" }] });
    updateView(refs, config, valueMode.view(config, makeState("sensor.x", "70")));
    expect(refs.root.style.getPropertyValue("--slabton-active-color")).toBe("red");
    updateView(refs, config, valueMode.view(config, makeState("sensor.x", "20")));
    expect(refs.root.style.getPropertyValue("--slabton-active-color")).toBe("green");
  });
});

describe("unit next to a value", () => {
  const value = { entity: "sensor.x", mode: "value", min: 0, max: 100, handle_content: "text", bar_text: "{value}" };
  const fenced = `21.5${UNIT_OPEN}°C${UNIT_CLOSE}`;
  const view = { pos: 0.5, fillPos: 0.5, text: fenced, barText: fenced, positionText: "50", icon: null, color: null, ariaNow: 50, ariaText: "21.5°C" };

  it("draws the handle text with the unit in its own span, the whole text unchanged", () => {
    const { config, refs } = setup(value);
    updateView(refs, config, view);
    expect(refs.text.textContent).toBe("21.5°C");
    const units = refs.text.querySelectorAll("span.unit");
    expect(units).toHaveLength(1);
    expect(units[0].textContent).toBe("°C");
    expect(refs.text.hidden).toBe(false);
  });

  it("keeps the separating space inside the unit span", () => {
    const { config, refs } = setup(value);
    updateView(refs, config, { ...view, text: `120${UNIT_OPEN} W${UNIT_CLOSE}` });
    expect(refs.text.textContent).toBe("120 W");
    expect(refs.text.querySelector(".unit").textContent).toBe(" W");
  });

  it("never lets a unit mark reach the DOM", () => {
    const { config, shadow, refs } = setup(value);
    updateView(refs, config, view);
    expect(shadow.innerHTML).not.toMatch(/[]/);
  });

  it("counts the characters without marks for the handle font size", () => {
    const { config, refs } = setup(value);
    updateView(refs, config, view);
    expect(refs.handle.style.getPropertyValue("--slabton-chars")).toBe("6");
  });

  it("leaves the DOM alone while the text does not change, and rebuilds it when it does", () => {
    const { config, refs } = setup(value);
    updateView(refs, config, view);
    const unit = refs.text.querySelector(".unit");
    const barUnit = refs.barText.querySelector(".unit");
    updateView(refs, config, { ...view });
    expect(refs.text.querySelector(".unit")).toBe(unit);
    expect(refs.barText.querySelector(".unit")).toBe(barUnit);
    updateView(refs, config, { ...view, text: `22.0${UNIT_OPEN}°C${UNIT_CLOSE}` });
    expect(refs.text.textContent).toBe("22.0°C");
    expect(refs.text.querySelector(".unit")).not.toBe(unit);
  });

  it("draws the bar text with the unit inside one wrapper, so a flex bar text keeps the space", () => {
    const { config, refs } = setup(value);
    updateView(refs, config, { ...view, barText: `Now ${fenced}` });
    expect(refs.barText.children).toHaveLength(1);
    expect(refs.barText.firstElementChild.querySelector(".unit").textContent).toBe("°C");
    expect(refs.barText.textContent).toBe("Now 21.5°C");
    expect(refs.barText.hidden).toBe(false);
  });

  it("hides the bar text when nothing is left of it", () => {
    const { config, refs } = setup(value);
    updateView(refs, config, { ...view, barText: "" });
    expect(refs.barText.hidden).toBe(true);
    updateView(refs, config, { ...view, barText: `${UNIT_OPEN}${UNIT_CLOSE}` });
    expect(refs.barText.hidden).toBe(true);
  });

  it("draws markup in a text as text, not as elements", () => {
    const { config, refs } = setup(value);
    updateView(refs, config, { ...view, text: "<b>x</b>", barText: "<img src=x>" });
    expect(refs.text.querySelector("b")).toBeNull();
    expect(refs.barText.querySelector("img")).toBeNull();
    expect(refs.text.textContent).toBe("<b>x</b>");
  });

  it("shows plain text of an element that has no unit (the timer info) without marks", () => {
    const { config, refs } = setup({ entity: "timer.t", mode: "timer", timer: { info: "{value}" } });
    updateView(refs, config, { ...view, info: fenced });
    expect(refs.info.textContent).toBe("21.5°C");
    expect(refs.info.querySelector(".unit")).toBeNull();
  });

  it("styles the unit smaller and weaker, overridable by variables", () => {
    const css = buildCss();
    expect(css).toMatch(/\.unit\s*{[^}]*font-size:\s*calc\(1em \* var\(--slabton-unit-size, 0\.667\)\)/);
    expect(css).toMatch(/\.unit\s*{[^}]*opacity:\s*var\(--slabton-unit-opacity, 0\.7\)/);
  });
});

describe("card frame", () => {
  it("adds the no-frame class to ha-card only with card_frame: false", () => {
    expect(setup().shadow.querySelector("ha-card").classList.contains("no-frame")).toBe(false);
    expect(setup({ card_frame: true }).shadow.querySelector("ha-card").classList.contains("no-frame")).toBe(false);
    expect(setup({ card_frame: false }).shadow.querySelector("ha-card").classList.contains("no-frame")).toBe(true);
  });

  it("takes border, shadow and background off ha-card in the css", () => {
    const css = buildCss();
    const rule = /ha-card\.no-frame\s*{([^}]*)}/.exec(css)?.[1] ?? "";
    expect(rule).toMatch(/border-width:\s*0/);
    expect(rule).toMatch(/box-shadow:\s*none/);
    expect(rule).toMatch(/background:\s*none/);
  });
});

describe("bar text placement classes", () => {
  const text = { entity: "input_select.mode", bar_text: "Hello" };

  it("adds no placement class for the centered default (existing configs stay as they are)", () => {
    expect(rootClasses(normalizeConfig(text))).not.toMatch(/\bbt-/);
    expect(rootClasses(normalizeConfig({ ...text, bar_text_align: "center", bar_text_valign: "center" }))).not.toMatch(/\bbt-/);
  });

  it("marks a card whose handle shows nothing (shape none, content none), so the centered text does not dodge it", () => {
    expect(rootClasses(normalizeConfig({ ...text, handle_shape: "none", handle_content: "none" }))).toMatch(/\bno-handle\b/);
    expect(rootClasses(normalizeConfig({ ...text, handle_shape: "none", handle_content: "icon" }))).not.toMatch(/\bno-handle\b/);
    expect(rootClasses(normalizeConfig({ ...text, handle_content: "none" }))).not.toMatch(/\bno-handle\b/);
  });

  it("also marks a card whose handle text stands outside the bar: nothing is left in the handle to dodge", () => {
    const outside = { ...text, handle_shape: "none", handle_content: "text" };
    for (const position of ["outside", "outside-fixed"]) {
      expect(rootClasses(normalizeConfig({ ...outside, handle_text_position: position }))).toMatch(/\bno-handle\b/);
    }
    expect(rootClasses(normalizeConfig({ ...outside, handle_text_position: "inside" }))).not.toMatch(/\bno-handle\b/);
    expect(rootClasses(normalizeConfig({ ...outside, handle_shape: "round", handle_text_position: "outside" }))).not.toMatch(/\bno-handle\b/);
  });

  it("puts the text outside on the side handle_text_side names, else on the usual one", () => {
    const outside = { ...text, handle_content: "text", handle_text_position: "outside" };
    const stage = (extra) => setup({ ...outside, ...extra }).shadow.querySelector(".stage").className;
    expect(stage({})).toContain("ht-start");
    expect(stage({ handle_text_side: "end" })).toContain("ht-end");
    expect(stage({ orientation: "vertical" })).toContain("ht-end");
    expect(stage({ orientation: "vertical", handle_text_side: "start" })).toContain("ht-start");
    expect(stage({ handle_text_side: "auto" })).toContain("ht-start");
  });

  it("marks the root fill-round only for a plain fill (not segments or stickshift), the double bar included", () => {
    const rounded = { ...text, bar_fill_rounded: true };
    expect(rootClasses(normalizeConfig(rounded))).toMatch(/\bfill-round\b/);
    expect(rootClasses(normalizeConfig(text))).not.toMatch(/\bfill-round\b/);
    expect(rootClasses(normalizeConfig({ ...rounded, bar: { segments: 5 } }))).not.toMatch(/\bfill-round\b/);
    expect(rootClasses(normalizeConfig({ ...rounded, stickshift: true }))).not.toMatch(/\bfill-round\b/);
  });

  it("adds one class per axis that is not centered", () => {
    const classes = rootClasses(normalizeConfig({ ...text, bar_text_align: "start", bar_text_valign: "end" })).split(" ");
    expect(classes).toContain("bt-a-start");
    expect(classes).toContain("bt-v-end");
    expect(rootClasses(normalizeConfig({ ...text, bar_text_align: "end" })).split(" ")).toContain("bt-a-end");
  });

  it("adds none without a bar_text", () => {
    expect(rootClasses(normalizeConfig({ entity: "input_select.mode", bar_text_align: "start" }))).not.toMatch(/\bbt-/);
  });
});

describe("handle text outside the bar", () => {
  const value = { entity: "sensor.x", mode: "value", min: 0, max: 100, handle_content: "text" };
  const outside = { ...value, handle_text_position: "outside" };
  const view = { pos: 0.5, fillPos: 0.5, text: "21 °C", positionText: "50 %", icon: null, color: null, ariaNow: 50, ariaText: "21 °C" };

  it("keeps the text in the handle by default and builds no outside label", () => {
    const { shadow } = setup(value);
    expect(shadow.querySelector(".handle .h-text")).not.toBeNull();
    expect(shadow.querySelector(".h-out")).toBeNull();
    expect(shadow.querySelector(".stage").className).not.toContain("ht-");
  });

  it("puts the text on the carrier beside the handle, not into it", () => {
    const { shadow, refs } = setup(outside);
    const label = shadow.querySelector(".carrier > .h-text.h-out");
    expect(label).not.toBeNull();
    expect(shadow.querySelector(".handle .h-text")).toBeNull();
    expect(refs.text).toBe(label);
  });

  it("fills the label with the handle text and hides it when empty", () => {
    const { config, refs } = setup(outside);
    updateView(refs, config, view);
    expect(refs.text.textContent).toBe("21 °C");
    expect(refs.text.hidden).toBe(false);
    updateView(refs, config, { ...view, text: "" });
    expect(refs.text.hidden).toBe(true);
  });

  it("keeps the slider label on the handle (the outside label is no extra control)", () => {
    const { config, refs } = setup(outside);
    updateView(refs, config, view);
    expect(refs.handle.getAttribute("role")).toBe("slider");
    expect(refs.handle.getAttribute("aria-valuetext")).toBe("21 °C");
  });

  it("stands above a horizontal bar and right of a vertical one", () => {
    expect(setup(outside).shadow.querySelector(".stage").className).toContain("ht-out ht-start");
    expect(setup({ ...outside, orientation: "vertical" }).shadow.querySelector(".stage").className).toContain("ht-out ht-end");
  });

  it("moves to the other side when ticks outside use its side", () => {
    const ticks = { ticks_placement: "outside", position: "start" };
    expect(setup({ ...outside, scale: ticks }).shadow.querySelector(".stage").className).toContain("ht-end");
    // The default scale side is the end: a vertical bar's preferred right side is taken.
    expect(setup({ ...outside, orientation: "vertical", scale: { ticks_placement: "outside" } }).shadow.querySelector(".stage").className)
      .toContain("ht-start");
  });

  it("moves to the other side when the target mark outside uses its side", () => {
    const target = { entity: "sensor.t", placement: "outside", position: "start" };
    expect(setup({ ...outside, target }).shadow.querySelector(".stage").className).toContain("ht-end");
  });
});

describe("handle text outside at a fixed place (outside-fixed)", () => {
  const fixed = { entity: "sensor.x", mode: "value", min: 0, max: 100, handle_content: "text", handle_text_position: "outside-fixed" };
  const view = { pos: 0.5, fillPos: 0.5, text: "21 °C", positionText: "50 %", icon: null, color: null, ariaNow: 50, ariaText: "21 °C" };

  it("puts the label on the bar, not on the carrier, so it does not follow the handle", () => {
    const { shadow, refs } = setup(fixed);
    const label = shadow.querySelector(".bar > .h-text.h-out.h-fixed");
    expect(label).not.toBeNull();
    expect(shadow.querySelector(".carrier .h-out")).toBeNull();
    expect(shadow.querySelector(".handle .h-text")).toBeNull();
    expect(refs.text).toBe(label);
  });

  it("has the room and side classes of outside, and the place class from handle_text_align", () => {
    expect(setup(fixed).shadow.querySelector(".stage").className).toContain("ht-out ht-start");
    expect(setup(fixed).shadow.querySelector(".h-fixed").className).toContain("h-a-end");
    for (const align of ["start", "center"]) {
      expect(setup({ ...fixed, handle_text_align: align }).shadow.querySelector(".h-fixed").className).toContain(`h-a-${align}`);
    }
  });

  it("fills the label with the handle text", () => {
    const { config, refs } = setup(fixed);
    updateView(refs, config, view);
    expect(refs.text.textContent).toBe("21 °C");
    expect(refs.text.hidden).toBe(false);
  });

  it("builds no fixed label for outside or inside", () => {
    expect(setup({ ...fixed, handle_text_position: "outside" }).shadow.querySelector(".h-fixed")).toBeNull();
    expect(setup({ ...fixed, handle_text_position: "inside" }).shadow.querySelector(".h-fixed")).toBeNull();
  });
});

describe("renderCard", () => {
  it("builds the core structure", () => {
    const { shadow, refs } = setup();
    expect(shadow.querySelector("ha-card")).not.toBeNull();
    expect(refs.handle.getAttribute("tabindex")).toBe("0");
    expect(refs.root.className).toContain("o-h");
    expect(shadow.querySelector(".header")).toBeNull();
  });

  it("escapes the header text", () => {
    const { shadow } = setup({ name: '<img src=x onerror="alert(1)">' });
    expect(shadow.querySelector(".title").textContent).toBe('<img src=x onerror="alert(1)">');
    expect(shadow.querySelector(".title img")).toBeNull();
  });

  it("places the header at the bottom", () => {
    const { shadow } = setup({ name: "N", header_position: "bottom" });
    const stage = shadow.querySelector(".stage");
    expect(stage.nextElementSibling.classList.contains("header")).toBe(true);
  });

  it("puts the header icon on the left by default and on the right on request", () => {
    const left = setup({ name: "N", icon: "mdi:fire" }).shadow.querySelector(".header");
    expect(left.classList.contains("icon-right")).toBe(false);
    const right = setup({ name: "N", icon: "mdi:fire", header_icon_position: "right" }).shadow.querySelector(".header");
    expect(right.classList.contains("icon-right")).toBe(true);
  });

  it("leaves out the header icon for header_icon_position none and keeps the name", () => {
    const header = setup({ name: "N", icon: "mdi:fire", header_icon_position: "none" }).shadow.querySelector(".header");
    expect(header.querySelector(".header-icon")).toBeNull();
    expect(header.querySelector(".title").textContent).toBe("N");
    expect(header.classList.contains("icon-right")).toBe(false);
  });

  it("renders no header without a name when the icon is none", () => {
    const { shadow } = setup({ icon: "mdi:fire", header_icon_position: "none" });
    expect(shadow.querySelector(".header")).toBeNull();
  });

  it("aligns the header only when asked to", () => {
    const start = setup({ name: "N" }).shadow.querySelector(".header");
    expect([...start.classList].some((c) => c.startsWith("align-"))).toBe(false);
    const center = setup({ name: "N", header_align: "center" }).shadow.querySelector(".header");
    expect(center.classList.contains("align-center")).toBe(true);
    const end = setup({ name: "N", icon: "mdi:fire", header_align: "end", header_icon_position: "right" }).shadow.querySelector(".header");
    expect(end.classList.contains("align-end")).toBe(true);
    expect(end.classList.contains("icon-right")).toBe(true);
  });

  it("hides the header when set to none", () => {
    const { shadow } = setup({ name: "N", header_position: "none" });
    expect(shadow.querySelector(".header")).toBeNull();
  });

  it("renders switch slots with axis positions", () => {
    const { refs } = setup({ switches: { start: { entity: "switch.a", icon: "mdi:power" }, end: { entity: "switch.b" } } });
    expect(Object.keys(refs.switches)).toEqual(["start", "end"]);
    expect(refs.switches.start.style.getPropertyValue("--slabton-sw-e")).toBe("0");
    expect(refs.switches.end.style.getPropertyValue("--slabton-sw-e")).toBe("1");
    expect(refs.switches.start.querySelector("ha-icon").getAttribute("icon")).toBe("mdi:power");
  });

  it("mirrors switch positions for rtl and vertical", () => {
    const rtl = setup({ direction: "rtl", switches: { start: {} } });
    expect(rtl.refs.switches.start.style.getPropertyValue("--slabton-sw-e")).toBe("1");
    const vertical = setup({ orientation: "vertical", switches: { start: {} } });
    expect(vertical.refs.switches.start.style.getPropertyValue("--slabton-sw-e")).toBe("1");
  });
});

describe("scale labels outside the bar", () => {
  const outside = (extra = {}, scale = {}) => setup({
    entity: "sensor.x", mode: "value", min: 0, max: 100,
    scale: { ticks: 4, labels: true, labels_placement: "outside", ...scale }, ...extra,
  });
  const texts = (shadow) => mapAll(shadow, ".scale-labels .tick-label", textOf);

  it("builds a label container beside the bar and keeps the ticks in the bar", () => {
    const { shadow } = outside();
    const container = shadow.querySelector(".stage > .scale-labels");
    expect(container).not.toBeNull();
    expect(container.getAttribute("aria-hidden")).toBe("true");
    expect(shadow.querySelectorAll(".bar .scale .tick")).toHaveLength(5);
    expect(shadow.querySelector(".bar .tick-label")).toBeNull();
    expect(texts(shadow)).toEqual(["0.0", "100.0"]);
  });

  it("puts the labels before the bar for start and center, after it for end", () => {
    for (const position of ["start", "center"]) {
      const { shadow } = outside({}, { position });
      const stage = shadow.querySelector(".stage");
      expect(stage.classList.contains("lbl-out")).toBe(true);
      expect(stage.classList.contains("lbl-start")).toBe(true);
      expect(stage.firstElementChild.classList.contains("scale-labels")).toBe(true);
    }
    const end = outside({}, { position: "end" }).shadow.querySelector(".stage");
    expect(end.classList.contains("lbl-end")).toBe(true);
    expect(end.lastElementChild.classList.contains("scale-labels")).toBe(true);
  });

  it("puts the labels on the tick track (mirrored for rtl)", () => {
    const ltr = outside().shadow.querySelectorAll(".scale-labels .tick-label");
    expect([...ltr].map((l) => l.style.getPropertyValue("--slabton-tick-e"))).toEqual(["0", "1"]);
    const rtl = outside({ direction: "rtl" }).shadow.querySelectorAll(".scale-labels .tick-label");
    expect([...rtl].map((l) => l.style.getPropertyValue("--slabton-tick-e"))).toEqual(["1", "0"]);
  });

  it("works for a vertical bar", () => {
    const { shadow } = outside({ orientation: "vertical" }, { position: "left" });
    expect(shadow.querySelector(".stage").classList.contains("lbl-start")).toBe(true);
    expect(texts(shadow)).toEqual(["0.0", "100.0"]);
  });

  it("updates bound labels in the outside container", () => {
    const { config, shadow, refs } = setup({
      entity: "sensor.x", scale: { ticks: 4, labels: true, labels_placement: "outside" }, bar: { entity: "input_number.y" },
    });
    expect(refs.boundLabels.map((label) => label.bound)).toEqual(["min", "max"]);
    const view = valueMode.view(config, makeState("sensor.x", "5"));
    updateView(refs, config, { ...view, scaleLabels: { min: "10", max: "80" } });
    expect(texts(shadow)).toEqual(["10", "80"]);
  });

  it("changes nothing for labels inside", () => {
    const { shadow } = setup({ entity: "sensor.x", mode: "value", min: 0, max: 100, scale: { labels: true } });
    expect(shadow.querySelector(".scale-labels")).toBeNull();
    expect(shadow.querySelector(".stage").classList.contains("lbl-out")).toBe(false);
    expect(shadow.querySelectorAll(".scale .tick-label")).toHaveLength(2);
  });
});

describe("scale ticks outside the bar", () => {
  const ticksOut = (extra = {}, scale = {}) => setup({
    entity: "sensor.x", mode: "value", min: 0, max: 100,
    scale: { ticks: 4, ticks_placement: "outside", ...scale }, ...extra,
  });
  const edges = (shadow) => mapAll(shadow, ".scale-ticks .tick", edgeOf);

  it("builds a tick container beside the bar and keeps nothing in the bar", () => {
    const { shadow } = ticksOut();
    const container = shadow.querySelector(".stage > .scale-ticks");
    expect(container).not.toBeNull();
    expect(container.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelectorAll(".tick")).toHaveLength(5);
    expect(shadow.querySelector(".bar .scale")).toBeNull();
    expect(shadow.querySelector(".bar .tick")).toBeNull();
  });

  it("puts the ticks of a log bar at the powers of ten", () => {
    const { shadow } = ticksOut({ bar: { scale: "log", min: 1000, max: 100000 }, min: undefined, max: undefined }, { ticks: undefined });
    expect(edges(shadow)).toEqual(["0.05", "0.525", "1"]);
  });

  it("puts the ticks before the bar for start and center, after it for end", () => {
    for (const position of ["start", "center"]) {
      const stage = ticksOut({}, { position }).shadow.querySelector(".stage");
      expect(stage.classList.contains("tk-out")).toBe(true);
      expect(stage.classList.contains("tk-start")).toBe(true);
      expect(stage.firstElementChild.classList.contains("scale-ticks")).toBe(true);
    }
    const end = ticksOut({}, { position: "end" }).shadow.querySelector(".stage");
    expect(end.classList.contains("tk-end")).toBe(true);
    expect(end.lastElementChild.classList.contains("scale-ticks")).toBe(true);
  });

  it("puts the ticks on the tick track (mirrored for rtl)", () => {
    expect(edges(ticksOut().shadow)).toEqual(["0", "0.25", "0.5", "0.75", "1"]);
    expect(edges(ticksOut({ direction: "rtl" }).shadow)).toEqual(["1", "0.75", "0.5", "0.25", "0"]);
  });

  it("works for a vertical bar", () => {
    const { shadow } = ticksOut({ orientation: "vertical" }, { position: "left" });
    expect(shadow.querySelector(".stage").classList.contains("tk-start")).toBe(true);
    expect(shadow.querySelectorAll(".scale-ticks .tick")).toHaveLength(5);
  });

  it("stacks bar, ticks, labels outwards when both stand outside", () => {
    const end = ticksOut({}, { position: "end", labels: true, labels_placement: "outside" }).shadow.querySelector(".stage");
    expect([...end.children].map((c) => c.className.split(" ")[0])).toEqual(["bar", "scale-ticks", "scale-labels"]);
    const start = ticksOut({}, { position: "start", labels: true, labels_placement: "outside" }).shadow.querySelector(".stage");
    expect([...start.children].map((c) => c.className.split(" ")[0])).toEqual(["scale-labels", "scale-ticks", "bar"]);
    expect(start.classList.contains("lbl-out") && start.classList.contains("tk-out")).toBe(true);
  });

  it("keeps labels inside in the bar next to ticks outside", () => {
    const { shadow } = ticksOut({}, { labels: true });
    const scale = shadow.querySelector(".bar .scale");
    expect(scale.classList.contains("tk-out")).toBe(true);
    expect(scale.querySelectorAll(".tick")).toHaveLength(0);
    expect(scale.querySelectorAll(".tick-label")).toHaveLength(2);
    expect(shadow.querySelectorAll(".scale-ticks .tick")).toHaveLength(5);
  });

  it("changes nothing for ticks inside", () => {
    const { shadow } = setup({ entity: "sensor.x", mode: "value", min: 0, max: 100, scale: { ticks: 4 } });
    expect(shadow.querySelector(".scale-ticks")).toBeNull();
    expect(shadow.querySelector(".stage").classList.contains("tk-out")).toBe(false);
    expect(shadow.querySelectorAll(".bar .scale .tick")).toHaveLength(5);
  });
});

describe("scale without ticks (ticks_placement none)", () => {
  const noTicks = (extra = {}, scale = {}) => setup({
    entity: "sensor.x", mode: "value", min: 0, max: 100,
    scale: { ticks: 4, labels: true, ticks_placement: "none", ...scale }, ...extra,
  });
  const labelTexts = (shadow) => mapAll(shadow, ".tick-label", textOf);

  it("draws no ticks and keeps the labels in the bar", () => {
    const { shadow } = noTicks();
    expect(shadow.querySelector(".tick")).toBeNull();
    expect(shadow.querySelector(".scale-ticks")).toBeNull();
    const scale = shadow.querySelector(".bar .scale");
    expect(scale.classList.contains("tk-out")).toBe(true);
    expect(labelTexts(shadow)).toEqual(["0.0", "100.0"]);
    expect(shadow.querySelector(".stage").classList.contains("tk-out")).toBe(false);
  });

  it("keeps the labels on the track of the tick positions", () => {
    const labels = noTicks({ direction: "rtl" }).shadow.querySelectorAll(".tick-label");
    expect([...labels].map((l) => l.style.getPropertyValue("--slabton-tick-e"))).toEqual(["1", "0"]);
  });

  it("puts the labels outside the bar without a tick container", () => {
    const { shadow } = noTicks({}, { labels_placement: "outside" });
    const stage = shadow.querySelector(".stage");
    expect(shadow.querySelector(".tick")).toBeNull();
    expect(shadow.querySelector(".bar .scale")).toBeNull();
    expect(stage.classList.contains("lbl-out")).toBe(true);
    expect(stage.classList.contains("tk-out")).toBe(false);
    expect([...stage.children].map((c) => c.className.split(" ")[0])).toEqual(["bar", "scale-labels"]);
    expect(labelTexts(shadow)).toEqual(["0.0", "100.0"]);
  });
});

describe("scale labels that follow the bar entity", () => {
  const options = { entity: "sensor.x", scale: { ticks: 4, labels: true }, bar: { entity: "input_number.y" } };
  const texts = (shadow) => [...shadow.querySelectorAll(".tick-label")].map((label) => label.textContent);

  it("remembers the bound labels and rewrites only their text", () => {
    const { config, shadow, refs } = setup(options);
    expect(refs.boundLabels.map((label) => label.bound)).toEqual(["min", "max"]);
    const first = shadow.querySelector(".tick-label");
    const view = valueMode.view(config, makeState("sensor.x", "5"));

    updateView(refs, config, { ...view, scaleLabels: { min: "10", max: "80" } });
    expect(texts(shadow)).toEqual(["10", "80"]);
    expect(shadow.querySelector(".tick-label")).toBe(first);

    updateView(refs, config, view);
    expect(texts(shadow)).toEqual(["10", "80"]);
  });

  it("has no bound labels without a bar entity or without labels", () => {
    expect(setup({ entity: "sensor.x", scale: { labels: true }, min: 0, max: 10 }).refs.boundLabels).toEqual([]);
    expect(setup({ entity: "sensor.x", bar: { entity: "input_number.y" } }).refs.boundLabels).toEqual([]);
  });
});

describe("scale", () => {
  const tickValues = (shadow) => [...shadow.querySelectorAll(".scale .tick")].map((t) => t.style.getPropertyValue("--slabton-tick-e"));

  it("renders nothing without scale:", () => {
    const { shadow } = setup();
    expect(shadow.querySelector(".scale")).toBeNull();
  });

  it("renders ticks + 1 marks at their share of the scale track", () => {
    const { shadow } = setup({ scale: { ticks: 4 } });
    expect(shadow.querySelectorAll(".scale .tick")).toHaveLength(5);
    expect(tickValues(shadow)).toEqual(["0", "0.25", "0.5", "0.75", "1"]);
  });

  it("keeps every mode on the handle-centre track: no scale-full class on the rendered root", () => {
    const root = (extra) => setup({ scale: { ticks: 4 }, ...extra }).shadow.querySelector(".root");
    expect(root({ entity: "sensor.t", mode: "value" }).classList.contains("scale-full")).toBe(false);
    expect(root({}).classList.contains("scale-full")).toBe(false);
  });

  it("leaves the labels at the bar ends without an edge mark: they stand centred on their tick, mirrored for rtl", () => {
    const labels = (extra) => [...setup({ entity: "sensor.t", mode: "value", min: 0, max: 100, scale: { ticks: 4, labels: true }, ...extra })
      .shadow.querySelectorAll(".scale .tick-label")];
    expect(labels({}).map((l) => l.style.getPropertyValue("--slabton-tick-e"))).toEqual(["0", "1"]);
    expect(labels({ direction: "rtl" }).map((l) => l.style.getPropertyValue("--slabton-tick-e"))).toEqual(["1", "0"]);
    for (const label of [...labels({}), ...labels({ direction: "rtl" })]) expect(label.hasAttribute("data-edge")).toBe(false);
  });

  it("defaults to 10 segments at the end edge", () => {
    const { shadow } = setup({ scale: true });
    const scale = shadow.querySelector(".scale");
    expect(scale.querySelectorAll(".tick")).toHaveLength(11);
    expect(scale.classList.contains("sc-end")).toBe(true);
  });

  it("encodes the position as a class, aliases resolved", () => {
    const classOf = (extra, position) => setup({ ...extra, scale: { position } }).shadow.querySelector(".scale").className;
    expect(classOf({}, "start")).toContain("sc-start");
    expect(classOf({}, "top")).toContain("sc-start");
    expect(classOf({}, "bottom")).toContain("sc-end");
    expect(classOf({}, "center")).toContain("sc-center");
    expect(classOf({ orientation: "vertical" }, "left")).toContain("sc-start");
    expect(classOf({ orientation: "vertical" }, "right")).toContain("sc-end");
  });

  it("mirrors the ticks for rtl and vertical like the handle", () => {
    expect(tickValues(setup({ direction: "rtl", scale: { ticks: 4 } }).shadow)).toEqual(["1", "0.75", "0.5", "0.25", "0"]);
    expect(tickValues(setup({ orientation: "vertical", scale: { ticks: 4 } }).shadow)).toEqual(["1", "0.75", "0.5", "0.25", "0"]);
    expect(tickValues(setup({ orientation: "vertical", direction: "rtl", scale: { ticks: 4 } }).shadow)).toEqual(["0", "0.25", "0.5", "0.75", "1"]);
  });

  it("rounds odd fractions to a short number", () => {
    expect(tickValues(setup({ scale: { ticks: 3 } }).shadow)).toEqual(["0", "0.3333", "0.6667", "1"]);
  });

  it("renders one tick per hour on a clock", () => {
    const day = setup({ entity: undefined, mode: "clock", scale: true }).shadow;
    expect(day.querySelectorAll(".tick")).toHaveLength(25);
    const half = setup({ entity: undefined, mode: "clock", scale: true, clock: { hour_format: "12" } }).shadow;
    expect(half.querySelectorAll(".tick")).toHaveLength(13);
  });

  it("sits after the fill and before the text, hidden from assistive technology", () => {
    const { shadow, refs } = setup({ entity: "timer.a", bar_text: "x", scale: true });
    const scale = shadow.querySelector(".bar > .scale");
    expect(scale.previousElementSibling.classList.contains("fill-clip")).toBe(true);
    expect(scale.nextElementSibling).toBe(refs.barText);
    expect(scale.getAttribute("aria-hidden")).toBe("true");
  });

  it("keeps the scale when the view updates", () => {
    const { config, shadow, refs } = setup({ scale: { ticks: 2 } });
    const before = shadow.querySelector(".scale");
    updateView(refs, config, stateMode.view(config, modeState));
    expect(shadow.querySelector(".scale")).toBe(before);
    expect(tickValues(shadow)).toEqual(["0", "0.5", "1"]);
  });
});

describe("scale labels", () => {
  const labelsOf = (shadow) => [...shadow.querySelectorAll(".scale .tick-label")];
  const texts = (shadow) => labelsOf(shadow).map((label) => label.textContent);
  const edges = (shadow) => labelsOf(shadow).map((label) => label.style.getPropertyValue("--slabton-tick-e"));

  it("renders none without scale.labels", () => {
    expect(labelsOf(setup({ entity: "sensor.t", scale: { ticks: 4 } }).shadow)).toHaveLength(0);
    expect(labelsOf(setup({ entity: "sensor.t" }).shadow)).toHaveLength(0);
  });

  it("puts the minimum and maximum at the first and last tick in value mode", () => {
    const { shadow } = setup({ entity: "sensor.soc", preset: "soc", scale: { ticks: 4, labels: true } });
    expect(texts(shadow)).toEqual(["0", "100"]);
    expect(edges(shadow)).toEqual(["0", "1"]);
    expect(shadow.querySelectorAll(".scale .tick")).toHaveLength(5);
  });

  it("puts the hours of a 24 h clock scale on the matching ticks", () => {
    const { shadow } = setup({ entity: undefined, mode: "clock", scale: { labels: true } });
    expect(texts(shadow)).toEqual(["0", "6", "12", "18", "24"]);
    expect(edges(shadow)).toEqual(["0", "0.25", "0.5", "0.75", "1"]);
  });

  it("labels a 12 h clock scale with the hours of the 24 h day, at the position of that hour", () => {
    const { shadow } = setup({ entity: undefined, mode: "clock", clock: { hour_format: "12" }, scale: { labels: true } });
    expect(texts(shadow)).toEqual(["0", "6", "12", "18", "24"]);
    expect(edges(shadow)).toEqual(["0", "0.25", "0.5", "0.75", "1"]);
  });

  it("mirrors the labels like the ticks for rtl and vertical bars", () => {
    const base = { entity: "sensor.soc", preset: "soc", scale: { ticks: 4, labels: true } };
    expect(edges(setup({ ...base, direction: "rtl" }).shadow)).toEqual(["1", "0"]);
    expect(edges(setup({ ...base, orientation: "vertical" }).shadow)).toEqual(["1", "0"]);
  });

  it("puts the state names where the handle stops, also between ticks and mirrored vertically", () => {
    const states = [{ value: "Off" }, { value: "Auto" }, { value: "On" }, { value: "Idle" }];
    const base = { entity: "input_select.s", mode: "state", states, orientation: "vertical", scale: { labels: true } };
    const { shadow } = setup(base);
    expect(texts(shadow)).toEqual(["Off", "Auto", "On", "Idle"]);
    expect(edges(shadow)).toEqual(["1", "0.6667", "0.3333", "0"]);
  });

  it("renders no labels in modes without any and warns", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { shadow } = setup({ entity: "lock.a", scale: { labels: true } });
    expect(labelsOf(shadow)).toHaveLength(0);
    expect(shadow.querySelectorAll(".scale .tick").length).toBeGreaterThan(0);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale\.labels is not available/));
    warn.mockRestore();
  });

  it("keeps the labels when the view updates and shows them as plain text", () => {
    const { config, shadow, refs } = setup({ entity: "sensor.soc", preset: "soc", scale: { ticks: 2, labels: true } });
    const before = labelsOf(shadow);
    updateView(refs, config, {
      pos: 0.5, fillPos: 0.5, icon: "mdi:gauge", text: "50", positionText: "50", color: null, unavailable: false, ariaNow: 50, ariaText: "50",
    });
    expect(labelsOf(shadow)).toHaveLength(2);
    expect(labelsOf(shadow).every((label, i) => label === before[i])).toBe(true);
    expect(labelsOf(shadow).every((label) => label.children.length === 0)).toBe(true);
  });
});

describe("analog dial", () => {
  afterEach(() => {
    vi.useRealTimers();
    delete document.hidden;
    document.body.innerHTML = "";
  });

  const analog =(extra = {}, clock = {}) => setup({
    entity: undefined, mode: "clock", clock: { display: "analog", time_zone: "UTC", ...clock }, ...extra,
  });
  const clockView = (extra = {}) => ({
    pos: 0.5, fillPos: 0.5, icon: "mdi:clock-outline", text: "12:00", positionText: "50", color: null,
    unavailable: false, ariaNow: 50, ariaText: "12:00", ...extra,
  });
  const numbers = (shadow) => [...shadow.querySelectorAll(".dial-num")].map((n) => n.textContent);

  it("renders no dial for the digital clock or any other mode", () => {
    for (const extra of [{ entity: undefined, mode: "clock" }, {}, { entity: "sensor.t" }]) {
      const { shadow, refs } = setup(extra);
      expect(shadow.querySelector(".dial")).toBeNull();
      expect(refs.dial).toBeNull();
    }
  });

  it("renders an aria-hidden SVG in the handle next to the icon and the text", () => {
    const { shadow, refs } = analog();
    const svg = shadow.querySelector(".content > svg.dial");
    expect(svg).not.toBeNull();
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("viewBox")).toBe("-50 -50 100 100");
    expect(refs.icon.parentElement).toBe(refs.content);
    expect(refs.text.parentElement).toBe(refs.content);
  });

  it("draws the hour and minute hands, the seconds hand only with clock.seconds", () => {
    const without = analog();
    expect(without.refs.dial.hour).not.toBeNull();
    expect(without.refs.dial.minute).not.toBeNull();
    expect(without.refs.dial.second).toBeNull();
    expect(without.shadow.querySelector(".hand-second")).toBeNull();
    const withSeconds = analog({}, { seconds: true });
    expect(withSeconds.refs.dial.second).not.toBeNull();
  });

  it("draws 12 tick marks with 4 emphasised quarters, or none with ticks: false", () => {
    const on = analog().shadow;
    expect(on.querySelectorAll(".dial-tick")).toHaveLength(12);
    expect(on.querySelectorAll(".dial-tick.quarter")).toHaveLength(4);
    expect(analog({}, { face: { ticks: false } }).shadow.querySelectorAll(".dial-tick")).toHaveLength(0);
  });

  it("draws no numbers, the quarters or all twelve", () => {
    expect(numbers(analog().shadow)).toEqual([]);
    expect(numbers(analog({ handle_size: 60 }, { face: { numbers: "quarters" } }).shadow)).toEqual(["12", "3", "6", "9"]);
    expect(numbers(analog({ handle_size: 80 }, { face: { numbers: "all" } }).shadow))
      .toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"]);
  });

  it("places the numbers around the dial: 12 on top, 3 right, 6 bottom, 9 left", () => {
    const { shadow } = analog({ handle_size: 60 }, { face: { numbers: "quarters", ticks: false } });
    const at = (hour) => {
      const el = [...shadow.querySelectorAll(".dial-num")].find((n) => n.textContent === hour);
      return [Number(el.getAttribute("x")), Number(el.getAttribute("y"))];
    };
    expect(at("12")).toEqual([0, -37]);
    expect(at("3")).toEqual([37, 0]);
    expect(at("6")).toEqual([0, 37]);
    expect(at("9")).toEqual([-37, 0]);
  });

  it("builds the SVG from fixed elements only, without any configuration string", () => {
    const { shadow } = analog({ name: "Küche", icon: "mdi:fire", handle_size: 80 }, {
      time_zone: "Europe/Berlin", seconds: true, face: { numbers: "all" },
    });
    const svg = shadow.querySelector(".dial");
    const tags = new Set([...svg.querySelectorAll("*")].map((el) => el.tagName.toLowerCase()));
    expect([...tags].sort()).toEqual(["circle", "g", "line", "text"]);
    for (const secret of ["Küche", "mdi:fire", "Berlin", "analog", "all"]) expect(svg.outerHTML).not.toContain(secret);
  });

  it("hides the handle text and icon and turns the hands from the view", () => {
    const { config, refs } = analog({}, { seconds: true });
    updateView(refs, config, clockView({ dial: { hour: 105, minute: 184.5, second: 270 } }));
    expect(refs.text.hidden).toBe(true);
    expect(refs.text.textContent).toBe("");
    expect(refs.icon.hidden).toBe(true);
    expect(refs.dial.hour.getAttribute("transform")).toBe("rotate(105)");
    expect(refs.dial.minute.getAttribute("transform")).toBe("rotate(184.5)");
    expect(refs.dial.second.getAttribute("transform")).toBe("rotate(270)");
  });

  it("rounds the angles to two decimals and ignores a missing seconds angle", () => {
    const { config, refs } = analog({}, { seconds: true });
    updateView(refs, config, clockView({ dial: { hour: 59.50000000000001, minute: 1 / 3, second: null } }));
    expect(refs.dial.hour.getAttribute("transform")).toBe("rotate(59.5)");
    expect(refs.dial.minute.getAttribute("transform")).toBe("rotate(0.33)");
    expect(refs.dial.second.hasAttribute("transform")).toBe(false);
  });

  it("changes only the transform attributes between updates", () => {
    const { config, shadow, refs } = analog({}, { seconds: true });
    const handle = refs.handle;
    const svg = shadow.querySelector(".dial");
    const markup = svg.innerHTML.replace(/ transform="rotate\([\d.]+\)"/g, "");
    updateView(refs, config, clockView({ dial: { hour: 0, minute: 0, second: 0 } }));
    updateView(refs, config, clockView({ dial: { hour: 0, minute: 0.1, second: 6 } }));
    expect(refs.dial.second.getAttribute("transform")).toBe("rotate(6)");
    expect(shadow.querySelector(".handle")).toBe(handle);
    expect(shadow.querySelector(".dial")).toBe(svg);
    expect(svg.innerHTML.replace(/ transform="rotate\([\d.]+\)"/g, "")).toBe(markup);
  });

  it("does not replay the handle animation when only the hands move", () => {
    const { config, refs } = analog({ animation: "pulse" });
    updateView(refs, config, clockView({ dial: { hour: 0, minute: 0, second: null } }));
    updateView(refs, config, clockView({ text: "12:01", dial: { hour: 0.5, minute: 6, second: null } }));
    expect(refs.handle.classList.contains("changed")).toBe(false);
  });

  it("turns the hands every second without rebuilding the card", () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.UTC(2026, 0, 1, 15, 30, 45));
    // Like card.test.js: the tick only runs while the page counts as visible.
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
    const el = document.createElement("slabton-card");
    el.setConfig({ type: "custom:slabton-card", mode: "clock", clock: { display: "analog", time_zone: "UTC", seconds: true } });
    el.hass = createHass({}, { config: { time_zone: "UTC" } });
    document.body.appendChild(el);
    vi.advanceTimersByTime(0);

    const root = el.shadowRoot;
    const handle = root.querySelector(".handle");
    const svg = root.querySelector(".dial");
    const second = root.querySelector(".hand-second");
    const minute = root.querySelector(".hand-minute");
    expect(second.getAttribute("transform")).toBe("rotate(270)");
    expect(minute.getAttribute("transform")).toBe("rotate(184.5)");

    vi.advanceTimersByTime(1000);
    expect(second.getAttribute("transform")).toBe("rotate(276)");
    expect(minute.getAttribute("transform")).toBe("rotate(184.6)");
    vi.advanceTimersByTime(15000);
    expect(second.getAttribute("transform")).toBe("rotate(6)");

    expect(root.querySelector(".handle")).toBe(handle);
    expect(root.querySelector(".dial")).toBe(svg);
    expect(root.querySelector(".hand-second")).toBe(second);
    expect(root.querySelector(".h-text").hidden).toBe(true);
  });

  it("falls back to the digital text below the minimum handle size", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { shadow, config, refs } = analog({ handle_size: 24 });
    expect(config.clock.display).toBe("digital");
    expect(shadow.querySelector(".dial")).toBeNull();
    updateView(refs, config, clockView());
    expect(refs.text.textContent).toBe("12:00");
    warn.mockRestore();
  });
});

describe("rootClasses", () => {
  it("encodes orientation, direction, shape, animation and drag", () => {
    const c = normalizeConfig({ entity: "sensor.t", orientation: "vertical", direction: "rtl", handle_shape: "oval", animation: "pulse" });
    const classes = rootClasses(c).split(" ");
    expect(classes).toEqual(expect.arrayContaining(["o-v", "dir-rtl", "rev", "shape-oval", "anim-pulse", "nodrag"]));
  });

  it("never adds a scale-full class in any mode: scale, fill edge and labels share the handle-centre track", () => {
    const classes = (mode, extra = {}) => rootClasses(normalizeConfig({ entity: "sensor.t", mode, ...extra })).split(" ");
    for (const mode of ["value", "counter", "timer", "clock", "state", "lock"]) expect(classes(mode)).not.toContain("scale-full");
  });

  it("marks nodrag only for a state card whose handle shows its own attribute", () => {
    const classes = (extra) => rootClasses(normalizeConfig({ entity: "cover.c", mode: "state", ...extra })).split(" ");
    expect(classes({ bar: { attribute: "current_position" } })).toContain("nodrag");
    expect(classes({ bar: { entity: "cover.d", attribute: "current_position" } })).not.toContain("nodrag");
    expect(classes({})).not.toContain("nodrag");
  });

  it("does not mark scale-full for a bar attribute in the state mode either", () => {
    const classes = rootClasses(normalizeConfig({ entity: "cover.c", mode: "state", bar: { attribute: "current_position" } })).split(" ");
    expect(classes).not.toContain("scale-full");
  });
});

describe("updateView", () => {
  it("sets position variables from the view", () => {
    const { config, refs } = setup();
    updateView(refs, config, stateMode.view(config, modeState));
    expect(refs.root.style.getPropertyValue("--slabton-p")).toBe("1");
    expect(refs.root.style.getPropertyValue("--slabton-e")).toBe("1");
  });

  it("uses the live drag position and the vertical axis", () => {
    const { config, refs } = setup({ orientation: "vertical" });
    updateView(refs, config, stateMode.view(config, modeState), { dragPos: 0.25 });
    expect(refs.root.style.getPropertyValue("--slabton-p")).toBe("0.25");
    expect(refs.root.style.getPropertyValue("--slabton-e")).toBe("0.75");
  });

  it("shows the icon, position or text in the handle", () => {
    const icon = setup({ icon: "mdi:fan" });
    updateView(icon.refs, icon.config, stateMode.view(icon.config, modeState));
    expect(icon.refs.icon.hidden).toBe(false);
    expect(icon.refs.icon.getAttribute("icon")).toBe("mdi:fan");
    expect(icon.refs.text.hidden).toBe(true);

    const position = setup({ handle_content: "position" });
    updateView(position.refs, position.config, stateMode.view(position.config, modeState));
    expect(position.refs.text.textContent).toBe("3");
    expect(position.refs.icon.hidden).toBe(true);

    const text = setup({ handle_content: "text" });
    updateView(text.refs, text.config, stateMode.view(text.config, modeState));
    expect(text.refs.text.textContent).toBe("on");

    const none = setup({ handle_content: "none" });
    updateView(none.refs, none.config, stateMode.view(none.config, modeState));
    expect(none.refs.text.hidden).toBe(true);
    expect(none.refs.icon.hidden).toBe(true);
  });

  it("fills the handle with the state color in every mode, the icon color comes from the CSS", () => {
    const { config, refs } = setup({ icon: "mdi:fan", states: [{ value: "on", color: "orange" }, "off", "auto"] });
    updateView(refs, config, { ...stateMode.view(config, modeState), iconColor: "orange" });
    expect(refs.handle.style.getPropertyValue("--slabton-handle-fill")).toBe("orange");
    expect(refs.icon.style.color).toBe("");
    // handle_color keeps the old look: no fill variable, the icon takes the state color.
    const own = setup({ icon: "mdi:fan", handle_color: "white" });
    updateView(own.refs, own.config, { ...stateMode.view(own.config, modeState), iconColor: "orange" });
    expect(own.refs.handle.style.getPropertyValue("--slabton-handle-fill")).toBe("");
    expect(own.refs.icon.style.color).toBe("orange");
  });

  it("writes the length of the handle text as --slabton-chars (at least 1) for the font size to fit", () => {
    const text = setup({ handle_content: "text" });
    updateView(text.refs, text.config, { ...stateMode.view(text.config, modeState), text: "23.5 °C" });
    expect(text.refs.handle.style.getPropertyValue("--slabton-chars")).toBe("7");
    updateView(text.refs, text.config, { ...stateMode.view(text.config, modeState), text: "" });
    expect(text.refs.handle.style.getPropertyValue("--slabton-chars")).toBe("1");
    const icon = setup({ icon: "mdi:fan" });
    updateView(icon.refs, icon.config, stateMode.view(icon.config, modeState));
    expect(icon.refs.handle.style.getPropertyValue("--slabton-chars")).toBe("1");
  });

  it("sets slider semantics", () => {
    const { config, refs } = setup();
    updateView(refs, config, stateMode.view(config, modeState));
    expect(refs.handle.getAttribute("role")).toBe("slider");
    expect(refs.handle.getAttribute("aria-valuenow")).toBe("100");
    expect(refs.handle.getAttribute("aria-valuetext")).toBe("on");
  });

  it("sets switch semantics in lock mode", () => {
    const { config, refs } = setup({ entity: "lock.front" });
    updateView(refs, config, lockMode.view(config, makeState("lock.front", "locked")));
    expect(refs.handle.getAttribute("role")).toBe("switch");
    expect(refs.handle.getAttribute("aria-checked")).toBe("false");
  });

  it("marks unavailable entities as disabled but keeps them focusable for more-info", () => {
    const { config, refs } = setup();
    updateView(refs, config, stateMode.view(config, undefined));
    expect(refs.root.classList.contains("unavailable")).toBe(true);
    expect(refs.handle.getAttribute("tabindex")).toBe("0");
    expect(refs.handle.getAttribute("aria-disabled")).toBe("true");
  });

  describe("unavailable hint", () => {
    const unavailableView = (config, extra = {}) => ({
      ...stateMode.view(config, undefined), unavailableText: "Entity unavailable", ...extra,
    });

    it("shows the warning icon whatever handle_content says", () => {
      for (const handle_content of ["icon", "position", "text", "none"]) {
        const { config, refs } = setup({ handle_content, icon: "mdi:fan" });
        updateView(refs, config, unavailableView(config));
        expect(refs.icon.hidden, handle_content).toBe(false);
        expect(refs.icon.getAttribute("icon"), handle_content).toBe("mdi:alert-circle-outline");
        expect(refs.text.hidden, handle_content).toBe(true);
        expect(refs.text.textContent, handle_content).toBe("");
      }
    });

    it("puts the reason in the root title and in aria-valuetext", () => {
      const { config, refs } = setup();
      updateView(refs, config, unavailableView(config));
      expect(refs.root.getAttribute("title")).toBe("Entity unavailable");
      expect(refs.handle.getAttribute("aria-valuetext")).toBe("Entity unavailable");
    });

    it("also puts the reason in aria-description, because the switch role of lock mode has no aria-valuetext", () => {
      const { config, refs } = setup();
      updateView(refs, config, unavailableView(config));
      expect(refs.handle.getAttribute("aria-description")).toBe("Entity unavailable");
      updateView(refs, config, stateMode.view(config, modeState));
      expect(refs.handle.hasAttribute("aria-description")).toBe(false);
    });

    it("goes back to the normal icon, text and title when the entity is available again", () => {
      const { config, refs } = setup({ handle_content: "text" });
      updateView(refs, config, unavailableView(config));
      updateView(refs, config, stateMode.view(config, modeState));
      expect(refs.root.hasAttribute("title")).toBe(false);
      expect(refs.icon.hidden).toBe(true);
      expect(refs.text.textContent).toBe("on");
      expect(refs.handle.getAttribute("aria-valuetext")).toBe("on");
    });

    it("keeps the handle enabled with allow_unavailable_actions", () => {
      const { config, refs } = setup({ allow_unavailable_actions: true });
      updateView(refs, config, unavailableView(config));
      expect(refs.root.classList.contains("allow-actions")).toBe(true);
      expect(refs.handle.getAttribute("aria-disabled")).toBe("false");
      expect(refs.handle.getAttribute("tabindex")).toBe("0");
      expect(refs.icon.getAttribute("icon")).toBe("mdi:alert-circle-outline");
    });

    it("sets the blocked class from view.blocked and falls back to view.unavailable", () => {
      const { config, refs } = setup();
      updateView(refs, config, unavailableView(config));
      expect(refs.root.classList.contains("blocked")).toBe(true);
      updateView(refs, config, { ...unavailableView(config), blocked: false });
      expect(refs.root.classList.contains("unavailable")).toBe(true);
      expect(refs.root.classList.contains("blocked")).toBe(false);
      expect(refs.handle.getAttribute("aria-disabled")).toBe("false");
      updateView(refs, config, stateMode.view(config, modeState));
      expect(refs.root.classList.contains("blocked")).toBe(false);
    });

    it("adds no allow-actions class by default", () => {
      expect(setup().refs.root.classList.contains("allow-actions")).toBe(false);
    });
  });

  it("applies and clears the state color", () => {
    const { config, refs } = setup({ states: [{ value: "on", color: "orange" }, "off"] });
    updateView(refs, config, stateMode.view(config, modeState));
    expect(refs.root.style.getPropertyValue("--slabton-active-color")).toBe("orange");
    updateView(refs, config, stateMode.view(config, makeState("input_select.mode", "off")));
    expect(refs.root.style.getPropertyValue("--slabton-active-color")).toBe("");
  });

  it("restarts the keyframe animation when the content changes", () => {
    const { config, refs } = setup({ animation: "pulse" });
    updateView(refs, config, stateMode.view(config, modeState));
    expect(refs.handle.classList.contains("changed")).toBe(false);
    updateView(refs, config, stateMode.view(config, makeState("input_select.mode", "off", modeState.attributes)));
    expect(refs.handle.classList.contains("changed")).toBe(true);
  });
});

describe("bar text, info and expiry", () => {
  const view = (extra = {}) => ({
    pos: 0, fillPos: 0, icon: "mdi:timer", text: "5:00", positionText: "0", color: null,
    unavailable: false, ariaNow: 0, ariaText: "5:00", ...extra,
  });

  it("renders no text elements unless configured", () => {
    const { shadow, refs } = setup();
    expect(refs.barText).toBeNull();
    expect(refs.info).toBeNull();
    expect(shadow.querySelector(".bar-text")).toBeNull();
  });

  it("puts bar_text between the fill and the handle and hides it when empty", () => {
    const { config, shadow, refs } = setup({ entity: "timer.a", bar_text: "x" });
    expect(shadow.querySelector(".bar > .bar-text")).toBe(refs.barText);
    expect(refs.barText.previousElementSibling.classList.contains("fill-clip")).toBe(true);
    expect(refs.barText.hidden).toBe(true);
    updateView(refs, config, view({ barText: "noch 3 Tage" }));
    expect(refs.barText.textContent).toBe("noch 3 Tage");
    expect(refs.barText.hidden).toBe(false);
    updateView(refs, config, view({ barText: null }));
    expect(refs.barText.hidden).toBe(true);
    expect(refs.barText.textContent).toBe("");
  });

  it("shows texts as plain text, never as markup", () => {
    const { config, shadow, refs } = setup({ entity: "timer.a", bar_text: "x", timer: { info: "y" } });
    const payload = '<img src=x onerror="alert(1)">';
    updateView(refs, config, view({ barText: payload, info: payload }));
    expect(refs.barText.textContent).toBe(payload);
    expect(refs.info.textContent).toBe(payload);
    expect(shadow.querySelector("img")).toBeNull();
  });

  it("places the info inside the bar when horizontal and above it when vertical", () => {
    const horizontal = setup({ entity: "timer.a", timer: { info: "i" } });
    expect(horizontal.shadow.querySelector(".bar > .info")).toBe(horizontal.refs.info);
    expect(horizontal.shadow.querySelector(".stage").classList.contains("has-info")).toBe(true);

    const vertical = setup({ entity: "timer.a", orientation: "vertical", timer: { info: "i" } });
    const stage = vertical.shadow.querySelector(".stage");
    expect(vertical.shadow.querySelector(".bar > .info")).toBeNull();
    expect(stage.firstElementChild).toBe(vertical.refs.info);
    expect(vertical.refs.info.nextElementSibling.classList.contains("bar")).toBe(true);
  });

  it("moves the info to the side with more room", () => {
    const { config, refs } = setup({ entity: "timer.a", timer: { info: "i" } });
    updateView(refs, config, view({ pos: 0, info: "Ende" }));
    expect(refs.info.textContent).toBe("Ende");
    expect(refs.info.classList.contains("info-right")).toBe(true);
    updateView(refs, config, view({ pos: 1, info: "Ende" }));
    expect(refs.info.classList.contains("info-right")).toBe(false);
  });

  it("toggles the expired class", () => {
    const { config, refs } = setup();
    updateView(refs, config, view({ expired: true }));
    expect(refs.root.classList.contains("expired")).toBe(true);
    updateView(refs, config, view());
    expect(refs.root.classList.contains("expired")).toBe(false);
  });

  it("labels an entity-less clock and replays animations only on state changes in timer and clock", () => {
    const clock = setup({ entity: undefined, mode: "clock", animation: "pulse" });
    updateView(clock.refs, clock.config, view({ text: "12:00" }));
    expect(clock.refs.handle.getAttribute("aria-label")).toBe("slABton");
    updateView(clock.refs, clock.config, view({ text: "12:01" }));
    expect(clock.refs.handle.classList.contains("changed")).toBe(false);
    updateView(clock.refs, clock.config, view({ text: "12:01", icon: "mdi:other" }));
    expect(clock.refs.handle.classList.contains("changed")).toBe(true);
  });
});

describe("read-only modes", () => {
  it("cannot be dragged", () => {
    for (const extra of [{ entity: "counter.a" }, { entity: "timer.a" }, { mode: "clock" }]) {
      const config = normalizeConfig(extra);
      expect(rootClasses(config).split(" ")).toContain("nodrag");
    }
  });
});

describe("updateSwitches", () => {
  it("highlights switches whose entity is on", () => {
    const { config, refs } = setup({ switches: { start: { entity: "switch.a" }, end: { entity: "switch.b" } } });
    updateSwitches(refs, config, { states: { "switch.a": makeState("switch.a", "on"), "switch.b": makeState("switch.b", "off") } });
    expect(refs.switches.start.classList.contains("active")).toBe(true);
    expect(refs.switches.end.classList.contains("active")).toBe(false);
  });
});

describe("switch states", () => {
  const states = [{ value: "auto", icon: "mdi:robot", color: "green", label: "Auto" }, { value: "off", color: "gray" }];
  const run = (state) => {
    const { config, refs } = setup({ switches: { end: { entity: "sensor.m", icon: "mdi:circle-outline", name: "Mode", states } } });
    updateSwitches(refs, config, createHass(state == null ? {} : { "sensor.m": makeState("sensor.m", state) }));
    const icon = refs.switches.end.querySelector("ha-icon");
    return { icon, button: refs.switches.end };
  };

  it("shows icon, color and label of the matching state", () => {
    const { icon, button } = run("auto");
    expect(icon.getAttribute("icon")).toBe("mdi:robot");
    expect(icon.style.color).toBe("green");
    expect(button.getAttribute("aria-label")).toBe("Auto");
  });

  it("keeps the default icon when a state has none", () => {
    const { icon } = run("off");
    expect(icon.getAttribute("icon")).toBe("mdi:circle-outline");
    expect(icon.style.color).toBe("gray");
  });

  it("falls back to the default icon without color for unknown, unavailable or missing states", () => {
    for (const state of ["nap", "unavailable", null]) {
      const { icon, button } = run(state);
      expect(icon.getAttribute("icon")).toBe("mdi:circle-outline");
      expect(icon.style.color).toBe("");
      expect(button.getAttribute("aria-label")).toBe("Mode");
    }
  });
});

describe("zoneOf", () => {
  it("splits the bar into thirds", () => {
    expect([0, 0.3, 1 / 3, 0.5, 2 / 3, 0.67, 1].map(zoneOf)).toEqual(["start", "start", "mid", "mid", "mid", "end", "end"]);
    expect(zoneOf(NaN)).toBe("start");
  });
});

describe("switch aria-label", () => {
  it("drops a state label that no longer matches when the switch has no name", () => {
    const { config, refs } = setup({ switches: { end: { entity: "sensor.m", states: [{ value: "auto", label: "Auto" }] } } });
    updateSwitches(refs, config, createHass({ "sensor.m": makeState("sensor.m", "auto") }));
    expect(refs.switches.end.getAttribute("aria-label")).toBe("Auto");
    updateSwitches(refs, config, createHass({ "sensor.m": makeState("sensor.m", "nap") }));
    expect(refs.switches.end.hasAttribute("aria-label")).toBe(false);
  });
});

describe("fill origin (bar.origin)", () => {
  const raw = { entity: "sensor.x", mode: "value", min: -100, max: 100, bar: { segments: 10, origin: "center" } };
  const view = (fillPos, originPos) => ({ pos: fillPos, fillPos, originPos, icon: "mdi:x", text: "", positionText: "", ariaNow: 0 });
  const vars = (refs, ...names) => names.map((name) => refs.root.style.getPropertyValue(name));

  it("sets the origin variable and the org class only for an origin above the start", () => {
    const { config, refs } = setup(raw);
    updateView(refs, config, view(0.8, 0.5));
    expect(vars(refs, "--slabton-o")).toEqual(["0.5"]);
    expect(refs.root.classList.contains("org")).toBe(true);
    updateView(refs, config, view(0.8, 0));
    expect(vars(refs, "--slabton-o")).toEqual([""]);
    expect(refs.root.classList.contains("org")).toBe(false);
    updateView(refs, config, view(0.8));
    expect(refs.root.classList.contains("org")).toBe(false);
  });

  it("counts the segments between origin and value, above or below the origin", () => {
    const { config, refs } = setup(raw);
    updateView(refs, config, view(0.8, 0.5));
    expect(vars(refs, "--slabton-seg-from", "--slabton-seg-k")).toEqual(["5", "8"]);
    updateView(refs, config, view(0.2, 0.5));
    expect(vars(refs, "--slabton-seg-from", "--slabton-seg-k")).toEqual(["2", "5"]);
    updateView(refs, config, view(0.5, 0.5));
    expect(vars(refs, "--slabton-seg-from", "--slabton-seg-k")).toEqual(["5", "5"]);
  });

  it("keeps from at 0 without an origin", () => {
    const { config, refs } = setup({ ...raw, bar: { segments: 10 } });
    updateView(refs, config, view(0.55));
    expect(vars(refs, "--slabton-seg-from", "--slabton-seg-k")).toEqual(["0", "6"]);
  });

  it("follows the drag position for the value edge, the origin stays", () => {
    const { config, refs } = setup(raw);
    updateView(refs, config, view(0.5, 0.5), { dragPos: 0.9 });
    expect(vars(refs, "--slabton-p", "--slabton-o", "--slabton-seg-from", "--slabton-seg-k")).toEqual(["0.9", "0.5", "5", "9"]);
  });

  it("segmentsRange orders the two edges and treats a missing origin as 0", () => {
    expect(segmentsRange(10, 0.5, 0.2)).toEqual({ from: 2, to: 5 });
    expect(segmentsRange(10, undefined, 0.6)).toEqual({ from: 0, to: 6 });
    expect(segmentsRange(10, NaN, 2)).toEqual({ from: 0, to: 10 });
  });
});

describe("segmented bar", () => {
  const valueConfig = (segments, extra = {}) => ({
    entity: "sensor.x", mode: "value", min: 0, max: 100, bar: { segments }, ...extra,
  });
  const view = (fillPos) => ({ pos: fillPos, fillPos, icon: "mdi:x", text: "", positionText: "", ariaNow: 0 });
  const activeAt = (config, refs, fillPos) => {
    updateView(refs, config, view(fillPos));
    return refs.root.style.getPropertyValue("--slabton-seg-k");
  };

  it("adds one segment layer and the seg-on class only with bar.segments", () => {
    const { shadow, refs } = setup(valueConfig(10));
    expect(shadow.querySelectorAll(".bar > .segs")).toHaveLength(1);
    expect(shadow.querySelector(".segs").getAttribute("aria-hidden")).toBe("true");
    expect(shadow.querySelector(".segs").children).toHaveLength(0);
    expect(refs.root.classList.contains("seg-on")).toBe(true);
    const plain = setup({ entity: "sensor.x", mode: "value" });
    expect(plain.shadow.querySelector(".segs")).toBeNull();
    expect(plain.refs.root.classList.contains("seg-on")).toBe(false);
  });

  it("keeps the rest of the bar: fill layer, handle and scale stay", () => {
    const { shadow } = setup(valueConfig({ count: 6 }, { scale: true }));
    for (const selector of [".fill", ".handle", ".scale", ".rail"]) expect(shadow.querySelector(selector), selector).not.toBeNull();
  });

  it("rounds to whole segments at 0, 55 and 100 percent", () => {
    const { config, refs } = setup(valueConfig(10));
    expect(activeAt(config, refs, 0)).toBe("0");
    expect(activeAt(config, refs, 0.04)).toBe("0");
    expect(activeAt(config, refs, 0.06)).toBe("1");
    expect(activeAt(config, refs, 0.55)).toBe("6");
    expect(activeAt(config, refs, 1)).toBe("10");
  });

  it("follows the configured segment count", () => {
    const { config, refs } = setup(valueConfig({ count: 4 }));
    expect(activeAt(config, refs, 0.5)).toBe("2");
    expect(activeAt(config, refs, 0.6)).toBe("2");
    expect(activeAt(config, refs, 0.7)).toBe("3");
  });

  it("follows the drag position, like the fill", () => {
    const { config, refs } = setup(valueConfig(10));
    updateView(refs, config, view(0.2), { dragPos: 0.8 });
    expect(refs.root.style.getPropertyValue("--slabton-seg-k")).toBe("8");
    expect(refs.root.style.getPropertyValue("--slabton-p")).toBe("0.8");
  });

  it("never leaves 0 to count, whatever the position", () => {
    expect(segmentsActive(10, -1)).toBe(0);
    expect(segmentsActive(10, 2)).toBe(10);
    expect(segmentsActive(10, NaN)).toBe(0);
    expect(segmentsActive(10, undefined)).toBe(0);
  });

  it("sets no segment variable on a card without segments", () => {
    const { config, refs } = setup({ entity: "sensor.x", mode: "value" });
    updateView(refs, config, view(0.5));
    expect(refs.root.style.getPropertyValue("--slabton-seg-k")).toBe("");
  });

  it("keeps the classes of both orientations and of rtl next to seg-on", () => {
    const horizontal = setup(valueConfig(10)).refs.root.className;
    expect(horizontal).toContain("o-h");
    expect(horizontal).toContain("seg-on");
    const vertical = setup(valueConfig(10, { orientation: "vertical", direction: "rtl" })).refs.root.className;
    expect(vertical).toContain("o-v");
    expect(vertical).toContain("rev");
    expect(vertical).toContain("seg-on");
  });
});

describe("handle_shape none", () => {
  const view = { pos: 0.5, fillPos: 0.5, text: "50%", icon: "mdi:gauge", ariaNow: 50, ariaText: "50 %" };

  it("marks the root and makes the handle a display: no slider, no tab stop", () => {
    const { config, refs } = setup({ mode: "value", entity: "sensor.x", handle_shape: "none" });
    updateView(refs, config, view);
    expect(refs.root.className).toContain("shape-none");
    expect(refs.handle.getAttribute("role")).toBe("img");
    expect(refs.handle.hasAttribute("tabindex")).toBe(false);
    expect(refs.handle.hasAttribute("aria-valuenow")).toBe(false);
    expect(refs.handle.getAttribute("aria-label")).toContain("50 %");
  });

  it("keeps the text of the handle", () => {
    const { config, refs } = setup({ mode: "value", entity: "sensor.x", handle_shape: "none", handle_content: "text" });
    updateView(refs, config, view);
    expect(refs.text.textContent).toBe("50%");
  });

  it("leaves a round handle a focusable slider", () => {
    const { config, refs } = setup({ mode: "value", entity: "sensor.x" });
    updateView(refs, config, view);
    expect(refs.handle.getAttribute("role")).toBe("slider");
    expect(refs.handle.getAttribute("tabindex")).toBe("0");
  });
});

describe("target marker", () => {
  const withTarget = (extra = {}) => setup({ mode: "value", entity: "sensor.x", target: { entity: "input_number.goal" }, ...extra });
  const view = { pos: 0.5, fillPos: 0.5, text: "50%", icon: "mdi:gauge", ariaNow: 50, ariaText: "50 %" };

  it("renders no marker without the option", () => {
    const { shadow, refs } = setup({ mode: "value", entity: "sensor.x" });
    expect(shadow.querySelector(".tgt")).toBeNull();
    expect(refs.target).toBeNull();
  });

  it("renders a hidden marker on the handle-centre track, under the handle", () => {
    const { shadow, refs } = withTarget();
    const mark = shadow.querySelector(".bar > .tgt > .tgt-mark");
    expect(mark).not.toBeNull();
    expect(mark.hidden).toBe(true);
    expect(refs.target).toBe(mark);
    expect(shadow.querySelector(".tgt").getAttribute("aria-hidden")).toBe("true");
    const bar = shadow.querySelector(".bar");
    expect([...bar.children].indexOf(shadow.querySelector(".tgt"))).toBeLessThan([...bar.children].indexOf(shadow.querySelector(".rail")));
  });

  it("shows the marker at its position, mirrored like the handle", () => {
    const { config, refs } = withTarget();
    updateView(refs, config, { ...view, targetPos: 0.75 });
    expect(refs.target.hidden).toBe(false);
    expect(refs.target.style.getPropertyValue("--slabton-tgt-e")).toBe("0.75");

    const rtl = withTarget({ direction: "rtl" });
    updateView(rtl.refs, rtl.config, { ...view, targetPos: 0.75 });
    expect(rtl.refs.target.style.getPropertyValue("--slabton-tgt-e")).toBe("0.25");

    const vertical = withTarget({ orientation: "vertical" });
    updateView(vertical.refs, vertical.config, { ...view, targetPos: 0.75 });
    expect(vertical.refs.target.style.getPropertyValue("--slabton-tgt-e")).toBe("0.25");
  });

  it("hides the marker without a position", () => {
    const { config, refs } = withTarget();
    updateView(refs, config, { ...view, targetPos: 0.5 });
    updateView(refs, config, { ...view, targetPos: null });
    expect(refs.target.hidden).toBe(true);
    updateView(refs, config, { ...view });
    expect(refs.target.hidden).toBe(true);
  });

  it("shows the marker with and without a scale", () => {
    const { shadow } = withTarget({ scale: { ticks: 4 } });
    expect(shadow.querySelector(".scale .tick")).not.toBeNull();
    expect(shadow.querySelector(".tgt-mark")).not.toBeNull();
  });
});

describe("targetFraction", () => {
  const config = normalizeConfig({ entity: "sensor.x", mode: "value", min: 0, max: 200 });
  const bar = makeState("sensor.x", "50", {});
  const goal = (state, attributes = {}) => makeState("input_number.goal", state, attributes);

  it("maps the target value on the range of the bar", () => {
    expect(valueMode.targetFraction(config, bar, undefined, goal("100"), null)).toBe(0.5);
  });

  it("reads an attribute when asked to", () => {
    expect(valueMode.targetFraction(config, bar, undefined, goal("heat", { temperature: 50 }), "temperature")).toBe(0.25);
  });

  it("clamps a value outside the range to the edge", () => {
    expect(valueMode.targetFraction(config, bar, undefined, goal("500"), null)).toBe(1);
    expect(valueMode.targetFraction(config, bar, undefined, goal("-5"), null)).toBe(0);
  });

  it("gives null for a value that is not a number, a missing or an unavailable entity", () => {
    expect(valueMode.targetFraction(config, bar, undefined, goal("abc"), null)).toBeNull();
    expect(valueMode.targetFraction(config, bar, undefined, goal("unavailable"), null)).toBeNull();
    expect(valueMode.targetFraction(config, bar, undefined, goal("unknown"), null)).toBeNull();
    expect(valueMode.targetFraction(config, bar, undefined, undefined, null)).toBeNull();
    expect(valueMode.targetFraction(config, bar, undefined, goal("5", {}), "temperature")).toBeNull();
  });

  it("gives null for a range that is not valid", () => {
    const flat = { ...config, min: 10, max: 10 };
    expect(valueMode.targetFraction(flat, bar, undefined, goal("10"), null)).toBeNull();
  });
});

describe("target marker at the edge of the bar", () => {
  const goal = { entity: "input_number.goal" };
  const withTarget = (target, extra = {}) => setup({ mode: "value", entity: "sensor.x", target: { ...goal, ...target }, ...extra });
  const markOf = (shadow) => shadow.querySelector(".tgt-mark");

  it("hangs inside the bar from the start edge (low) and from the end edge (high)", () => {
    expect(markOf(withTarget({ position: "start" }).shadow).className).toContain("a-lo");
    expect(markOf(withTarget({ position: "end" }).shadow).className).toContain("a-hi");
    expect(withTarget({}).shadow.querySelector(".bar > .tgt > .tgt-mark")).not.toBeNull();
  });

  it("stands beside the bar when placed outside: before the bar on the start side, after it on the end side", () => {
    const start = withTarget({ placement: "outside", position: "start" }).shadow;
    const stage = start.querySelector(".stage");
    expect(stage.className).toContain("tg-out");
    expect(stage.className).toContain("tg-start");
    expect(start.querySelector(".bar .tgt")).toBeNull();
    expect(stage.firstElementChild.className).toContain("tgt-out");
    expect(markOf(start).className).toContain("a-hi");

    const end = withTarget({ placement: "outside", position: "end" }).shadow;
    expect(end.querySelector(".stage").lastElementChild.className).toContain("tgt-out");
    expect(markOf(end).className).toContain("a-lo");
  });

  it("keeps the order away from the bar: labels, ticks, target", () => {
    const { shadow } = withTarget(
      { placement: "outside", position: "start" },
      { scale: { ticks: 4, labels: true, ticks_placement: "outside", labels_placement: "outside", position: "start" } },
    );
    const order = [...shadow.querySelector(".stage").children].map((el) => el.className.split(" ")[0]);
    expect(order.slice(0, 3)).toEqual(["scale-labels", "scale-ticks", "tgt-out"]);
  });

  it("stands in the middle across the bar when centered: inside the bar, hanging from no edge, whatever the position says", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const position of [undefined, "start", "end"]) {
      const { shadow } = withTarget({ placement: "center", position });
      expect(shadow.querySelector(".bar > .tgt > .tgt-mark.a-mid"), String(position)).not.toBeNull();
      expect(markOf(shadow).className).not.toMatch(/a-lo|a-hi/);
      expect(shadow.querySelector(".tgt-out")).toBeNull();
      expect(shadow.querySelector(".stage").className).not.toContain("tg-out");
    }
    const vertical = withTarget({ placement: "center" }, { orientation: "vertical" }).shadow;
    expect(markOf(vertical).className).toContain("a-mid");
    warn.mockRestore();
  });

  it("places the centered mark along the bar like the edge marks, mirrored for rtl", () => {
    const { config, refs } = withTarget({ placement: "center" });
    updateView(refs, config, { pos: 0.5, fillPos: 0.5, text: "50", icon: "mdi:gauge", ariaNow: 50, ariaText: "50", targetPos: 0.25 });
    expect(refs.target.hidden).toBe(false);
    expect(refs.target.style.getPropertyValue("--slabton-tgt-e")).toBe("0.25");
    const rtl = withTarget({ placement: "center" }, { direction: "rtl" });
    updateView(rtl.refs, rtl.config, { pos: 0.5, fillPos: 0.5, text: "50", icon: "mdi:gauge", ariaNow: 50, ariaText: "50", targetPos: 0.25 });
    expect(rtl.refs.target.style.getPropertyValue("--slabton-tgt-e")).toBe("0.75");
  });

  it("places the outside mark like the inside one", () => {
    const { config, refs } = withTarget({ placement: "outside" });
    updateView(refs, config, { pos: 0.5, fillPos: 0.5, text: "50", icon: "mdi:gauge", ariaNow: 50, ariaText: "50", targetPos: 0.25 });
    expect(refs.target.hidden).toBe(false);
    expect(refs.target.style.getPropertyValue("--slabton-tgt-e")).toBe("0.25");
  });
});

describe("charge flow (bar.charging_entity)", () => {
  const raw = { entity: "sensor.soc", mode: "value", min: 0, max: 100, bar: { charging_entity: "binary_sensor.charging" } };
  const view = (extra = {}) => ({
    pos: 0.6, fillPos: 0.6, originPos: 0, icon: "mdi:x", text: "60", positionText: "60", ariaNow: 60, ariaText: "60", ...extra,
  });
  const running = (refs) => ["chg", "dchg"].filter((name) => refs.root.classList.contains(name));

  it("sets chg while charging and dchg while discharging, and clears the class when the flow ends", () => {
    const { config, refs } = setup(raw);
    updateView(refs, config, view({ chargeFlow: CHARGE_FLOW.CHARGING }));
    expect(running(refs)).toEqual(["chg"]);
    updateView(refs, config, view({ chargeFlow: CHARGE_FLOW.DISCHARGING }));
    expect(running(refs)).toEqual(["dchg"]);
    updateView(refs, config, view({ chargeFlow: null }));
    expect(running(refs)).toEqual([]);
    updateView(refs, config, view({ chargeFlow: CHARGE_FLOW.CHARGING }));
    updateView(refs, config, view());
    expect(running(refs)).toEqual([]);
  });

  it("never sets a class for a card without the option", () => {
    const { config, refs } = setup({ entity: "sensor.soc", mode: "value", min: 0, max: 100 });
    updateView(refs, config, view());
    expect(running(refs)).toEqual([]);
    expect(refs.root.className).not.toMatch(/\bd?chg\b/);
  });

  it("stays calm for an empty fill and for a fill that cannot be read", () => {
    const { config, refs } = setup(raw);
    for (const fillPos of [0, Number.NaN, undefined]) {
      updateView(refs, config, view({ pos: 0, fillPos, chargeFlow: CHARGE_FLOW.CHARGING }));
      expect(running(refs), String(fillPos)).toEqual([]);
    }
  });

  it("stays calm while the value is unavailable", () => {
    const { config, refs } = setup(raw);
    updateView(refs, config, view({ unavailable: true, chargeFlow: CHARGE_FLOW.CHARGING }));
    expect(running(refs)).toEqual([]);
  });

  it("runs on the fill between the origin and the value, above or below the origin, and rests on the origin", () => {
    const { config, refs } = setup({ ...raw, min: -100, max: 100, bar: { ...raw.bar, origin: "center" } });
    updateView(refs, config, view({ fillPos: 0.8, originPos: 0.5, chargeFlow: CHARGE_FLOW.CHARGING }));
    expect(running(refs)).toEqual(["chg"]);
    updateView(refs, config, view({ fillPos: 0.2, originPos: 0.5, chargeFlow: CHARGE_FLOW.DISCHARGING }));
    expect(running(refs)).toEqual(["dchg"]);
    updateView(refs, config, view({ fillPos: 0.5, originPos: 0.5, chargeFlow: CHARGE_FLOW.CHARGING }));
    expect(running(refs)).toEqual([]);
  });

  it("runs with bar.segments only while at least one whole segment is on", () => {
    const { config, refs } = setup({ ...raw, bar: { ...raw.bar, segments: 10 } });
    updateView(refs, config, view({ fillPos: 0.04, chargeFlow: CHARGE_FLOW.CHARGING }));
    expect(running(refs)).toEqual([]);
    updateView(refs, config, view({ fillPos: 0.06, chargeFlow: CHARGE_FLOW.CHARGING }));
    expect(running(refs)).toEqual(["chg"]);
  });

  it("keeps the class on the same root element (no rebuild)", () => {
    const { config, shadow, refs } = setup(raw);
    const rootEl = shadow.querySelector(".root");
    updateView(refs, config, view({ chargeFlow: CHARGE_FLOW.CHARGING }));
    updateView(refs, config, view({ chargeFlow: CHARGE_FLOW.DISCHARGING }));
    expect(shadow.querySelector(".root")).toBe(rootEl);
    expect(shadow.querySelectorAll(".fill")).toHaveLength(1);
  });

  describe("in the card", () => {
    const card = (extra = {}) => {
      const el = document.createElement("slabton-card");
      el.setConfig({ type: "custom:slabton-card", ...raw, ...extra });
      return el;
    };
    const hassOf = (soc, charging) => createHass({
      "sensor.soc": makeState("sensor.soc", soc),
      ...(charging === undefined ? {} : { "binary_sensor.charging": makeState("binary_sensor.charging", charging) }),
    });
    const flow = (el) => ["chg", "dchg"].filter((name) => el.shadowRoot.querySelector(".root").classList.contains(name));

    it("follows the state of the charging entity: on, off, charging, discharging", () => {
      const el = card();
      el.hass = hassOf("60", "on");
      expect(flow(el)).toEqual(["chg"]);
      el.hass = withState(el.hass, "binary_sensor.charging", "off");
      expect(flow(el)).toEqual([]);
      el.hass = withState(el.hass, "binary_sensor.charging", "discharging");
      expect(flow(el)).toEqual(["dchg"]);
      el.hass = withState(el.hass, "binary_sensor.charging", "Charging");
      expect(flow(el)).toEqual(["chg"]);
    });

    it("stays calm for a missing, unavailable or unknown charging entity", () => {
      const el = card();
      el.hass = hassOf("60", undefined);
      expect(flow(el)).toEqual([]);
      el.hass = hassOf("60", "unavailable");
      expect(flow(el)).toEqual([]);
      el.hass = hassOf("60", "unknown");
      expect(flow(el)).toEqual([]);
    });

    it("stays calm while the measured entity is unavailable and when the bar is empty", () => {
      const el = card();
      el.hass = hassOf("unavailable", "on");
      expect(flow(el)).toEqual([]);
      el.hass = hassOf("0", "on");
      expect(flow(el)).toEqual([]);
      el.hass = hassOf("40", "on");
      expect(flow(el)).toEqual(["chg"]);
    });

    it("redraws when only the charging entity changes", () => {
      const el = card();
      const first = hassOf("60", "off");
      el.hass = first;
      expect(flow(el)).toEqual([]);
      el.hass = { ...first, states: { ...first.states, "binary_sensor.charging": makeState("binary_sensor.charging", "on") } };
      expect(flow(el)).toEqual(["chg"]);
    });

    it("never runs without bar.charging_entity, whatever other entities say", () => {
      const el = card({ bar: undefined });
      el.hass = hassOf("60", "on");
      expect(flow(el)).toEqual([]);
    });

    it("never runs for a charging entity that the config ignored (state mode)", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const state = document.createElement("slabton-card");
      state.setConfig({
        type: "custom:slabton-card", entity: "input_select.mode", bar: { charging_entity: "binary_sensor.charging" },
      });
      state.hass = createHass({ "input_select.mode": modeState, "binary_sensor.charging": makeState("binary_sensor.charging", "on") });
      expect(flow(state)).toEqual([]);
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/bar\.charging_entity needs the value mode/));
      warn.mockRestore();
    });
  });
});

describe("touch target of the handle text outside the bar (handle_text_*_action)", () => {
  const value = {
    entity: "sensor.x", mode: "value", min: 0, max: 100, handle_content: "text", handle_text_position: "outside",
    handle_text_tap_action: { action: "more-info" },
  };
  const view = { pos: 0.5, fillPos: 0.5, text: "21.5", barText: null, positionText: "50", icon: null, color: null, ariaNow: 50, ariaText: "21.5" };
  const hit = (shadow) => shadow.querySelector(".h-hit");

  it("adds no touch target and leaves the text alone without an action key", () => {
    for (const extra of [{ handle_text_position: "outside", handle_text_tap_action: undefined }, { handle_text_position: "outside-fixed", handle_text_tap_action: undefined }]) {
      const { config, shadow, refs } = setup({ ...value, ...extra });
      updateView(refs, config, view);
      expect(hit(shadow)).toBeNull();
      expect(refs.textHit).toBeNull();
      expect(refs.text.hasAttribute("aria-hidden")).toBe(false);
    }
  });

  it("adds none while the text stays inside the handle, even with an action key", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { config, shadow, refs } = setup({ ...value, handle_text_position: "inside" });
    updateView(refs, config, view);
    expect(hit(shadow)).toBeNull();
    expect(refs.text.hasAttribute("aria-hidden")).toBe(false);
  });

  it("builds the DOM of a card without the keys exactly as before", () => {
    const plain = { ...value, handle_text_tap_action: undefined };
    const first = setup(plain);
    const second = setup({ ...plain, handle_text_hold_action: { action: "none" } });
    expect(second.shadow.innerHTML).toBe(first.shadow.innerHTML);
  });

  it("puts the target next to the text on the carrier, below the handle, with the classes of the text", () => {
    const { shadow, refs } = setup(value);
    const target = hit(shadow);
    expect(refs.textHit).toBe(target);
    expect(target.parentElement.classList.contains("carrier")).toBe(true);
    expect(target.classList.contains("h-out")).toBe(true);
    expect(target.classList.contains("h-text")).toBe(false);
    const order = [...target.parentElement.children];
    expect(order.indexOf(target)).toBeLessThan(order.indexOf(shadow.querySelector(".handle")));
  });

  it("puts the target of outside-fixed into the bar with the place of the text", () => {
    const { shadow } = setup({ ...value, handle_text_position: "outside-fixed", handle_text_align: "center" });
    const target = hit(shadow);
    expect(target.parentElement.classList.contains("bar")).toBe(true);
    expect(["h-out", "h-fixed", "h-a-center"].every((name) => target.classList.contains(name))).toBe(true);
    expect(shadow.querySelectorAll(".h-hit")).toHaveLength(1);
  });

  it("is a button with the text as its name; the visible text is left to the target (no double reading)", () => {
    const { config, shadow, refs } = setup(value);
    updateView(refs, config, view);
    const target = hit(shadow);
    expect(target.getAttribute("role")).toBe("button");
    expect(target.getAttribute("tabindex")).toBe("0");
    expect(target.getAttribute("aria-label")).toBe("21.5");
    expect(refs.text.getAttribute("aria-hidden")).toBe("true");
  });

  it("copies the text with its unit span, the name without unit marks", () => {
    const { config, shadow, refs } = setup(value);
    updateView(refs, config, { ...view, text: `21.5${UNIT_OPEN}°C${UNIT_CLOSE}` });
    const target = hit(shadow);
    expect(target.textContent).toBe("21.5°C");
    expect(target.querySelector(".unit").textContent).toBe("°C");
    expect(target.getAttribute("aria-label")).toBe("21.5°C");
    expect(shadow.innerHTML).not.toContain(UNIT_OPEN);
    expect(shadow.innerHTML).not.toContain(UNIT_CLOSE);
  });

  it("hides the target together with an empty text and shows it again with the next text", () => {
    const { config, shadow, refs } = setup(value);
    updateView(refs, config, { ...view, text: "" });
    expect(refs.text.hidden).toBe(true);
    expect(hit(shadow).hidden).toBe(true);
    updateView(refs, config, view);
    expect(hit(shadow).hidden).toBe(false);
    expect(hit(shadow).textContent).toBe("21.5");
  });

  it("follows the text of the handle position and of a warning icon (hidden then)", () => {
    const { config, shadow, refs } = setup({ ...value, handle_content: "position" });
    updateView(refs, config, view);
    expect(hit(shadow).textContent).toBe("50");
    updateView(refs, config, { ...view, unavailable: true });
    expect(hit(shadow).hidden).toBe(true);
  });

  it("is not a tab stop of the handle: the handle keeps its own role", () => {
    const { config, refs } = setup(value);
    updateView(refs, config, view);
    expect(refs.handle.getAttribute("role")).toBe("slider");
  });
});

describe("double bar markup", () => {
  const double = { start: { entity: "sensor.a" }, end: { entity: "sensor.b" } };
  const setupDouble = () => setup({ entity: "sensor.a", mode: "value", double });

  it("marks the root with dbl only for a double card", () => {
    expect(setupDouble().shadow.querySelector(".root").classList.contains("dbl")).toBe(true);
    expect(setup({ entity: "sensor.a", mode: "value" }).shadow.querySelector(".root").classList.contains("dbl")).toBe(false);
  });

  it("marks the baseline mode on the root", () => {
    expect(setupDouble().shadow.querySelector(".root").classList.contains("dbl-baseline")).toBe(true);
    const centered = setup({ entity: "sensor.a", mode: "value", double: { ...double, value_text: { baseline: "center" } } });
    expect(centered.shadow.querySelector(".root").classList.contains("dbl-center")).toBe(true);
  });

  it("gives a side its own text_align and keeps the block's for the other", () => {
    const { config, refs } = setup({ entity: "sensor.a", mode: "value", double: { ...double, value_text: { align: "center" }, end: { entity: "sensor.b", value_text: { align: "start" } } } });
    const sides = ["start", "end"].map((key) => ({ key, frac: 0.5, text: "1", label: "1", color: null, textColor: null, name: "" }));
    const geometry = { zero: 0.5, start: { lo: 0, hi: 0.5, from: 0, to: 0.5, edge: "lo" }, end: { lo: 0.5, hi: 1, from: 0.5, to: 1, edge: "hi" } };
    updateView(refs, config, { pos: 0, fillPos: 0, text: "", positionText: "", icon: null, color: null, ariaNow: 0, ariaText: "", double: { sides, geometry } });
    expect(refs.double.texts.start.dataset.ax).toBe("center");
    expect(refs.double.texts.end.dataset.ax).toBe("start");
  });

  it("renders two fills in the clip and no single fill", () => {
    const { shadow, refs } = setupDouble();
    expect(shadow.querySelectorAll(".fill-clip .d-fill")).toHaveLength(2);
    expect(shadow.querySelector(".fill")).toBeNull();
    expect(shadow.querySelector(".d-zero")).not.toBeNull();
    expect(refs.double).toBeTruthy();
  });

  it("places the texts by text_align / text_valign: auto = outer end inside, centered outside, across centered", () => {
    const places = (extra, block = {}) => {
      const { shadow, refs, config } = setup({ entity: "sensor.a", mode: "value", double: { ...double, ...block }, ...extra });
      const sides = [0, 1].map(() => ({ label: "1", text: "1", name: "", color: null, textColor: null }));
      const geometry = doubleGeometry(0.5, 0.5, 0.5, config.orientation === "horizontal", false);
      updateView(refs, config, { pos: 0, fillPos: 0, text: "", positionText: "", icon: null, ariaNow: 0, double: { sides, geometry } });
      return [...shadow.querySelectorAll(".d-text")].map((el) => [el.dataset.ax, el.dataset.cx]);
    };
    expect(places({}, { value_text: { position: "inside" } })).toEqual([["start", "center"], ["end", "center"]]);
    expect(places({}, { value_text: { position: "outside" } })).toEqual([["center", "center"], ["center", "center"]]);
    expect(places({}, { value_text: { position: "inside", align: "center", valign: "end" } })).toEqual([["center", "end"], ["center", "end"]]);
    // Vertical: along the bar is value_text.valign, across it value_text.align; the start side sits at the bottom (edge hi).
    expect(places({ orientation: "vertical" }, { value_text: { position: "inside" } })).toEqual([["end", "center"], ["start", "center"]]);
    expect(places({ orientation: "vertical" }, { value_text: { position: "inside", valign: "center", align: "start" } })).toEqual([["center", "start"], ["center", "start"]]);
  });
});

describe("scale label modes: the zero label", () => {
  const view = { pos: 0.5, fillPos: 0.5, text: "", positionText: "", icon: null, color: null, ariaNow: 50, ariaText: "" };
  const signed = { entity: "sensor.x", mode: "value", min: -50, max: 50, decimals: 0 };
  const labelEls = (shadow) => [...shadow.querySelectorAll(".tick-label")];

  it("gives only the label of the zero point the class zero, at the place of the value 0", () => {
    const { shadow } = setup({ ...signed, scale: { labels: "ends_zero" } });
    expect(mapAll(shadow, ".tick-label", textOf)).toEqual(["-50", "0", "50"]);
    expect(mapAll(shadow, ".tick-label", (el) => el.classList.contains("zero"))).toEqual([false, true, false]);
    expect(edgeOf(shadow.querySelector(".tick-label.zero"))).toBe("0.5");
  });

  it("writes one label per tick for the mode all, and marks the tick at 0", () => {
    const { shadow } = setup({ ...signed, scale: { labels: "all", ticks: 4 } });
    expect(mapAll(shadow, ".tick-label", textOf)).toEqual(["-50", "-25", "0", "25", "50"]);
    expect(mapAll(shadow, ".tick-label.zero", textOf)).toEqual(["0"]);
  });

  describe("the tick at 0", () => {
    const uneven = { entity: "sensor.x", mode: "value", min: -20, max: 40, decimals: 0 };
    const zeroTick = (shadow) => shadow.querySelector(".tick-zero");

    it.each([["inside", ".scale"], ["outside", ".scale-ticks"]])("adds a tick at 0 where 0 lies between two ticks (ticks %s)", (placement, container) => {
      const { shadow } = setup({ ...uneven, scale: { ticks: 8, labels: "ends_zero", ticks_placement: placement } });
      expect(zeroTick(shadow).parentElement.matches(container)).toBe(true);
      expect(zeroTick(shadow).hidden).toBe(false);
      expect(edgeOf(zeroTick(shadow))).toBe("0.3333");
      expect(edgeOf(shadow.querySelector(".tick-label.zero"))).toBe("0.3333");
    });

    it("adds it for the mode zero too", () => {
      const { shadow } = setup({ ...uneven, scale: { ticks: 8, labels: "zero" } });
      expect(zeroTick(shadow).hidden).toBe(false);
    });

    it("does not double a tick that already stands at 0", () => {
      const { shadow } = setup({ ...signed, scale: { ticks: 10, labels: "ends_zero" } });
      expect(zeroTick(shadow).hidden).toBe(true);
    });

    it("adds none without a zero label or without ticks", () => {
      expect(zeroTick(setup({ ...uneven, scale: { ticks: 8, labels: "ends" } }).shadow)).toBeNull();
      expect(zeroTick(setup({ ...uneven, scale: { ticks: 8, labels: "ends_zero", ticks_placement: "none" } }).shadow)).toBeNull();
    });

    it("follows the range the bar entity brings", () => {
      const { config, refs, shadow } = setup({ entity: "sensor.x", mode: "value", bar: { entity: "input_number.y" }, scale: { ticks: 8, labels: "ends_zero" } });
      expect(zeroTick(shadow).hidden).toBe(true);
      updateView(refs, config, { ...view, scaleLabels: { min: "-20", max: "40" }, scaleRange: { min: -20, max: 40, decimals: 0 } });
      expect(zeroTick(shadow).hidden).toBe(false);
      expect(edgeOf(zeroTick(shadow))).toBe("0.3333");
      updateView(refs, config, { ...view, scaleLabels: { min: "0", max: "40" }, scaleRange: { min: 0, max: 40, decimals: 0 } });
      expect(zeroTick(shadow).hidden).toBe(true);
    });
  });

  it("draws labels without a zero point as before (no zero class)", () => {
    const { shadow } = setup({ ...signed, min: 0, max: 100, scale: { labels: true } });
    expect(shadow.querySelector(".tick-label.zero")).toBeNull();
    expect(mapAll(shadow, ".tick-label", textOf)).toEqual(["0", "100"]);
  });

  describe("with a range the bar entity brings", () => {
    const barEntity = { entity: "sensor.x", mode: "value", bar: { entity: "input_number.y" } };

    it("keeps the zero label hidden until the range spans 0, then puts it at the value 0", () => {
      const { config, refs, shadow } = setup({ ...barEntity, scale: { labels: "ends_zero" } });
      const zero = shadow.querySelector(".tick-label.zero");
      expect(zero.hidden).toBe(true);
      updateView(refs, config, { ...view, scaleLabels: { min: "-20.0", max: "60.0" }, scaleRange: { min: -20, max: 60, decimals: 1 } });
      expect(zero.hidden).toBe(false);
      expect(edgeOf(zero)).toBe("0.25");
      updateView(refs, config, { ...view, scaleLabels: { min: "0.0", max: "100.0" }, scaleRange: { min: 0, max: 100, decimals: 1 } });
      expect(zero.hidden).toBe(true);
    });

    it("lets an end label next to the zero label give way, as for a fixed range", () => {
      const { config, refs, shadow } = setup({ ...barEntity, scale: { labels: "ends_zero" } });
      const [min, , max] = [...shadow.querySelectorAll(".tick-label")];
      const range = (lo, hi) => updateView(refs, config, { ...view, scaleLabels: { min: String(lo), max: String(hi) }, scaleRange: { min: lo, max: hi, decimals: 0 } });
      range(-1, 100);
      expect(min.hidden).toBe(true);
      expect(max.hidden).toBe(false);
      range(-100, 1);
      expect(min.hidden).toBe(false);
      expect(max.hidden).toBe(true);
      range(-20, 60);
      expect([min.hidden, max.hidden]).toEqual([false, false]);
      range(0, 100);
      expect([min.hidden, max.hidden]).toEqual([false, false]);
    });

    it("keeps its last state without a view of the range", () => {
      const { config, refs, shadow } = setup({ ...barEntity, scale: { labels: "ends_zero" } });
      updateView(refs, config, { ...view, scaleLabels: { min: "-20.0", max: "60.0" }, scaleRange: { min: -20, max: 60, decimals: 1 } });
      updateView(refs, config, { ...view, scaleLabels: null, scaleRange: null });
      expect(shadow.querySelector(".tick-label.zero").hidden).toBe(false);
      expect(mapAll(shadow, ".tick-label", textOf)[0]).toBe("-20.0");
    });

    it("writes the value of every tick for the mode all and shows the zero mark on the tick at 0", () => {
      const { config, refs, shadow } = setup({ ...barEntity, scale: { labels: "all", ticks: 4 } });
      updateView(refs, config, { ...view, scaleLabels: { min: "-50", max: "50" }, scaleRange: { min: -50, max: 50, decimals: 0 } });
      expect(mapAll(shadow, ".tick-label", textOf)).toEqual(["-50", "-25", "0", "25", "50"]);
      expect(mapAll(shadow, ".tick-label", (el) => el.classList.contains("zero"))).toEqual([false, false, true, false, false]);
      updateView(refs, config, { ...view, scaleLabels: { min: "0", max: "100" }, scaleRange: { min: 0, max: 100, decimals: 0 } });
      expect(mapAll(shadow, ".tick-label", textOf)).toEqual(["0", "25", "50", "75", "100"]);
      expect(labelEls(shadow).some((el) => el.classList.contains("zero"))).toBe(false);
    });

    it("empties the tick labels of a range that is not valid", () => {
      const { config, refs, shadow } = setup({ ...barEntity, scale: { labels: "all", ticks: 2 } });
      updateView(refs, config, { ...view, scaleLabels: { min: "", max: "" }, scaleRange: { min: 5, max: 5, decimals: 0 } });
      expect(mapAll(shadow, ".tick-label", textOf)).toEqual(["", "", ""]);
    });
  });
});

describe("double: labels (label_text)", () => {
  const dbl = (double, extra = {}) => setup({ entity: "sensor.cost", mode: "value", double, ...extra });
  const plain = { start: { entity: "sensor.cost" }, end: { entity: "sensor.energy" } };
  const labelled = (own = {}, block = {}) => ({
    start: { entity: "sensor.cost", label_text: own.start ?? {} },
    end: { entity: "sensor.energy", label_text: own.end ?? {} },
    ...block,
  });
  /** A view of a double card: both sides read, the bars at 40 % and 60 % of their halves. */
  const viewOf = (labels, horizontal = true, textColors = [null, null]) => ({
    pos: 0, fillPos: 0, text: "", positionText: "", ariaText: "",
    double: {
      sides: ["start", "end"].map((key, i) => ({ key, label: String(i + 1), name: "", text: "", color: null, textColor: textColors[i], labelText: labels[i] })),
      geometry: doubleGeometry(0.5, 0.4, 0.6, horizontal, false),
    },
  });

  it("builds no label and no reference without label_text", () => {
    const { shadow, refs } = dbl(plain);
    expect(shadow.querySelectorAll(".d-lbl")).toHaveLength(0);
    expect(refs.double.labels).toEqual({ start: null, end: null });
    expect(refs.double.texts.start.classList.contains("d-lbl")).toBe(false);
  });

  it("builds a label for each side that has one, next to the value text and not as its reference", () => {
    const { shadow, refs } = dbl({ start: { entity: "sensor.cost", label_text: {} }, end: { entity: "sensor.energy" } });
    expect(shadow.querySelectorAll(".d-lbl")).toHaveLength(1);
    expect(refs.double.labels.end).toBeNull();
    const label = refs.double.labels.start;
    expect(label.className).toBe("d-text d-lbl lb-start d-s");
    expect(refs.double.texts.start).not.toBe(label);
    expect(refs.double.texts.start.classList.contains("d-in")).toBe(true);
    expect(refs.double.texts.start.hidden).toBe(true);
  });

  it("marks the stage with the sides of the bar the labels stand on", () => {
    const stage = (double) => dbl(double).shadow.querySelector(".stage").className.split(" ");
    expect(stage(plain)).not.toContain("dl-start");
    expect(stage(labelled())).toEqual(expect.arrayContaining(["dl-start"]));
    expect(stage(labelled())).not.toContain("dl-end");
    expect(stage(labelled({ end: { side: "end" } }))).toEqual(expect.arrayContaining(["dl-start", "dl-end"]));
  });

  it("writes text, half of the bar, edge and place of each label on update", () => {
    const { config, refs } = dbl(labelled());
    updateView(refs, config, viewOf(["Cost", "Energy"]));
    const [start, end] = [refs.double.labels.start, refs.double.labels.end];
    expect([start.textContent, end.textContent]).toEqual(["Cost", "Energy"]);
    expect([start.hidden, end.hidden]).toEqual([false, false]);
    expect([start.dataset.at, end.dataset.at]).toEqual(["lo", "hi"]);
    expect([start.style.getPropertyValue("--slabton-d-from"), start.style.getPropertyValue("--slabton-d-to")]).toEqual(["0", "0.5"]);
    expect([end.style.getPropertyValue("--slabton-d-from"), end.style.getPropertyValue("--slabton-d-to")]).toEqual(["0.5", "1"]);
    // A label beside the bar is centered along the half and across the bar by default.
    expect([start.dataset.ax, start.dataset.cx]).toEqual(["center", "center"]);
  });

  it("hides a label without text and clears its text color", () => {
    const { config, refs } = dbl(labelled());
    updateView(refs, config, viewOf(["Cost", "Energy"], true, ["red", null]));
    expect(refs.double.labels.start.style.getPropertyValue("--slabton-d-tc")).toBe("red");
    expect(refs.double.labels.end.style.getPropertyValue("--slabton-d-tc")).toBe("");
    updateView(refs, config, viewOf(["", "Energy"]));
    expect(refs.double.labels.start.hidden).toBe(true);
    expect(refs.double.labels.start.style.getPropertyValue("--slabton-d-tc")).toBe("");
  });

  it("takes the own align of a side before the block's, along a horizontal bar", () => {
    const { config, refs } = dbl(labelled({ start: { align: "start" } }, { label_text: { align: "end" } }));
    updateView(refs, config, viewOf(["Cost", "Energy"]));
    expect(refs.double.labels.start.dataset.ax).toBe("start");
    expect(refs.double.labels.end.dataset.ax).toBe("end");
    expect(refs.double.labels.end.dataset.cx).toBe("center");
  });

  it("lets align run along a vertical bar too", () => {
    const { config, refs } = dbl(labelled({}, { label_text: { align: "end" } }), { orientation: "vertical" });
    updateView(refs, config, viewOf(["Cost", "Energy"], false));
    expect(refs.double.labels.start.dataset.ax).toBe("end");
    expect(refs.double.labels.start.dataset.cx).toBe("center");
  });
});

describe("bar.gradient (fill, segments and the sides of double)", () => {
  const stops = [{ value: 0, color: "green" }, { value: 100, color: "red" }];
  const card = (extra = {}) => setup({ entity: "sensor.x", mode: "value", min: 0, max: 100, ...extra, bar: { gradient: stops, ...extra.bar } });
  const varOf = (el, name) => el.style.getPropertyValue(name);

  it("marks the root with grad only with a gradient", () => {
    expect(rootClasses(normalizeConfig({ entity: "sensor.x", mode: "value" })).split(" ")).not.toContain("grad");
    expect(card().shadow.querySelector(".root").classList.contains("grad")).toBe(true);
  });

  it("lays the gradient over the whole scale: the value only moves the clip, never the colors", () => {
    const { config, refs } = card();
    updateView(refs, config, valueMode.view(config, makeState("sensor.x", "30")));
    expect(varOf(refs.root, "--slabton-grad")).toBe("linear-gradient(to right, green 0%, red 100%)");
    expect(varOf(refs.root, "--slabton-p")).toBe("0.3");
    updateView(refs, config, valueMode.view(config, makeState("sensor.x", "100")));
    expect(varOf(refs.root, "--slabton-grad")).toBe("linear-gradient(to right, green 0%, red 100%)");
    expect(varOf(refs.root, "--slabton-p")).toBe("1");
  });

  it("runs in the direction the values rise: vertical from the bottom, rtl from the right", () => {
    const vertical = card({ orientation: "vertical" });
    updateView(vertical.refs, vertical.config, valueMode.view(vertical.config, makeState("sensor.x", "30")));
    expect(varOf(vertical.refs.root, "--slabton-grad")).toBe("linear-gradient(to top, green 0%, red 100%)");
    const rtl = card({ direction: "rtl" });
    updateView(rtl.refs, rtl.config, valueMode.view(rtl.config, makeState("sensor.x", "30")));
    expect(varOf(rtl.refs.root, "--slabton-grad")).toBe("linear-gradient(to left, green 0%, red 100%)");
  });

  it("places the points on the range of the bar entity when the view brings one, else on min / max", () => {
    const { config, refs } = card();
    const view = valueMode.view(config, makeState("sensor.x", "30"));
    updateView(refs, config, { ...view, scaleRange: { min: 0, max: 200, decimals: 0 } });
    expect(varOf(refs.root, "--slabton-grad")).toBe("linear-gradient(to right, green 0%, red 50%)");
    updateView(refs, config, view);
    expect(varOf(refs.root, "--slabton-grad")).toBe("linear-gradient(to right, green 0%, red 100%)");
  });

  it("writes nothing without a gradient", () => {
    const { config, refs } = setup({ entity: "sensor.x", mode: "value", min: 0, max: 100, bar: { segments: 4 } });
    updateView(refs, config, valueMode.view(config, makeState("sensor.x", "30")));
    expect(varOf(refs.root, "--slabton-grad")).toBe("");
    expect(varOf(refs.segs, "--slabton-seg-grad")).toBe("");
  });

  it("gives the segment layer one color per segment", () => {
    const { config, refs } = card({ bar: { segments: 4 } });
    updateView(refs, config, valueMode.view(config, makeState("sensor.x", "30")));
    const css = varOf(refs.segs, "--slabton-seg-grad");
    expect(css.startsWith("linear-gradient(to right, color-mix(in srgb, green 87.5%, red) 0, ")).toBe(true);
    expect(css.endsWith("color-mix(in srgb, green 12.5%, red) 100%)")).toBe(true);
    expect(css.match(/color-mix/g)).toHaveLength(8);
  });

  describe("double", () => {
    const double = { start: { entity: "sensor.cost", gradient: stops }, end: { entity: "sensor.energy" } };
    const viewOf = (horizontal = true) => ({
      pos: 0, fillPos: 0, text: "", positionText: "", ariaText: "",
      double: {
        sides: ["start", "end"].map((key) => ({ key, label: "", name: "", text: "", color: null, textColor: null })),
        geometry: doubleGeometry(0.5, 0.4, 0.6, horizontal, false),
      },
    });

    it("marks only the side with a gradient", () => {
      const { refs } = setup({ entity: "sensor.cost", mode: "value", double });
      expect(refs.double.fills.start.classList.contains("d-grad")).toBe(true);
      expect(refs.double.fills.end.classList.contains("d-grad")).toBe(false);
    });

    it("lays the gradient over the half of its side, from the zero point to its outer end", () => {
      const { config, refs } = setup({ entity: "sensor.cost", mode: "value", double });
      updateView(refs, config, viewOf());
      expect(varOf(refs.double.fills.start, "--slabton-d-grad")).toBe("linear-gradient(to left, green 50%, red 100%)");
      expect(varOf(refs.double.fills.end, "--slabton-d-grad")).toBe("");
    });

    it("runs along a vertical bar", () => {
      const { config, refs } = setup({ entity: "sensor.cost", mode: "value", orientation: "vertical", double });
      updateView(refs, config, viewOf(false));
      expect(varOf(refs.double.fills.start, "--slabton-d-grad")).toBe("linear-gradient(to bottom, green 50%, red 100%)");
    });
  });
});

describe("thinning the labels of the mode all", () => {
  const scaleAll = { entity: "sensor.x", mode: "value", min: -100, max: 100, scale: { ticks: 10, labels: "all" } };
  const WIDTH = 200;
  const LABEL = 30;

  /** jsdom has no layout: the bar is `WIDTH` px long, a label `LABEL` px wide, standing at its tick (`--slabton-tick-e`). */
  function withLayout(refs) {
    Object.defineProperty(refs.bar, "offsetWidth", { configurable: true, value: WIDTH });
    for (const el of refs.root.querySelectorAll(".tick-label")) {
      el.getBoundingClientRect = () => {
        const left = Number(edgeOf(el)) * WIDTH - LABEL / 2;
        return { left, right: left + LABEL, top: 0, bottom: 10 };
      };
    }
  }
  const shown = (shadow) => mapAll(shadow, ".tick-label:not(.thin)", textOf);

  it("marks every label but the ends and the zero tick as optional", () => {
    const { refs, shadow } = setup(scaleAll);
    expect(refs.optionalLabels).toHaveLength(8);
    expect(shadow.querySelectorAll(".tick-label")).toHaveLength(11);
  });

  it("keeps all labels without layout (card not shown, no browser)", () => {
    const { refs, config, shadow } = setup(scaleAll);
    thinLabels(refs, config);
    expect(shadow.querySelectorAll(".tick-label.thin")).toHaveLength(0);
  });

  it("hides every optional label when the fixed ones already touch", () => {
    const { refs, config, shadow } = setup(scaleAll);
    withLayout(refs);
    for (const el of refs.root.querySelectorAll(".tick-label")) {
      if (!("opt" in el.dataset)) el.getBoundingClientRect = () => ({ left: 0, right: 40, top: 0, bottom: 10 });
    }
    thinLabels(refs, config);
    expect(shadow.querySelectorAll(".tick-label[data-opt]:not(.thin)")).toHaveLength(0);
  });

  it("hides labels that would touch, keeps the ends and the zero tick and spaces the rest evenly", () => {
    const { refs, config, shadow } = setup(scaleAll);
    withLayout(refs);
    thinLabels(refs, config);
    const visible = shown(shadow);
    expect(visible[0]).toBe("-100.0");
    expect(visible.at(-1)).toBe("100.0");
    expect(visible).toContain("0");
    expect(visible.length).toBeLessThan(11);
    expect(visible.length).toBeGreaterThan(3);
  });

  it("shows every label when there is room", () => {
    const { refs, config, shadow } = setup(scaleAll);
    withLayout(refs);
    for (const el of refs.root.querySelectorAll(".tick-label")) {
      el.getBoundingClientRect = () => {
        const left = Number(edgeOf(el)) * 2000;
        return { left, right: left + LABEL, top: 0, bottom: 10 };
      };
    }
    Object.defineProperty(refs.bar, "offsetWidth", { configurable: true, value: 2000 });
    thinLabels(refs, config);
    expect(shadow.querySelectorAll(".tick-label.thin")).toHaveLength(0);
  });

  it("measures again when the bar length changes and brings the hidden labels back", () => {
    const { refs, config, shadow } = setup(scaleAll);
    withLayout(refs);
    thinLabels(refs, config);
    expect(shadow.querySelectorAll(".tick-label.thin").length).toBeGreaterThan(0);
    for (const el of refs.root.querySelectorAll(".tick-label")) {
      el.getBoundingClientRect = () => {
        const left = Number(edgeOf(el)) * 2000;
        return { left, right: left + LABEL, top: 0, bottom: 10 };
      };
    }
    Object.defineProperty(refs.bar, "offsetWidth", { configurable: true, value: 2000 });
    thinLabels(refs, config);
    expect(shadow.querySelectorAll(".tick-label.thin")).toHaveLength(0);
  });

  it("leaves the other label modes alone", () => {
    const { refs, config } = setup({ ...scaleAll, scale: { ticks: 10, labels: "ends_zero" } });
    expect(refs.optionalLabels).toHaveLength(0);
    expect(() => thinLabels(refs, config)).not.toThrow();
  });
});
