import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../src/ui/slabton-card.js";
import { SPIN_MS, rotaryVars } from "../../src/ui/rotary.js";
import { fillFrom } from "../../src/ui/rotary-view.js";
import { RING_FONT_PX, RING_MIN_FONT_PX, fitRingText, rotiferaCss } from "../../src/ui/rotifera.js";
import { buildSchema } from "../../src/ui/editor.js";
import { normalizeConfig } from "../../src/core/config.js";
import { MAX_LEVELS, ringOf, rotiferaPad, slotAngle } from "../../src/core/rotifera.js";
import { LONG_PRESS_MS, REPEAT_MS } from "../../src/ui/interaction.js";
import { createHass, makeState, mockRect, pointer, withState } from "../helpers/mock-hass.js";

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
/** Settings, Default, Sound: the cross arm that goes on leads to Sound, the one that goes back to Settings. */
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

/**
 * The declarations of the rules of `css` whose selector is exactly `selector`, as a map `property -> value`: a test reads what a rule says, not
 * the way it is written (spacing, order of the declarations).
 */
function rule(css, selector) {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const found = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((match) => match[1].trim().replace(/\s+/g, " ") === selector);
  const declarations = found.flatMap((match) => match[2].split(";").map((part) => part.trim()).filter(Boolean));
  return Object.fromEntries(declarations.map((part) => [part.slice(0, part.indexOf(":")).trim(), part.slice(part.indexOf(":") + 1).trim()]));
}

/** `count` levels on the three selects, for the tests of the ring: the name says which one it is. */
const manyLevels = (count, extra = () => ({})) => Array.from({ length: count }, (_, index) => ({ name: `Level ${index + 1}`, entity: [SETTINGS, DEFAULT, SOUND][index % 3], ...extra(index) }));

/** The name of the level behind a cross arm: read from the label of the arm, which names the level a tap leads to. */
const nameOf = (shadow, direction) => (shadow.querySelector(`.pc-${direction}`).getAttribute("aria-label") ?? "").replace(/^[^:]*: /, "");

const place = (shadow, index) => shadow.querySelector(`.rf-place[data-level="${index}"]`);
/** The angle in degrees (as set, not wrapped) of the place of a level. */
const angleOf = (shadow, index) => Number.parseFloat(place(shadow, index).style.getPropertyValue("--rf-a"));
const ringOfCard = (extra = {}) => ringOf(normalizeConfig({ type: "custom:slabton-card", mode: "rotifera", levels: LEVELS, ...extra }));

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

  it("shows no icon of the card in the middle of the handle: the dot of the axis stays", () => {
    const shadow = mount({ icon: "mdi:cog" });
    expect(shadow.querySelector(".k-sign")).toBeNull();
    expect(shadow.querySelector(".k-fan")).toBeNull();
    expect(shadow.querySelector(".knob > .k-axis")).not.toBeNull();
  });

  it("starts on the first level without start_level", () => {
    const shadow = mount({ start_level: undefined });
    expect(optionsOnDial(shadow)).toEqual(SETTINGS_OPTIONS);
    expect(shadow.querySelector(".pc-right .pc-t").textContent).toBe("Beta");
  });

  it("names the level behind each cross arm in its label: the one before at the start arm, the one after at the end arm", () => {
    const shadow = mount();
    expect(nameOf(shadow, "down")).toBe("Settings");
    expect(nameOf(shadow, "up")).toBe("Sound");
    expect(shadow.querySelector(".pc-down").getAttribute("aria-label")).toBe("Previous level: Settings");
    expect(shadow.querySelector(".pc-up").getAttribute("aria-label")).toBe("Next level: Sound");
  });

  it("puts the labels of the cross arms left (before) and right (after) when the bar is vertical", () => {
    const shadow = mount({ orientation: "vertical" });
    expect(nameOf(shadow, "left")).toBe("Settings");
    expect(nameOf(shadow, "right")).toBe("Sound");
    expect(shadow.querySelector(".pc-left").classList.contains("pc-active")).toBe(true);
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
    card.hass = createHass(states(), { locale: { language: "de" } });
    expect(shadow.querySelector(".pc-up").getAttribute("aria-label")).toBe("Nächste Ebene: Sound");
  });

  it("sizes the card: higher by a cross arm on each side (horizontal), wider when vertical", () => {
    const config = normalizeConfig({ mode: "rotifera", levels: LEVELS });
    const arm = config.level_arm_length;
    const horizontal = rotaryVars(config);
    expect(horizontal).toMatchObject({ "--tr-cross-w": "290px", "--tr-cross-h": `${config.handle_size + 2 * arm}px`, "--rt-cross": `${arm}px`, "--rt-start": "40px", "--rt-end": "110px" });
    const vertical = rotaryVars(normalizeConfig({ mode: "rotifera", levels: LEVELS, orientation: "vertical", level_arm_length: 40 }));
    expect(vertical).toMatchObject({ "--tr-cross-w": "220px", "--tr-cross-h": "290px", "--rt-cross": "40px" });
  });

  it("makes the cross arms as long as the short arm along the bar, unless level_arm_length says otherwise", () => {
    const length = (extra) => normalizeConfig({ mode: "rotifera", levels: LEVELS, ...extra });
    expect(length({})).toMatchObject({ back_arm_length: 40, level_arm_length: 40 });
    expect(length({ back_arm_length: 50 })).toMatchObject({ back_arm_length: 50, level_arm_length: 50 });
    expect(length({ back_arm_length: 50, level_arm_length: 60 })).toMatchObject({ back_arm_length: 50, level_arm_length: 60 });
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
});

describe("rotiferashift room for the ring", () => {
  const padOf = (shadow) => shadow.querySelector(".tr-pad").getAttribute("style");

  it("wraps the bar in a box that holds the room the ring needs: none at the default sizes", () => {
    const shadow = mount();
    expect(shadow.querySelector(".tr-pad > .tr")).not.toBeNull();
    expect(padOf(shadow)).toBe("padding: 0px 0px 0px 0px");
  });

  it("pads the bar by what the petals ask for with level_values: show, and the card grows with it", () => {
    const plain = mount();
    const sizeWithout = card.getCardSize();
    expect(plain.querySelector(".tr-pad")).not.toBeNull();
    card.remove();
    const shadow = mount({ level_values: "show" });
    const { top, right, bottom, left } = rotiferaPad(normalizeConfig({ type: "custom:slabton-card", mode: "rotifera", levels: LEVELS, level_values: "show" }));
    expect(top + right + bottom + left).toBeGreaterThan(0);
    expect(padOf(shadow)).toBe(`padding: ${top}px ${right}px ${bottom}px ${left}px`);
    expect(card.getCardSize()).toBeGreaterThan(sizeWithout);
  });

  it("keeps the sizes of the bar itself: the room is a padding round it, not part of --tr-cross-w / -h", () => {
    const config = normalizeConfig({ mode: "rotifera", levels: LEVELS, level_values: "show" });
    expect(rotaryVars(config)).toMatchObject({ "--tr-cross-w": "290px", "--tr-cross-h": `${config.handle_size + 2 * config.level_arm_length}px` });
  });
});

