import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../src/ui/slabton-card.js";
import { rotaryVars } from "../../src/ui/rotary.js";
import { LEVEL_ICON_FALLBACK, rotiferaCss } from "../../src/ui/rotifera.js";
import { buildSchema } from "../../src/ui/editor.js";
import { normalizeConfig } from "../../src/core/config.js";
import { LEVEL_DOT_CLEAR_PX } from "../../src/core/rotifera.js";
import { LONG_PRESS_MS, REPEAT_MS } from "../../src/ui/interaction.js";
import { createHass, makeState, pointer, withState } from "../helpers/mock-hass.js";

const DEFAULT = "input_select.default";
const SETTINGS = "input_select.settings";
const SOUND = "select.sound";
const DEFAULT_OPTIONS = ["One", "Two", "Three", "Four", "Five", "Six"];
const SETTINGS_OPTIONS = ["Alpha", "Beta", "Gamma", "Delta"];
const SOUND_OPTIONS = ["Low", "Mid", "High", "Max", "Mute"];
const states = () => ({
  [DEFAULT]: makeState(DEFAULT, "Two", { options: DEFAULT_OPTIONS }),
  [SETTINGS]: makeState(SETTINGS, "Beta", { options: SETTINGS_OPTIONS }),
  [SOUND]: makeState(SOUND, "Mid", { options: SOUND_OPTIONS }),
});
/** Settings, Default, Sound: the cross arm at the start leads to Settings, the one at the end to Sound. */
const LEVELS = [{ name: "Settings", entity: SETTINGS }, { name: "Default", entity: DEFAULT }, { name: "Sound", entity: SOUND }];

let card;
let hass;

function mount(config = {}, initial = states()) {
  hass = createHass(initial);
  card = document.createElement("slabton-card");
  document.body.append(card);
  card.setConfig({ type: "custom:slabton-card", mode: "rotifera", levels: LEVELS, start_level: 1, ...config });
  card.hass = hass;
  return card.shadowRoot;
}

const tap = (el) => {
  pointer(el, "pointerdown", {});
  pointer(el, "pointerup", {});
};
const key = (shadow, name) => shadow.querySelector(".root").dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
const optionsOnDial = (shadow) => [...shadow.querySelectorAll(".k-opt")].map((el) => el.dataset.option);
const expectCall = (domain, entity, option) => expect(hass.callService).toHaveBeenLastCalledWith(domain, "select_option", { option }, { entity_id: entity });

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  card?.remove();
  card = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** The name of the level behind a cross arm: the arms show icons only, so the name is read from the label of the arm. */
const nameOf = (shadow, direction) => (shadow.querySelector(`.pc-${direction}`).getAttribute("aria-label") ?? "").replace(/^[^:]*: /, "");

