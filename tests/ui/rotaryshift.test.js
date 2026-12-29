import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../src/ui/slabton-card.js";
import { DOUBLE_TAP_MS, PENDING_MS, SPIN_MS, rotaryCardSize, rotaryCss, rotaryGridOptions, rotaryVars } from "../../src/ui/rotary.js";
import { FIRE_MS } from "../../src/ui/traverse.js";
import { normalizeConfig } from "../../src/core/config.js";
import { LONG_PRESS_MS, REPEAT_MS } from "../../src/ui/interaction.js";
import { fillFrom } from "../../src/ui/rotary-view.js";
import { createHass, makeState, mockRect, pointer, withState } from "../helpers/mock-hass.js";

const SELECT = "input_select.scene";
const OPTIONS = ["Off", "Eco", "Comfort", "Boost"];
const sceneState = (value = "Eco", options = OPTIONS) => ({ [SELECT]: makeState(SELECT, value, { options }) });

let card;
let hass;

function mount(config = {}, states = sceneState()) {
  hass = createHass(states);
  card = document.createElement("slabton-card");
  document.body.append(card);
  card.setConfig({ type: "custom:slabton-card", mode: "rotary", entity: SELECT, ...config });
  card.hass = hass;
  return card.shadowRoot;
}

const texts = (shadow, selector) => [...shadow.querySelectorAll(selector)].map((el) => el.textContent);
const expectOption = (option) => expect(hass.callService).toHaveBeenLastCalledWith("input_select", "select_option", { option }, { entity_id: SELECT });
const tap = (el) => {
  pointer(el, "pointerdown", {});
  pointer(el, "pointerup", {});
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  card?.remove();
  card = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("rotaryshift render", () => {
  it("draws two pieces, the handle and the bar; horizontal has left and right", () => {
    const shadow = mount();
    expect([...shadow.querySelectorAll(".pc")].map((el) => el.dataset.dir)).toEqual(["left", "right"]);
    expect(shadow.querySelector(".knob")).not.toBeNull();
    expect(shadow.querySelector(".tr-bg")).not.toBeNull();
  });

  it("marks the long arm as the active one, the right one by default and the left with direction: left", () => {
    expect(mount().querySelector(".pc.pc-on").dataset.dir).toBe("right");
    card.remove();
    const left = mount({ rotaryshift: { direction: "left" } });
    expect([...left.querySelectorAll(".pc-on")].map((el) => el.dataset.dir)).toEqual(["left"]);
  });

  it("draws up and down when vertical", () => {
    const shadow = mount({ orientation: "vertical" });
    expect([...shadow.querySelectorAll(".pc")].map((el) => el.dataset.dir)).toEqual(["up", "down"]);
  });

  it("shows the active option in the long arm and the options around the handle, the active one lit", () => {
    const shadow = mount();
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Eco");
    expect(shadow.querySelector(".pc-left .pc-t").hidden).toBe(true);
    expect(texts(shadow, ".k-opt")).toEqual(OPTIONS);
    expect(shadow.querySelector(".k-opt.on").textContent).toBe("Eco");
    expect(shadow.querySelector(".k-opt.on .o-s.led")).not.toBeNull();
    expect(shadow.querySelectorAll(".k-opt.on")).toHaveLength(1);
    expect(shadow.querySelector(".k-sign")).toBeNull();
  });

  it("spreads the options evenly round the full circle against the turning direction, their text along the radius", () => {
    const marks = [...mount().querySelectorAll(".k-opt")];
    expect(marks[0].style.transform).toContain("rotate(-90deg)");
    expect(marks[1].style.transform).toContain("rotate(-180deg)");
    expect(marks[3].style.transform).toContain("rotate(-360deg)");
    expect(marks[3].style.transform).not.toContain("rotate(180deg)");
  });

  it("lets the text read inwards with direction: left, so it reads on from the long arm on the left", () => {
    const marks = [...mount({ rotaryshift: { direction: "left" } }).querySelectorAll(".k-opt")];
    expect(marks[1].style.transform).toContain("rotate(0deg) rotate(180deg)");
    expect(marks[3].style.transform).toContain("rotate(180deg) rotate(180deg)");
  });

  it("sets the text sizes of the dial and the arm from the config", () => {
    const rotaryshift = { dial_font_size: 20, arm_font_size: 22 };
    const shadow = mount({ rotaryshift });
    expect(shadow.querySelector('.k-opt[data-option="Off"] .o-t').style.fontSize).toBe("20px");
    const vars = rotaryVars(normalizeConfig({ type: "custom:slabton-card", mode: "rotary", entity: SELECT, rotaryshift }));
    expect(vars["--rt-arm-font"]).toBe("22px");
  });

  it("runs vertical text upwards: outwards with the long arm above (direction: right), inwards with it below (direction: left)", () => {
    const up = [...mount({ orientation: "vertical" }).querySelectorAll(".k-opt")];
    expect(up[0].style.transform).toContain("rotate(-90deg)");
    expect(up[0].style.transform).not.toContain("rotate(180deg)");
    card.remove();
    const down = [...mount({ orientation: "vertical", rotaryshift: { direction: "left" } }).querySelectorAll(".k-opt")];
    expect(down[0].style.transform).toContain("rotate(-90deg) rotate(180deg)");
  });

  it("puts a single option at the top", () => {
    const shadow = mount({}, sceneState("A", ["A"]));
    expect(shadow.querySelector(".k-opt").style.transform).toContain("rotate(-90deg)");
  });

  it("turns the dial clockwise to the next option with direction: right, so the active one stands in line with the long arm", () => {
    const shadow = mount();
    const knob = shadow.querySelector(".knob");
    expect(knob.style.getPropertyValue("--rt-rot")).toBe("180deg");
    card.hass = withState(hass, SELECT, "Comfort", { options: OPTIONS });
    expect(knob.style.getPropertyValue("--rt-rot")).toBe("270deg");
  });

  it("turns the dial counterclockwise with direction: left and puts the long arm up (right) or down (left) when vertical", () => {
    const left = mount({ rotaryshift: { direction: "left" } }, sceneState("Off"));
    const knob = left.querySelector(".knob");
    expect(knob.style.getPropertyValue("--rt-rot")).toBe("-90deg");
    card.hass = withState(hass, SELECT, "Eco", { options: OPTIONS });
    expect(knob.style.getPropertyValue("--rt-rot")).toBe("-180deg");
    card.remove();
    const vertical = mount({ orientation: "vertical" }, sceneState("Off"));
    expect(vertical.querySelector(".knob").style.getPropertyValue("--rt-rot")).toBe("0deg");
    card.remove();
    const verticalLeft = mount({ orientation: "vertical", rotaryshift: { direction: "left" } }, sceneState("Off"));
    expect(verticalLeft.querySelector(".knob").style.getPropertyValue("--rt-rot")).toBe("180deg");
  });

  it("turns on the same way through a wrap", () => {
    const shadow = mount({}, sceneState("Boost"));
    const knob = shadow.querySelector(".knob");
    expect(knob.style.getPropertyValue("--rt-rot")).toBe("0deg");
    tap(shadow.querySelector(".pc-right"));
    expectOption("Off");
    expect(knob.style.getPropertyValue("--rt-rot")).toBe("90deg");
  });

  it("drops a tap on the handle that waits for its double when an arm steps in the meantime", () => {
    const shadow = mount({}, sceneState("Off"));
    tap(shadow.querySelector(".knob"));
    vi.advanceTimersByTime(DOUBLE_TAP_MS / 4);
    tap(shadow.querySelector(".pc-right"));
    vi.advanceTimersByTime(DOUBLE_TAP_MS * 2);
    expect(hass.callService).toHaveBeenCalledTimes(1);
    expectOption("Eco");
  });

  it("runs through all options while the handle is held, after the hold delay, and the release is no tap", () => {
    const shadow = mount({}, sceneState("Off"));
    const knob = shadow.querySelector(".knob");
    pointer(knob, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS - 1);
    expect(hass.callService).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expectOption("Eco");
    vi.advanceTimersByTime(REPEAT_MS);
    expectOption("Comfort");
    vi.advanceTimersByTime(REPEAT_MS * 2);
    expectOption("Off");
    const calls = hass.callService.mock.calls.length;
    pointer(knob, "pointerup", {});
    vi.advanceTimersByTime(DOUBLE_TAP_MS + REPEAT_MS * 2);
    expect(hass.callService.mock.calls.length).toBe(calls);
  });

  it("runs hold_action once when the long arm is held, instead of stepping on; the short arm still repeats", () => {
    const hold = { action: "perform-action", perform_action: "script.reset_mode" };
    const shadow = mount({ hold_action: hold }, sceneState("Off"));
    const longArm = shadow.querySelector(".pc-right");
    pointer(longArm, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS + REPEAT_MS * 3);
    pointer(longArm, "pointerup", {});
    expect(hass.callService).toHaveBeenCalledTimes(1);
    expect(hass.callService).toHaveBeenCalledWith("script", "reset_mode", {}, undefined);
    hass.callService.mockClear();
    const shortArm = shadow.querySelector(".pc-left");
    pointer(shortArm, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS + REPEAT_MS);
    pointer(shortArm, "pointerup", {});
    expect(hass.callService.mock.calls.length).toBeGreaterThan(1);
    expect(hass.callService).toHaveBeenLastCalledWith("input_select", "select_option", expect.anything(), expect.anything());
  });

  it("still steps on when the long arm is tapped with a hold_action set", () => {
    const shadow = mount({ hold_action: { action: "perform-action", perform_action: "script.reset_mode" } }, sceneState("Off"));
    tap(shadow.querySelector(".pc-right"));
    expectOption("Eco");
  });

  it("turns the dial to the option a slide would pick, and back when it is let go in the middle", () => {
    const shadow = mount();
    const knob = shadow.querySelector(".knob");
    pointer(knob, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(knob, "pointermove", { clientX: 20, clientY: 0 });
    expect(knob.style.getPropertyValue("--rt-rot")).toBe("270deg");
    pointer(knob, "pointermove", { clientX: 2, clientY: 0 });
    expect(knob.style.getPropertyValue("--rt-rot")).toBe("180deg");
    pointer(knob, "pointerup", { clientX: 2, clientY: 0 });
  });

  it("starts the fill at the corner of the crossing once the handle slid out along the long arm, and keeps it at rest or towards the short arm", () => {
    const shadow = mount();
    const knob = shadow.querySelector(".knob");
    const root = knob.parentElement;
    const corner = `${Math.ceil(card._config.thickness / 2)}px`;
    const rest = fillFrom(card._config, 0);
    expect(rest).not.toBe(corner);

    pointer(knob, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(knob, "pointermove", { clientX: 80, clientY: 0 });
    expect(root.style.getPropertyValue("--rt-fill-from")).toBe(corner);
    pointer(knob, "pointerup", { clientX: 80, clientY: 0 });

    pointer(knob, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(knob, "pointermove", { clientX: -80, clientY: 0 });
    expect(root.style.getPropertyValue("--rt-fill-from")).toBe(rest);
    pointer(knob, "pointerup", { clientX: -80, clientY: 0 });
  });

  it("marks an option with its text, with show: icon with its icon (the text where it has none)", () => {
    const icons = { Eco: "mdi:leaf" };
    const text = mount({ rotaryshift: { icons } });
    const eco = text.querySelector('.k-opt[data-option="Eco"]');
    expect(eco.querySelector("ha-icon")).toBeNull();
    expect(eco.querySelector(".o-t").textContent).toBe("Eco");
    card.remove();
    const iconOnly = mount({ rotaryshift: { icons, show: "icon" } });
    const only = iconOnly.querySelector('.k-opt[data-option="Eco"]');
    expect(only.querySelector("ha-icon").getAttribute("icon")).toBe("mdi:leaf");
    expect(only.querySelector(".o-t")).toBeNull();
    expect(iconOnly.querySelector('.k-opt[data-option="Off"] .o-t').textContent).toBe("Off");
  });

  it("sets a long text smaller so it fits its place on the radius", () => {
    const shadow = mount({}, sceneState("Eco", ["Off", "Eco", "Comfortable"]));
    expect(shadow.querySelector('.k-opt[data-option="Off"] .o-t').style.fontSize).toBe("");
    expect(parseFloat(shadow.querySelector('.k-opt[data-option="Comfortable"] .o-t').style.fontSize)).toBeLessThan(18);
  });

  it("shows the long arm above the handle when vertical", () => {
    const shadow = mount({ orientation: "vertical" });
    expect(shadow.querySelector(".pc-up .pc-t").textContent).toBe("Eco");
    expect(shadow.querySelector(".pc-down .pc-t").hidden).toBe(true);
  });

  it("shows the icon of the option in the arm with show: icon, else only the text, never both", () => {
    const icons = { Eco: "mdi:leaf" };
    const text = mount({ rotaryshift: { icons } });
    expect(text.querySelector(".pc-right .pc-i").hidden).toBe(true);
    expect(text.querySelector(".pc-right .pc-t").textContent).toBe("Eco");
    card.remove();
    const iconOnly = mount({ rotaryshift: { icons, show: "icon" } });
    expect(iconOnly.querySelector(".pc-right .pc-i").getAttribute("icon")).toBe("mdi:leaf");
    expect(iconOnly.querySelector(".pc-right .pc-t").hidden).toBe(true);
  });

  it("names the arms on hover (title): the short arm always, the long arm only when it shows an icon", () => {
    const icons = { Eco: "mdi:leaf" };
    const text = mount({ rotaryshift: { icons } });
    expect(text.querySelector(".pc-left").getAttribute("title")).toBe("Previous");
    expect(text.querySelector(".pc-right").hasAttribute("title")).toBe(false);
    card.remove();
    const iconOnly = mount({ rotaryshift: { icons, show: "icon" } });
    expect(iconOnly.querySelector(".pc-right").getAttribute("title")).toBe("Eco");
    card.hass = withState(hass, SELECT, "Off", { options: OPTIONS });
    // No icon for the option now: the arm shows its text and needs no hover text.
    expect(iconOnly.querySelector(".pc-right").hasAttribute("title")).toBe(false);
  });

  it("keeps the text when show is icon but the option has no icon", () => {
    const shadow = mount({ rotaryshift: { show: "icon", icons: { Off: "mdi:power" } } });
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Eco");
  });

  it("takes an arrow for the active option instead of the LED with sign: arrow", () => {
    const shadow = mount({ rotaryshift: { sign: "arrow" } });
    expect(shadow.querySelector(".o-s.led")).toBeNull();
    expect(shadow.querySelector(".k-opt.on .o-s.arrow").getAttribute("icon")).toBe("mdi:arrow-right");
  });

  it("gives the sign its own color with rotaryshift.sign_color", () => {
    const vars = rotaryVars(normalizeConfig({ type: "custom:slabton-card", mode: "rotary", entity: SELECT, rotaryshift: { sign_color: "lime" } }));
    expect(vars["--rt-sign-color"]).toBe("lime");
    expect(rotaryVars(normalizeConfig({ mode: "rotary", entity: SELECT }))["--rt-sign-color"]).toBeUndefined();
  });

  it("draws the way of the axis behind the handle at rest, not only while it slides", () => {
    const shadow = mount();
    const path = shadow.querySelector(".k-path");
    expect(path).not.toBeNull();
    expect(path.nextElementSibling.classList.contains("knob")).toBe(true);
  });

  it("spans the path from the end of the short reach to the end of the long one", () => {
    const vars = rotaryVars(normalizeConfig({ mode: "rotary", entity: SELECT, arm_length: 90, back_arm_length: 30 }));
    expect([vars["--rt-path-before"], vars["--rt-path-len"]]).toEqual(["30px", "120px"]);
    const left = rotaryVars(normalizeConfig({ mode: "rotary", entity: SELECT, arm_length: 90, back_arm_length: 30, rotaryshift: { direction: "left" } }));
    expect([left["--rt-path-before"], left["--rt-path-len"]]).toEqual(["90px", "120px"]);
  });

  it("tells the active option to screen readers as the text of the status", () => {
    const shadow = mount();
    expect(shadow.querySelector(".knob[role=status] .k-sr").textContent).toBe("Eco");
    card.hass = withState(hass, SELECT, "Boost", { options: OPTIONS });
    expect(shadow.querySelector(".k-sr").textContent).toBe("Boost");
  });

  it("hides the dial with all option labels from screen readers", () => {
    expect(mount().querySelector(".knob .k-dial").getAttribute("aria-hidden")).toBe("true");
  });

  it("draws the axis as a dot in the middle of the handle", () => {
    expect(mount().querySelector(".knob > .k-axis")).not.toBeNull();
  });

  it("shows no icon of the card in the middle of the handle: the dot of the axis stays, and there is no fan", () => {
    const own = mount({ icon: "mdi:lamp" });
    expect(own.querySelector(".k-sign")).toBeNull();
    expect(own.querySelector(".k-icon")).toBeNull();
    expect(own.querySelector(".k-fan")).toBeNull();
    expect(own.querySelector(".knob > .k-axis")).not.toBeNull();
  });

  it("moves the new value from the handle into the arm when the option changes", () => {
    const shadow = mount();
    card.hass = withState(hass, SELECT, "Boost", { options: OPTIONS });
    expect(shadow.querySelector(".pc-right .pc-c").classList.contains("arrive")).toBe(true);
  });

  it("writes the label of an option from labels", () => {
    const shadow = mount({ rotaryshift: { labels: { Eco: "Saving" } } });
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Saving");
  });

  it("turns through 8 options at most and says so once", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const ten = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
    const shadow = mount({}, sceneState("8", ten));
    card.hass = withState(hass, SELECT, "8", { options: ten });
    expect(shadow.querySelectorAll(".k-opt")).toHaveLength(8);
    tap(shadow.querySelector(".pc-right"));
    expectOption("1");
    expect(warn.mock.calls.filter((call) => /first 8/.test(call[0]))).toHaveLength(1);
  });

  it("follows the state of the entity", () => {
    const shadow = mount();
    card.hass = withState(hass, SELECT, "Boost", { options: OPTIONS });
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Boost");
  });

  it("turns left with direction: left: the long arm with the label, and the way on, lie on the left", () => {
    const shadow = mount({ rotaryshift: { direction: "left" } });
    expect(shadow.querySelector(".pc-left .pc-t").textContent).toBe("Eco");
    expect(shadow.querySelector(".pc-right .pc-t").hidden).toBe(true);
    expect(shadow.querySelector(".pc-left").getAttribute("aria-label")).toBe("Next");
    expect(shadow.querySelector(".pc-right").getAttribute("aria-label")).toBe("Previous");
    const vars = rotaryVars(normalizeConfig({ mode: "rotary", entity: SELECT, rotaryshift: { direction: "left" } }));
    expect(vars).toMatchObject({ "--rt-start": "110px", "--rt-end": "30px" });
  });

  it("turns down with direction: left when vertical", () => {
    const shadow = mount({ orientation: "vertical", rotaryshift: { direction: "left" } });
    expect(shadow.querySelector(".pc-down .pc-t").textContent).toBe("Eco");
    expect(shadow.querySelector(".pc-up .pc-t").hidden).toBe(true);
  });

  it("labels the pieces and translates them", () => {
    const shadow = mount();
    expect(shadow.querySelector(".pc-left").getAttribute("aria-label")).toBe("Previous");
    expect(shadow.querySelector(".pc-right").getAttribute("aria-label")).toBe("Next");
    card.remove();
    hass = createHass(sceneState(), { locale: { language: "de" } });
    card = document.createElement("slabton-card");
    document.body.append(card);
    card.setConfig({ mode: "rotary", entity: SELECT });
    card.hass = hass;
    expect(card.shadowRoot.querySelector(".pc-right").getAttribute("aria-label")).toBe("Nächster");
  });

  it("sets sizes and the shape radius as variables", () => {
    const horizontal = rotaryVars(normalizeConfig({ mode: "rotary", entity: SELECT, handle_size: 50 }));
    expect(horizontal).toMatchObject({ "--tr-handle": "50px", "--tr-piece": "110px", "--tr-cross-w": "190px", "--tr-cross-h": "50px", "--rt-start": "30px", "--rt-end": "110px", "--tr-knob-radius": "50%" });
    const vertical = rotaryVars(normalizeConfig({ mode: "rotary", entity: SELECT, handle_size: 50, orientation: "vertical" }));
    expect(vertical).toMatchObject({ "--tr-cross-w": "50px", "--tr-cross-h": "190px" });
  });

  it("sizes the card for masonry and the sections grid", () => {
    const config = normalizeConfig({ mode: "rotary", entity: SELECT, handle_size: 40 });
    expect(rotaryCardSize(config, 50)).toBeGreaterThan(0);
    expect(rotaryCardSize({ ...config, name: "Scene" }, 50)).toBeGreaterThanOrEqual(rotaryCardSize(config, 50));
    expect(rotaryGridOptions(config)).toMatchObject({ rows: "auto" });
    mount();
    expect(card.getCardSize()).toBeGreaterThan(0);
    expect(card.getGridOptions()).toMatchObject({ rows: "auto" });
  });
});

describe("rotaryshift stepping", () => {
  it("taps the end piece for the next option and lights piece and handle", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-right"));
    expectOption("Comfort");
    expect(shadow.querySelector(".pc-right").classList.contains("fire")).toBe(true);
    expect(shadow.querySelector(".knob").classList.contains("fire")).toBe(true);
    vi.advanceTimersByTime(FIRE_MS);
    expect(shadow.querySelector(".pc-right").classList.contains("fire")).toBe(false);
  });

  it("taps the start piece for the previous option", () => {
    tap(mount().querySelector(".pc-left"));
    expectOption("Off");
  });

  it("steps up for next and down for previous when vertical (direction: right), the other way with left", () => {
    const shadow = mount({ orientation: "vertical" });
    tap(shadow.querySelector(".pc-up"));
    expectOption("Comfort");
    vi.advanceTimersByTime(300);
    tap(shadow.querySelector(".pc-down"));
    expectOption("Eco");
    card.remove();
    const left = mount({ orientation: "vertical", rotaryshift: { direction: "left" } });
    tap(left.querySelector(".pc-down"));
    expectOption("Comfort");
  });

  it("wraps at both ends", () => {
    const shadow = mount({}, sceneState("Boost"));
    tap(shadow.querySelector(".pc-right"));
    expectOption("Off");
    card.remove();
    const second = mount({}, sceneState("Off"));
    tap(second.querySelector(".pc-left"));
    expectOption("Boost");
  });

  it("stops at the ends with wrap: false", () => {
    const shadow = mount({ rotaryshift: { wrap: false } }, sceneState("Boost"));
    tap(shadow.querySelector(".pc-right"));
    expect(hass.callService).not.toHaveBeenCalled();
    tap(shadow.querySelector(".pc-left"));
    expectOption("Comfort");
  });

  it("steps on from the option it sent, before the state has come back", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-right"));
    expect(shadow.querySelector(".k-opt.on").textContent).toBe("Comfort");
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Comfort");
    vi.advanceTimersByTime(300);
    tap(shadow.querySelector(".pc-right"));
    expectOption("Boost");
    expect(shadow.querySelector(".k-opt.on").textContent).toBe("Boost");
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Boost");
  });

  it("drops the sent option when the state does not follow", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-right"));
    vi.advanceTimersByTime(PENDING_MS);
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Eco");
  });

  it("takes the state over once it matches the sent option", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-right"));
    card.hass = withState(hass, SELECT, "Comfort", { options: OPTIONS });
    vi.advanceTimersByTime(PENDING_MS);
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Comfort");
  });

  it("slides right for next, shows the target while it moves and falls back on release", () => {
    const shadow = mount();
    const knob = shadow.querySelector(".knob");
    pointer(knob, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(knob, "pointermove", { clientX: 20, clientY: 2 });
    expect(knob.style.getPropertyValue("--tr-x")).toBe("20px");
    expect(shadow.querySelector(".k-opt.on").textContent).toBe("Comfort");
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Eco");
    pointer(knob, "pointerup", { clientX: 20, clientY: 2 });
    expectOption("Comfort");
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Comfort");
    expect(knob.style.getPropertyValue("--tr-x")).toBe("0px");
  });

  it("hands the slide to the bar: the fill of the long arm follows a handle that slides away from it and rests when it comes back", () => {
    const shadow = mount();
    const knob = shadow.querySelector(".knob");
    const tr = shadow.querySelector(".tr");
    pointer(knob, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(knob, "pointermove", { clientX: -20, clientY: 0 });
    expect(tr.style.getPropertyValue("--rt-slide")).toBe("-20px");
    pointer(knob, "pointerup", { clientX: -20, clientY: 0 });
    expect(tr.style.getPropertyValue("--rt-slide")).toBe("0px");
  });

  it("styles the fill to reach under the handle in every direction, with the reach of the way as its extension", () => {
    const css = mount().querySelector("style").textContent;
    for (const dir of ["right", "left", "down", "up"]) expect(css).toContain(`.pc-${dir}.pc-on::before`);
    expect(css).toContain("--rt-slide");
    expect(css).toMatch(/\.knob \{ z-index: 2; \}/);
  });

  it("does not step on a tap on the handle that became a slide back to the middle", () => {
    const knob = mount().querySelector(".knob");
    pointer(knob, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(knob, "pointermove", { clientX: 30, clientY: 0 });
    pointer(knob, "pointermove", { clientX: 2, clientY: 0 });
    pointer(knob, "pointerup", { clientX: 2, clientY: 0 });
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("steps the other way round with direction: left, for pieces, slides and taps on the handle", () => {
    const shadow = mount({ rotaryshift: { direction: "left" } });
    tap(shadow.querySelector(".pc-left"));
    expectOption("Comfort");
    vi.advanceTimersByTime(300);
    tap(shadow.querySelector(".pc-right"));
    expectOption("Eco");
    vi.advanceTimersByTime(300);
    const knob = shadow.querySelector(".knob");
    pointer(knob, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(knob, "pointermove", { clientX: -20, clientY: 0 });
    expect(knob.style.getPropertyValue("--tr-x")).toBe("-20px");
    expect(shadow.querySelector(".k-opt.on").textContent).toBe("Comfort");
    pointer(knob, "pointerup", { clientX: -20, clientY: 0 });
    expectOption("Comfort");
    vi.advanceTimersByTime(600);
    tap(knob);
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
    expectOption("Boost");
  });

  it("slides left for previous", () => {
    const knob = mount().querySelector(".knob");
    pointer(knob, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(knob, "pointermove", { clientX: -20, clientY: 0 });
    pointer(knob, "pointerup", { clientX: -20, clientY: 0 });
    expectOption("Off");
  });

  it("ignores a slide across the bar", () => {
    const knob = mount().querySelector(".knob");
    pointer(knob, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(knob, "pointermove", { clientX: 2, clientY: 30 });
    expect(knob.style.getPropertyValue("--tr-y") || "0px").toBe("0px");
    pointer(knob, "pointerup", { clientX: 2, clientY: 30 });
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("slides up for next when vertical", () => {
    const knob = mount({ orientation: "vertical" }).querySelector(".knob");
    pointer(knob, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(knob, "pointermove", { clientX: 1, clientY: -20 });
    expect(knob.style.getPropertyValue("--tr-y")).toBe("-20px");
    pointer(knob, "pointerup", { clientX: 1, clientY: -20 });
    expectOption("Comfort");
  });

  it("keeps stepping while a piece is held", () => {
    const shadow = mount();
    pointer(shadow.querySelector(".pc-right"), "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS + REPEAT_MS * 2);
    expect(hass.callService.mock.calls.map((call) => call[2].option)).toEqual(["Comfort", "Boost", "Off"]);
    pointer(shadow.querySelector(".pc-right"), "pointerup", {});
    const count = hass.callService.mock.calls.length;
    vi.advanceTimersByTime(REPEAT_MS * 4);
    expect(hass.callService.mock.calls.length).toBe(count);
  });

  it("answers the arrow keys along the bar and ignores the ones across it", () => {
    const shadow = mount();
    const key = (name) => shadow.querySelector(".pc-left").dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
    key("ArrowRight");
    expectOption("Comfort");
    hass.callService.mockClear();
    key("ArrowUp");
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("works with a select entity", () => {
    const shadow = mount({ entity: "select.fan" }, { "select.fan": makeState("select.fan", "low", { options: ["low", "high"] }) });
    tap(shadow.querySelector(".pc-right"));
    expect(hass.callService).toHaveBeenCalledWith("select", "select_option", { option: "high" }, { entity_id: "select.fan" });
  });
});

describe("rotaryshift icons upright", () => {
  const ICONS = { Off: "mdi:power", Eco: "mdi:leaf", Comfort: "mdi:sofa", Boost: "mdi:rocket-launch" };

  it("gives each icon of the dial the back-turn of its mark, so it stands upright", () => {
    const shadow = mount({ rotaryshift: { icons: ICONS, show: "icon" } });
    const marks = [...shadow.querySelectorAll(".k-opt")];
    expect(marks.map((el) => el.querySelector("ha-icon").classList.contains("o-i"))).toEqual([true, true, true, true]);
    // The icon turns back by the mark angle (here angle - 90) plus, in CSS, the turn of the face (`--rt-rot`).
    expect(marks.map((el) => el.style.getPropertyValue("--mark-rot"))).toEqual(["-90deg", "-180deg", "-270deg", "-360deg"]);
  });

  it("counts the half turn of a mark that reads inwards (direction: left) into the back-turn", () => {
    const shadow = mount({ rotaryshift: { icons: ICONS, show: "icon", direction: "left" } });
    const marks = [...shadow.querySelectorAll(".k-opt")];
    expect(marks[0].style.getPropertyValue("--mark-rot")).toBe("90deg");
  });

  it("keeps the arrow of the sign and the text of an option turning with the face", () => {
    const shadow = mount({ rotaryshift: { sign: "arrow" } });
    expect(shadow.querySelector(".o-s.arrow").classList.contains("o-i")).toBe(false);
    expect(shadow.querySelector(".o-t").classList.contains("o-i")).toBe(false);
  });
});

describe("rotaryshift bar_length", () => {
  it("is auto by default: no full-width class", () => {
    const shadow = mount();
    expect(shadow.querySelector(".tr").classList.contains("tr-full")).toBe(false);
    expect(normalizeConfig({ mode: "rotary", entity: SELECT }).bar_length).toBe("auto");
  });

  it("makes the bar as wide as the card with full, the surplus on the long arm (right)", () => {
    const shadow = mount({ bar_length: "full" });
    const tr = shadow.querySelector(".tr");
    expect(tr.classList.contains("tr-full")).toBe(true);
    expect(tr.classList.contains("tr-full-right")).toBe(true);
    expect(shadow.querySelector("style").textContent).toContain(".tr.tr-full { width: 100%");
  });

  it("puts the surplus on the left with direction: left", () => {
    const tr = mount({ bar_length: "full", rotaryshift: { direction: "left" } }).querySelector(".tr");
    expect(tr.classList.contains("tr-full-left")).toBe(true);
  });

  it("does not work on a vertical bar: it stays auto and says so", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const shadow = mount({ bar_length: "full", orientation: "vertical" });
    expect(shadow.querySelector(".tr").classList.contains("tr-full")).toBe(false);
    expect(warn.mock.calls.filter((call) => /bar_length/.test(call[0])).length).toBeGreaterThan(0);
    expect(normalizeConfig({ mode: "rotary", entity: SELECT, bar_length: "full", orientation: "vertical" }).bar_length).toBe("auto");
  });

  it("throws on a value that is no bar length", () => {
    expect(() => normalizeConfig({ mode: "rotary", entity: SELECT, bar_length: "wide" })).toThrow(/bar_length/);
  });

  it("keeps the reach of the handle at arm_length", () => {
    const vars = rotaryVars(normalizeConfig({ mode: "rotary", entity: SELECT, bar_length: "full", arm_length: 90 }));
    expect([vars["--rt-path-before"], vars["--rt-path-len"]]).toEqual(["30px", "120px"]);
  });
});

describe("rotaryshift arrive move", () => {
  it("comes out of the handle from the right side: reversed on the left and the upper arm", () => {
    const css = mount().querySelector("style").textContent;
    expect(css).toContain(".pc-left .pc-c.arrive { animation-name: slabton-rt-arrive-rev; }");
    expect(css).toContain(".pc-up .pc-c.arrive { animation-name: slabton-rt-arrive-v-rev; }");
  });
});

describe("rotaryshift edge and raised handle", () => {
  it("has an edge layer over the arms and under the handle for styles: bar-border", () => {
    const shadow = mount({ styles: { "bar-border": "2px solid red", "handle-border": "1px solid white" } });
    const edge = shadow.querySelector(".tr-edge");
    expect(edge).not.toBeNull();
    expect(edge.nextElementSibling.classList.contains("k-path")).toBe(true);
    const vars = rotaryVars(normalizeConfig({ mode: "rotary", entity: SELECT, styles: { "bar-border": "2px solid red", "handle-border": "1px solid white" } }));
    expect(vars).toMatchObject({ "--slabton-bar-border": "2px solid red", "--slabton-handle-border": "1px solid white" });
    const css = shadow.querySelector("style").textContent;
    expect(css).toContain("border: var(--slabton-bar-border, none)");
    expect(css).toContain("border: var(--slabton-handle-border, none)");
  });

  it("is flat by default and raised with handle_effect: raised", () => {
    expect(mount().querySelector(".knob").classList.contains("raised")).toBe(false);
    card.remove();
    expect(mount({ handle_effect: "raised" }).querySelector(".knob").classList.contains("raised")).toBe(true);
  });

  it("throws on a handle_effect that does not exist", () => {
    expect(() => normalizeConfig({ mode: "rotary", entity: SELECT, handle_effect: "glossy" })).toThrow(/handle_effect/);
  });
});

describe("rotaryshift blocked", () => {
  it("blocks an unavailable entity and marks the pieces", () => {
    const shadow = mount({}, { [SELECT]: makeState(SELECT, "unavailable", { options: OPTIONS }) });
    expect(shadow.querySelector(".root").classList.contains("blocked")).toBe(true);
    expect(shadow.querySelector(".pc-right").getAttribute("aria-disabled")).toBe("true");
    tap(shadow.querySelector(".pc-right"));
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("blocks a select without options", () => {
    const shadow = mount({}, sceneState("", []));
    expect(shadow.querySelector(".root").classList.contains("blocked")).toBe(true);
  });

  it("lifts the block when the entity comes back", () => {
    const shadow = mount({}, { [SELECT]: makeState(SELECT, "unavailable", { options: OPTIONS }) });
    card.hass = withState(hass, SELECT, "Eco", { options: OPTIONS });
    expect(shadow.querySelector(".root").classList.contains("blocked")).toBe(false);
    expect(shadow.querySelector(".pc-right").hasAttribute("aria-disabled")).toBe(false);
  });

  it("copes with a missing entity state", () => {
    const shadow = mount({}, {});
    expect(shadow.querySelector(".root").classList.contains("blocked")).toBe(true);
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("");
  });
});

describe("rotaryshift text of the long arm that is cut", () => {
  // jsdom has no layout: the sizes of the text and of its box are set by hand, for the element of the text only.
  const SIZES = ["scrollWidth", "clientWidth", "scrollHeight", "clientHeight"];
  const originals = Object.fromEntries(SIZES.map((name) => [name, Object.getOwnPropertyDescriptor(Element.prototype, name)]));

  function fakeLayout({ text, box }) {
    const sizeOf = (element, size) => (element.classList.contains("pc-t") ? size : 0);
    for (const name of SIZES) {
      const size = name.startsWith("scroll") ? text : box;
      Object.defineProperty(Element.prototype, name, { configurable: true, get() { return sizeOf(this, size); } });
    }
  }

  function restoreLayout() {
    for (const name of SIZES) {
      if (originals[name]) Object.defineProperty(Element.prototype, name, originals[name]);
      else delete Element.prototype[name];
    }
  }

  afterEach(restoreLayout);

  const armBox = (shadow, direction = "right") => shadow.querySelector(`.pc-${direction} .pc-c`);

  it("takes the whole free arm (class wide) when the text does not fit beyond the way of the handle", () => {
    fakeLayout({ text: 120, box: 40 });
    expect(armBox(mount()).classList.contains("wide")).toBe(true);
  });

  it("leaves a text that fits where it is", () => {
    fakeLayout({ text: 30, box: 40 });
    expect(armBox(mount()).classList.contains("wide")).toBe(false);
  });

  it("measures again when the option changes, and takes the room back for a shorter text", () => {
    fakeLayout({ text: 120, box: 40 });
    const shadow = mount();
    expect(armBox(shadow).classList.contains("wide")).toBe(true);
    fakeLayout({ text: 30, box: 40 });
    card.hass = withState(hass, SELECT, "Boost", { options: OPTIONS });
    expect(armBox(shadow).classList.contains("wide")).toBe(false);
  });

  it("measures along the bar: the height of the text when the bar is vertical, the long arm on the left, too", () => {
    fakeLayout({ text: 120, box: 40 });
    expect(armBox(mount({ orientation: "vertical" }), "up").classList.contains("wide")).toBe(true);
    card.remove();
    expect(armBox(mount({ rotaryshift: { direction: "left" } }), "left").classList.contains("wide")).toBe(true);
  });

  it("does nothing without a text in the arm (show: icon) or without a layout", () => {
    fakeLayout({ text: 120, box: 40 });
    const icons = { Eco: "mdi:leaf" };
    expect(armBox(mount({ rotaryshift: { icons, show: "icon" } })).classList.contains("wide")).toBe(false);
    card.remove();
    restoreLayout();
    expect(armBox(mount()).classList.contains("wide")).toBe(false);
  });

  it("styles the wide text to start at the rim of the handle, in all four directions", () => {
    const css = mount().querySelector("style").textContent;
    expect(css).toContain(".pc-on.pc-right .pc-c.wide { padding-left: 6px; }");
    expect(css).toContain(".pc-on.pc-left .pc-c.wide { padding-right: 6px; }");
    expect(css).toContain(".pc-on.pc-down .pc-c.wide { padding-top: 0; }");
    expect(css).toContain(".pc-on.pc-up .pc-c.wide { padding-bottom: 0; }");
  });

  it("lets a text that is cut even then give up its distance from the round end (.tight), in all four directions", () => {
    const css = mount().querySelector("style").textContent;
    expect(css).toContain(".pc-on.pc-right .pc-c.tight { padding-right: 6px; }");
    expect(css).toContain(".pc-on.pc-left .pc-c.tight { padding-left: 6px; }");
    expect(css).toContain(".pc-on.pc-down .pc-c.tight { padding-bottom: 6px; }");
    expect(css).toContain(".pc-on.pc-up .pc-c.tight { padding-top: 6px; }");
  });

  it("seats the icon of the active arm (no text) with its middle --rt-icon-in from the round end, in all four directions", () => {
    const css = mount().querySelector("style").textContent;
    for (const [dir, side] of [["right", "right"], ["left", "left"], ["down", "bottom"], ["up", "top"]]) {
      expect(css).toContain(`.pc-on.pc-${dir} .pc-c.iconly { padding-${side}: max(0px, calc(var(--rt-icon-in) - 12px)); }`);
    }
  });
});

describe("rotaryshift content at the outer end of the arms", () => {
  const css = rotaryCss();

  it("puts the arrow of the short arm into a box as thick as the arm, at the outer end", () => {
    expect(css).toContain("--rt-icon-in: var(--slabton-arm-icon-inset, calc(var(--tr-thickness) / 2))");
    expect(css).toContain("--rt-text-end: var(--slabton-arm-text-inset, calc(var(--tr-thickness) / 2))");
    expect(css).toContain("--rt-end-box: calc(var(--rt-icon-in) * 2)");
    expect(css).toContain(".pc-back.pc-left .pc-c { width: min(var(--rt-start), var(--rt-end-box)); }");
    expect(css).toContain(".pc-back.pc-down .pc-c { height: min(var(--rt-end), var(--rt-end-box)); }");
  });

  it("ends the text of the long arm half a thickness from its round end and runs it inwards, in all four directions", () => {
    expect(css).toContain(".pc-on.pc-right .pc-c { padding-left: var(--rt-text-in); padding-right: var(--rt-text-end); justify-content: flex-end; }");
    expect(css).toContain(".pc-on.pc-left .pc-c { padding-right: var(--rt-text-in); padding-left: var(--rt-text-end); justify-content: flex-start; }");
    expect(css).toContain(".pc-on.pc-down .pc-c { padding-top: var(--rt-text-in); padding-bottom: var(--rt-text-end); justify-content: flex-end; }");
    expect(css).toContain(".pc-on.pc-up .pc-c { padding-bottom: var(--rt-text-in); padding-top: var(--rt-text-end); justify-content: flex-start; }");
  });
});

describe("rotaryshift: arm text after the card changes size", () => {
  const observers = [];
  class FakeResizeObserver {
    constructor(callback) {
      this.callback = callback;
      observers.push(this);
    }

    observe() {
      this.observing = true;
    }

    disconnect() {
      this.observing = false;
    }
  }
  const resize = (width, height = 60) => observers.at(-1).callback([{ contentRect: { width, height } }]);

  beforeEach(() => {
    observers.length = 0;
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("measures the cut of the long arm text again when the size of the card changes, and only then", () => {
    const shadow = mount();
    const armBox = shadow.querySelector(".pc-right .pc-c");
    const armText = armBox.querySelector(".pc-t");
    let cut = true;
    Object.defineProperty(armText, "scrollWidth", { configurable: true, get: () => (cut ? 100 : 10) });
    Object.defineProperty(armText, "clientWidth", { configurable: true, get: () => 50 });

    resize(300);
    expect(armBox.classList.contains("wide")).toBe(false);
    resize(300);
    expect(armBox.classList.contains("wide")).toBe(false);

    resize(200);
    expect(armBox.classList.contains("wide")).toBe(true);
    expect(armBox.classList.contains("tight")).toBe(true);

    cut = false;
    resize(400);
    expect(armBox.classList.contains("wide")).toBe(false);
    expect(armBox.classList.contains("tight")).toBe(false);
  });

  it("stops watching the size when the card leaves the page and watches again when it comes back", () => {
    mount();
    const observer = observers.at(-1);
    expect(observer.observing).toBe(true);

    card.remove();
    expect(observer.observing).toBe(false);

    document.body.append(card);
    expect(observer.observing).toBe(true);
    expect(observers).toHaveLength(1);
  });

  it("keeps working without a ResizeObserver", () => {
    vi.unstubAllGlobals();
    vi.stubGlobal("ResizeObserver", undefined);
    expect(() => mount()).not.toThrow();
  });
});

describe("rotaryshift direct select", () => {
  // 140 px handle, middle at 70/70; Eco is set, so (direction right) Off stands below, Eco right, Comfort on top, Boost left.
  const TOP = [70, 15];
  const RIGHT = [125, 70];
  const LEFT = [15, 70];
  const MIDDLE = [70, 70];
  const open = (config = {}, size = 140, states = sceneState()) => {
    const shadow = mount(config, states);
    mockRect(shadow.querySelector(".knob"), { width: size, height: size });
    return shadow;
  };
  const tapAt = (shadow, [clientX, clientY]) => {
    const knob = shadow.querySelector(".knob");
    pointer(knob, "pointerdown", { clientX, clientY });
    pointer(knob, "pointerup", { clientX, clientY });
  };

  it("selects the option of the tapped sector at once", () => {
    const shadow = open();
    tapAt(shadow, TOP);
    expectOption("Comfort");
    expect(shadow.querySelector(".k-opt.on").dataset.option).toBe("Comfort");
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
    expect(hass.callService).toHaveBeenCalledTimes(1);
  });

  it("reads the sectors of the turned face", () => {
    const shadow = open();
    tapAt(shadow, TOP);
    vi.advanceTimersByTime(SPIN_MS);
    tapAt(shadow, TOP);
    expectOption("Boost");
  });

  it("ignores a tap on the ring while the face still spins, the middle still steps", () => {
    const shadow = open();
    tapAt(shadow, TOP);
    vi.advanceTimersByTime(SPIN_MS - 1);
    tapAt(shadow, TOP);
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
    expectOption("Comfort");
    expect(hass.callService).toHaveBeenCalledTimes(1);
    tapAt(shadow, TOP);
    tapAt(shadow, MIDDLE);
    tapAt(shadow, TOP);
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
    expect(hass.callService).toHaveBeenCalledTimes(3);
  });

  it("jumps over several options also without wrap", () => {
    tapAt(open({ rotaryshift: { wrap: false } }, 140, sceneState("Off")), LEFT);
    expectOption("Comfort");
  });

  it("keeps next and previous on the middle and on the sector of the sign", () => {
    for (const point of [MIDDLE, RIGHT]) {
      const shadow = open();
      tapAt(shadow, point);
      expect(hass.callService).not.toHaveBeenCalled();
      vi.advanceTimersByTime(DOUBLE_TAP_MS);
      expectOption("Comfort");
      card.remove();
      const again = open();
      tapAt(again, point);
      tapAt(again, point);
      expectOption("Off");
      card.remove();
    }
  });

  it("drops a waiting tap on the middle when a sector is tapped", () => {
    const shadow = open();
    tapAt(shadow, MIDDLE);
    tapAt(shadow, LEFT);
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
    expectOption("Boost");
    expect(hass.callService).toHaveBeenCalledTimes(1);
  });

  it("follows direction left and a vertical dial", () => {
    tapAt(open({ rotaryshift: { direction: "left" } }), RIGHT);
    expectOption("Boost");
    card.remove();
    tapAt(open({ orientation: "vertical" }), LEFT);
    expectOption("Comfort");
  });

  it("is on from a handle of 80 px, off below", () => {
    tapAt(open({ handle_size: 80, thickness: 40 }, 80), [40, 6]);
    expectOption("Comfort");
    card.remove();
    tapAt(open({ handle_size: 79, thickness: 40 }, 79), [40, 6]);
    expect(hass.callService).not.toHaveBeenCalled();
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
    expectOption("Comfort");
    expect(hass.callService).toHaveBeenCalledTimes(1);
  });

  it("is off with direct_select: false", () => {
    tapAt(open({ rotaryshift: { direct_select: false } }), LEFT);
    expect(hass.callService).not.toHaveBeenCalled();
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
    expectOption("Comfort");
  });

  it("shows a hand over a mark that a tap would select, else the cursor of the handle", () => {
    const shadow = open();
    const knob = shadow.querySelector(".knob");
    const hover = ([clientX, clientY]) => pointer(knob, "pointermove", { clientX, clientY });
    hover(TOP);
    expect(knob.classList.contains("pick")).toBe(true);
    hover(MIDDLE);
    expect(knob.classList.contains("pick")).toBe(false);
    hover(RIGHT);
    expect(knob.classList.contains("pick")).toBe(false);
    hover(LEFT);
    pointer(knob, "pointerleave", {});
    expect(knob.classList.contains("pick")).toBe(false);
    expect(rotaryCss()).toContain(".knob.pick:not(.dragging) { cursor: pointer; }");
  });

  it("follows the state with the hand: the mark under the resting mouse becomes the active one", () => {
    const shadow = open();
    const knob = shadow.querySelector(".knob");
    pointer(knob, "pointermove", { clientX: TOP[0], clientY: TOP[1] });
    card.hass = withState(hass, SELECT, "Comfort", { options: OPTIONS });
    // Comfort turned to the right, the top now holds Boost.
    expect(knob.classList.contains("pick")).toBe(true);
    pointer(knob, "pointermove", { clientX: RIGHT[0], clientY: RIGHT[1] });
    expect(knob.classList.contains("pick")).toBe(false);
  });

  it("shows no hand below 80 px, switched off or blocked", () => {
    const cases = [
      [{ handle_size: 79, thickness: 40 }, 79, sceneState()],
      [{ rotaryshift: { direct_select: false } }, 140, sceneState()],
      [{}, 140, sceneState("unavailable")],
    ];
    for (const [config, size, states] of cases) {
      const knob = open(config, size, states).querySelector(".knob");
      pointer(knob, "pointermove", { clientX: size / 2, clientY: 2 });
      expect(knob.classList.contains("pick")).toBe(false);
      card.remove();
    }
  });

  it("sends nothing while the dial is blocked", () => {
    tapAt(open({}, 140, sceneState("unavailable")), TOP);
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("does not select while the handle is slid", () => {
    const shadow = open();
    const knob = shadow.querySelector(".knob");
    pointer(knob, "pointerdown", { clientX: 70, clientY: 15 });
    pointer(knob, "pointermove", { clientX: 30, clientY: 15 });
    pointer(knob, "pointerup", { clientX: 30, clientY: 15 });
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
    expectOption("Off");
  });
});