describe("rotiferashift level ring", () => {
  it("lies round the handle, inside the bar, in front of the handle in the markup", () => {
    const shadow = mount();
    expect(shadow.querySelector(".tr > .rf-under")).not.toBeNull();
    expect(shadow.querySelector(".root > .rf-dots")).toBeNull();
    expect(shadow.querySelector(".tr > .rf-under > .rf-dots").parentElement.nextElementSibling.classList.contains("knob")).toBe(true);
    expect(shadow.querySelector(".rf-dots").getAttribute("aria-hidden")).toBe("true");
  });

  it("draws a band for each of the four quarters and one place for each level, and no marks of the old kind", () => {
    const shadow = mount();
    expect([...shadow.querySelectorAll(".rf-arc")].map((band) => band.getAttribute("data-quarter"))).toEqual(["0", "1", "2", "3"]);
    for (const band of shadow.querySelectorAll(".rf-arc")) {
      expect(band.getAttribute("d")).toMatch(/^M -?[\d.]+ -?[\d.]+ A [\d.]+ [\d.]+ 0 0 [01] -?[\d.]+ -?[\d.]+ L -?[\d.]+ -?[\d.]+ A [\d.]+ [\d.]+ 0 0 [01] -?[\d.]+ -?[\d.]+ Z$/);
    }
    expect(shadow.querySelectorAll(".rf-place")).toHaveLength(3);
    expect(shadow.querySelectorAll(".rf-dot")).toHaveLength(0);
  });

  it(`gives up to ${MAX_LEVELS} levels a place each`, () => {
    expect(mount({ levels: manyLevels(MAX_LEVELS) }).querySelectorAll(".rf-place")).toHaveLength(MAX_LEVELS);
  });

  it("puts the active level on the active arm (angle 0 above a horizontal bar) and the next one a place further, clockwise with ltr", () => {
    const shadow = mount({ level_direction: "ltr" });
    const ring = ringOfCard();
    expect(angleOf(shadow, 1)).toBeCloseTo(0, 0);
    expect(angleOf(shadow, 2)).toBeCloseTo(ring.places[1], 0);
    expect(angleOf(shadow, 0)).toBeCloseTo(slotAngle(ring, -1), 0);
    expect(place(shadow, 1).classList.contains("rf-active")).toBe(true);
    expect(place(shadow, 1).dataset.slot).toBe("0");
    expect(place(shadow, 2).dataset.slot).toBe("1");
    expect(place(shadow, 0).dataset.slot).toBe("9");
  });

  it("empties a place that a cross arm shows: the arm carries the level there (slot 0 and slot 5)", () => {
    const shadow = mount({ levels: manyLevels(6), start_level: 0 });
    expect([...shadow.querySelectorAll(".rf-place")].map((el) => el.classList.contains("rf-arm"))).toEqual([true, false, false, false, false, true]);
  });

  it("runs the other way round with level_direction: rtl", () => {
    const shadow = mount({ level_direction: "rtl" });
    const ring = ringOfCard();
    expect(angleOf(shadow, 2)).toBeCloseTo(-ring.places[1], 0);
    expect(angleOf(shadow, 0)).toBeCloseTo(-slotAngle(ring, -1), 0);
  });

  it("starts at the arm below a horizontal bar with level_arm_side: end, and at the left arm of a vertical bar", () => {
    const below = mount({ level_arm_side: "end", level_direction: "ltr" });
    expect(angleOf(below, 1)).toBeCloseTo(180, 0);
    expect(angleOf(below, 2)).toBeCloseTo(180 + ringOfCard().places[1], 0);
    expect(below.querySelector(".pc-down").classList.contains("pc-active")).toBe(true);
    card.remove();
    const vertical = mount({ orientation: "vertical" });
    expect(angleOf(vertical, 1)).toBeCloseTo(270, 0);
    expect(vertical.querySelector(".pc-left").classList.contains("pc-active")).toBe(true);
  });

  it("lays the ring out by the size of the handle and the bar: the same radius in the style", () => {
    const radius = (shadow) => Number.parseFloat(shadow.querySelector(".rf-dots").style.getPropertyValue("--rf-r"));
    expect(radius(mount())).toBeCloseTo(ringOfCard().radius, 0);
    card.remove();
    expect(radius(mount({ handle_size: 100, thickness: 34 }))).toBeCloseTo(ringOfCard({ handle_size: 100, thickness: 34 }).radius, 0);
  });

  it("turns the ring when the level changes: the next level comes to the arm, the others move on one place and do not jump", () => {
    const shadow = mount({ level_direction: "ltr" });
    const ring = ringOfCard();
    tap(shadow.querySelector(".pc-up"));
    expect(angleOf(shadow, 2)).toBeCloseTo(0, 0);
    expect(angleOf(shadow, 1)).toBeCloseTo(slotAngle(ring, -1), 0);
    expect(angleOf(shadow, 0)).toBeCloseTo(slotAngle(ring, -2), 0);
    expect(place(shadow, 2).classList.contains("rf-active")).toBe(true);
    tap(shadow.querySelector(".pc-down"));
    tap(shadow.querySelector(".pc-down"));
    expect(angleOf(shadow, 0)).toBeCloseTo(0, 0);
    expect(angleOf(shadow, 1)).toBeCloseTo(ring.places[1], 0);
  });

  it("keeps the active arm lit and the other cross arm empty or on the level half a ring away", () => {
    const shadow = mount({ levels: manyLevels(6), start_level: 0 });
    expect(shadow.querySelector(".pc-up").classList.contains("pc-active")).toBe(true);
    expect(shadow.querySelector(".pc-down").classList.contains("pc-active")).toBe(false);
    expect(shadow.querySelector(".pc-up .pc-t").textContent).toBe("Level 1");
    expect(shadow.querySelector(".pc-down .pc-t").textContent).toBe("Level 6");
    tap(shadow.querySelector(".pc-up"));
    expect(shadow.querySelector(".pc-up .pc-t").textContent).toBe("Level 2");
    // Level 7 does not exist: the arm across is empty.
    expect(shadow.querySelector(".pc-down .pc-t").hidden).toBe(true);
  });

  it("shows the icon of a level instead of its name: in its arm and on its place", () => {
    const shadow = mount({ levels: [LEVELS[0], { ...LEVELS[1], icon: "mdi:cog" }, LEVELS[2]] });
    expect(shadow.querySelector(".pc-up .pc-i").getAttribute("icon")).toBe("mdi:cog");
    expect(shadow.querySelector(".pc-up .pc-t").hidden).toBe(true);
    expect(place(shadow, 1).hasAttribute("data-icon")).toBe(true);
    expect(place(shadow, 1).querySelector(".rf-ic").hidden).toBe(false);
    expect(place(shadow, 1).querySelector(".rf-i").getAttribute("icon")).toBe("mdi:cog");
    // A level without icon shows its name on the arc of the ring.
    expect(place(shadow, 0).hasAttribute("data-icon")).toBe(false);
    expect(place(shadow, 0).querySelector(".rf-ic").hidden).toBe(true);
    expect(place(shadow, 0).querySelector("textPath").textContent).toBe("Settings");
  });

  it("puts the name in as text, never as markup", () => {
    const shadow = mount({ levels: [{ ...LEVELS[0], name: "<b>x</b>" }, LEVELS[1], LEVELS[2]] });
    expect(place(shadow, 0).querySelector("b")).toBeNull();
    expect(place(shadow, 0).querySelector("textPath").textContent).toContain("<b>");
  });

  it("runs the text of the places in the top half clockwise and in the bottom half the other way, so it reads upright", () => {
    const shadow = mount({ levels: manyLevels(6), start_level: 0 });
    const hrefOf = (index) => place(shadow, index).querySelector("textPath").getAttribute("href");
    const id = shadow.querySelector(".rf-dots").dataset.ring;
    // Slot 1 lies in the upper right quarter, slot 3 in the lower right one.
    expect(hrefOf(1)).toBe(`#${id}-n`);
    expect(hrefOf(3)).toBe(`#${id}-f`);
    expect(shadow.querySelector(`#${id}-n`)).not.toBeNull();
    expect(shadow.querySelector(`#${id}-f`)).not.toBeNull();
  });

  it("flips the petals of the left half of the ring, so that their text reads upright", () => {
    const shadow = mount({ levels: manyLevels(6), start_level: 0, level_direction: "ltr" });
    // Slots 1..4 lie right of the bar's middle line (angle 0..180), slots 6..9 left of it.
    expect([...shadow.querySelectorAll(".rf-place")].map((el) => el.classList.contains("rf-flip"))).toEqual([false, false, false, false, false, false]);
    tap(shadow.querySelector(".pc-up"));
    // After one step level 0 lies one place counter-clockwise of the arm, on the left.
    expect(place(shadow, 0).classList.contains("rf-flip")).toBe(true);
  });

  it("cuts a name that is too long for its place, so it ends with an ellipsis; a short one stays as it is", () => {
    expect(fitRingText("Hi", 200)).toEqual({ text: "Hi", size: RING_FONT_PX });
    const cut = fitRingText("x".repeat(40), 40);
    expect(cut.size).toBe(RING_MIN_FONT_PX);
    expect(cut.text.endsWith("\u2026")).toBe(true);
    expect(cut.text.length).toBeLessThan(40);
    // A name a little too long is set smaller first, and not cut.
    const small = fitRingText("abcdefghij", 45);
    expect(small.text).toBe("abcdefghij");
    expect(small.size).toBeLessThan(RING_FONT_PX);
    expect(small.size).toBeGreaterThanOrEqual(RING_MIN_FONT_PX);
  });

  it("keeps the ring where the handle rests with level_ring: fixed, and lets it follow the handle otherwise", () => {
    expect(mount().querySelector(".rf-dots").classList.contains("rf-fixed")).toBe(false);
    card.remove();
    expect(mount({ level_ring: "fixed" }).querySelector(".rf-dots").classList.contains("rf-fixed")).toBe(true);
  });

  it("says that level_dots and the color of a level were removed, and draws none of them", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const shadow = mount({ level_dots: "icons", levels: [{ ...LEVELS[0], color: "red" }, LEVELS[1], LEVELS[2]] });
    const text = warn.mock.calls.map((call) => call[0]).join("\n");
    expect(text).toMatch(/level_dots was removed in 2\.0\.0/);
    expect(text).toMatch(/levels\[0\]\.color was removed in 2\.0\.0/);
    expect(shadow.querySelector(".rf-dot")).toBeNull();
    expect(shadow.querySelector(".rf-dots").style.getPropertyValue("--rf-c")).toBe("");
  });
});