describe("rotiferashift render", () => {
  it("draws the two arms along the bar and the two cross arms across it, horizontal and vertical", () => {
    expect([...mount().querySelectorAll(".pc")].map((el) => el.dataset.dir)).toEqual(["left", "right", "down", "up"]);
    card.remove();
    expect([...mount({ orientation: "vertical" }).querySelectorAll(".pc")].map((el) => el.dataset.dir)).toEqual(["up", "down", "left", "right"]);
  });

  it("starts on the start level: its options on the dial, its option in the long arm", () => {
    const shadow = mount();
    expect(optionsOnDial(shadow)).toEqual(DEFAULT_OPTIONS);
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Two");
    expect(shadow.querySelector(".k-opt.on").dataset.option).toBe("Two");
  });

  it("starts on the first level without start_level", () => {
    const shadow = mount({ start_level: undefined });
    expect(optionsOnDial(shadow)).toEqual(SETTINGS_OPTIONS);
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Beta");
  });

  it("shows the name of the level behind each cross arm: before at the start arm, after at the end arm", () => {
    const shadow = mount();
    expect(nameOf(shadow, "down")).toBe("Settings");
    expect(nameOf(shadow, "up")).toBe("Sound");
    expect(shadow.querySelector(".pc-down").classList.contains("gone")).toBe(false);
    expect(shadow.querySelector(".pc-up").classList.contains("gone")).toBe(false);
  });

  it("puts the cross arms left (before) and right (after) when the bar is vertical", () => {
    const shadow = mount({ orientation: "vertical" });
    expect(nameOf(shadow, "left")).toBe("Settings");
    expect(nameOf(shadow, "right")).toBe("Sound");
    expect(shadow.querySelector(".pc-up .pc-t").textContent).toBe("Two");
  });

  it("names a level without a name after its select, else by its number", () => {
    const shadow = mount({ levels: [{ entity: SETTINGS }, { entity: DEFAULT }, { entity: SOUND }] }, {
      ...states(), [SOUND]: makeState(SOUND, "Mid", { options: SOUND_OPTIONS, friendly_name: "Loudness" }),
    });
    expect(nameOf(shadow, "up")).toBe("Loudness");
    expect(nameOf(shadow, "down")).toBe("1");
  });

  it("follows the friendly name of a level that is not on", () => {
    const shadow = mount({ levels: [LEVELS[0], LEVELS[1], { entity: SOUND }] });
    expect(nameOf(shadow, "up")).toBe("3");
    card.hass = withState(hass, SOUND, "Mid", { options: SOUND_OPTIONS, friendly_name: "Louder" });
    expect(nameOf(shadow, "up")).toBe("Louder");
  });

  it("shows the icon of the level in its arm, a stock icon when the level has none", () => {
    const shadow = mount({ levels: [{ ...LEVELS[0], icon: "mdi:cog" }, LEVELS[1], LEVELS[2]] });
    expect(shadow.querySelector(".pc-down .pc-i").getAttribute("icon")).toBe("mdi:cog");
    expect(shadow.querySelector(".pc-up .pc-i").getAttribute("icon")).toBe(LEVEL_ICON_FALLBACK);
    expect(shadow.querySelector(".pc-down .pc-t")).toBeNull();
  });

  it("draws one dot per level and lights the one of the active level", () => {
    const shadow = mount();
    const dots = [...shadow.querySelectorAll(".rf-dot")];
    expect(dots).toHaveLength(3);
    expect(dots.map((dot) => dot.classList.contains("on"))).toEqual([false, true, false]);
    expect(shadow.querySelector(".rf-dots").getAttribute("aria-hidden")).toBe("true");
  });

  it("puts the dots round the handle, inside the bar and not in a row below it", () => {
    const shadow = mount();
    expect(shadow.querySelector(".tr > .rf-dots")).not.toBeNull();
    expect(shadow.querySelector(".root > .rf-dots")).toBeNull();
    expect(shadow.querySelector(".tr > .rf-dots").nextElementSibling.classList.contains("knob")).toBe(true);
  });

  it("draws the bar across the bar, too", () => {
    const shadow = mount();
    expect([...shadow.querySelectorAll(".tr-bg i")].map((el) => el.className)).toEqual(["h", "v"]);
    // Where the two grooves cross, the four inner corners are rounded by a fillet each.
    expect([...shadow.querySelectorAll(".k-fl")].map((el) => el.className)).toEqual(["k-fl k-fl-tl", "k-fl k-fl-tr", "k-fl k-fl-bl", "k-fl k-fl-br"]);
    expect([...shadow.querySelectorAll(".tr-edge")].map((el) => el.className)).toEqual(["tr-edge h", "tr-edge v"]);
    expect(shadow.querySelector(".tr").classList.contains("tr-x")).toBe(true);
  });

  it("tells level and option to screen readers, and the arms with the level they lead to", () => {
    const shadow = mount();
    expect(shadow.querySelector(".k-sr").textContent).toBe("Default: Two");
    expect(shadow.querySelector(".pc-down").getAttribute("aria-label")).toBe("Previous level: Settings");
    expect(shadow.querySelector(".pc-up").getAttribute("aria-label")).toBe("Next level: Sound");
    card.hass = createHass(states(), { locale: { language: "de" } });
    expect(shadow.querySelector(".pc-up").getAttribute("aria-label")).toBe("Nächste Ebene: Sound");
  });

  it("sizes the card: higher by a cross arm on each side (horizontal), wider when vertical", () => {
    const horizontal = rotaryVars(normalizeConfig({ mode: "rotifera", levels: LEVELS }));
    expect(horizontal).toMatchObject({ "--tr-cross-w": "290px", "--tr-cross-h": "220px", "--rt-cross": "40px", "--rt-start": "40px", "--rt-end": "110px" });
    const vertical = rotaryVars(normalizeConfig({ mode: "rotifera", levels: LEVELS, orientation: "vertical", level_arm_length: 40 }));
    expect(vertical).toMatchObject({ "--tr-cross-w": "220px", "--tr-cross-h": "290px", "--rt-cross": "40px" });
  });

  it("makes the cross arms as long as the short arm, unless level_arm_length says otherwise", () => {
    const length = (extra) => normalizeConfig({ mode: "rotifera", levels: LEVELS, ...extra });
    expect(length({})).toMatchObject({ back_arm_length: 40, level_arm_length: 40 });
    expect(length({ back_arm_length: 50 })).toMatchObject({ back_arm_length: 50, level_arm_length: 50 });
    expect(length({ back_arm_length: 50, level_arm_length: 24 })).toMatchObject({ back_arm_length: 50, level_arm_length: 24 });
  });

  it("sizes the card for masonry and the sections grid", () => {
    mount();
    expect(card.getCardSize()).toBeGreaterThan(0);
    expect(card.getGridOptions()).toMatchObject({ rows: "auto" });
    card.setConfig({ mode: "rotary", entity: DEFAULT });
    const rotarySize = card.getCardSize();
    card.setConfig({ mode: "rotifera", levels: LEVELS });
    expect(card.getCardSize()).toBeGreaterThan(rotarySize);
  });

  it("adds no height for the dots: they lie round the handle, so the card is as high without them", () => {
    mount();
    const withDots = card.getCardSize();
    card.setConfig({ type: "custom:slabton-card", mode: "rotifera", levels: LEVELS, level_dots: "hide" });
    expect(card.getCardSize()).toBe(withDots);
  });
});

