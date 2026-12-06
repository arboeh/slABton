import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../src/ui/slabton-card.js";
import { normalizeConfig } from "../../src/core/config.js";
import { SlabtonCardEditor, buildSchema, validationHints } from "../../src/ui/editor.js";
import { buildCss, buildVars, handleOverhang, labelRoomAlong } from "../../src/ui/styles.js";
import { createHass, makeState, mockRect, pointer, withState } from "../helpers/mock-hass.js";

if (!customElements.get("slabton-card-editor")) customElements.define("slabton-card-editor", SlabtonCardEditor);

const SELECT = "input_select.mode";
const OPTIONS = ["off", "auto", "on", "idle"];
const selectState = (state = "auto", options = OPTIONS) => makeState(SELECT, state, { options });
const SCRIPT = { action: "perform-action", perform_action: "script.turn_on", target: { entity_id: "script.go" } };

const base = { entity: SELECT, mode: "state" };
const withSx = (extra = {}, sx = true) => normalizeConfig({ ...base, stickshift: sx, ...extra });

describe("stickshift config", () => {
  let warnSpy;
  beforeEach(() => {
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("is off without the option, with false and with enabled: false", () => {
    expect(normalizeConfig(base).stickshift).toBeNull();
    expect(withSx({}, false).stickshift).toBeNull();
    expect(withSx({}, { enabled: false }).stickshift).toBeNull();
  });

  it("true gives the defaults (point 80 % of the handle, thin visible gate)", () => {
    expect(withSx().stickshift).toEqual({
      shape: "round",
      point_size: 32,
      point_opacity: 0.55,
      active_color: null,
      gate: { visible: true, size: 4, color: null },
    });
    expect(withSx({ handle_size: 50 }).stickshift.point_size).toBe(40);
  });

  it("accepts a map with options and turns on by its presence", () => {
    const sx = withSx({}, {
      shape: "square", point_size: 20, point_opacity: 0.5, active_color: "red",
      gate: { size: 6, color: "gray" },
    }).stickshift;
    expect(sx).toEqual({
      shape: "square", point_size: 20, point_opacity: 0.5, active_color: "red",
      gate: { visible: true, size: 6, color: "gray" },
    });
  });

  it("limits the point size to the handle and the opacity to 0..1", () => {
    const sx = withSx({ handle_size: 40 }, { point_size: 90, point_opacity: 7 }).stickshift;
    expect(sx.point_size).toBe(40);
    expect(sx.point_opacity).toBe(1);
    expect(withSx({}, { point_size: 1 }).stickshift.point_size).toBe(8);
  });

  it("rejects an unknown shape and a non-map value", () => {
    expect(() => withSx({}, { shape: "star" })).toThrow(/shape/);
    expect(() => withSx({}, "yes")).toThrow(/stickshift/);
  });

  it("supports gate false", () => {
    expect(withSx({}, { gate: false }).stickshift.gate.visible).toBe(false);
    expect(withSx({}, { gate: { visible: false } }).stickshift.gate.visible).toBe(false);
    expect(withSx({}, { pill: true }).stickshift.pill).toBeUndefined();
  });

  it("ignores unsafe colors with a warning", () => {
    const sx = withSx({}, { active_color: "red; x", gate: { color: "url(http://x)" } }).stickshift;
    expect(sx.active_color).toBeNull();
    expect(sx.gate.color).toBeNull();
    expect(warnSpy).toHaveBeenCalled();
  });

  it("is ignored with a warning outside the state mode", () => {
    const config = normalizeConfig({ entity: "sensor.a", mode: "value", stickshift: true });
    expect(config.stickshift).toBeNull();
    expect(warnSpy.mock.calls.flat().join(" ")).toMatch(/stickshift/);
  });

  it("is ignored with a warning when the bar measures an own attribute", () => {
    const config = withSx({ bar: { attribute: "temperature" } });
    expect(config.stickshift).toBeNull();
    expect(warnSpy.mock.calls.flat().join(" ")).toMatch(/stickshift/);
  });

  it("is ignored with a warning for a single configured state", () => {
    const config = withSx({ states: ["off"] });
    expect(config.stickshift).toBeNull();
    expect(warnSpy.mock.calls.flat().join(" ")).toMatch(/at least two/);
  });

  it("warns when the points do not fit the configured length", () => {
    withSx({ length: 100, states: ["a", "b", "c", "d"] });
    expect(warnSpy.mock.calls.flat().join(" ")).toMatch(/do not fit/);
    warnSpy.mockClear();
    withSx({ length: 300, states: ["a", "b", "c", "d"] });
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it("forces a flexible handle with a warning", () => {
    const config = withSx({ handle_position: "fixed" });
    expect(config.handle_position).toBe("flex");
    expect(warnSpy.mock.calls.flat().join(" ")).toMatch(/handle_position/);
    expect(withSx().handle_position).toBe("flex");
  });

  it("keeps the actions of a state, with an own entity, when stickshift is on", () => {
    const config = withSx({
      states: [
        { value: "off" },
        { value: "on", tap_action: SCRIPT, double_tap_action: { action: "more-info", entity: "light.a" }, hold_action: { action: "toggle", entity: "light.b" } },
      ],
    });
    expect(config.states[0].tap_action).toBeUndefined();
    expect(config.states[1].tap_action.perform_action).toBe("script.turn_on");
    expect(config.states[1].double_tap_action).toEqual({ action: "more-info", entity: "light.a" });
    expect(config.states[1].hold_action).toEqual({ action: "toggle", entity: "light.b" });
  });

  it("does not add action keys to states without stickshift", () => {
    const config = normalizeConfig({ ...base, states: [{ value: "on", tap_action: SCRIPT }] });
    expect(Object.keys(config.states[0]).sort()).toEqual(["color", "icon", "label", "text", "value"]);
  });

  it("rejects a malformed point action", () => {
    expect(() => withSx({ states: [{ value: "a", tap_action: { foo: 1 } }, "b"] })).toThrow(/tap_action/);
  });
});

describe("stickshift styles", () => {
  it("sets the point and gate variables", () => {
    const vars = buildVars(withSx({}, {
      point_size: 24, point_opacity: 0.5, gate: { size: 6, color: "gray" },
    }));
    expect(vars["--slabton-sx-d"]).toBe("24px");
    expect(vars["--slabton-sx-opacity"]).toBe("0.5");
    expect(vars["--slabton-sx-gate-size"]).toBe("6px");
    expect(vars["--slabton-sx-gate-color"]).toBe("gray");
  });

  it("sets no stickshift variable without stickshift and no color variables when unset", () => {
    expect(Object.keys(buildVars(normalizeConfig(base))).some((key) => key.includes("-sx-"))).toBe(false);
    const vars = buildVars(withSx());
    expect(vars["--slabton-sx-gate-color"]).toBeUndefined();
  });

  it("lets a styles: override win", () => {
    const vars = buildVars(withSx({ styles: { "--slabton-sx-d": "10px" } }));
    expect(vars["--slabton-sx-d"]).toBe("10px");
  });

  it("has rules for points and gate on the handle-centre track", () => {
    const css = buildCss();
    for (const part of [".sx-pt", ".sx-seg", ".sx-on .bar", ".sx-on .fill-clip", ".sx-pt:focus-visible", "prefers-reduced-motion"]) {
      expect(css).toContain(part);
    }
  });

  it("draws inactive points as a tonal surface with an outline-variant frame, icon and text pulled toward the text color", () => {
    const css = buildCss();
    // point_opacity scales the strength of the tone (text color over the card color), it no longer dims the frame.
    expect(css).toContain("--slabton-sx-o: var(--slabton-sx-opacity, 0.55);");
    expect(css).not.toMatch(/\.sx-pt \{[^}]*[^-]opacity: var\(--slabton-sx-opacity/);
    expect(css).toMatch(/\.sx-pt \{[^}]*border: 1px solid color-mix\(in srgb, [^;]* 18%, transparent\)/);
    expect(css).toMatch(/\.sx-pt \{[^}]*background: color-mix\(in srgb, [^;]* calc\(var\(--slabton-sx-o\) \* 14%\), var\(--card-background-color, #fff\)\)/);
    expect(css).toMatch(/\.sx-pt ha-icon, \.sx-pt \.sx-text \{ color: color-mix\(in srgb, var\(--slabton-sx-c, [^;]*\) 60%, [^;]*\); \}/);
    expect(css).not.toContain("calc(var(--slabton-sx-o) + 0.45)");
  });

  it("makes the gate clearly visible (50 % of the text color)", () => {
    expect(buildCss()).toMatch(/\.sx-seg \{[^}]*color-mix\(in srgb, [^;]* 50%, transparent\)/);
  });

  it("uses state layers: 8 % on hover, 10 % on focus and press, in the content color", () => {
    const css = buildCss();
    expect(css).toMatch(/\.sx-pt::before, \.handle::before, \.sw::before \{[^}]*content: ""[^}]*background: currentColor[^}]*opacity: 0[^}]*pointer-events: none/);
    expect(css).toMatch(/@media \(hover: hover\) \{\s*\.sx-pt:hover::before, \.handle:hover::before, \.sw:hover::before \{ opacity: 0\.08; \}\s*\}/);
    expect(css).toMatch(/\.sx-pt:focus-visible::before, \.sx-pt:active::before, \.handle:focus-visible::before, \.handle:active::before, \.sw:focus-visible::before, \.sw:active::before \{ opacity: 0\.1; \}/);
    // The hover no longer changes the frame, the focus keeps its visible ring.
    expect(css).not.toMatch(/\.sx-pt:hover \{ --slabton-sx-o/);
    expect(css).toMatch(/\.sx-pt:focus-visible \{[^}]*outline: 2px solid var\(--primary-color, #03a9f4\)/);
  });

  it("cuts the gate along the outline of round and oval points and straight at square points", () => {
    const css = buildCss();
    // Round and oval: the segment runs centre to centre and a mask (two ellipses, intersected) follows each point's outline.
    expect(css).toMatch(/\.o-h \.sxs-round \.sx-seg, \.o-h \.sxs-oval \.sx-seg \{[^}]*radial-gradient\(ellipse[^}]*mask-composite: intersect/);
    expect(css).toMatch(/\.o-v \.sxs-round \.sx-seg, \.o-v \.sxs-oval \.sx-seg \{[^}]*radial-gradient\(ellipse[^}]*mask-composite: intersect/);
    // Square: no mask, the segment stops at the point's edge with a straight cut (no rounded ends).
    expect(css).toMatch(/\.o-h \.sxs-square \.sx-seg \{ left: calc\([^;]*var\(--slabton-sx-pl\) \/ 2\)/);
    expect(css).not.toMatch(/\.sx-seg \{[^}]*border-radius/);
  });

  it("fills the handle of every mode with the state color and takes the icon color from the fill", () => {
    const css = buildCss();
    // handle_color wins, then the state color (set by render.js), then the primary color.
    expect(css).toMatch(/\n {4}\.handle \{\s*--slabton-handle-surface: var\(--slabton-handle-color, var\(--slabton-handle-fill, var\(--primary-color, #03a9f4\)\)\);[^}]*background: var\(--slabton-handle-surface\);[^}]*color: var\(--slabton-button-color, var\(--slabton-handle-ink, var\(--text-primary-color, #fff\)\)\);/);
    // The old stickshift names and the ring (frame) are gone.
    expect(css).not.toContain("--slabton-sx-fill");
    expect(css).not.toContain("--slabton-sx-surface");
    expect(css).not.toContain("--slabton-sx-ring");
    expect(css).not.toMatch(/\.handle \{[^}]*border: 2px/);
  });

  it("picks a light or dark icon from the lightness of the fill, only where relative colors exist", () => {
    const css = buildCss();
    // Switch at OKLCH lightness 0.65 (about HCT tone 60): light (white) below, a dark tint of the fill's hue above.
    expect(css).toMatch(/@supports \(color: oklch\(from red l c h\)\) \{\s*\.handle \{ color: var\(--slabton-button-color, var\(--slabton-handle-ink, oklch\(from var\(--slabton-handle-surface\) clamp\(0\.22, calc\(\(0\.65 - l\) \* 1000\), 1\) calc\(c \* clamp\(0, calc\(\(l - 0\.65\) \* 1000\), 0\.4\)\) h\)\)\); \}/);
  });

  it("leaves the unavailable handle on the card color, so the warning icon stays readable", () => {
    // The warning icon keeps its own color (orange); on the primary fill it would lose contrast.
    expect(buildCss()).toMatch(/\.root\.unavailable \.handle \{ --slabton-handle-surface: var\(--slabton-handle-color, var\(--card-background-color, #fff\)\); \}/);
  });

  it("does not use text_color for the filled handle: only button_color overrides the picked icon color", () => {
    const css = buildCss();
    const rule = css.match(/\n {4}\.handle \{\s*--slabton-handle-surface[^}]*\}/)[0];
    expect(rule).not.toContain("--slabton-text-color");
    expect(buildVars(withSx({ text_color: "red" }))["--slabton-text-color"]).toBe("red");
    expect(css).toContain("--slabton-button-color");
  });

  it("gives every handle the elevation level 1 shadow", () => {
    expect(buildCss()).toMatch(/\.handle \{[^}]*box-shadow: 0 1px 2px rgba\(0, 0, 0, 0\.3\), 0 1px 3px 1px rgba\(0, 0, 0, 0\.15\);/);
  });

  it("keeps a handle outside a stickshift apart from a fill of its color with a 2 px ring in the card color", () => {
    const css = buildCss();
    expect(css).toContain(".root:not(.sx-on) .handle { box-shadow: 0 0 0 2px var(--card-background-color, #fff), 0 1px 2px rgba(0, 0, 0, 0.3), 0 1px 3px 1px rgba(0, 0, 0, 0.15); }");
    // The stickshift has no fill next to its handle: no ring there.
    expect(css).not.toMatch(/\.root\.sx-on \.handle \{[^}]*0 0 0 2px/);
  });
});

describe("stickshift oval overhang", () => {
  it("keeps the track in by the excess of an oval point, and leaves round and square points alone", () => {
    const oval = withSx({ stickshift: { shape: "oval", point_size: 32 } });
    const round = withSx({ stickshift: { shape: "round", point_size: 32 } });
    // (1.6 - 1) * 32 / 2 = 9.6 px; a vertical track sets in by the same amount along the bar.
    expect(handleOverhang(oval)).toBeCloseTo(9.6, 5);
    expect(handleOverhang(withSx({ orientation: "vertical", stickshift: { shape: "oval", point_size: 32 } }))).toBeCloseTo(9.6, 5);
    expect(handleOverhang(withSx({ stickshift: { shape: "square", point_size: 32 } }))).toBe(handleOverhang(withSx({ stickshift: false }, false)));
    expect(handleOverhang(round)).toBe(handleOverhang(withSx({ stickshift: false }, false)));
  });
});

describe("stickshift card", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    document.body.innerHTML = "";
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function create(config = {}, state = selectState()) {
    const el = document.createElement("slabton-card");
    const hass = createHass({ [SELECT]: state });
    el.setConfig({ type: "custom:slabton-card", entity: SELECT, stickshift: true, ...config });
    el.hass = hass;
    document.body.appendChild(el);
    vi.advanceTimersByTime(0);
    return { el, hass };
  }
  const q = (el, selector) => el.shadowRoot.querySelector(selector);
  const points = (el) => [...el.shadowRoot.querySelectorAll(".sx-pt")];
  const tap = (target) => {
    pointer(target, "pointerdown");
    pointer(target, "pointerup");
  };
  const selected = (hass) => hass.callService.mock.calls.filter(([d, s]) => d === "input_select" && s === "select_option").map((c) => c[2].option);

  it("renders no stickshift layer without the option", () => {
    const { el } = create({ stickshift: undefined });
    expect(q(el, ".sx")).toBeNull();
    expect(points(el)).toHaveLength(0);
  });

  it("renders one button per state, evenly spread on the track", () => {
    const { el } = create();
    const buttons = points(el);
    expect(buttons).toHaveLength(4);
    expect(buttons.every((b) => b.tagName === "BUTTON" && b.getAttribute("type") === "button")).toBe(true);
    const e = buttons.map((b) => Number(b.style.getPropertyValue("--slabton-sx-e")));
    [0, 1 / 3, 2 / 3, 1].forEach((expected, i) => expect(e[i]).toBeCloseTo(expected, 3));
  });

  it("drops the bar in stickshift mode and keeps it without", () => {
    expect(q(create().el, ".root").classList.contains("sx-on")).toBe(true);
    expect(q(create({ stickshift: undefined }).el, ".root").classList.contains("sx-on")).toBe(false);
  });

  it("draws the gate as one segment between each two neighbouring points (n - 1), not behind the points", () => {
    const { el } = create();
    const segs = [...el.shadowRoot.querySelectorAll(".sx .sx-seg")];
    expect(segs).toHaveLength(3);
    segs.forEach((seg, i) => {
      expect(Number(seg.style.getPropertyValue("--slabton-sx-a"))).toBeCloseTo(i / 3, 3);
      expect(Number(seg.style.getPropertyValue("--slabton-sx-b"))).toBeCloseTo((i + 1) / 3, 3);
    });
  });

  it("mirrors the gate segments with direction rtl (a < b stays true)", () => {
    const { el } = create({ direction: "rtl" });
    const segs = [...el.shadowRoot.querySelectorAll(".sx-seg")];
    expect(segs).toHaveLength(3);
    segs.forEach((seg) => {
      expect(Number(seg.style.getPropertyValue("--slabton-sx-a"))).toBeLessThan(Number(seg.style.getPropertyValue("--slabton-sx-b")));
    });
  });

  it("omits the gate with gate.visible false", () => {
    expect(q(create({ stickshift: { gate: { visible: false } } }).el, ".sx-seg")).toBeNull();
  });

  it("mirrors the points for rtl and runs vertical upwards, like the handle", () => {
    const rtl = points(create({ direction: "rtl" }).el).map((b) => Number(b.style.getPropertyValue("--slabton-sx-e")));
    expect(rtl[0]).toBeCloseTo(1, 3);
    expect(rtl[3]).toBeCloseTo(0, 3);
    const vertical = points(create({ orientation: "vertical" }).el).map((b) => Number(b.style.getPropertyValue("--slabton-sx-e")));
    expect(vertical[0]).toBeCloseTo(1, 3);
    expect(vertical[3]).toBeCloseTo(0, 3);
  });

  it("puts the handle exactly on the active point", () => {
    const { el, hass } = create();
    const edge = () => Number(q(el, ".root").style.getPropertyValue("--slabton-e"));
    expect(edge()).toBeCloseTo(1 / 3, 3);
    el.hass = withState(hass, SELECT, "idle");
    expect(edge()).toBeCloseTo(1, 3);
  });

  it.each([2, 3, 4, 6])("spreads %i states evenly", (count) => {
    const options = Array.from({ length: count }, (_, i) => `s${i}`);
    const { el } = create({}, selectState("s0", options));
    const e = points(el).map((b) => Number(b.style.getPropertyValue("--slabton-sx-e")));
    expect(e).toHaveLength(count);
    e.forEach((value, i) => expect(value).toBeCloseTo(i / (count - 1), 3));
  });

  it("marks the active point and shows icon, text or value on the points", () => {
    const { el } = create({ states: [{ value: "off", icon: "mdi:power", color: "gray" }, { value: "auto", label: "Auto" }, { value: "on", text: "ON" }, "idle"] });
    const buttons = points(el);
    expect(buttons[1].getAttribute("aria-current")).toBe("true");
    expect(buttons[1].classList.contains("active")).toBe(true);
    expect(buttons[0].hasAttribute("aria-current")).toBe(false);
    expect(buttons[0].querySelector("ha-icon").getAttribute("icon")).toBe("mdi:power");
    expect(buttons[0].querySelector("ha-icon").style.getPropertyValue("--slabton-sx-c")).toBe("gray");
    expect(buttons[1].querySelector(".sx-text").style.getPropertyValue("--slabton-sx-c")).toBe("");
    expect(buttons[1].textContent.trim()).toBe("Auto");
    expect(buttons[2].textContent.trim()).toBe("ON");
    expect(buttons[3].textContent.trim()).toBe("idle");
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual(["off", "Auto", "on", "idle"]);
  });

  it("fills the handle with active_color, else with the state color; the icon color comes from the CSS", () => {
    const states = [{ value: "off", icon: "mdi:power" }, { value: "auto", icon: "mdi:auto-fix", color: "green" }, "on", "idle"];
    const own = create({ states, stickshift: { active_color: "red" } }).el;
    expect(q(own, ".handle").style.getPropertyValue("--slabton-handle-fill")).toBe("red");
    expect(q(own, ".h-icon").style.color).toBe("");
    const fallback = create({ states }).el;
    expect(q(fallback, ".handle").style.getPropertyValue("--slabton-handle-fill")).toBe("green");
    expect(q(fallback, ".h-icon").style.color).toBe("");
  });

  it("keeps the old look with handle_color: the fill stays the handle color, the icon gets the state color", () => {
    const states = [{ value: "off", icon: "mdi:power" }, { value: "auto", icon: "mdi:auto-fix", color: "green" }, "on", "idle"];
    const el = create({ states, handle_color: "white" }).el;
    expect(q(el, ".handle").style.getPropertyValue("--slabton-handle-fill")).toBe("");
    expect(q(el, ".h-icon").style.color).toBe("green");
  });

  it("sets no fill variable without a color; a card without stickshift fills its handle the same way", () => {
    const fill = (el) => q(el, ".handle").style.getPropertyValue("--slabton-handle-fill");
    const states = [{ value: "off", icon: "mdi:power" }, { value: "auto", icon: "mdi:auto-fix", color: "green" }, "on", "idle"];
    // Active point without a color: no variable (the CSS fills with the primary color).
    expect(fill(create({ states }, selectState("off")).el)).toBe("");
    // Not a stickshift card: the handle is filled with the state color as well, the icon color comes from the CSS.
    const plain = create({ stickshift: undefined, mode: "state", states }).el;
    expect(fill(plain)).toBe("green");
    expect(q(plain, ".h-icon").style.color).toBe("");
    // handle_color keeps the old look without a stickshift too: the fill stays the handle color, the icon keeps the theme color (no icon color without a stickshift).
    const own = create({ stickshift: undefined, mode: "state", states, handle_color: "white" }).el;
    expect(fill(own)).toBe("");
    expect(q(own, ".h-icon").style.color).toBe("");
  });

  it("rebuilds the points when the entity's options change", () => {
    const { el, hass } = create();
    expect(points(el)).toHaveLength(4);
    el.hass = withState(hass, SELECT, "auto", { options: ["a", "auto", "b"] });
    expect(points(el)).toHaveLength(3);
  });

  it("jumps straight to the tapped point (0 to 3) without further actions", () => {
    const { el, hass } = create({}, selectState("off"));
    tap(points(el)[3]);
    expect(selected(hass)).toEqual(["idle"]);
    expect(hass.callService).toHaveBeenCalledTimes(1);
  });

  it("changes the state first and then runs the tap action of the tapped point", () => {
    const { el, hass } = create({ states: ["off", "auto", { value: "on", tap_action: SCRIPT }, "idle"] });
    tap(points(el)[2]);
    const order = hass.callService.mock.calls.map(([domain]) => domain);
    expect(order).toEqual(["input_select", "script"]);
    expect(hass.callService.mock.calls[1][3]).toEqual({ entity_id: "script.go" });
  });

  it("runs only the own action when the active handle is tapped, no state change", () => {
    const { el, hass } = create({ states: ["off", { value: "auto", tap_action: SCRIPT }, "on", "idle"] });
    tap(q(el, ".handle"));
    expect(selected(hass)).toEqual([]);
    expect(hass.callService).toHaveBeenCalledWith("script", "turn_on", {}, { entity_id: "script.go" });
  });

  it("keeps the default (cycle) for the handle when the active point has no tap action", () => {
    const { el, hass } = create();
    tap(q(el, ".handle"));
    expect(selected(hass)).toEqual(["on"]);
  });

  it("runs the action of the point the handle is dragged onto", () => {
    const { el, hass } = create({ states: ["off", "auto", { value: "on", tap_action: SCRIPT }, "idle"] });
    mockRect(q(el, ".rail"), { left: 0, top: 0, width: 300, height: 48 });
    const handle = q(el, ".handle");
    pointer(handle, "pointerdown", { clientX: 20 });
    pointer(handle, "pointermove", { clientX: 200 });
    pointer(handle, "pointerup", { clientX: 200 });
    expect(selected(hass)).toEqual(["on"]);
    expect(hass.callService).toHaveBeenCalledWith("script", "turn_on", {}, { entity_id: "script.go" });
  });

  it("ignores the double tap and hold actions of an inactive point (they only run on the active point)", () => {
    const double = { action: "perform-action", perform_action: "script.double" };
    const hold = { action: "perform-action", perform_action: "script.hold" };
    const { el, hass } = create({ states: ["off", "auto", { value: "on", double_tap_action: double, hold_action: hold }, "idle"] });
    const target = points(el)[2];
    pointer(target, "pointerdown");
    vi.advanceTimersByTime(600);
    pointer(target, "pointerup");
    // A long press without a hold action is a tap: the state changes, no hold action runs.
    expect(hass.callService).not.toHaveBeenCalledWith("script", "hold", {}, undefined);
    expect(selected(hass)).toEqual(["on"]);
    hass.callService.mockClear();
    const other = points(el)[3];
    tap(other);
    vi.advanceTimersByTime(400);
    expect(hass.callService).not.toHaveBeenCalledWith("script", "double", {}, undefined);
  });

  it("runs hold and double tap of the active point from the handle, not those of an inactive point", () => {
    const hold = (n) => ({ action: "perform-action", perform_action: `script.hold_${n}` });
    const double = { action: "perform-action", perform_action: "script.double_off" };
    const { el, hass } = create({
      states: [{ value: "off", hold_action: hold("off"), double_tap_action: double }, { value: "auto", hold_action: hold("auto") }, "on", "idle"],
    }, selectState("off"));
    const handle = q(el, ".handle");
    pointer(handle, "pointerdown");
    vi.advanceTimersByTime(600);
    pointer(handle, "pointerup");
    expect(hass.callService).toHaveBeenCalledWith("script", "hold_off", {}, undefined);
    hass.callService.mockClear();
    tap(handle);
    tap(handle);
    expect(hass.callService).toHaveBeenCalledWith("script", "double_off", {}, undefined);
    hass.callService.mockClear();
    const inactive = points(el)[1];
    pointer(inactive, "pointerdown");
    vi.advanceTimersByTime(600);
    pointer(inactive, "pointerup");
    expect(hass.callService).not.toHaveBeenCalledWith("script", "hold_auto", {}, undefined);
  });

  it("shows the state of a point's own entity on the point and, while active, on the handle (like handle_zones)", () => {
    const FLAG = "input_boolean.flag";
    const states = [
      { value: "off", icon: "mdi:power", entity: FLAG, states: [{ value: "on", icon: "mdi:flash", color: "orange" }, { value: "off", icon: "mdi:flash-off", color: "grey" }] },
      "auto", "on", "idle",
    ];
    const hass = createHass({ [SELECT]: selectState("auto"), [FLAG]: makeState(FLAG, "on") });
    const el = document.createElement("slabton-card");
    el.setConfig({ type: "custom:slabton-card", entity: SELECT, stickshift: true, states });
    el.hass = hass;
    document.body.appendChild(el);
    vi.advanceTimersByTime(0);
    const icon = () => points(el)[0].querySelector("ha-icon");
    expect(icon().getAttribute("icon")).toBe("mdi:flash");
    expect(icon().style.getPropertyValue("--slabton-sx-c")).toBe("orange");
    el.hass = createHass({ [SELECT]: selectState("auto"), [FLAG]: makeState(FLAG, "off") });
    vi.advanceTimersByTime(0);
    expect(icon().getAttribute("icon")).toBe("mdi:flash-off");
    // active: the handle shows it too
    el.hass = createHass({ [SELECT]: selectState("off"), [FLAG]: makeState(FLAG, "on") });
    vi.advanceTimersByTime(0);
    expect(q(el, ".handle .h-icon").getAttribute("icon")).toBe("mdi:flash");
    // the own entity changes while the point stays active: the handle follows
    el.hass = createHass({ [SELECT]: selectState("off"), [FLAG]: makeState(FLAG, "off") });
    vi.advanceTimersByTime(0);
    expect(q(el, ".handle .h-icon").getAttribute("icon")).toBe("mdi:flash-off");
    expect(icon().getAttribute("icon")).toBe("mdi:flash-off");
  });

  it("redraws when only the own entity of a point changes (the main entity object stays the same)", () => {
    const FLAG = "input_boolean.flag";
    const states = [
      { value: "off", entity: FLAG, states: [{ value: "on", icon: "mdi:flash", color: "orange" }, { value: "off", icon: "mdi:flash-off", color: "grey" }] },
      "auto", "on", "idle",
    ];
    const main = selectState("off");
    const el = document.createElement("slabton-card");
    el.setConfig({ type: "custom:slabton-card", entity: SELECT, stickshift: true, states });
    el.hass = createHass({ [SELECT]: main, [FLAG]: makeState(FLAG, "on") });
    document.body.appendChild(el);
    vi.advanceTimersByTime(0);
    const point = () => points(el)[0].querySelector("ha-icon").getAttribute("icon");
    const handle = () => q(el, ".handle .h-icon").getAttribute("icon");
    expect([point(), handle()]).toEqual(["mdi:flash", "mdi:flash"]);
    el.hass = createHass({ [SELECT]: main, [FLAG]: makeState(FLAG, "off") });
    vi.advanceTimersByTime(0);
    expect([point(), handle()]).toEqual(["mdi:flash-off", "mdi:flash-off"]);
  });

  it("does not loop forever when every point's tap_action is cycle", () => {
    const cycle = { action: "cycle" };
    const { el, hass } = create({ states: [{ value: "off", tap_action: cycle }, { value: "auto", tap_action: cycle }, { value: "on", tap_action: cycle }, { value: "idle", tap_action: cycle }] });
    expect(() => tap(points(el)[0])).not.toThrow();
    expect(selected(hass).length).toBeLessThan(6);
  });

  it("marks the points aria-disabled while the entity is blocked (unavailable)", () => {
    const { el } = create({}, makeState(SELECT, "unavailable", { options: OPTIONS }));
    const buttons = points(el);
    expect(buttons.length).toBeGreaterThan(0);
    expect(buttons.every((b) => b.getAttribute("aria-disabled") === "true")).toBe(true);
    expect(points(create().el).every((b) => !b.hasAttribute("aria-disabled"))).toBe(true);
  });

  it("keeps the point buttons (focus, running taps) when only the own entity of a point changes", () => {
    const FLAG = "input_boolean.flag";
    const states = [{ value: "off", entity: FLAG, states: [{ value: "on", icon: "mdi:flash" }, { value: "off", icon: "mdi:flash-off" }] }, "auto", "on", "idle"];
    const main = selectState("auto");
    const el = document.createElement("slabton-card");
    el.setConfig({ type: "custom:slabton-card", entity: SELECT, stickshift: true, states });
    el.hass = createHass({ [SELECT]: main, [FLAG]: makeState(FLAG, "on") });
    document.body.appendChild(el);
    vi.advanceTimersByTime(0);
    const before = points(el)[0];
    el.hass = createHass({ [SELECT]: main, [FLAG]: makeState(FLAG, "off") });
    vi.advanceTimersByTime(0);
    expect(points(el)[0]).toBe(before);
    expect(before.querySelector("ha-icon").getAttribute("icon")).toBe("mdi:flash-off");
  });

  it("does not color the handle with active_color while no point is active (unknown state)", () => {
    const { el } = create({ stickshift: { active_color: "red" } }, selectState("not-a-state"));
    expect(q(el, ".handle .h-icon").style.color).toBe("");
  });

  it("warns about unknown keys of stickshift.gate", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    withSx({}, { gate: { colour: "red" } });
    expect(warn.mock.calls.flat().join(" ")).toContain("stickshift.gate.colour");
  });

  it("keeps the own entity and display states of a point in the config", () => {
    const config = withSx({ states: [{ value: "a", entity: "input_boolean.x", states: [{ value: "on", icon: "mdi:flash" }] }, "b"] });
    expect(config.states[0].entity).toBe("input_boolean.x");
    expect(config.states[0].states).toEqual([expect.objectContaining({ value: "on", icon: "mdi:flash" })]);
  });

  it("selects with Enter on a focused point and steps with the arrow keys", () => {
    const { el, hass } = create();
    points(el)[0].dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(selected(hass)).toEqual(["off"]);
    hass.callService.mockClear();
    vi.advanceTimersByTime(400);
    points(el)[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    // The pending "off" (the entity has not answered yet) is the position the key steps from.
    expect(selected(hass)).toEqual(["auto"]);
  });

  it("does nothing on a point while the entity is unavailable", () => {
    const { el, hass } = create({}, makeState(SELECT, "unavailable", { options: OPTIONS }));
    tap(points(el)[2]);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("removes the point listeners on reconfiguration", () => {
    const { el, hass } = create();
    el.setConfig({ type: "custom:slabton-card", entity: SELECT, stickshift: true });
    expect(points(el)).toHaveLength(4);
    tap(points(el)[3]);
    expect(selected(hass)).toEqual(["idle"]);
  });
});

describe("stickshift media keys card", () => {
  const PLAYER = "media_player.tv";
  // PAUSE 1, PREVIOUS_TRACK 16, NEXT_TRACK 32, STOP 4096, PLAY 16384.
  const ALL_KEYS = 1 + 16 + 32 + 4096 + 16384;
  const playerState = (state = "playing", features = ALL_KEYS) => makeState(PLAYER, state, { supported_features: features });
  const REV = 0;
  const STOP = 1;
  const PAUSE = 2;
  const PLAY = 3;
  const FF = 4;

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    document.body.innerHTML = "";
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function create(state = playerState(), config = {}, extra = {}) {
    const el = document.createElement("slabton-card");
    const hass = createHass({ [PLAYER]: state }, extra);
    el.setConfig({ type: "custom:slabton-card", entity: PLAYER, mode: "state", stickshift: true, ...config });
    el.hass = hass;
    document.body.appendChild(el);
    vi.advanceTimersByTime(0);
    return { el, hass };
  }
  const q = (el, selector) => el.shadowRoot.querySelector(selector);
  const points = (el) => [...el.shadowRoot.querySelectorAll(".sx-pt")];
  const tap = (target) => {
    pointer(target, "pointerdown");
    pointer(target, "pointerup");
  };
  const services = (hass) => hass.callService.mock.calls.filter(([domain]) => domain === "media_player").map(([, service]) => service);
  const edge = (el) => Number(q(el, ".root").style.getPropertyValue("--slabton-e"));
  const key = (name) => new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true });

  it("draws one point per key with an icon and a translated name", () => {
    const { el } = create();
    expect(points(el)).toHaveLength(5);
    expect(points(el).map((b) => b.getAttribute("aria-label"))).toEqual(["Previous track", "Stop", "Pause", "Play", "Next track"]);
    expect(points(el).map((b) => b.querySelector("ha-icon").getAttribute("icon"))).toEqual([
      "mdi:skip-previous", "mdi:stop", "mdi:pause", "mdi:play", "mdi:skip-next",
    ]);
    const german = create(playerState(), {}, { language: "de" }).el;
    expect(points(german).map((b) => b.getAttribute("aria-label"))).toEqual(["Vorheriger Titel", "Stopp", "Pause", "Abspielen", "Nächster Titel"]);
  });

  it("marks the point of the player state and puts the handle on it, rev and ff never", () => {
    for (const [state, index] of [["playing", PLAY], ["buffering", PLAY], ["paused", PAUSE], ["idle", STOP], ["off", STOP], ["standby", STOP]]) {
      const { el } = create(playerState(state));
      const active = points(el).map((b) => b.getAttribute("aria-current") === "true");
      expect(active, state).toEqual([0, 1, 2, 3, 4].map((i) => i === index));
      expect(edge(el), state).toBeCloseTo(index / 4, 3);
      expect(points(el)[REV].classList.contains("active")).toBe(false);
      expect(points(el)[FF].classList.contains("active")).toBe(false);
    }
  });

  it("calls the service of a state key and moves the handle ahead of the answer", () => {
    const { el, hass } = create(playerState("playing"));
    tap(points(el)[PAUSE]);
    expect(services(hass)).toEqual(["media_pause"]);
    expect(hass.callService).toHaveBeenCalledWith("media_player", "media_pause", {}, { entity_id: PLAYER });
    expect(edge(el)).toBeCloseTo(PAUSE / 4, 3);
    expect(points(el)[PAUSE].classList.contains("active")).toBe(true);
  });

  it("counts every quick tap on ff: two taps within the duplicate window skip two tracks", () => {
    const { el, hass } = create(playerState("playing"));
    tap(points(el)[FF]);
    tap(points(el)[FF]);
    expect(services(hass)).toEqual(["media_next_track", "media_next_track"]);
  });

  it("jumps the track with rev and ff: no pending state, the handle stays on the real state", () => {
    const { el, hass } = create(playerState("playing"));
    tap(points(el)[REV]);
    expect(services(hass)).toEqual(["media_previous_track"]);
    tap(points(el)[FF]);
    expect(services(hass)).toEqual(["media_previous_track", "media_next_track"]);
    expect(edge(el)).toBeCloseTo(PLAY / 4, 3);
    for (const index of [REV, FF]) {
      expect(points(el)[index].classList.contains("active")).toBe(false);
      expect(points(el)[index].hasAttribute("aria-current")).toBe(false);
    }
    expect(points(el)[PLAY].classList.contains("active")).toBe(true);
  });

  it("keeps rev and ff in the tab order and takes only the covered state key out of it", () => {
    const { el } = create(playerState("playing"));
    expect(points(el).map((b) => b.tabIndex)).toEqual([0, 0, 0, -1, 0]);
  });

  it("does not call a service when the active key is tapped (the default tap is none)", () => {
    const { el, hass } = create(playerState("playing"));
    tap(points(el)[PLAY]);
    tap(q(el, ".handle"));
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("runs the tap action the user sets on the card for the active key", () => {
    const { el, hass } = create(playerState("playing"), { tap_action: { action: "more-info" } });
    const opened = vi.fn();
    el.addEventListener("hass-more-info", opened);
    tap(points(el)[PLAY]);
    expect(opened).toHaveBeenCalledTimes(1);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("draws only the keys the player supports and rebuilds them when the features change", () => {
    const { el, hass } = create(playerState("playing", 1 + 16384));
    expect(points(el).map((b) => b.getAttribute("aria-label"))).toEqual(["Pause", "Play"]);
    el.hass = withState(hass, PLAYER, "playing", { supported_features: ALL_KEYS });
    expect(points(el)).toHaveLength(5);
    el.hass = withState(hass, PLAYER, "playing", { supported_features: 16 + 32 + 4096 });
    expect(points(el).map((b) => b.getAttribute("aria-label"))).toEqual(["Previous track", "Stop", "Next track"]);
  });

  it("leaves one listener per point after a rebuild", () => {
    const { el, hass } = create(playerState("playing"));
    el.hass = withState(hass, PLAYER, "playing", { supported_features: ALL_KEYS - 4096 });
    expect(points(el)).toHaveLength(4);
    hass.callService.mockClear();
    tap(points(el)[0]);
    expect(services(hass)).toEqual(["media_previous_track"]);
  });

  it("draws no point for a player without media features and sends nothing", () => {
    const { el, hass } = create(playerState("playing", 0));
    expect(points(el)).toHaveLength(0);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("snaps a drag to the nearest state key when released between the keys", () => {
    const { el, hass } = create(playerState("playing"));
    mockRect(q(el, ".rail"), { left: 0, top: 0, width: 300, height: 48 });
    const handle = q(el, ".handle");
    pointer(handle, "pointerdown", { clientX: 225 });
    pointer(handle, "pointermove", { clientX: 80 });
    pointer(handle, "pointerup", { clientX: 80 });
    expect(services(hass)).toEqual(["media_stop"]);
  });

  it("runs rev on a drag released over it and lights the point up, the handle stays on the state", () => {
    const { el, hass } = create(playerState("playing"));
    mockRect(q(el, ".rail"), { left: 0, top: 0, width: 300, height: 48 });
    const handle = q(el, ".handle");
    pointer(handle, "pointerdown", { clientX: 225 });
    pointer(handle, "pointermove", { clientX: 4 });
    pointer(handle, "pointerup", { clientX: 4 });
    expect(services(hass)).toEqual(["media_previous_track"]);
    expect(points(el)[0].classList.contains("flash")).toBe(true);
    expect(points(el)[0].classList.contains("active")).toBe(false);
    vi.advanceTimersByTime(400);
    expect(points(el)[0].classList.contains("flash")).toBe(false);
  });

  it("lights an action point up after a tap", () => {
    const { el, hass } = create(playerState("playing"));
    tap(points(el)[4]);
    expect(services(hass)).toEqual(["media_next_track"]);
    expect(points(el)[4].classList.contains("flash")).toBe(true);
    expect(points(el)[3].classList.contains("flash")).toBe(false);
  });

  it("steps over the state keys with the arrow keys and skips rev and ff", () => {
    const { el, hass } = create(playerState("paused"));
    points(el)[STOP].dispatchEvent(key("ArrowRight"));
    expect(services(hass)).toEqual(["media_play"]);
    vi.advanceTimersByTime(400);
    points(el)[STOP].dispatchEvent(key("ArrowRight"));
    expect(services(hass)).toEqual(["media_play", "media_stop"]);
  });

  it("does nothing while the player is unavailable", () => {
    const { el, hass } = create(makeState(PLAYER, "unavailable", { supported_features: ALL_KEYS }));
    for (const button of points(el)) tap(button);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("rests the handle on the first state key for an unknown player state", () => {
    const { el } = create(playerState("unknown"));
    expect(edge(el)).toBeCloseTo(STOP / 4, 3);
    expect(points(el).some((b) => b.classList.contains("active"))).toBe(false);
  });
});

describe("stickshift editor", () => {
  const flat = (items) => items.flatMap((item) => (item.schema ? [item, ...flat(item.schema)] : [item]));
  const fieldNames = (config) => flat(buildSchema(config)).map((f) => f.name);

  it("offers the style choice in the state mode only", () => {
    const style = flat(buildSchema({ entity: SELECT })).find((f) => f.name === "style");
    expect(style.selector.select.options.map((o) => o.value)).toEqual(["standard", "stickshift"]);
    expect(fieldNames({ entity: "sensor.a" })).not.toContain("style");
    expect(fieldNames({ entity: "lock.a" })).not.toContain("style");
  });

  it("shows the stickshift section only while it is on", () => {
    expect(fieldNames({ entity: SELECT })).not.toContain("stickshift");
    const names = fieldNames({ entity: SELECT, stickshift: true });
    expect(names).toEqual(expect.arrayContaining(["stickshift", "shape", "point_size", "point_opacity", "active_color", "gate", "visible", "enabled"]));
  });

  it("labels every stickshift field with its own key", () => {
    const section = buildSchema({ entity: SELECT, stickshift: true }).find((f) => f.name === "stickshift");
    const leaves = flat(section.schema).filter((f) => !f.schema);
    expect(leaves.length).toBeGreaterThan(5);
    for (const field of leaves) expect(field.labelKey, field.name).toMatch(/^editor\.sx_/);
  });

  function editor(config) {
    const el = document.createElement("slabton-card-editor");
    el.setConfig(config);
    el._form = {};
    const events = [];
    el.addEventListener("config-changed", (e) => events.push(e.detail.config));
    const change = (value) => el._onChanged({ stopPropagation() {}, detail: { value } });
    return { el, events, change };
  }

  it("selecting stickshift stores the block, deselecting removes it", () => {
    const { events, change } = editor({ entity: SELECT });
    change({ entity: SELECT, style: "stickshift", stickshift: {} });
    expect(events.at(-1).stickshift).toBe(true);
    expect(events.at(-1).style).toBeUndefined();
    change({ entity: SELECT, style: "standard" });
    expect(events.at(-1).stickshift).toBeUndefined();
    expect("stickshift" in events.at(-1)).toBe(false);
  });

  it("stores options, drops cleared ones and keeps states with their point actions", () => {
    const states = [{ value: "off" }, { value: "on", tap_action: SCRIPT }];
    const { events, change } = editor({ entity: SELECT, states, stickshift: true });
    change({
      entity: SELECT, states, style: "stickshift",
      stickshift: { shape: "oval", point_size: undefined, gate: { visible: false, size: "" } },
    });
    const config = events.at(-1);
    expect(config.stickshift).toEqual({ shape: "oval", gate: { visible: false } });
    expect(config.states).toEqual(states);
  });

  it("does not drop a stickshift block while another field changes", () => {
    const config = { entity: SELECT, stickshift: { shape: "square", gate: { color: "red" } }, states: [{ value: "a", hold_action: SCRIPT }, "b"] };
    const { events, change } = editor(config);
    change({ entity: SELECT, name: "New", style: "stickshift", states: config.states, stickshift: { shape: "square", gate: { color: "red" } } });
    expect(events.at(-1)).toEqual({ ...config, name: "New" });
  });

  it("keeps a block that was switched off with enabled: false", () => {
    const { events, change } = editor({ entity: SELECT, stickshift: { enabled: false, shape: "square" } });
    change({ entity: SELECT, name: "x", style: "standard", stickshift: { enabled: false, shape: "square" } });
    expect(events.at(-1).stickshift).toEqual({ enabled: false, shape: "square" });
  });

  it("notes unusable stickshift colors", () => {
    const hints = validationHints({ entity: SELECT, stickshift: { active_color: "red;", gate: { color: "{x}" } } }, "en");
    expect(hints).toHaveLength(2);
    expect(hints.join(" ")).toContain("stickshift.active_color");
    expect(validationHints({ entity: SELECT, stickshift: true }, "en")).toEqual([]);
  });
});

describe("stickshift scale track", () => {
  it("puts scale, labels, ticks and target mark on the handle-centre track like the points", () => {
    const css = buildCss();
    const track = "calc(var(--slabton-pad) + var(--slabton-hl) / 2)";
    expect(css).toContain(`.o-h.sx-on .scale, .o-h.sx-on .tgt { left: ${track}; width: calc(100% - 2 * var(--slabton-pad) - var(--slabton-hl)); }`);
    expect(css).toContain(`.o-v.sx-on .scale, .o-v.sx-on .tgt { top: ${track};`);
    expect(css).toContain(`.o-h.sx-on .scale-labels, .o-h.sx-on .scale-ticks, .o-h.sx-on .tgt-out { margin-inline: calc(var(--slabton-border-width) + var(--slabton-pad) + var(--slabton-hl) / 2); }`);
    expect(css).toContain(".o-v.sx-on .scale-labels, .o-v.sx-on .scale-ticks, .o-v.sx-on .tgt-out { margin-block:");
  });

  it("asks the stage for less end-label room, as the labels stand over points half a handle inside the bar", () => {
    const base = { entity: SELECT, handle_content: "icon", scale: { labels: true, labels_placement: "outside" }, states: [
      { value: "off", label: "Aus" }, { value: "auto", label: "PV" }, { value: "on", label: "Schnell and a very long label" }] };
    const plain = labelRoomAlong(normalizeConfig(base));
    const sx = labelRoomAlong(normalizeConfig({ ...base, stickshift: true }));
    expect(plain).toBeGreaterThan(0);
    expect(sx).toBeLessThan(plain);
    expect(labelRoomAlong(normalizeConfig({ ...base, states: [{ value: "off", label: "Aus" }, { value: "on", label: "An" }], stickshift: true }))).toBe(0);
  });
});