describe("rotiferashift petals", () => {
  const petal = (shadow, index) => place(shadow, index).querySelector(".rf-petal");

  it("show no value by default: every petal is empty", () => {
    const shadow = mount();
    expect(shadow.querySelector(".rf-dots").classList.contains("rf-values")).toBe(false);
    for (const index of [0, 1, 2]) expect(petal(shadow, index).hidden, String(index)).toBe(true);
  });

  it("show the option each level has set with level_values: show", () => {
    const shadow = mount({ level_values: "show" });
    expect(shadow.querySelector(".rf-dots").classList.contains("rf-values")).toBe(true);
    expect(petal(shadow, 0).hidden).toBe(false);
    expect(petal(shadow, 0).querySelector(".rf-pt").textContent).toBe("Beta");
    expect(petal(shadow, 2).querySelector(".rf-pt").textContent).toBe("Mid");
  });

  it("follow the state of a level that is not on, and use its own texts and icons", () => {
    const shadow = mount({ level_values: "show", levels: [{ ...LEVELS[0], labels: { Beta: "Second" } }, LEVELS[1], { ...LEVELS[2], show: "icon", icons: { High: "mdi:volume-high" } }] });
    expect(petal(shadow, 0).querySelector(".rf-pt").textContent).toBe("Second");
    card.hass = withState(hass, SOUND, "High", { options: SOUND_OPTIONS });
    expect(petal(shadow, 2).querySelector(".rf-pi").getAttribute("icon")).toBe("mdi:volume-high");
    expect(petal(shadow, 2).querySelector(".rf-pi").hidden).toBe(false);
    expect(petal(shadow, 2).querySelector(".rf-pt").hidden).toBe(true);
  });

  it("have no petal for a level without a usable state: unavailable, or an option the select does not list", () => {
    const shadow = mount({ level_values: "show" }, { ...states(), [SOUND]: makeState(SOUND, "unavailable", { options: SOUND_OPTIONS }) });
    expect(petal(shadow, 2).hidden).toBe(true);
    expect(petal(shadow, 0).hidden).toBe(false);
    card.hass = withState(hass, SETTINGS, "Unknown", { options: SETTINGS_OPTIONS });
    expect(petal(shadow, 0).hidden).toBe(true);
  });

  it("are not drawn on the place of the active level or on a place a cross arm shows", () => {
    const css = rotiferaCss();
    expect(rule(css, ".rf-place.rf-arm .rf-petal, .rf-place.rf-active .rf-petal")).toMatchObject({ display: "none" });
  });
});