describe("rotiferashift level dots", () => {
  const angles = (shadow) => [...shadow.querySelectorAll(".rf-dot")].map((dot) => Number(/--rf-a:\s*([\d.]+)deg/.exec(dot.getAttribute("style"))?.[1]));

  const between = (list, low, high) => list.every((angle) => angle > low && angle < high);
  const ringRadius = (shadow) => Number(/--rf-r:\s*([\d.]+)px/.exec(shadow.querySelector(".rf-dots").getAttribute("style"))?.[1]);

  it("starts at the active arm and, by default, runs through the side above a horizontal bar", () => {
    // Horizontal, direction right: the long arm is the right one (90); the first side is above (0). The dots stay between the arm and the cross arm.
    const list = angles(mount());
    expect(between(list, 0, 90)).toBe(true);
    expect(list[0]).toBeGreaterThan(list[1]);
    expect(list[1]).toBeGreaterThan(list[2]);
  });

  it("runs through the side below a horizontal bar with level_dots_side: end", () => {
    const list = angles(mount({ level_dots_side: "end" }));
    expect(between(list, 90, 180)).toBe(true);
    expect(list[0]).toBeLessThan(list[1]);
  });

  it("lies left of a vertical bar by default and right of it with level_dots_side: end", () => {
    // Vertical, direction right: the long arm is the upper one (0).
    expect(between(angles(mount({ orientation: "vertical" })), 270, 360)).toBe(true);
    card.remove();
    expect(between(angles(mount({ orientation: "vertical", level_dots_side: "end" })), 0, 90)).toBe(true);
  });

  // The angle is written with two decimals, so the distance may be off by a hundredth of a pixel or so.
  const ROUNDING_PX = 0.1;

  it("keeps the dots off the bars: beside the arm and short of the cross arm, whatever the thickness", () => {
    for (const thickness of [24, 44, 70]) {
      const shadow = mount({ thickness });
      card.remove();
      const radius = ringRadius(shadow);
      for (const angle of angles(shadow)) {
        const away = ((90 - angle) * Math.PI) / 180;
        expect(radius * Math.sin(away)).toBeGreaterThanOrEqual(thickness / 2 + LEVEL_DOT_CLEAR_PX - ROUNDING_PX);
        expect(radius * Math.cos(away)).toBeGreaterThanOrEqual(thickness / 2 + LEVEL_DOT_CLEAR_PX - ROUNDING_PX);
      }
    }
  });

  it("keeps the dots where they are when the level changes, only the lit one moves", () => {
    const shadow = mount();
    const before = angles(shadow);
    tap(shadow.querySelector(".pc-up"));
    expect(angles(shadow)).toEqual(before);
    expect([...shadow.querySelectorAll(".rf-dot")].map((dot) => dot.classList.contains("on"))).toEqual([false, false, true]);
  });

  it("draws no dots with level_dots: hide, and the levels still switch", () => {
    const shadow = mount({ level_dots: "hide" });
    expect(shadow.querySelector(".rf-dots")).toBeNull();
    tap(shadow.querySelector(".pc-up"));
    expect(optionsOnDial(shadow)).toEqual(SOUND_OPTIONS);
  });

  it("warns about a wrong value and takes the default", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(between(angles(mount({ level_dots: "knob", level_dots_side: "left" })), 0, 90)).toBe(true);
    expect(warn.mock.calls.map((call) => call[0]).join("\n")).toMatch(/level_dots must be one of.*level_dots_side must be one of/s);
  });

  it("keeps the middles of all dots on the same ring: the lit dot only grows round its middle", () => {
    const css = rotiferaCss();
    expect(css).toMatch(/\.rf-dot\.on \{ opacity: 1; --rf-s: 1\.3; \}/);
    expect(css).toMatch(/translateY\(calc\(-1 \* var\(--rf-r\)\)\) scale\(var\(--rf-s, 1\)\)/);
    expect(css).not.toMatch(/--rf-lift/);
  });

  it("places the ring at the rest place of the handle and moves only transform and opacity", () => {
    const css = rotiferaCss();
    expect(css).toMatch(/\.rf-dots \{ position: absolute; left: var\(--rt-cx\); top: var\(--rt-cy\);/);
    expect(css).toMatch(/\.rf-dot \{[^}]*transform: rotate\(var\(--rf-a\)\) translateY\(/);
    expect(css).toMatch(/\.rf-dot \{[^}]*transition: opacity 150ms, transform 150ms;/);
  });
});

describe("rotiferashift slide of the cross arm", () => {
  it("fades a gone arm out and moves it towards the handle instead of hiding it at once", () => {
    const css = rotiferaCss();
    expect(css).toMatch(/\.pc-x\.gone, \.k-path-x\.gone \{ opacity: 0; visibility: hidden; pointer-events: none;/);
    expect(css).not.toMatch(/\.gone[^{]*\{ display: none/);
    expect(css).toContain(".pc-up.gone, .tr-x.tr-h .k-path-up.gone { transform: translateY(8px); }");
    expect(css).toContain(".pc-right.gone, .tr-x.tr-v .k-path-right.gone { transform: translateX(-8px); }");
    expect(css).toContain("prefers-reduced-motion");
  });

  it("starts without the slide (no .rf-ready) and switches it on after the first paint", () => {
    const shadow = mount();
    expect(shadow.querySelector(".tr").classList.contains("rf-ready")).toBe(false);
    vi.advanceTimersByTime(60);
    expect(shadow.querySelector(".tr").classList.contains("rf-ready")).toBe(true);
  });

  it("keeps the dot of an inactive level readable (opacity 0.5 or more)", () => {
    expect(rotiferaCss()).toMatch(/\.rf-dot \{[^}]*opacity: 0\.5;/);
  });

  it("keeps a gone arm out of reach: class gone, no tab stop, no label", () => {
    const shadow = mount({ start_level: 1 });
    tap(shadow.querySelector(".pc-up"));
    const up = shadow.querySelector(".pc-up");
    expect(up.classList.contains("gone")).toBe(true);
    expect(up.tabIndex).toBe(-1);
    expect(up.getAttribute("aria-label")).toBe("");
  });
});

describe("rotiferashift levels", () => {
  it("switches to the next level with a tap on the end arm: its options, its option, no service call", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-up"));
    expect(hass.callService).not.toHaveBeenCalled();
    expect(optionsOnDial(shadow)).toEqual(SOUND_OPTIONS);
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Mid");
    expect(shadow.querySelector(".k-opt.on").dataset.option).toBe("Mid");
    expect(shadow.querySelector(".k-sr").textContent).toBe("Sound: Mid");
  });

  it("switches to the previous level with a tap on the start arm", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-down"));
    expect(optionsOnDial(shadow)).toEqual(SETTINGS_OPTIONS);
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Beta");
  });

  it("moves the arrows with the level: the names behind the cross arms, the dot, the dimmed arm at the end", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-up"));
    expect(nameOf(shadow, "down")).toBe("Default");
    // At the end of the levels the arm is gone: no arm, no groove, the strip across stops at the handle.
    expect(shadow.querySelector(".pc-up").classList.contains("gone")).toBe(true);
    expect(shadow.querySelector(".k-path-up").classList.contains("gone")).toBe(true);
    expect(shadow.querySelector(".tr").classList.contains("no-up")).toBe(true);
    expect(shadow.querySelector(".pc-down").classList.contains("gone")).toBe(false);
    expect([...shadow.querySelectorAll(".rf-dot")].map((dot) => dot.classList.contains("on"))).toEqual([false, false, true]);
  });

  it("stops at the ends: the levels do not wrap", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-up"));
    tap(shadow.querySelector(".pc-up"));
    expect(optionsOnDial(shadow)).toEqual(SOUND_OPTIONS);
    tap(shadow.querySelector(".pc-down"));
    tap(shadow.querySelector(".pc-down"));
    tap(shadow.querySelector(".pc-down"));
    expect(optionsOnDial(shadow)).toEqual(SETTINGS_OPTIONS);
    expect(shadow.querySelector(".pc-down").classList.contains("gone")).toBe(true);
    expect(shadow.querySelector(".tr").classList.contains("no-down")).toBe(true);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("goes back and forth: Default, Sound, Default, Settings", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-up"));
    tap(shadow.querySelector(".pc-down"));
    expect(optionsOnDial(shadow)).toEqual(DEFAULT_OPTIONS);
    tap(shadow.querySelector(".pc-down"));
    expect(optionsOnDial(shadow)).toEqual(SETTINGS_OPTIONS);
  });

  it("switches with the arrow keys across the bar (up: next level, down: previous)", () => {
    const shadow = mount();
    key(shadow, "ArrowUp");
    expect(optionsOnDial(shadow)).toEqual(SOUND_OPTIONS);
    key(shadow, "ArrowDown");
    key(shadow, "ArrowDown");
    expect(optionsOnDial(shadow)).toEqual(SETTINGS_OPTIONS);
  });

  it("lights the arm and the handle when the level changes", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-up"));
    expect(shadow.querySelector(".pc-up").classList.contains("fire")).toBe(true);
    expect(shadow.querySelector(".knob").classList.contains("fire")).toBe(true);
  });

  it("keeps the level when the state changes, and shows the state of the active level", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-up"));
    hass = withState(hass, SOUND, "High", { options: SOUND_OPTIONS });
    card.hass = hass;
    expect(optionsOnDial(shadow)).toEqual(SOUND_OPTIONS);
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("High");
    // The state of a level that is not on does not show.
    hass = withState(hass, DEFAULT, "Six", { options: DEFAULT_OPTIONS });
    card.hass = hass;
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("High");
  });

  it("starts at start_level again after the card is set up again (the level is no setting)", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-up"));
    card.setConfig({ type: "custom:slabton-card", mode: "rotifera", levels: LEVELS, start_level: 1 });
    expect(optionsOnDial(shadow)).toEqual(DEFAULT_OPTIONS);
  });

  it("moves the handle across the bar while it is slid, and switches the level on release", () => {
    const shadow = mount();
    const knob = shadow.querySelector(".knob");
    pointer(knob, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(knob, "pointermove", { clientX: 0, clientY: -20 });
    expect(knob.style.getPropertyValue("--tr-y")).toBe("-20px");
    expect(knob.style.getPropertyValue("--tr-x")).toBe("0px");
    pointer(knob, "pointerup", { clientX: 0, clientY: -20 });
    expect(optionsOnDial(shadow)).toEqual(SOUND_OPTIONS);
    expect(knob.style.getPropertyValue("--tr-y")).toBe("0px");
  });

  it("lets the fill of the long arm start nearer the middle of the handle while the handle sits off the bar, and at the old place again after", () => {
    const shadow = mount();
    const knob = shadow.querySelector(".knob");
    const tr = shadow.querySelector(".tr");
    const fromAtRest = Number.parseInt(rotaryVars(normalizeConfig({ type: "custom:slabton-card", mode: "rotifera", levels: LEVELS, start_level: 1 }))["--rt-fill-from"], 10);
    pointer(knob, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(knob, "pointermove", { clientX: 0, clientY: -30 });
    const fromOff = Number.parseInt(tr.style.getPropertyValue("--rt-fill-from"), 10);
    expect(fromOff).toBeLessThan(fromAtRest);
    pointer(knob, "pointerup", { clientX: 0, clientY: -30 });
    expect(Number.parseInt(tr.style.getPropertyValue("--rt-fill-from"), 10)).toBe(fromAtRest);
  });

  it("does not move the handle towards a cross arm that leads nowhere, and does nothing on release", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-up"));
    const knob = shadow.querySelector(".knob");
    pointer(knob, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(knob, "pointermove", { clientX: 0, clientY: -20 });
    expect(knob.style.getPropertyValue("--tr-y")).toBe("0px");
    pointer(knob, "pointerup", { clientX: 0, clientY: -20 });
    expect(optionsOnDial(shadow)).toEqual(SOUND_OPTIONS);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("treats a cross arm that is held like a tap: one level on, no repeat, no action", () => {
    const shadow = mount({ start_level: 0 });
    const arm = shadow.querySelector(".pc-up");
    pointer(arm, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS + REPEAT_MS * 3);
    pointer(arm, "pointerup", {});
    expect(hass.callService).not.toHaveBeenCalled();
    expect(optionsOnDial(shadow)).toEqual(DEFAULT_OPTIONS);
  });

  it("can switch the level while the entity of the active level is unavailable", () => {
    const shadow = mount({}, { ...states(), [DEFAULT]: makeState(DEFAULT, "unavailable", { options: DEFAULT_OPTIONS }) });
    expect(shadow.querySelector(".root").classList.contains("blocked")).toBe(true);
    tap(shadow.querySelector(".pc-up"));
    expect(optionsOnDial(shadow)).toEqual(SOUND_OPTIONS);
    expect(shadow.querySelector(".root").classList.contains("blocked")).toBe(false);
  });
});

describe("rotiferashift options of a level", () => {
  it("turns the select of the active level and sends the option to its entity", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-right"));
    expectCall("input_select", DEFAULT, "Three");
    tap(shadow.querySelector(".pc-up"));
    tap(shadow.querySelector(".pc-right"));
    expectCall("select", SOUND, "High");
    tap(shadow.querySelector(".pc-down"));
    tap(shadow.querySelector(".pc-down"));
    tap(shadow.querySelector(".pc-left"));
    expectCall("input_select", SETTINGS, "Alpha");
  });

  it("steps back with the short arm and wraps at the ends of the options, within the level", () => {
    const shadow = mount({}, { ...states(), [DEFAULT]: makeState(DEFAULT, "One", { options: DEFAULT_OPTIONS }) });
    tap(shadow.querySelector(".pc-left"));
    expectCall("input_select", DEFAULT, "Six");
  });

  it("drops an option that was sent and has not come back when the level changes", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-right"));
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Three");
    tap(shadow.querySelector(".pc-up"));
    tap(shadow.querySelector(".pc-down"));
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Two");
  });

  it("drops a tap on the handle that waits for its double when the level changes", () => {
    const shadow = mount();
    tap(shadow.querySelector(".knob"));
    tap(shadow.querySelector(".pc-up"));
    vi.advanceTimersByTime(1000);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("steps on with a tap on the handle, in the active level", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-up"));
    tap(shadow.querySelector(".knob"));
    vi.advanceTimersByTime(1000);
    expectCall("select", SOUND, "High");
  });

  it("takes the texts, icons and show of the level, not of the others", () => {
    const shadow = mount({
      levels: [
        { entity: SETTINGS, labels: { Beta: "Second" } },
        { entity: DEFAULT, show: "icon", icons: { Two: "mdi:numeric-2" } },
        LEVELS[2],
      ],
    });
    expect(shadow.querySelector('.k-opt[data-option="Two"] ha-icon').getAttribute("icon")).toBe("mdi:numeric-2");
    expect(shadow.querySelector(".pc-right .pc-i").getAttribute("icon")).toBe("mdi:numeric-2");
    tap(shadow.querySelector(".pc-down"));
    expect(shadow.querySelector('.k-opt[data-option="Beta"] .o-t').textContent).toBe("Second");
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Second");
    expect(shadow.querySelectorAll(".k-opt ha-icon.o-i")).toHaveLength(0);
  });

  it("turns each level its own way with direction: left, shared by all levels", () => {
    const shadow = mount({ rotiferashift: { direction: "left" } });
    expect(shadow.querySelector(".pc-left .pc-t").textContent).toBe("Two");
    tap(shadow.querySelector(".pc-left"));
    expectCall("input_select", DEFAULT, "Three");
    tap(shadow.querySelector(".pc-up"));
    expect(shadow.querySelector(".pc-left .pc-t").textContent).toBe("Mid");
  });

  it("runs the hold action of the level when its long arm is held, and repeats the step in a level without one", () => {
    const hold = { action: "perform-action", perform_action: "script.reset_default" };
    const shadow = mount({ levels: [LEVELS[0], { ...LEVELS[1], hold_action: hold }, LEVELS[2]] });
    const longArm = shadow.querySelector(".pc-right");
    pointer(longArm, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS + REPEAT_MS * 3);
    pointer(longArm, "pointerup", {});
    expect(hass.callService).toHaveBeenCalledTimes(1);
    expect(hass.callService).toHaveBeenCalledWith("script", "reset_default", {}, undefined);
    hass.callService.mockClear();
    tap(shadow.querySelector(".pc-up"));
    pointer(longArm, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS + REPEAT_MS);
    pointer(longArm, "pointerup", {});
    expect(hass.callService.mock.calls.length).toBeGreaterThan(1);
    expect(hass.callService).toHaveBeenLastCalledWith("select", "select_option", expect.anything(), { entity_id: SOUND });
  });

  it("opens more-info of the select of the level with a more-info hold action without an entity", () => {
    const shadow = mount({ levels: [LEVELS[0], { ...LEVELS[1], hold_action: { action: "more-info" } }, LEVELS[2]] });
    const seen = vi.fn();
    card.addEventListener("hass-more-info", seen);
    const longArm = shadow.querySelector(".pc-right");
    pointer(longArm, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS + 1);
    pointer(longArm, "pointerup", {});
    expect(seen).toHaveBeenCalledTimes(1);
    expect(seen.mock.calls[0][0].detail.entityId).toBe(DEFAULT);
  });

  it("says once per entity that it has more options than the dial turns through", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const ten = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
    mount({}, { ...states(), [DEFAULT]: makeState(DEFAULT, "1", { options: ten }) });
    card.hass = withState(hass, DEFAULT, "2", { options: ten });
    expect(warn.mock.calls.filter((call) => /first 8/.test(call[0]))).toHaveLength(1);
  });

  it("updates for a change of any level (a level that is not on may change its name)", () => {
    const shadow = mount({ levels: [LEVELS[0], LEVELS[1], { entity: SOUND }] });
    const before = nameOf(shadow, "up");
    card.hass = withState(hass, SOUND, "Mid", { options: SOUND_OPTIONS, friendly_name: "Changed" });
    expect(nameOf(shadow, "up")).not.toBe(before);
  });
});

describe("rotiferashift editor form", () => {
  const names = (schema) => schema.flatMap((item) => (item.schema ? names(item.schema) : [item.name]));

  it("has the sizes, the cross arm length and the start level, but no entity (every level has its own)", () => {
    const fields = names(buildSchema({ mode: "rotifera", levels: LEVELS }));
    expect(fields).toEqual(expect.arrayContaining(["mode", "name", "icon", "orientation", "handle_size", "thickness", "arm_length", "back_arm_length", "level_arm_length", "start_level", "bar_length"]));
    expect(fields).not.toContain("entity");
  });

  it("has the fields of the level dots", () => {
    expect(names(buildSchema({ mode: "rotifera", levels: LEVELS }))).toEqual(expect.arrayContaining(["level_dots", "level_dots_side"]));
  });

  it("leaves a rotaryshift form as it was", () => {
    const fields = names(buildSchema({ mode: "rotary", entity: DEFAULT }));
    expect(fields).toContain("entity");
    expect(fields).not.toContain("level_arm_length");
  });
});