describe("rotiferashift cross arms at the end of the levels", () => {
  it("dim the arm that leads nowhere, keep it in place and out of reach: no tab stop, no label, aria-disabled", () => {
    const shadow = mount({ start_level: 2 });
    const up = shadow.querySelector(".pc-up");
    expect(up.classList.contains("limit")).toBe(true);
    expect(shadow.querySelector(".k-path-up").classList.contains("limit")).toBe(true);
    expect(up.tabIndex).toBe(-1);
    expect(up.getAttribute("aria-label")).toBe("");
    expect(up.getAttribute("aria-disabled")).toBe("true");
    expect(shadow.querySelector(".pc-down").classList.contains("limit")).toBe(false);
    expect(shadow.querySelector(".pc-up.gone, .tr.no-up")).toBeNull();
  });

  it("stop at the ends: the levels do not wrap by default", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-up"));
    tap(shadow.querySelector(".pc-up"));
    expect(optionsOnDial(shadow)).toEqual(SOUND_OPTIONS);
    tap(shadow.querySelector(".pc-down"));
    tap(shadow.querySelector(".pc-down"));
    tap(shadow.querySelector(".pc-down"));
    expect(optionsOnDial(shadow)).toEqual(SETTINGS_OPTIONS);
    expect(shadow.querySelector(".pc-down").classList.contains("limit")).toBe(true);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("go on round with level_wrap: after the last level comes the first, and no arm is dimmed", () => {
    const shadow = mount({ level_wrap: true, start_level: 2 });
    expect(shadow.querySelector(".pc-up").classList.contains("limit")).toBe(false);
    expect(nameOf(shadow, "up")).toBe("Settings");
    tap(shadow.querySelector(".pc-up"));
    expect(optionsOnDial(shadow)).toEqual(SETTINGS_OPTIONS);
    // The ring ran over the empty places: the first level stands on the arm.
    expect(angleOf(shadow, 0) % 360).toBeCloseTo(0, 0);
    tap(shadow.querySelector(".pc-down"));
    expect(optionsOnDial(shadow)).toEqual(SOUND_OPTIONS);
    expect(angleOf(shadow, 2) % 360).toBeCloseTo(0, 0);
  });
});

describe("rotiferashift fill of the long arm", () => {
  const config = normalizeConfig({ type: "custom:slabton-card", mode: "rotifera", levels: LEVELS });
  const px = (value) => Number.parseInt(value, 10);

  it("starts where the arm meets the round handle at rest, as a rotaryshift does", () => {
    expect(fillFrom(config, 0)).toBe("65px");
    expect(rotaryVars(normalizeConfig({ mode: "rotary", entity: DEFAULT }))["--rt-fill-from"]).toBe("65px");
  });

  it("reaches the corner of the cross, not the round end of the arm, once the handle sits off the bar: no grey piece is left", () => {
    expect(fillFrom(config, 40)).toBe(`${config.thickness / 2}px`);
    expect(fillFrom(config, -40)).toBe(fillFrom(config, 40));
  });

  it("stays at the corner of the cross for a thick bar, where the handle circle no longer reaches the arm at all", () => {
    const thick = { ...config, thickness: 76 };
    expect(fillFrom(thick, 70)).toBe("38px");
    expect(fillFrom(thick, 140)).toBe("38px");
  });

  it("moves from the rest place to the corner without a jump: it never grows while the handle leaves the bar and never passes the corner", () => {
    let before = px(fillFrom(config, 0));
    for (let away = 1; away <= config.level_arm_length; away += 1) {
      const from = px(fillFrom(config, away));
      expect(from).toBeLessThanOrEqual(before);
      expect(from).toBeGreaterThanOrEqual(config.thickness / 2);
      expect(before - from).toBeLessThanOrEqual(6);
      before = from;
    }
  });
});

describe("rotiferashift styles", () => {
  const css = rotiferaCss();

  it("gives the cross arms no tint on hover or click", () => {
    expect(rule(css, ".pc.pc-x:hover, .pc.pc-x.fire")).toMatchObject({ background: "transparent", animation: "none" });
  });

  it("fills the active cross arm in the color of the level, and dims an arm at the end of the levels", () => {
    expect(rule(css, ".pc.pc-x.pc-active, .pc.pc-x.pc-active:hover").background).toContain("--slabton-level-active-color");
    expect(rule(css, ".pc.pc-x.pc-active, .pc.pc-x.pc-active:hover").color).toContain("--slabton-level-active-text-color");
    expect(rule(css, ".pc-x.limit, .k-path-x.limit")).toMatchObject({ opacity: "0.4" });
  });

  it("colors the four bands of the ring on their own, and lets the user set them", () => {
    for (const number of [1, 2, 3, 4]) expect(css).toContain(`--slabton-ring-color-${number}`);
    expect(css).toContain("--slabton-ring-opacity");
    expect(css).toContain("--slabton-ring-text-color");
    expect(css).toContain("--slabton-petal-color");
    expect(css).toContain("--slabton-petal-text-color");
    expect(css).toContain("--slabton-petal-length");
    expect(rule(css, ".rf-seg").fill).toBe("var(--rf-qc, currentColor)");
    expect(css).toContain("--slabton-ring-separator-color");
  });

  it("turns a place by its angle and leaves a place on a cross arm empty", () => {
    expect(rule(css, ".rf-place").transform).toBe("rotate(var(--rf-a))");
    expect(rule(css, ".rf-place.rf-arm")).toMatchObject({ opacity: "0" });
  });

  it("turns the ring at once: nothing on it glides after the arms, only the arms fade", () => {
    for (const selector of [".rf-place", ".rf-ic", ".rf-petal"]) expect(rule(css, selector).transition, selector).toBeUndefined();
    expect(rule(css, ".pc-x, .k-path-x").transition).toMatch(/^opacity /);
  });

  it("places the ring at the rest place of the handle and slides it with the handle, unless it is fixed", () => {
    expect(rule(css, ".rf-under")).toMatchObject({ position: "absolute", left: "var(--rt-cx)", top: "var(--rt-cy)" });
    expect(rule(css, ".rf-dots").transform).toBe("translate(var(--rt-kx, 0px), var(--rt-ky, 0px))");
    expect(rule(css, ".rf-dots.rf-fixed")).toMatchObject({ transform: "none" });
    expect(css).toContain(".tr:has(.knob.dragging) .rf-dots { transition: none; }");
  });

  it("turns the icon of a place back by its angle, so the icons stand upright", () => {
    expect(rule(css, ".rf-ic").transform).toBe("rotate(calc(-1 * var(--rf-a)))");
  });

  it("shrinks the icon of a cross arm to its box, so a short arm does not cut it", () => {
    expect(css).toContain(".pc-x .pc-i { --mdc-icon-size: min(calc(var(--tr-thickness) * 0.65), var(--rt-cross), var(--rt-end-box)); }");
  });

  it("puts the icon of an arm into a box as thick as the arm at its outer end, in both orientations", () => {
    expect(css).toContain(".tr-x.tr-h .pc-up .pc-c, .tr-x.tr-h .pc-down .pc-c { height: min(var(--rt-cross), var(--rt-end-box)); }");
    expect(css).toContain(".tr-x.tr-v .pc-left .pc-c, .tr-x.tr-v .pc-right .pc-c { width: min(var(--rt-cross), var(--rt-end-box)); }");
  });

  it("does not retract the cross arms any more: no gone / no-* classes", () => {
    expect(css).not.toMatch(/\.gone/);
    expect(css).not.toMatch(/\.no-(up|down|left|right)/);
    expect(css).toContain("prefers-reduced-motion");
  });

  it("starts without the slide (no .rf-ready) and switches it on after the first paint", () => {
    const shadow = mount();
    expect(shadow.querySelector(".tr").classList.contains("rf-ready")).toBe(false);
    vi.advanceTimersByTime(60);
    expect(shadow.querySelector(".tr").classList.contains("rf-ready")).toBe(true);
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

  it("moves the labels with the level: the level on the active arm, the name each arm leads to, the dimmed arm at the end", () => {
    const shadow = mount();
    tap(shadow.querySelector(".pc-up"));
    expect(shadow.querySelector(".pc-up .pc-t").textContent).toBe("Sound");
    expect(nameOf(shadow, "down")).toBe("Default");
    expect(shadow.querySelector(".pc-up").classList.contains("limit")).toBe(true);
    expect(shadow.querySelector(".pc-down").classList.contains("limit")).toBe(false);
    expect(shadow.querySelector(".pc-up").classList.contains("pc-active")).toBe(true);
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
    expect(angleOf(shadow, 1)).toBeCloseTo(0, 0);
  });

  it("moves the handle across the bar while it is slid, and switches the level on release", () => {
    const shadow = mount();
    const knob = shadow.querySelector(".knob");
    pointer(knob, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(knob, "pointermove", { clientX: 0, clientY: -20 });
    expect(knob.style.getPropertyValue("--tr-y")).toBe("-20px");
    expect(knob.style.getPropertyValue("--tr-x")).toBe("0px");
    // The ring goes with the handle.
    expect(shadow.querySelector(".tr").style.getPropertyValue("--rt-ky")).toBe("-20px");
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

describe("rotiferashift rules of a level (states)", () => {
  const DOOR = "binary_sensor.door";
  const segments = (shadow) => [...shadow.querySelectorAll(".rf-seg")];
  const ruledSlots = (shadow) => segments(shadow).flatMap((segment, slot) => (segment.classList.contains("rf-ruled") ? [slot] : []));
  const soundRule = (rule) => [LEVELS[0], LEVELS[1], { ...LEVELS[2], states: [rule] }];

  it("fills the segment of the level with the color of the rule that fits: slot 1 carries the level after the active one", () => {
    const shadow = mount({ levels: soundRule({ value: "Mid", color: "red" }) });
    expect(ruledSlots(shadow)).toEqual([1]);
    expect(segments(shadow)[1].style.getPropertyValue("--rf-rc")).toBe("red");
    expect(place(shadow, 2).classList.contains("rf-ruled")).toBe(true);
    expect(place(shadow, 0).classList.contains("rf-ruled")).toBe(false);
  });

  it("takes the color away when the rule stops fitting", () => {
    const shadow = mount({ levels: soundRule({ value: "Mid", color: "red", animation: "pulse" }) });
    expect(segments(shadow)[1].classList.contains("rf-pulse")).toBe(true);
    card.hass = withState(hass, SOUND, "High", { options: SOUND_OPTIONS });
    expect(ruledSlots(shadow)).toEqual([]);
    expect(segments(shadow)[1].style.getPropertyValue("--rf-rc")).toBe("");
    expect(segments(shadow)[1].classList.contains("rf-pulse")).toBe(false);
    expect(place(shadow, 2).classList.contains("rf-ruled")).toBe(false);
  });

  it("lets the color turn with the ring: after a step the level stands on another segment", () => {
    const shadow = mount({ levels: soundRule({ value: "Mid", color: "red" }) });
    tap(shadow.querySelector(".pc-up"));
    expect(ruledSlots(shadow)).toEqual([0]);
  });

  it("runs pulse and blink on the segment", () => {
    const shadow = mount({ levels: soundRule({ value: "Mid", color: "red", animation: "blink" }) });
    expect(segments(shadow)[1].classList.contains("rf-blink")).toBe(true);
    expect(segments(shadow)[1].classList.contains("rf-pulse")).toBe(false);
  });

  it("shows the icon of the rule on the place of the level, and the own icon again afterwards", () => {
    const levels = [LEVELS[0], LEVELS[1], { ...LEVELS[2], icon: "mdi:volume-high", states: [{ value: "Mid", icon: "mdi:alert" }] }];
    const shadow = mount({ levels });
    expect(place(shadow, 2).querySelector(".rf-i").getAttribute("icon")).toBe("mdi:alert");
    // Only the place of the ring changes: the arm keeps the icon of the level.
    tap(shadow.querySelector(".pc-up"));
    expect(shadow.querySelector(".pc-up .pc-i").getAttribute("icon")).toBe("mdi:volume-high");
    card.hass = withState(hass, SOUND, "High", { options: SOUND_OPTIONS });
    expect(place(shadow, 2).querySelector(".rf-i").getAttribute("icon")).toBe("mdi:volume-high");
  });

  it("reads another entity for a rule and redraws when it changes", () => {
    const levels = [{ ...LEVELS[0], states: [{ entity: DOOR, value: "on", color: "orange" }] }, LEVELS[1], LEVELS[2]];
    const shadow = mount({ levels }, { ...states(), [DOOR]: makeState(DOOR, "off") });
    expect(ruledSlots(shadow)).toEqual([]);
    expect(card._entities().sort()).toEqual([DOOR, DEFAULT, SETTINGS, SOUND].sort());
    card.hass = withState(hass, DOOR, "on");
    // Settings is the level before the active one: slot 9.
    expect(ruledSlots(shadow)).toEqual([9]);
  });

  it("does not draw a badge on a ring place: a rule asks for no badge there", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const shadow = mount({ levels: soundRule({ value: "Mid", badge: true }) });
    expect(shadow.querySelector(".o-b")).toBeNull();
    expect(ruledSlots(shadow)).toEqual([]);
  });

  it("keeps the band faint per segment, so a ruled segment can be strong: the opacity sits on the segment, not on the group", () => {
    const css = rotiferaCss();
    expect(rule(css, ".rf-seg")["fill-opacity"]).toBe("var(--slabton-ring-opacity, 0.16)");
    expect(rule(css, ".rf-seg.rf-ruled")).toMatchObject({ fill: "var(--rf-rc)", "fill-opacity": "1" });
    expect(rule(css, ".rf-segs").opacity).toBeUndefined();
    expect(rule(css, ".rf-seg.rf-pulse").animation).toContain("slabton-rf-pulse");
    expect(rule(css, ".rf-seg.rf-blink").animation).toContain("slabton-rf-blink");
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{[^}]*\}[^}]*\.rf-seg \{ animation: none !important/);
  });
});

describe("rotiferashift cross arm without a level to go to", () => {
  const cutOf = (shadow) => ["up", "down", "left", "right"].filter((direction) => shadow.querySelector(".tr").classList.contains(`tr-cut-${direction}`));

  it("takes the arm away at the start of the levels: arm, groove and the corners of the crossing", () => {
    const shadow = mount({ start_level: 0 });
    expect(cutOf(shadow)).toEqual(["down"]);
    const down = shadow.querySelector(".pc-down");
    expect(down.classList.contains("cut")).toBe(true);
    expect(down.getAttribute("aria-hidden")).toBe("true");
    expect(shadow.querySelector(".k-path-down").classList.contains("cut")).toBe(true);
    expect(shadow.querySelector(".pc-up").classList.contains("cut")).toBe(false);
    expect(shadow.querySelector(".pc-up").hasAttribute("aria-hidden")).toBe(false);
  });

  it("brings the arm back as soon as there is a level behind it", () => {
    const shadow = mount({ start_level: 0 });
    tap(shadow.querySelector(".pc-up"));
    expect(cutOf(shadow)).toEqual([]);
    expect(shadow.querySelector(".pc-down").classList.contains("cut")).toBe(false);
    expect(shadow.querySelector(".pc-down").hasAttribute("aria-hidden")).toBe(false);
  });

  it("keeps the arm of the active level at the end of the levels, dimmed, never gone", () => {
    const shadow = mount({ start_level: 2 });
    expect(shadow.querySelector(".pc-up").classList.contains("limit")).toBe(true);
    expect(shadow.querySelector(".pc-up").classList.contains("cut")).toBe(false);
    // Its groove and the corners of the crossing on that side go: there is no way up.
    expect(shadow.querySelector(".k-path-up").classList.contains("cut")).toBe(true);
    expect(shadow.querySelector(".tr").classList.contains("tr-end-up")).toBe(true);
    expect(shadow.querySelector(".tr").classList.contains("tr-end-down")).toBe(false);
    expect(cutOf(shadow)).toEqual([]);
  });

  it("keeps an arm that carries the level half a ring away, dimmed, though no step leads that way", () => {
    const shadow = mount({ levels: manyLevels(6), start_level: 0 });
    const down = shadow.querySelector(".pc-down");
    expect(down.textContent).toContain("Level 6");
    expect(down.classList.contains("limit")).toBe(true);
    expect(down.classList.contains("cut")).toBe(false);
    expect(down.hasAttribute("aria-hidden")).toBe(false);
    expect(cutOf(shadow)).toEqual([]);
    // There is still no way down: the groove of that side goes.
    expect(shadow.querySelector(".k-path-down").classList.contains("cut")).toBe(true);
  });

  it("keeps that arm at the other end too (level_arm_side: end)", () => {
    const shadow = mount({ levels: manyLevels(6), start_level: 5, level_arm_side: "end" });
    const up = shadow.querySelector(".pc-up");
    expect(up.textContent).toContain("Level 1");
    expect(up.classList.contains("cut")).toBe(false);
    expect(cutOf(shadow)).toEqual([]);
  });

  it("cuts the arm at the other end when the active level is on the other arm (level_arm_side: end)", () => {
    const shadow = mount({ start_level: 2, level_arm_side: "end" });
    expect(cutOf(shadow)).toEqual(["up"]);
    expect(shadow.querySelector(".pc-down").classList.contains("pc-active")).toBe(true);
    expect(shadow.querySelector(".pc-down").classList.contains("cut")).toBe(false);
  });

  it("works across a vertical bar: the arm on the right is gone at the last level", () => {
    const shadow = mount({ orientation: "vertical", start_level: 2 });
    expect(cutOf(shadow)).toEqual(["right"]);
    expect(shadow.querySelector(".pc-right").classList.contains("cut")).toBe(true);
    expect(shadow.querySelector(".pc-left").classList.contains("pc-active")).toBe(true);
  });

  it("cuts nothing when the levels go on round (level_wrap)", () => {
    expect(cutOf(mount({ start_level: 0, level_wrap: true }))).toEqual([]);
  });

  it("ends the bar across flush with the bar along, and keeps the size of the card", () => {
    const css = rotiferaCss();
    expect(rule(css, ".pc-x.cut, .k-path-x.cut")).toMatchObject({ opacity: "0" });
    expect(rule(css, ".pc-x.cut")).toMatchObject({ "pointer-events": "none" });
    expect(rule(css, ".tr-x.tr-cut-up")["--rt-cut-t"]).toBe("calc((var(--tr-cross-h) - var(--tr-thickness)) / 2)");
    expect(rule(css, ".tr-x.tr-cut-down")["--rt-cut-b"]).toBe("calc((var(--tr-cross-h) - var(--tr-thickness)) / 2)");
    expect(rule(css, ".tr-x.tr-cut-left")["--rt-cut-l"]).toBe("calc((var(--tr-cross-w) - var(--tr-thickness)) / 2)");
    expect(rule(css, ".tr-x.tr-cut-right")["--rt-cut-r"]).toBe("calc((var(--tr-cross-w) - var(--tr-thickness)) / 2)");
    expect(rule(css, ".tr-x.tr-h .tr-bg .v, .tr-x.tr-h .tr-edge.v")["clip-path"]).toBe("inset(var(--rt-cut-t, 0px) 0 var(--rt-cut-b, 0px) 0)");
    expect(rule(css, ".tr-x.tr-v .tr-bg .h, .tr-x.tr-v .tr-edge.h")["clip-path"]).toBe("inset(0 var(--rt-cut-r, 0px) 0 var(--rt-cut-l, 0px))");
  });

  it("keeps the size of the card: the vars of the card are the same with and without a cut arm", () => {
    const sizes = (start) => {
      const config = normalizeConfig({ type: "custom:slabton-card", mode: "rotifera", levels: LEVELS, start_level: start });
      return rotaryVars(config);
    };
    expect(sizes(0)).toEqual(sizes(1));
  });

  it("hides the corners of the crossing on the side of the cut arm", () => {
    const css = rotiferaCss();
    expect(css).toContain(".tr-end-up .k-fl-tl, .tr-end-up .k-fl-tr, .tr-end-down .k-fl-bl, .tr-end-down .k-fl-br");
    expect(css).toContain(".tr-end-left .k-fl-tl, .tr-end-left .k-fl-bl, .tr-end-right .k-fl-tr, .tr-end-right .k-fl-br { opacity: 0; }");
  });
});

describe("rotiferashift hover texts", () => {
  it("names the level on a cross arm that shows its icon", () => {
    const shadow = mount({ levels: [LEVELS[0], { ...LEVELS[1], icon: "mdi:cog" }, LEVELS[2]] });
    expect(shadow.querySelector(".pc-up").getAttribute("title")).toBe("Default");
    // No icon, no hover text: the arm shows the name itself, or nothing.
    expect(shadow.querySelector(".pc-down").hasAttribute("title")).toBe(false);
  });

  it("names a place of the ring that a tap reaches (direct_select) and shows an icon: level and option", () => {
    const shadow = mount({ levels: [{ ...LEVELS[0], icon: "mdi:cog" }, LEVELS[1], LEVELS[2]] });
    expect(place(shadow, 0).querySelector(".rf-hit").getAttribute("title")).toBe("Settings: Beta");
    card.hass = withState(hass, SETTINGS, "Gamma", { options: SETTINGS_OPTIONS });
    expect(place(shadow, 0).querySelector(".rf-hit").getAttribute("title")).toBe("Settings: Gamma");
    // A place with a text on the ring has no hover text.
    expect(place(shadow, 2).querySelector(".rf-hit").hasAttribute("title")).toBe(false);
  });

  it("gives the places no hover text without direct_select: they take no pointer then", () => {
    const shadow = mount({ levels: [{ ...LEVELS[0], icon: "mdi:cog" }, LEVELS[1], LEVELS[2]], rotiferashift: { direct_select: false } });
    expect(place(shadow, 0).querySelector(".rf-hit").hasAttribute("title")).toBe(false);
  });

  it("names the short arm, and the long arm when it shows an icon", () => {
    const shadow = mount({ levels: [LEVELS[0], { ...LEVELS[1], show: "icon", icons: { Two: "mdi:numeric-2" } }, LEVELS[2]] });
    expect(shadow.querySelector(".pc-left").getAttribute("title")).toBe("Previous");
    expect(shadow.querySelector(".pc-right").getAttribute("title")).toBe("Two");
    tap(shadow.querySelector(".pc-down"));
    expect(shadow.querySelector(".pc-right").hasAttribute("title")).toBe(false);
  });
});

describe("rotiferashift editor form", () => {
  const names = (schema) => schema.flatMap((item) => (item.schema ? names(item.schema) : [item.name]));

  it("has only the core: the mode, the orientation, the two sizes of the look and the values on the ring, no entity (every level has its own)", () => {
    const fields = names(buildSchema({ mode: "rotifera", levels: LEVELS }));
    expect(fields).toEqual(["mode", "orientation", "handle_size", "thickness", "level_values"]);
  });

  it("leaves the rest to YAML: name, icon, arm lengths, start level, the way of the ring, bar length", () => {
    const fields = names(buildSchema({ mode: "rotifera", levels: LEVELS }));
    for (const name of ["entity", "name", "icon", "arm_length", "back_arm_length", "level_arm_length", "start_level", "level_wrap", "level_direction", "level_arm_side", "level_ring", "bar_length", "level_dots", "level_dots_side"]) {
      expect(fields, name).not.toContain(name);
    }
  });

  it("offers show and hide for the values on the ring", () => {
    const field = buildSchema({ mode: "rotifera", levels: LEVELS }).flatMap((item) => item.schema ?? [item]).find((item) => item.name === "level_values");
    expect(field.selector.select.options.map((option) => option.value)).toEqual(["show", "hide"]);
  });

  it("leaves a rotaryshift form as it was", () => {
    const fields = names(buildSchema({ mode: "rotary", entity: DEFAULT }));
    expect(fields).toContain("entity");
    expect(fields).not.toContain("level_arm_length");
    expect(fields).not.toContain("level_values");
  });
});

describe("rotiferashift direct select", () => {
  const tapAt = (shadow, clientX, clientY) => {
    const knob = shadow.querySelector(".knob");
    pointer(knob, "pointerdown", { clientX, clientY });
    pointer(knob, "pointerup", { clientX, clientY });
  };

  it("selects in the select of the active level, also after a level change", () => {
    const shadow = mount();
    mockRect(shadow.querySelector(".knob"), { width: 140, height: 140 });
    // Default: Two is set and stands right, six options: Five stands left.
    tapAt(shadow, 15, 70);
    expectCall("input_select", DEFAULT, "Five");
    key(shadow, "ArrowUp");
    vi.advanceTimersByTime(SPIN_MS);
    // Sound (the cross arm at the end): Mid stands right, five options: the third after it is at 144 degrees left of the top.
    tapAt(shadow, 38, 26);
    expectCall("select", SOUND, "Max");
  });
});

describe("iteration 1: ring close to the handle, flat arms, direct select on the ring", () => {
  const hit = (shadow, index) => place(shadow, index).querySelector(".rf-hit");

  it("turns the ring clockwise by default when the arm that goes on is pressed", () => {
    const shadow = mount();
    const before = angleOf(shadow, 1);
    tap(shadow.querySelector(".pc-up"));
    expect(angleOf(shadow, 1)).toBeGreaterThan(before);
  });

  it("jumps to the level tapped on the ring without sending anything", () => {
    const shadow = mount({ levels: manyLevels(10), start_level: 0 });
    hit(shadow, 7).dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true }));
    expect(place(shadow, 7).classList.contains("rf-active")).toBe(true);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("jumps from a petal too", () => {
    const shadow = mount({ levels: manyLevels(10), start_level: 0, level_values: "show" });
    place(shadow, 3).querySelector(".rf-petal").dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true }));
    expect(place(shadow, 3).classList.contains("rf-active")).toBe(true);
  });

  it("ignores taps on the ring with direct_select: false", () => {
    const shadow = mount({ levels: manyLevels(10), start_level: 0, rotiferashift: { direct_select: false } });
    hit(shadow, 7).dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true }));
    expect(place(shadow, 0).classList.contains("rf-active")).toBe(true);
    expect(shadow.querySelector(".rf-dots").classList.contains("rf-pick")).toBe(false);
  });

  it("puts the ring close to the handle, and the default cross arms reach at least to its outer edge", () => {
    const config = normalizeConfig({ type: "custom:slabton-card", mode: "rotifera", levels: LEVELS });
    const { band } = ringOf(config);
    expect(config.level_arm_length + config.handle_size / 2).toBeGreaterThanOrEqual(band.outer);
    expect(band.inner - config.handle_size / 2).toBeLessThanOrEqual(3 + 1e-9);
    expect(band.round).toBe(0);
  });

  it("keeps the round outer ends of the cross arms and starts the active arm where the bar starts", () => {
    const css = rotiferaCss();
    expect(css).not.toMatch(/\.pc\.pc-x \{ border-radius/);
    expect(rule(css, ".rf-petal")["border-radius"]).toBe("9999px 9999px 0 0");
    expect(rule(css, ".tr-x.tr-h .pc-up.pc-active")["clip-path"]).toBe("inset(0 0 calc(var(--tr-thickness) / 2) 0)");
    expect(rule(css, ".tr-x.tr-h .pc-down.pc-active")["clip-path"]).toBe("inset(calc(var(--tr-thickness) / 2) 0 0 0)");
  });
});

describe("text on the dial never stands on its head", () => {
  /** Every text of the dial is turned round exactly when it would read from right to left (or downwards) on the screen. */
  const check = (shadow) => {
    const turn = Number.parseFloat(shadow.querySelector(".knob").style.getPropertyValue("--rt-rot"));
    const marks = [...shadow.querySelectorAll(".k-opt")];
    expect(marks.length).toBeGreaterThan(1);
    for (const mark of marks) {
      const angle = (((Number.parseFloat(mark.style.getPropertyValue("--mark-rot")) + turn) % 360) + 360) % 360;
      expect(mark.classList.contains("turned"), `${mark.dataset.option} at ${angle}`).toBe(angle >= 90 && angle < 270);
    }
    expect(marks.some((mark) => mark.classList.contains("turned"))).toBe(true);
  };

  it("on a rotiferashift, horizontal and vertical, after the face has turned", () => {
    const shadow = mount();
    check(shadow);
    card.hass = withState(hass, DEFAULT, "Five");
    check(shadow);
    card.remove();
    check(mount({ orientation: "vertical" }));
  });

  it("on a rotaryshift", () => {
    hass = createHass(states());
    card = document.createElement("slabton-card");
    document.body.append(card);
    card.setConfig({ type: "custom:slabton-card", mode: "rotary", entity: DEFAULT });
    card.hass = hass;
    check(card.shadowRoot);
  });
});

describe("the ring turns as a whole: colors and separators go with the places", () => {
  const segments = (shadow) => [...shadow.querySelectorAll(".rf-seg")];
  const colorsByLevel = (shadow) => [...shadow.querySelectorAll(".rf-place")].map((el) => segments(shadow)[Number(el.dataset.slot)].dataset.color);
  const animate = vi.fn();
  beforeEach(() => { animate.mockClear(); Element.prototype.animate = animate; });
  afterEach(() => { delete Element.prototype.animate; });
  const spins = () => animate.mock.contexts.map((el, call) => ({ el, frames: animate.mock.calls[call][0], options: animate.mock.calls[call][1] }))
    .filter(({ el }) => el.classList.contains("rf-spin"));

  it("has one segment and one separator for each of the ten places, fixed in place and clipped to the four quarters", () => {
    const shadow = mount({ levels: manyLevels(10), start_level: 0 });
    expect(segments(shadow)).toHaveLength(MAX_LEVELS);
    expect(shadow.querySelectorAll(".rf-sep")).toHaveLength(MAX_LEVELS);
    const clip = shadow.querySelector(".rf-arcs clipPath");
    expect(clip.querySelectorAll(".rf-arc")).toHaveLength(4);
    expect(shadow.querySelector(".rf-segs").getAttribute("clip-path")).toBe(`url(#${clip.id})`);
    const before = segments(shadow).map((el) => el.getAttribute("d"));
    tap(shadow.querySelector(".pc-up"));
    expect(segments(shadow).map((el) => el.getAttribute("d"))).toEqual(before);
  });

  it("turns the frame of the segments to the active arm and the way the places count", () => {
    const frames = (extra) => [...mount(extra).querySelectorAll(".rf-frame")].map((el) => el.getAttribute("transform"));
    expect(frames({ level_direction: "ltr" })).toEqual(["rotate(0) scale(1 1)", "rotate(0) scale(1 1)"]);
    expect(frames({ level_direction: "rtl", level_arm_side: "end" })).toEqual(["rotate(180) scale(-1 1)", "rotate(180) scale(-1 1)"]);
  });

  it("keeps the color with the level when the level moves on", () => {
    const shadow = mount({ levels: manyLevels(10), start_level: 0 });
    const colors = ["1", "1", "1", "2", "2", "3", "3", "3", "4", "4"];
    expect(colorsByLevel(shadow)).toEqual(colors);
    tap(shadow.querySelector(".pc-up"));
    expect(colorsByLevel(shadow)).toEqual(colors);
  });

  it("spins band, separators and places together, from one place back to rest", () => {
    const shadow = mount({ levels: manyLevels(10), start_level: 0, level_direction: "ltr" });
    expect(spins()).toHaveLength(0);
    tap(shadow.querySelector(".pc-up"));
    expect(spins()).toHaveLength(3);
    for (const { frames, options } of spins()) {
      expect(frames).toEqual([{ transform: "rotate(36deg)" }, { transform: "rotate(0deg)" }]);
      expect(options).toMatchObject({ duration: SPIN_MS });
    }
  });

  it("spins the other way with level_direction: rtl", () => {
    const shadow = mount({ levels: manyLevels(10), start_level: 0, level_direction: "rtl" });
    tap(shadow.querySelector(".pc-up"));
    expect(spins()[0].frames[0]).toEqual({ transform: "rotate(-36deg)" });
  });

  it("does not spin for a user who asks for reduced motion", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
    const shadow = mount({ levels: manyLevels(10), start_level: 0 });
    tap(shadow.querySelector(".pc-up"));
    expect(animate).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe("rotiferashift ring where an arm is gone", () => {
  const openOf = (shadow) => [...shadow.querySelectorAll(".rf-bridge")].filter((el) => !el.classList.contains("rf-closed")).map((el) => el.dataset.dir);
  const mask = (shadow) => shadow.querySelector(".rf-under").style.getPropertyValue("--rf-cut");
  // Arms that reach past the ring: their round ends play no part.
  const long = { back_arm_length: 200, level_arm_length: 200 };

  it("closes the ring there: the band is bridged and the mask lets it through", () => {
    const shadow = mount({ ...long, start_level: 0 });
    expect(openOf(shadow)).toEqual(["down"]);
    // The four fields between the arms plus the strip of the missing arm.
    expect(mask(shadow).match(/M /g)).toHaveLength(5);
  });

  it("leaves the ring as it is while both arms carry a level", () => {
    const shadow = mount(long);
    expect(openOf(shadow)).toEqual([]);
    expect(mask(shadow).match(/M /g)).toHaveLength(4);
    expect(mask(shadow)).not.toContain(" A ");
  });

  it("follows the round end of an arm that stops inside the ring", () => {
    const shadow = mount();
    expect(openOf(shadow)).toContain("left");
    expect(mask(shadow)).toContain(" A ");
  });
});
