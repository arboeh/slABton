import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../src/ui/slabton-card.js";
import { MIN_CALL_INTERVAL_MS, PENDING_TIMEOUT_MS, SlabtonCard } from "../../src/ui/slabton-card.js";
import { DOUBLE_TAP_MS, LONG_PRESS_MS } from "../../src/ui/interaction.js";
import { createHass, makeState, mockRect, pointer, withState } from "../helpers/mock-hass.js";

const SELECT = "input_select.mode";
const selectState = (state = "auto") => makeState(SELECT, state, { options: ["off", "auto", "on", "idle"] });

function create(config, states) {
  const el = document.createElement("slabton-card");
  const hass = createHass(states ?? { [SELECT]: selectState() });
  el.setConfig({ type: "custom:slabton-card", entity: SELECT, ...config });
  el.hass = hass;
  document.body.appendChild(el);
  // jsdom >= 31 schedules a one-off timer for the stylesheet in the shadow root; flush it
  // so vi.getTimerCount() only counts timers started by the card itself.
  vi.advanceTimersByTime(0);
  return { el, hass };
}

const q = (el, selector) => el.shadowRoot.querySelector(selector);
const tap = (target) => {
  pointer(target, "pointerdown");
  pointer(target, "pointerup");
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("thresholds (whole card)", () => {
  const POWER = "sensor.power";
  const thresholds = [{ from: 0, color: "green" }, { from: 4000, color: "orange" }, { from: 8000, color: "red" }];
  const active = (el) => q(el, ".root").style.getPropertyValue("--slabton-active-color");
  const powerStates = (value) => ({ [SELECT]: selectState(), [POWER]: makeState(POWER, value) });

  it("colors a value card by its own value", () => {
    const { el } = create({ entity: POWER, mode: "value", min: 0, max: 12000, thresholds }, { [POWER]: makeState(POWER, "9000") });
    expect(active(el)).toBe("red");
  });

  it("sets the threshold text color by the value of the bar, not the main value", () => {
    const textual = [{ from: 0, color: "green", text_color: "lime" }, { from: 4000, color: "orange", text_color: "gold" }];
    const text = (el) => q(el, ".root").style.getPropertyValue("--slabton-threshold-text");
    const { el, hass } = create({ bar: { entity: POWER, min: 0, max: 12000 }, thresholds: textual }, powerStates("5000"));
    expect(text(el)).toBe("gold");
    el.hass = withState(hass, POWER, "1000");
    expect(text(el)).toBe("lime");
    el.hass = withState(hass, POWER, "unavailable");
    expect(text(el)).toBe("");
  });

  describe("threshold text color paths", () => {
    const textual = [{ from: 0, color: "green", text_color: "lime" }, { from: 4000, color: "orange", text_color: "gold" }];
    const text = (el) => q(el, ".root").style.getPropertyValue("--slabton-threshold-text");

    it("follows the own value of a value card without bar.entity", () => {
      const { el, hass } = create({ entity: POWER, mode: "value", min: 0, max: 12000, thresholds: textual }, { [POWER]: makeState(POWER, "5000") });
      expect(text(el)).toBe("gold");
      el.hass = withState(hass, POWER, "1000");
      expect(text(el)).toBe("lime");
    });

    it("keeps the bar color of the step before for a step with only text_color", () => {
      const partial = [{ from: 0, color: "green" }, { from: 4000, text_color: "gold" }];
      const { el } = create({ entity: POWER, mode: "value", min: 0, max: 12000, thresholds: partial }, { [POWER]: makeState(POWER, "5000") });
      expect(active(el)).toBe("green");
      expect(text(el)).toBe("gold");
    });

    it("follows the valid bar value while the main entity is unavailable", () => {
      const { el } = create({ entity: "sensor.main", mode: "value", bar: { entity: POWER, min: 0, max: 12000 }, thresholds: textual },
        { "sensor.main": makeState("sensor.main", "unavailable"), [POWER]: makeState(POWER, "5000") });
      expect(text(el)).toBe("gold");
    });
  });

  it("colors a card with bar.entity by the value of that entity", () => {
    const { el } = create({ bar: { entity: POWER, min: 0, max: 12000 }, thresholds }, powerStates("5000"));
    expect(active(el)).toBe("orange");
  });

  it("follows the bar entity when it changes", () => {
    const { el, hass } = create({ bar: { entity: POWER, min: 0, max: 12000 }, thresholds }, powerStates("1000"));
    expect(active(el)).toBe("green");
    el.hass = withState(hass, POWER, "9500");
    expect(active(el)).toBe("red");
  });

  it("has no threshold color while the bar entity is unreadable", () => {
    const { el } = create({ bar: { entity: POWER, min: 0, max: 12000 }, thresholds }, powerStates("unavailable"));
    expect(active(el)).toBe("");
  });

  it("colors a card by an attribute of the bar entity", () => {
    const { el } = create({ bar: { entity: "sensor.b", attribute: "level", min: 0, max: 100 }, thresholds: [{ from: 0, color: "green" }, { from: 50, color: "red" }] },
      { [SELECT]: selectState(), "sensor.b": makeState("sensor.b", "5", { level: 70 }) });
    expect(active(el)).toBe("red");
  });

  describe("with states that have colors (state mode)", () => {
    const states = [{ value: "off" }, { value: "auto", color: "blue" }, { value: "on" }, { value: "idle" }];
    const handleFill = (el) => q(el, ".handle").style.getPropertyValue("--slabton-handle-fill");

    it("colors the bar by the threshold but keeps the state color on the handle", () => {
      const { el } = create({ states, bar: { entity: POWER, min: 0, max: 12000 }, thresholds }, powerStates("9000"));
      expect(active(el)).toBe("red");
      expect(handleFill(el)).toBe("blue");
    });

    it("falls back to the state color for the bar while the bar entity is unreadable", () => {
      const { el } = create({ states, bar: { entity: POWER, min: 0, max: 12000 }, thresholds }, powerStates("unavailable"));
      expect(active(el)).toBe("blue");
      expect(handleFill(el)).toBe("blue");
    });
  });

  it("does not let the threshold of the card's own value color a value card with a separate bar entity", () => {
    // The card's value 80 would be red; the bar entity shows 10, so the bar (and the handle on it) is green.
    const { el } = create({ entity: "sensor.main", mode: "value", min: 0, max: 100, bar: { entity: "sensor.b", min: 0, max: 100 },
      thresholds: [{ from: 0, color: "green" }, { from: 50, color: "red" }] },
    { "sensor.main": makeState("sensor.main", "80"), "sensor.b": makeState("sensor.b", "10") });
    expect(active(el)).toBe("green");
  });
});

describe("unit next to a value (whole card)", () => {
  const SENSOR = "sensor.temp";
  const GOAL = "sensor.goal";
  const states = () => ({
    [SENSOR]: makeState(SENSOR, "21.46", { unit_of_measurement: "°C" }),
    [GOAL]: makeState(GOAL, "25", { unit_of_measurement: "°C" }),
  });
  const make = (extra = {}) => create({ entity: SENSOR, mode: "value", decimals: 1, ...extra }, states());

  it("draws the unit of the handle text and the bar text in a .unit span; the text as a whole stays the same", () => {
    const { el } = make({ bar_text: "Now {value}" });
    expect(q(el, ".h-text").textContent).toBe("21.5°C");
    expect(q(el, ".h-text .unit").textContent).toBe("°C");
    expect(q(el, ".bar-text").textContent).toBe("Now 21.5°C");
    expect(q(el, ".bar-text .unit").textContent).toBe("°C");
  });

  it("gives the screen reader the value without marks or markup", () => {
    const { el } = make();
    expect(q(el, ".handle").getAttribute("aria-valuetext")).toBe("21.5°C");
    expect(el.shadowRoot.innerHTML).not.toMatch(/[]/);
  });

  it("keeps the marks out of the target text for the screen reader", () => {
    const { el } = make({ target: { entity: GOAL } });
    const spoken = q(el, ".handle").getAttribute("aria-valuetext");
    expect(spoken).toContain("25.0°C");
    expect(spoken).not.toMatch(/[]/);
  });

  it("does not let a user text fence a unit", () => {
    const { el } = make({ bar_text: "fake {name}" });
    expect(q(el, ".bar-text .unit")).toBeNull();
    expect(q(el, ".bar-text").textContent).not.toContain("");
  });

  it("does not rebuild the unit while an update brings the same text", () => {
    const { el, hass } = make();
    const unit = q(el, ".h-text .unit");
    el.hass = withState(hass, SENSOR, "21.46", { unit_of_measurement: "°C", friendly_name: "x" });
    expect(q(el, ".h-text .unit")).toBe(unit);
  });
});

describe("card frame (whole card)", () => {
  it("draws ha-card without a frame only with card_frame: false", () => {
    expect(q(create({}).el, "ha-card").classList.contains("no-frame")).toBe(false);
    document.body.innerHTML = "";
    expect(q(create({ card_frame: false }).el, "ha-card").classList.contains("no-frame")).toBe(true);
  });

  it("asks the grid for one column less where the missing border makes a vertical card fit", () => {
    const wide = { orientation: "vertical", thickness: 93 };
    expect(create(wide).el.getGridOptions().columns).toBe(4);
    document.body.innerHTML = "";
    expect(create({ ...wide, card_frame: false }).el.getGridOptions().columns).toBe(3);
  });
});

describe("pending value of a settable attribute with a tolerance", () => {
  const PLAYER = "media_player.tv";
  const volume = (level) => ({ supported_features: 4, volume_level: level });
  const setup = () => create(
    { entity: PLAYER, mode: "value", bar: { attribute: "volume_level" } },
    { [PLAYER]: makeState(PLAYER, "playing", volume(0.5)) },
  );
  const arrowRight = (el) => q(el, ".handle").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
  const shown = (el) => q(el, ".handle").textContent;

  it("holds the value over an update that did not move the entity, then takes the near value it reports", () => {
    const { el, hass } = setup();
    arrowRight(el);
    expect(hass.callService).toHaveBeenCalledWith("media_player", "volume_set", { volume_level: 0.51 }, { entity_id: PLAYER });
    expect(shown(el)).toContain("51%");

    // Another attribute changed, the volume is still the old one: within the tolerance of 51, but not moved.
    el.hass = withState(hass, PLAYER, "playing", { ...volume(0.5), media_title: "x" });
    expect(shown(el)).toContain("51%");

    // The player moved in its coarse step and reports 55 for the 51 asked for: reached, the entity value shows.
    el.hass = withState(hass, PLAYER, "playing", volume(0.55));
    expect(shown(el)).toContain("55%");
  });

  it("keeps the value while the entity reports a value far from it", () => {
    const { el, hass } = setup();
    arrowRight(el);
    el.hass = withState(hass, PLAYER, "playing", volume(0.7));
    expect(shown(el)).toContain("51%");
  });
});

describe("timer start and end actions", () => {
  const TIMER = "timer.klima";
  const CLIMATE = "climate.a";
  const performOn = (service) => ({ action: "perform-action", perform_action: `climate.${service}`, target: { entity_id: CLIMATE } });
  const iso = (offsetMs) => new Date(Date.now() + offsetMs).toISOString();
  const idleState = () => makeState(TIMER, "idle", { duration: "0:20:00", remaining: "0:20:00" });
  const activeState = (offsetMs = 5000) => makeState(TIMER, "active", { duration: "0:20:00", remaining: "0:20:00", finishes_at: iso(offsetMs) });
  const pausedState = () => makeState(TIMER, "paused", { duration: "0:20:00", remaining: "0:10:00" });
  const setup = (state, timer = {}, extra = {}) => create(
    { entity: TIMER, timer: { start_action: performOn("turn_on"), end_action: performOn("turn_off"), ...timer }, ...extra },
    { [TIMER]: state },
  );
  const calls = (hass) => hass.callService.mock.calls.map(([domain, service]) => `${domain}.${service}`);
  const DOUBLE_TAP_WAIT_MS = 300;
  const swipe = (el, from, to) => {
    mockRect(q(el, ".rail"), { left: 0, width: 200 });
    const handle = q(el, ".handle");
    pointer(handle, "pointerdown", { clientX: from });
    pointer(handle, "pointermove", { clientX: to });
    pointer(handle, "pointerup", { clientX: to });
  };

  it("runs the start action before timer.start on a tap", () => {
    const { el, hass } = setup(idleState());
    tap(q(el, ".handle"));
    vi.advanceTimersByTime(DOUBLE_TAP_WAIT_MS); // the tap waits for a possible double tap (more-info)
    expect(calls(hass)).toEqual(["climate.turn_on", "timer.start"]);
    expect(hass.callService).toHaveBeenNthCalledWith(1, "climate", "turn_on", {}, { entity_id: CLIMATE });
  });

  it("does not run the start action again when a paused timer resumes", () => {
    const { el, hass } = setup(pausedState());
    tap(q(el, ".handle"));
    vi.advanceTimersByTime(DOUBLE_TAP_WAIT_MS);
    expect(calls(hass)).toEqual(["timer.start"]);
  });

  it("runs only timer.start without a start action", () => {
    const { el, hass } = setup(idleState(), { start_action: undefined });
    tap(q(el, ".handle"));
    vi.advanceTimersByTime(DOUBLE_TAP_WAIT_MS);
    expect(calls(hass)).toEqual(["timer.start"]);
  });

  it("does not run the start action for a start from outside", () => {
    const { el, hass } = setup(idleState());
    el.hass = withState(hass, TIMER, "active", activeState().attributes);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("pauses without the end action", () => {
    const { el, hass } = setup(activeState());
    tap(q(el, ".handle"));
    vi.advanceTimersByTime(DOUBLE_TAP_WAIT_MS);
    expect(calls(hass)).toEqual(["timer.pause"]);
  });

  it("starts by swiping the handle from off past the middle: start action first, then timer.start", () => {
    const { el, hass } = setup(idleState());
    swipe(el, 20, 180);
    expect(calls(hass)).toEqual(["climate.turn_on", "timer.start"]);
    expect(hass.callService).toHaveBeenLastCalledWith("timer", "start", {}, { entity_id: TIMER });
  });

  describe("handle after a released swipe", () => {
    const fill = (el) => q(el, ".root").style.getPropertyValue("--slabton-p");
    const edge = (el) => q(el, ".root").style.getPropertyValue("--slabton-e");

    it("stays at the full end after a start swipe until Home Assistant answers, then follows the entity", () => {
      const { el, hass } = setup(idleState());
      swipe(el, 20, 180);
      expect([fill(el), edge(el)]).toEqual(["1", "1"]);
      el.hass = withState(hass, TIMER, "active", activeState(600000).attributes);
      expect(fill(el)).toBe("0.5");
    });

    it("stays at the start after a stop swipe until the answer", () => {
      const { el, hass } = setup(activeState(900000));
      expect(fill(el)).toBe("0.75");
      swipe(el, 140, 20);
      expect([fill(el), edge(el)]).toEqual(["0", "0"]);
      el.hass = withState(hass, TIMER, "idle", { duration: "0:20:00", remaining: "0:20:00" });
      expect(fill(el)).toBe("0");
    });

    it("stays at the full end after a restart or resume swipe, and ends with the new state object", () => {
      const { el, hass } = setup(activeState(900000));
      swipe(el, 140, 220);
      expect(fill(el)).toBe("1");
      el.hass = withState(hass, TIMER, "active", activeState(1000000).attributes);
      expect(fill(el)).not.toBe("1");
      const paused = setup(pausedState());
      swipe(paused.el, 100, 220);
      expect(fill(paused.el)).toBe("1");
    });

    it("falls back to the entity state when no answer comes", () => {
      const { el } = setup(idleState());
      swipe(el, 20, 180);
      expect(fill(el)).toBe("1");
      vi.advanceTimersByTime(PENDING_TIMEOUT_MS + 100);
      expect(fill(el)).toBe("0");
    });

    it("keeps the entity's text while waiting", () => {
      const { el } = setup(idleState(), {}, { handle_content: "text" });
      swipe(el, 20, 180);
      expect(q(el, ".handle").textContent).toContain("20:00");
    });
  });

  it("springs back after a short swipe", () => {
    const { el, hass } = setup(idleState());
    swipe(el, 20, 60);
    expect(hass.callService).not.toHaveBeenCalled();
    expect(q(el, ".root").classList.contains("dragging")).toBe(false);
  });

  it("stops a running timer dragged back to the start: cancel, then the end action", () => {
    // 15 of 20 minutes left: the handle sits at 0.75 of the rail.
    const { el, hass } = setup(activeState(900000));
    swipe(el, 140, 20);
    expect(calls(hass)).toEqual(["timer.cancel", "climate.turn_off"]);
  });

  it("restarts a running timer dragged into the full end, without the start action", () => {
    const { el, hass } = setup(activeState(900000));
    swipe(el, 140, 220);
    expect(calls(hass)).toEqual(["timer.start"]);
  });

  it("starts the timer again from a paused state dragged into the full end", () => {
    const { el, hass } = setup(pausedState());
    swipe(el, 100, 220);
    expect(calls(hass)).toEqual(["timer.start"]);
  });

  it("cannot be swiped without both a start and an end action, or with drag off", () => {
    for (const [state, timer, extra] of [
      [idleState(), { start_action: undefined, end_action: undefined }, {}],
      [idleState(), { start_action: undefined }, {}],
      [idleState(), { end_action: undefined }, {}],
      [idleState(), {}, { drag: false }],
    ]) {
      const { el, hass } = setup(state, timer, extra);
      swipe(el, 20, 180);
      expect(hass.callService).not.toHaveBeenCalled();
    }
  });

  it("runs the end action once when a hold lands after the expiry was already seen", () => {
    const { el, hass } = setup(activeState(5000));
    vi.advanceTimersByTime(6000);
    expect(calls(hass)).toEqual(["climate.turn_off"]);
    hass.callService.mockClear();
    el._runAction({ action: "perform-action", perform_action: "timer.cancel", target: { entity_id: TIMER } });
    expect(calls(hass)).toEqual(["timer.cancel"]);
  });

  it("leaves a timer card without both actions as it was: nodrag", () => {
    const { el } = setup(idleState(), { end_action: undefined });
    expect(q(el, ".root").classList.contains("nodrag")).toBe(true);
  });

  it("shows a timer that is off at the start and marks the handle as draggable in every state", () => {
    const { el, hass } = setup(idleState());
    expect(q(el, ".root").classList.contains("nodrag")).toBe(false);
    el.hass = withState(hass, TIMER, "active", activeState(60000).attributes);
    expect(q(el, ".root").classList.contains("nodrag")).toBe(false);
    expect(setup(idleState(), { start_action: undefined, end_action: undefined }).el.shadowRoot.querySelector(".root").classList.contains("nodrag")).toBe(true);
  });

  it("runs the end action once when the timer runs out, with the pulse on", () => {
    const { hass } = setup(activeState(5000));
    vi.advanceTimersByTime(4000);
    expect(hass.callService).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2000);
    expect(calls(hass)).toEqual(["climate.turn_off"]);
    vi.advanceTimersByTime(30000);
    expect(calls(hass)).toEqual(["climate.turn_off"]);
  });

  it("runs the end action with the pulse off, too", () => {
    const { hass } = setup(activeState(3000), { pulse: false });
    vi.advanceTimersByTime(5000);
    expect(calls(hass)).toEqual(["climate.turn_off"]);
  });

  it("runs the end action when Home Assistant reports idle right at the end", () => {
    const { el, hass } = setup(activeState(60000));
    vi.advanceTimersByTime(59000);
    el.hass = withState(hass, TIMER, "idle", { duration: "0:20:00", remaining: "0:20:00" });
    expect(calls(hass)).toEqual(["climate.turn_off"]);
  });

  it("does not run the end action when the timer is cancelled from outside well before its end", () => {
    const { el, hass } = setup(activeState(600000));
    el.hass = withState(hass, TIMER, "idle", { duration: "0:20:00", remaining: "0:20:00" });
    vi.advanceTimersByTime(5000);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("does not run the end action for a timer that was already over when the card loaded", () => {
    const { hass } = setup(activeState(-60000));
    vi.advanceTimersByTime(5000);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("does not run the end action when the card has none", () => {
    const { hass } = setup(activeState(2000), { end_action: undefined });
    vi.advanceTimersByTime(5000);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("runs the end action after timer.cancel on a hold", () => {
    const { el, hass } = setup(activeState(600000));
    pointer(q(el, ".handle"), "pointerdown");
    vi.advanceTimersByTime(600);
    expect(calls(hass)).toEqual(["timer.cancel", "climate.turn_off"]);
  });

  it("runs the end action once when the cancel lands within the expiry tolerance of the end", () => {
    const { el, hass } = setup(activeState(1500));
    pointer(q(el, ".handle"), "pointerdown");
    vi.advanceTimersByTime(600);
    expect(calls(hass)).toEqual(["timer.cancel", "climate.turn_off"]);
    el.hass = withState(el.hass, TIMER, "idle", { duration: "0:20:00", remaining: "0:20:00" });
    vi.advanceTimersByTime(5000);
    expect(calls(hass)).toEqual(["timer.cancel", "climate.turn_off"]);
  });

  it("does not run the end action when an idle timer is cancelled", () => {
    const { el, hass } = setup(idleState());
    pointer(q(el, ".handle"), "pointerdown");
    vi.advanceTimersByTime(600);
    expect(calls(hass)).toEqual(["timer.cancel"]);
  });

  it("cannot loop when a start action starts the timer itself", () => {
    const loop = { action: "perform-action", perform_action: "timer.start", target: { entity_id: TIMER } };
    const { el, hass } = setup(idleState(), { start_action: loop });
    tap(q(el, ".handle"));
    vi.advanceTimersByTime(DOUBLE_TAP_WAIT_MS);
    expect(calls(hass)).toEqual(["timer.start"]);
  });

  it("keeps working for a countdown target without actions", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const target = "input_datetime.fest";
    const { el, hass } = create(
      { entity: target, mode: "timer", timer: { start_action: performOn("turn_on"), end_action: performOn("turn_off") } },
      { [target]: makeState(target, iso(60000).slice(0, 19).replace("T", " "), { has_date: true, has_time: true }) },
    );
    swipe(el, 180, 20);
    expect(hass.callService).not.toHaveBeenCalled();
  });
});

describe("grid size with scale labels outside", () => {
  const SENSOR = "sensor.x";
  const sized = (thickness, placement) => create(
    { entity: SENSOR, mode: "value", min: 0, max: 100, thickness, scale: { labels: true, ...(placement ? { labels_placement: placement } : {}) } },
    { [SENSOR]: makeState(SENSOR, "5") },
  ).el;

  it("leaves the height to the content: rows stay auto with labels outside, inside or none", () => {
    expect(sized(84, "outside").getGridOptions().rows).toBe("auto");
    expect(sized(84).getGridOptions().rows).toBe("auto");
    expect(sized(84, "inside").getGridOptions().rows).toBe("auto");
  });

  it("counts the label height for the masonry size: 63 still fits two units, 64 needs a third", () => {
    // Two units hold 100 + 2 px (tolerance); the need is 26 chrome + bar + 13 labels.
    expect(sized(63, "outside").getCardSize()).toBe(2);
    expect(sized(64, "outside").getCardSize()).toBe(3);
    expect(sized(64).getCardSize()).toBe(2);
  });

  it("grows the masonry card size with the same height need", () => {
    // 120 px bar: 146 inside needs one extra unit of 50, 159 outside needs two.
    expect(sized(120, "outside").getCardSize()).toBeGreaterThan(sized(120).getCardSize());
  });
});

describe("grid size with scale ticks outside", () => {
  const SENSOR = "sensor.x";
  const sized = (thickness, scale) => create(
    { entity: SENSOR, mode: "value", min: 0, max: 100, thickness, scale },
    { [SENSOR]: makeState(SENSOR, "5") },
  ).el;

  it("counts the tick length for the masonry size: 68 still fits two units, 69 needs a third", () => {
    // Two units hold 102 px: 26 chrome + bar + 8 tick length.
    expect(sized(68, { ticks: 4, ticks_placement: "outside" }).getCardSize()).toBe(2);
    expect(sized(69, { ticks: 4, ticks_placement: "outside" }).getCardSize()).toBe(3);
    expect(sized(69, { ticks: 4 }).getCardSize()).toBe(2);
  });

  it("leaves the height to the content: rows stay auto with ticks outside, inside or none", () => {
    expect(sized(84, { ticks: 4 }).getGridOptions().rows).toBe("auto");
    expect(sized(84, { ticks: 4, ticks_placement: "inside" }).getGridOptions().rows).toBe("auto");
    expect(sized(84, { ticks: 4, ticks_placement: "outside" }).getGridOptions().rows).toBe("auto");
  });

  it("grows the card size with ticks outside", () => {
    expect(sized(120, { ticks: 4, ticks_placement: "outside" }).getCardSize())
      .toBeGreaterThan(sized(120, { ticks: 4 }).getCardSize());
  });
});

describe("registration", () => {
  it("defines the elements and registers in customCards", () => {
    expect(customElements.get("slabton-card")).toBe(SlabtonCard);
    expect(customElements.get("slabton-card-editor")).toBeDefined();
    expect(window.customCards.filter((c) => c.type === "slabton-card")).toHaveLength(1);
  });

  it("provides a stub config and editor element", () => {
    const stub = SlabtonCard.getStubConfig({ states: { "sensor.a": {}, "switch.b": {} } });
    expect(stub).toEqual({ type: "custom:slabton-card", entity: "switch.b" });
    expect(SlabtonCard.getStubConfig(undefined).entity).toBe("");
    expect(SlabtonCard.getConfigElement().tagName.toLowerCase()).toBe("slabton-card-editor");
  });
});

describe("setConfig", () => {
  it("throws readable errors for invalid configs", () => {
    const el = document.createElement("slabton-card");
    expect(() => el.setConfig({})).toThrow(/entity is required/);
    expect(() => el.setConfig({ entity: SELECT, handle_shape: "star" })).toThrow(/handle_shape/);
  });

  it("applies layout variables to the host", () => {
    const { el } = create({ thickness: 60, bar_color: "navy" });
    expect(el.style.getPropertyValue("--slabton-thickness")).toBe("60px");
    expect(el.style.getPropertyValue("--slabton-bar-color")).toBe("navy");
  });

  it("rebuilds cleanly on reconfiguration without duplicating handlers", () => {
    const { el, hass } = create({});
    el.setConfig({ type: "custom:slabton-card", entity: SELECT });
    tap(q(el, ".handle"));
    expect(hass.callService).toHaveBeenCalledTimes(1);
  });

  it("reports card size and grid options", () => {
    const { el } = create({});
    expect(el.getCardSize()).toBe(2);
    expect(el.getGridOptions()).toEqual({ columns: 6, rows: "auto", min_columns: 3 });
    el.setConfig({ entity: SELECT, orientation: "vertical" });
    expect(el.getCardSize()).toBe(4);
    expect(el.getGridOptions()).toEqual({ columns: 3, rows: "auto", min_columns: 2 });
  });

  it("keeps the same grid options whatever the size of bar and handle (the content sets the height)", () => {
    const horizontal = { columns: 6, rows: "auto", min_columns: 3 };
    const vertical = { columns: 3, rows: "auto", min_columns: 2 };
    for (const config of [{ thickness: 48, handle_size: 48 }, { thickness: 18, handle_size: 82 }, { thickness: 18, handle_size: 42 }]) {
      expect(create(config).el.getGridOptions()).toEqual(horizontal);
      expect(create({ orientation: "vertical", ...config }).el.getGridOptions()).toEqual(vertical);
    }
    expect(create({ thickness: 18, handle_size: 120 }).el.getGridOptions()).toEqual(horizontal);
    expect(create({ orientation: "vertical", length: 400 }).el.getGridOptions()).toEqual(vertical);
  });

  it("widens a vertical card whose handle is wider than the default columns, and keeps it from shrinking below that", () => {
    const wide = create({ orientation: "vertical", thickness: 18, handle_size: 120 }).el.getGridOptions();
    expect(wide).toEqual({ columns: 4, rows: "auto", min_columns: 4 });
  });

  it("sets no number of rows and no min_rows: both would fix the height", () => {
    for (const orientation of ["horizontal", "vertical"]) {
      const grid = create({ orientation }).el.getGridOptions();
      expect(grid.rows).toBe("auto");
      expect(grid).not.toHaveProperty("min_rows");
      expect(grid).not.toHaveProperty("max_rows");
    }
  });

  it("keeps card size when the handle is not larger than the bar", () => {
    expect(create({ thickness: 48, handle_size: 48 }).el.getCardSize()).toBe(2);
  });

  it("grows the masonry card size for a handle much larger than the bar", () => {
    const { el } = create({ thickness: 18, handle_size: 120 });
    expect(el.getCardSize()).toBe(4); // need 26 + 120 + 8 (edge gap) = 154 > 100 + 2: two more units
    el.setConfig({ entity: SELECT, orientation: "vertical", thickness: 18, handle_size: 120 });
    expect(el.getCardSize()).toBe(6); // need 160 + 26 + 2 x (51 + 4) = 296: 4 base units of 50 px plus 2
  });

  it("measures the masonry size against units of 50 px", () => {
    // Horizontal need 122 does not fit 2 masonry units (100 + 2).
    expect(create({ thickness: 18, handle_size: 96 }).el.getCardSize()).toBe(3);
    // Vertical need 186 (default): within 4 units (200 + 2).
    expect(create({ orientation: "vertical" }).el.getCardSize()).toBe(4);
  });

  it("keeps the base masonry size for a thin bar whose handle still fits it", () => {
    const { el } = create({ thickness: 18, handle_size: 42 });
    expect(el.getCardSize()).toBe(2);
    el.setConfig({ entity: SELECT, thickness: 32, handle_size: 40 });
    expect(el.getCardSize()).toBe(2);
    el.setConfig({ entity: SELECT, orientation: "vertical", thickness: 32, handle_size: 40 });
    expect(el.getCardSize()).toBe(4);
  });

  it("adds a masonry unit only when the height need passes the base size plus the tolerance", () => {
    // Horizontal need = 26 + max(thickness, handle_size); base 100, tolerance 2.
    const size = (config) => create(config).el.getCardSize();
    // A handle larger than the bar adds the edge gap (4 px on each side): need = 26 + 8 + handle_size.
    expect(size({ thickness: 18, handle_size: 68 })).toBe(2); // 102
    expect(size({ thickness: 18, handle_size: 69 })).toBe(3); // 103
    // Without excess there is no gap: 26 + 48.
    expect(size({ thickness: 48, handle_size: 48 })).toBe(2); // 74
    // Vertical need = 160 + 26 + 2 x (excess + 4); base 200, tolerance 2.
    expect(size({ orientation: "vertical", thickness: 18, handle_size: 26 })).toBe(4); // 202
    expect(size({ orientation: "vertical", thickness: 18, handle_size: 27 })).toBe(5); // 203 (half-pixel excess 4.5)
  });

  it("uses a configured bar length for the vertical need", () => {
    const size = (config) => create({ orientation: "vertical", ...config }).el.getCardSize();
    expect(size({ length: 176 })).toBe(4); // 176 + 26 = 202
    expect(size({ length: 177 })).toBe(5); // 203
  });

  it("ignores a handle smaller than the bar and uses the longer side of an oval handle", () => {
    const size = (config) => create({ orientation: "vertical", ...config }).el.getCardSize();
    expect(size({ thickness: 80, handle_size: 40 })).toBe(4); // no excess, need 186
    expect(size({ thickness: 48, handle_size: 60 })).toBe(5); // round: 160 + 26 + 2 x (6 + 4) = 206
    expect(size({ thickness: 48, handle_size: 60, handle_shape: "oval" })).toBe(5); // the oval length stays in the bar: 206
  });

  it("follows a config change with the masonry size", () => {
    const { el } = create({ thickness: 18, handle_size: 120 });
    expect(el.getCardSize()).toBe(4);
    el.setConfig({ entity: SELECT, thickness: 18, handle_size: 42 });
    expect(el.getCardSize()).toBe(2);
  });

  it("reports the default card size and grid options before a config is set", () => {
    const el = document.createElement("slabton-card");
    expect(el.getCardSize()).toBe(2);
    expect(el.getGridOptions()).toEqual({ columns: 6, rows: "auto", min_columns: 3 });
  });

  it("ignores the removed handle_overhang option for the vertical masonry size", () => {
    const base = { orientation: "vertical", thickness: 80, handle_size: 70 };
    expect(create(base).el.getCardSize()).toBe(4);
    expect(create({ ...base, handle_overhang: true }).el.getCardSize()).toBe(4); // no room for a handle that stays in the bar
  });

  it("ignores the removed handle_overhang option for a horizontal card", () => {
    const { el } = create({ thickness: 48, handle_size: 40, handle_overhang: true });
    expect(el.getCardSize()).toBe(2);
    expect(el.getGridOptions().rows).toBe("auto");
  });

  it("fills the bar over its whole length: the fill edge is p of the bar, empty at the minimum and full at the maximum", () => {
    const css = q(create({ entity: "sensor.t", mode: "value", min: 0, max: 100 }, { "sensor.t": makeState("sensor.t", "0") }).el, "style").textContent;
    expect(css).toContain("--slabton-ext: calc(var(--slabton-p, 0) * 100%);");
  });

  it("returns a new grid object each time, so a caller cannot change the shared defaults", () => {
    const { el } = create({});
    const first = el.getGridOptions();
    first.columns = 12;
    first.rows = 9;
    expect(el.getGridOptions()).toEqual({ columns: 6, rows: "auto", min_columns: 3 });
    expect(el.getGridOptions()).not.toBe(first);
  });
});

describe("scale labels with a bar entity", () => {
  const BAR = "input_number.bar";
  const labels = (el) => [...el.shadowRoot.querySelectorAll(".tick-label")].map((label) => label.textContent);
  const states = (attributes) => ({ "sensor.main": makeState("sensor.main", "10"), [BAR]: makeState(BAR, "5", attributes) });
  const config = { entity: "sensor.main", decimals: 0, scale: { ticks: 4, labels: true }, bar: { entity: BAR } };

  it("shows the range attributes of the bar entity", () => {
    const { el } = create(config, states({ min: 0, max: 50 }));
    expect(labels(el)).toEqual(["0", "50"]);
  });

  it("follows a range change of the bar entity at runtime and keeps the label elements", () => {
    const { el, hass } = create(config, states({ min: 0, max: 50 }));
    const before = [...el.shadowRoot.querySelectorAll(".tick-label")];
    el.hass = withState(hass, BAR, "5", { min: 10, max: 80 });
    expect(labels(el)).toEqual(["10", "80"]);
    expect(el.shadowRoot.querySelectorAll(".tick-label")[0]).toBe(before[0]);
    expect(el.shadowRoot.querySelectorAll(".tick-label")).toHaveLength(2);
  });

  it("uses the configured range for a bound that is set, and the default for the missing one", () => {
    const { el } = create({ ...config, min: 5 }, { "sensor.main": makeState("sensor.main", "10") });
    expect(labels(el)).toEqual(["5", "100"]);
  });

  it("shows empty labels for an invalid range of the bar entity", () => {
    const { el } = create(config, states({ min: 50, max: 10 }));
    expect(labels(el)).toEqual(["", ""]);
  });

  it("keeps the last labels while the bar entity is unavailable or missing, and follows it again afterwards", () => {
    const { el, hass } = create(config, states({ min: 10, max: 80 }));
    expect(labels(el)).toEqual(["10", "80"]);
    el.hass = withState(hass, BAR, "unavailable", {});
    expect(labels(el)).toEqual(["10", "80"]);
    el.hass = withState(hass, BAR, "5", { min: 20, max: 60 });
    expect(labels(el)).toEqual(["20", "60"]);
    const { states: all } = el.hass;
    const { [BAR]: removed, ...rest } = all;
    el.hass = { ...el.hass, states: rest };
    expect(removed).toBeDefined();
    expect(labels(el)).toEqual(["20", "60"]);
  });

  it("keeps fixed labels for a non-settable bar entity", () => {
    const { el } = create({ ...config, bar: { entity: "sensor.bar" } }, {
      "sensor.main": makeState("sensor.main", "10"), "sensor.bar": makeState("sensor.bar", "5", { min: 0, max: 50 }),
    });
    expect(labels(el)).toEqual(["0", "100"]);
  });
});

describe("unavailable entity", () => {
  const unavailable = (attributes = selectState().attributes) => ({ [SELECT]: makeState(SELECT, "unavailable", attributes) });
  const key = (target, name) => target.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));
  const watchMoreInfo = (el) => {
    const spy = vi.fn();
    el.addEventListener("hass-more-info", spy);
    return spy;
  };

  it("shows the hint: warning icon, reason as title and aria-valuetext", () => {
    const { el } = create({}, unavailable());
    expect(q(el, ".root").classList.contains("unavailable")).toBe(true);
    expect(q(el, ".h-icon").getAttribute("icon")).toBe("mdi:alert-circle-outline");
    expect(q(el, ".root").getAttribute("title")).toBe("Entity unavailable");
    expect(q(el, ".handle").getAttribute("aria-valuetext")).toBe("Entity unavailable");
  });

  it("names the reason: missing entity, unknown state", () => {
    expect(q(create({}, {}).el, ".root").getAttribute("title")).toBe("Entity not found");
    const unknown = { [SELECT]: makeState(SELECT, "unknown", selectState().attributes) };
    expect(q(create({}, unknown).el, ".root").getAttribute("title")).toBe("Entity state unknown");
  });

  it("names a value mode entity without a number as having no usable value", () => {
    const states = { "sensor.t": makeState("sensor.t", "abc") };
    expect(q(create({ entity: "sensor.t" }, states).el, ".root").getAttribute("title")).toBe("Entity has no usable value");
  });

  it("opens more-info on a tap instead of the tap action", () => {
    const { el, hass } = create({}, unavailable());
    const moreInfo = watchMoreInfo(el);
    tap(q(el, ".handle"));
    expect(moreInfo).toHaveBeenCalledTimes(1);
    expect(moreInfo.mock.calls[0][0].detail).toEqual({ entityId: SELECT });
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("opens more-info on Enter and ignores the arrow keys", () => {
    const { el, hass } = create({}, unavailable());
    const moreInfo = watchMoreInfo(el);
    key(q(el, ".handle"), "ArrowRight");
    key(q(el, ".handle"), "ArrowLeft");
    expect(hass.callService).not.toHaveBeenCalled();
    key(q(el, ".handle"), "Enter");
    expect(moreInfo).toHaveBeenCalledTimes(1);
  });

  it("ignores hold and double tap, and does not delay the tap for a double tap", () => {
    const action = { action: "perform-action", perform_action: "script.turn_on", target: { entity_id: "script.x" } };
    const { el, hass } = create({ hold_action: action, double_tap_action: action }, unavailable());
    const moreInfo = watchMoreInfo(el);
    // No hold timer runs, so a long press ends as a plain tap (more-info), never as the hold action.
    pointer(q(el, ".handle"), "pointerdown");
    vi.advanceTimersByTime(600);
    pointer(q(el, ".handle"), "pointerup");
    expect(hass.callService).not.toHaveBeenCalled();
    // A second tap right after the first is not held back for a double tap either.
    tap(q(el, ".handle"));
    expect(moreInfo).toHaveBeenCalledTimes(2);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("only opens more-info in the other modes too", () => {
    const states = { "lock.front": makeState("lock.front", "unavailable") };
    const { el, hass } = create({ entity: "lock.front" }, states);
    const moreInfo = watchMoreInfo(el);
    tap(q(el, ".handle"));
    expect(moreInfo.mock.calls[0][0].detail).toEqual({ entityId: "lock.front" });
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("sends nothing when the entity became unavailable during a drag", () => {
    const { el, hass } = create({});
    const handle = q(el, ".handle");
    mockRect(q(el, ".rail"), { left: 0, width: 200 });
    pointer(handle, "pointerdown", { clientX: 20 });
    pointer(handle, "pointermove", { clientX: 180 });
    el.hass = withState(hass, SELECT, "unavailable", selectState().attributes);
    pointer(handle, "pointerup", { clientX: 180 });
    expect(hass.callService).not.toHaveBeenCalled();
    expect(q(el, ".root").classList.contains("dragging")).toBe(false);
  });

  it("goes back to normal operation when the entity returns", () => {
    const { el, hass } = create({}, unavailable());
    el.hass = withState(hass, SELECT, "auto", selectState().attributes);
    expect(q(el, ".root").hasAttribute("title")).toBe(false);
    expect(q(el, ".root").classList.contains("unavailable")).toBe(false);
    expect(q(el, ".handle").getAttribute("aria-valuetext")).toBe("auto");
    tap(q(el, ".handle"));
    expect(hass.callService).toHaveBeenLastCalledWith("input_select", "select_option", { option: "on" }, { entity_id: SELECT });
  });

  describe("separate switches on a locked card", () => {
    const withSwitch = (sw) => ({ switches: { start: sw } });
    const states = () => ({ ...unavailable(), "switch.a": makeState("switch.a", "on") });

    it("ignores a switch without its own entity that cycles the main entity", () => {
      const { el, hass } = create(withSwitch({ tap_action: { action: "cycle" } }), states());
      tap(q(el, ".sw-start"));
      expect(hass.callService).not.toHaveBeenCalled();
    });

    it("ignores a switch without its own entity that toggles the main entity", () => {
      const { el, hass } = create(withSwitch({ tap_action: { action: "toggle" } }), states());
      tap(q(el, ".sw-start"));
      expect(hass.callService).not.toHaveBeenCalled();
    });

    it("keeps a switch with its own entity operable", () => {
      const { el, hass } = create(withSwitch({ entity: "switch.a" }), states());
      tap(q(el, ".sw-start"));
      expect(hass.callService).toHaveBeenCalledWith("homeassistant", "toggle", { entity_id: "switch.a" }, undefined);
    });

    it("still cycles the main entity when the card is not locked", () => {
      const { el, hass } = create(withSwitch({ tap_action: { action: "cycle" } }));
      tap(q(el, ".sw-start"));
      expect(hass.callService).toHaveBeenCalledTimes(1);
    });
  });

  it("opens more-info for a single tap that was delayed for a double tap and fires after the entity became unavailable", () => {
    const action = { action: "perform-action", perform_action: "script.turn_on", target: { entity_id: "script.x" } };
    const { el, hass } = create({ double_tap_action: action });
    const moreInfo = watchMoreInfo(el);
    tap(q(el, ".handle"));
    el.hass = withState(hass, SELECT, "unavailable", selectState().attributes);
    vi.advanceTimersByTime(600);
    expect(hass.callService).not.toHaveBeenCalled();
    expect(moreInfo).toHaveBeenCalledTimes(1);
  });

  describe("with allow_unavailable_actions", () => {
    it("runs the tap action from an unknown state: the first state", () => {
      const { el, hass } = create({ allow_unavailable_actions: true }, unavailable());
      tap(q(el, ".handle"));
      expect(hass.callService).toHaveBeenLastCalledWith("input_select", "select_option", { option: "off" }, { entity_id: SELECT });
      expect(q(el, ".handle").getAttribute("aria-disabled")).toBe("false");
    });

    it("steps with the arrow keys and runs hold_reverse", () => {
      const { el, hass } = create({ allow_unavailable_actions: true, hold_reverse: true }, unavailable());
      key(q(el, ".handle"), "ArrowRight");
      expect(hass.callService).toHaveBeenCalledTimes(1);
      pointer(q(el, ".handle"), "pointerdown");
      vi.advanceTimersByTime(600);
      expect(hass.callService).toHaveBeenCalledTimes(2);
    });

    it("keeps the hint visible", () => {
      const { el } = create({ allow_unavailable_actions: true }, unavailable());
      expect(q(el, ".h-icon").getAttribute("icon")).toBe("mdi:alert-circle-outline");
      expect(q(el, ".root").getAttribute("title")).toBe("Entity unavailable");
    });

    it("sends nothing when the entity has no state list and no states are configured", () => {
      const { el, hass } = create({ allow_unavailable_actions: true }, unavailable({}));
      tap(q(el, ".handle"));
      expect(hass.callService).not.toHaveBeenCalled();
    });

    it("cycles configured states on a dead select", () => {
      const { el, hass } = create({ allow_unavailable_actions: true, states: ["low", "high"] }, unavailable({}));
      tap(q(el, ".handle"));
      expect(hass.callService).toHaveBeenLastCalledWith("input_select", "select_option", { option: "low" }, { entity_id: SELECT });
    });

    it("has no effect in lock mode: a tap only opens more-info", () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const states = { "lock.front": makeState("lock.front", "unavailable") };
      const { el, hass } = create({ entity: "lock.front", allow_unavailable_actions: true }, states);
      const moreInfo = watchMoreInfo(el);
      tap(q(el, ".handle"));
      expect(moreInfo).toHaveBeenCalledTimes(1);
      expect(hass.callService).not.toHaveBeenCalled();
    });
  });
});

describe("state mode", () => {
  it("renders the current state", () => {
    const { el } = create({});
    expect(q(el, ".root").style.getPropertyValue("--slabton-p")).toBe(String(1 / 3));
    expect(q(el, ".handle").getAttribute("aria-valuetext")).toBe("auto");
  });

  it("cycles to the next state on tap, optimistically", () => {
    const { el, hass } = create({});
    tap(q(el, ".handle"));
    expect(hass.callService).toHaveBeenLastCalledWith("input_select", "select_option", { option: "on" }, { entity_id: SELECT });
    expect(q(el, ".handle").getAttribute("aria-valuetext")).toBe("on");
    tap(q(el, ".handle"));
    expect(hass.callService).toHaveBeenLastCalledWith("input_select", "select_option", { option: "idle" }, { entity_id: SELECT });
  });

  it("drops the optimistic value once the entity reports a state", () => {
    const { el, hass } = create({});
    tap(q(el, ".handle"));
    el.hass = withState(hass, SELECT, "idle", selectState().attributes);
    expect(q(el, ".handle").getAttribute("aria-valuetext")).toBe("idle");
  });

  it("reverts the optimistic value after a timeout", () => {
    const { el } = create({});
    tap(q(el, ".handle"));
    vi.advanceTimersByTime(PENDING_TIMEOUT_MS + 1);
    expect(q(el, ".handle").getAttribute("aria-valuetext")).toBe("auto");
  });

  it("goes back on hold when hold_reverse is set", () => {
    const { el, hass } = create({ hold_reverse: true });
    pointer(q(el, ".handle"), "pointerdown");
    vi.advanceTimersByTime(600);
    expect(hass.callService).toHaveBeenLastCalledWith("input_select", "select_option", { option: "off" }, { entity_id: SELECT });
  });

  it("opens more-info on hold by default, without a service call", () => {
    const { el, hass } = create({});
    const moreInfo = vi.fn();
    el.addEventListener("hass-more-info", moreInfo);
    pointer(q(el, ".handle"), "pointerdown");
    vi.advanceTimersByTime(600);
    pointer(q(el, ".handle"), "pointerup");
    expect(moreInfo).toHaveBeenCalledTimes(1);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("runs the double tap action instead of the tap action", () => {
    const { el, hass } = create({ double_tap_action: { action: "perform-action", perform_action: "script.turn_on", target: { entity_id: "script.x" } } });
    const handle = q(el, ".handle");
    tap(handle);
    vi.advanceTimersByTime(100);
    tap(handle);
    vi.advanceTimersByTime(1000);
    expect(hass.callService).toHaveBeenCalledTimes(1);
    expect(hass.callService).toHaveBeenCalledWith("script", "turn_on", {}, { entity_id: "script.x" });
  });

  it("snaps to the nearest state when dragged", () => {
    const { el, hass } = create({});
    mockRect(q(el, ".rail"), { left: 0, width: 200 });
    const handle = q(el, ".handle");
    pointer(handle, "pointerdown", { clientX: 20 });
    pointer(handle, "pointermove", { clientX: 200 });
    expect(q(el, ".root").classList.contains("dragging")).toBe(true);
    pointer(handle, "pointerup", { clientX: 220 });
    expect(hass.callService).toHaveBeenCalledWith("input_select", "select_option", { option: "idle" }, { entity_id: SELECT });
    expect(q(el, ".root").classList.contains("dragging")).toBe(false);
  });

  it("supports keyboard stepping", () => {
    const { el, hass } = create({});
    const event = new Event("keydown", { bubbles: true, cancelable: true });
    event.key = "ArrowLeft";
    q(el, ".handle").dispatchEvent(event);
    expect(hass.callService).toHaveBeenLastCalledWith("input_select", "select_option", { option: "off" }, { entity_id: SELECT });
  });
});

describe("lock mode", () => {
  const lockStates = (state) => ({ "lock.front": makeState("lock.front", state) });

  it("unlocks when swiped past the threshold", () => {
    const { el, hass } = create({ entity: "lock.front" }, lockStates("locked"));
    mockRect(q(el, ".rail"), { left: 0, width: 200 });
    const handle = q(el, ".handle");
    pointer(handle, "pointerdown", { clientX: 20 });
    pointer(handle, "pointermove", { clientX: 200 });
    pointer(handle, "pointerup", { clientX: 200 });
    expect(hass.callService).toHaveBeenCalledWith("lock", "unlock", {}, { entity_id: "lock.front" });
    expect(handle.getAttribute("aria-checked")).toBe("true");
  });

  it("springs back below the threshold without a service call", () => {
    const { el, hass } = create({ entity: "lock.front" }, lockStates("locked"));
    mockRect(q(el, ".rail"), { left: 0, width: 200 });
    const handle = q(el, ".handle");
    pointer(handle, "pointerdown", { clientX: 20 });
    pointer(handle, "pointermove", { clientX: 100 });
    pointer(handle, "pointerup", { clientX: 100 });
    expect(hass.callService).not.toHaveBeenCalled();
    expect(handle.getAttribute("aria-checked")).toBe("false");
    expect(q(el, ".root").style.getPropertyValue("--slabton-e")).toBe("0");
  });

  it("locks again by swiping back", () => {
    const { el, hass } = create({ entity: "lock.front" }, lockStates("unlocked"));
    mockRect(q(el, ".rail"), { left: 0, width: 200 });
    const handle = q(el, ".handle");
    pointer(handle, "pointerdown", { clientX: 180 });
    pointer(handle, "pointermove", { clientX: 20 });
    pointer(handle, "pointerup", { clientX: 20 });
    expect(hass.callService).toHaveBeenCalledWith("lock", "lock", {}, { entity_id: "lock.front" });
  });

  it("opens more-info on tap by default", () => {
    const { el } = create({ entity: "lock.front" }, lockStates("locked"));
    const listener = vi.fn();
    el.addEventListener("hass-more-info", listener);
    tap(q(el, ".handle"));
    expect(listener.mock.calls[0][0].detail.entityId).toBe("lock.front");
  });

  it("ignores arrow keys so a stray key press cannot unlock", () => {
    const { el, hass } = create({ entity: "lock.front" }, lockStates("locked"));
    for (const key of ["ArrowRight", "ArrowLeft"]) {
      const event = new Event("keydown", { bubbles: true, cancelable: true });
      event.key = key;
      q(el, ".handle").dispatchEvent(event);
    }
    expect(hass.callService).not.toHaveBeenCalled();
  });
});

describe("value mode", () => {
  const sensor = (state) => ({ "sensor.t": makeState("sensor.t", state) });

  it("fills the bar and shows the formatted value", () => {
    const { el } = create({ entity: "sensor.t", preset: "thermometer" }, sensor("15"));
    expect(q(el, ".root").style.getPropertyValue("--slabton-p")).toBe("0.5");
    expect(q(el, ".h-text").textContent).toBe("15.0°C");
  });

  it("is not draggable", () => {
    const { el, hass } = create({ entity: "sensor.t" }, sensor("15"));
    mockRect(q(el, ".rail"), { left: 0, width: 200 });
    const handle = q(el, ".handle");
    pointer(handle, "pointerdown", { clientX: 20 });
    pointer(handle, "pointermove", { clientX: 150 });
    pointer(handle, "pointerup", { clientX: 150 });
    expect(hass.callService).not.toHaveBeenCalled();
    expect(q(el, ".root").classList.contains("dragging")).toBe(false);
  });

  it("marks a sensor handle as not draggable", () => {
    const { el } = create({ entity: "sensor.t" }, sensor("15"));
    expect(q(el, ".root").classList.contains("nodrag")).toBe(true);
  });

  describe("settable entities", () => {
    const NUM = "input_number.v";
    const numStates = (state = "20", attrs = { min: 0, max: 100, step: 5 }) => ({ [NUM]: makeState(NUM, state, attrs) });
    const setup = (config = {}, states = numStates()) => {
      const made = create({ entity: NUM, decimals: 0, ...config }, states);
      mockRect(q(made.el, ".rail"), { left: 0, width: 200 });
      return made;
    };
    // The handle is 40px wide: its centre follows the pointer, so x = 20 + 200 * fraction.
    const dragTo = (el, x, release = true) => {
      const handle = q(el, ".handle");
      pointer(handle, "pointerdown", { clientX: 20 });
      pointer(handle, "pointermove", { clientX: x });
      if (release) pointer(handle, "pointerup", { clientX: x });
    };
    const key = (el, name) => {
      const event = new Event("keydown", { bubbles: true, cancelable: true });
      event.key = name;
      q(el, ".handle").dispatchEvent(event);
    };

    it("sets the value on release, snapped to the step", () => {
      const { el, hass } = setup();
      dragTo(el, 120);
      expect(hass.callService).toHaveBeenCalledTimes(1);
      expect(hass.callService).toHaveBeenCalledWith("input_number", "set_value", { value: 50 }, { entity_id: NUM });
      expect(q(el, ".root").classList.contains("dragging")).toBe(false);
    });

    it("uses number.set_value for number entities", () => {
      const { el, hass } = setup({ entity: "number.v" }, { "number.v": makeState("number.v", "20", { min: 0, max: 100, step: 5 }) });
      dragTo(el, 220);
      expect(hass.callService).toHaveBeenCalledWith("number", "set_value", { value: 100 }, { entity_id: "number.v" });
    });

    it("shows the value under the finger without calling a service while dragging", () => {
      const { el, hass } = setup();
      dragTo(el, 120, false);
      expect(q(el, ".h-text").textContent).toBe("50");
      expect(q(el, ".root").classList.contains("dragging")).toBe(true);
      expect(hass.callService).not.toHaveBeenCalled();
    });

    it("keeps the new value until the entity reports it", () => {
      const { el, hass } = setup();
      dragTo(el, 120);
      expect(q(el, ".h-text").textContent).toBe("50");
      expect(q(el, ".root").style.getPropertyValue("--slabton-p")).toBe("0.5");
      el.hass = withState(hass, NUM, "50", { min: 0, max: 100, step: 5 });
      expect(q(el, ".h-text").textContent).toBe("50");
    });

    it("falls back to the entity value when it never changes", () => {
      const { el } = setup();
      dragTo(el, 120);
      vi.advanceTimersByTime(PENDING_TIMEOUT_MS + 1);
      expect(q(el, ".h-text").textContent).toBe("20");
    });

    it("sends nothing when the value stays the same", () => {
      const { el, hass } = setup();
      dragTo(el, 60);
      expect(hass.callService).not.toHaveBeenCalled();
      expect(q(el, ".h-text").textContent).toBe("20");
    });

    it("drops the pending value when the entity reports a different value", () => {
      const { el, hass } = setup();
      dragTo(el, 120);
      expect(q(el, ".h-text").textContent).toBe("50");
      el.hass = withState(hass, NUM, "30", { min: 0, max: 100, step: 5 });
      expect(q(el, ".h-text").textContent).toBe("30");
      vi.advanceTimersByTime(PENDING_TIMEOUT_MS + 1);
      expect(q(el, ".h-text").textContent).toBe("30");
    });

    it("follows a range change of the entity at runtime", () => {
      const { el, hass } = setup({}, numStates("50"));
      expect(q(el, ".root").style.getPropertyValue("--slabton-p")).toBe("0.5");
      el.hass = withState(hass, NUM, "50", { min: 0, max: 200, step: 5 });
      expect(q(el, ".root").style.getPropertyValue("--slabton-p")).toBe("0.25");
      el.hass = withState(hass, NUM, "50", { min: 0, max: 50, step: 5 });
      expect(q(el, ".root").style.getPropertyValue("--slabton-p")).toBe("1");
    });

    it("drags a vertical bar upwards", () => {
      const { el, hass } = create({ entity: NUM, decimals: 0, orientation: "vertical" }, numStates());
      mockRect(q(el, ".rail"), { top: 0, height: 200 });
      const handle = q(el, ".handle");
      pointer(handle, "pointerdown", { clientY: 20 });
      pointer(handle, "pointermove", { clientY: 60 });
      pointer(handle, "pointerup", { clientY: 60 });
      expect(hass.callService).toHaveBeenCalledWith("input_number", "set_value", { value: 80 }, { entity_id: NUM });
    });

    it("drags a right-to-left bar from the right", () => {
      const { el, hass } = setup({ direction: "rtl" });
      const handle = q(el, ".handle");
      pointer(handle, "pointerdown", { clientX: 180 });
      pointer(handle, "pointermove", { clientX: 60 });
      pointer(handle, "pointerup", { clientX: 60 });
      expect(hass.callService).toHaveBeenCalledWith("input_number", "set_value", { value: 80 }, { entity_id: NUM });
    });

    it("takes nodrag from what can be dragged now, not only from the config", () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      expect(q(setup().el, ".root").classList.contains("nodrag")).toBe(false);
      expect(q(setup({ handle_position: "end" }).el, ".root").classList.contains("nodrag")).toBe(true);
      expect(q(setup({ bar: { entity: "sensor.b" } }).el, ".root").classList.contains("nodrag")).toBe(true);

      const invalid = setup({}, numStates("20", { min: 100, max: 0, step: 5 }));
      expect(q(invalid.el, ".root").classList.contains("nodrag")).toBe(true);
      invalid.el.hass = withState(invalid.hass, NUM, "20", { min: 0, max: 100, step: 5 });
      expect(q(invalid.el, ".root").classList.contains("nodrag")).toBe(false);
    });

    it("does not drag with drag: false", () => {
      const { el, hass } = setup({ drag: false });
      dragTo(el, 120);
      expect(hass.callService).not.toHaveBeenCalled();
      expect(q(el, ".root").classList.contains("dragging")).toBe(false);
      expect(q(el, ".root").classList.contains("nodrag")).toBe(true);
    });

    it("does not drag while the entity is unavailable", () => {
      const { el, hass } = setup({}, numStates("unavailable"));
      dragTo(el, 120);
      expect(hass.callService).not.toHaveBeenCalled();
    });

    it("lets the config step override the entity step", () => {
      const { el, hass } = setup({ step: 20 });
      dragTo(el, 120);
      expect(hass.callService).toHaveBeenCalledWith("input_number", "set_value", { value: 60 }, { entity_id: NUM });
    });

    it("steps with the arrow keys", () => {
      const { el, hass } = setup();
      key(el, "ArrowRight");
      expect(hass.callService).toHaveBeenLastCalledWith("input_number", "set_value", { value: 25 }, { entity_id: NUM });
      expect(q(el, ".h-text").textContent).toBe("25");
      vi.advanceTimersByTime(MIN_CALL_INTERVAL_MS + 1);
      key(el, "ArrowLeft");
      expect(hass.callService).toHaveBeenLastCalledWith("input_number", "set_value", { value: 20 }, { entity_id: NUM });
    });

    it("ignores the arrow keys when dragging is off or the entity is a sensor", () => {
      const off = setup({ drag: false });
      key(off.el, "ArrowRight");
      expect(off.hass.callService).not.toHaveBeenCalled();
      const read = create({ entity: "sensor.t" }, sensor("15"));
      key(read.el, "ArrowRight");
      expect(read.hass.callService).not.toHaveBeenCalled();
    });

    it("sends one call per key press, not one per auto-repeat", () => {
      const { el, hass } = setup();
      const event = new Event("keydown", { bubbles: true, cancelable: true });
      event.key = "ArrowRight";
      q(el, ".handle").dispatchEvent(event);
      for (let i = 0; i < 5; i += 1) {
        const repeat = new Event("keydown", { bubbles: true, cancelable: true });
        repeat.key = "ArrowRight";
        repeat.repeat = true;
        q(el, ".handle").dispatchEvent(repeat);
      }
      expect(hass.callService).toHaveBeenCalledTimes(1);
    });

    it("does not rewrite an off-grid value when the drag ends where it started", () => {
      const { el, hass } = setup({}, numStates("52"));
      dragTo(el, 120);
      expect(hass.callService).not.toHaveBeenCalled();
    });

    it("is not draggable with a separate bar entity", () => {
      const { el, hass } = setup({ bar: { entity: "sensor.other" } }, { ...numStates(), "sensor.other": makeState("sensor.other", "40") });
      dragTo(el, 220);
      key(el, "ArrowRight");
      expect(hass.callService).not.toHaveBeenCalled();
    });

    it("still opens more-info on tap", () => {
      const { el, hass } = setup();
      const listener = vi.fn();
      el.addEventListener("hass-more-info", listener);
      tap(q(el, ".handle"));
      expect(listener).toHaveBeenCalledTimes(1);
      expect(hass.callService).not.toHaveBeenCalled();
    });

    it("warns once about an invalid entity range", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { el } = setup({}, numStates("5", { min: 20, max: 10 }));
      el.hass = withState(el.hass, NUM, "6", { min: 20, max: 10 });
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/maximum must be greater/));
    });
  });

  it("updates when the sensor changes", () => {
    const { el, hass } = create({ entity: "sensor.t" }, sensor("10"));
    el.hass = withState(hass, "sensor.t", "80");
    expect(q(el, ".root").style.getPropertyValue("--slabton-p")).toBe("0.8");
  });
});

describe("actions", () => {
  it("throttles identical service calls", () => {
    const { el, hass } = create({ tap_action: { action: "perform-action", perform_action: "light.toggle", target: { entity_id: "light.a" } } });
    const handle = q(el, ".handle");
    tap(handle);
    tap(handle);
    expect(hass.callService).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(MIN_CALL_INTERVAL_MS + 1);
    tap(handle);
    expect(hass.callService).toHaveBeenCalledTimes(2);
  });

  it("logs failed service calls", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { el, hass } = create({});
    hass.callService.mockReturnValueOnce(Promise.reject(new Error("boom")));
    tap(q(el, ".handle"));
    await vi.advanceTimersByTimeAsync(0);
    expect(error).toHaveBeenCalled();
  });

  it("opens only http(s) urls", () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const ok = create({ tap_action: { action: "url", url_path: "https://example.com" } });
    tap(q(ok.el, ".handle"));
    expect(open).toHaveBeenCalledWith("https://example.com", "_blank", "noopener,noreferrer");
    open.mockClear();
    const bad = create({ tap_action: { action: "url", url_path: "javascript:alert(1)" } });
    tap(q(bad.el, ".handle"));
    expect(open).not.toHaveBeenCalled();
  });

  it("navigates and notifies the frontend", () => {
    const { el } = create({ tap_action: { action: "navigate", navigation_path: "/lovelace/1" } });
    const listener = vi.fn();
    window.addEventListener("location-changed", listener);
    tap(q(el, ".handle"));
    window.removeEventListener("location-changed", listener);
    expect(window.location.pathname).toBe("/lovelace/1");
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("does nothing for the none action", () => {
    const { el, hass } = create({ tap_action: { action: "none" } });
    tap(q(el, ".handle"));
    expect(hass.callService).not.toHaveBeenCalled();
  });
});

describe("separate switches", () => {
  const states = { [SELECT]: selectState(), "switch.a": makeState("switch.a", "on") };

  it("toggles their own entity independent of the handle", () => {
    const { el, hass } = create({ switches: { start: { entity: "switch.a" } } }, states);
    tap(q(el, ".sw-start"));
    expect(hass.callService).toHaveBeenCalledTimes(1);
    expect(hass.callService).toHaveBeenCalledWith("homeassistant", "toggle", { entity_id: "switch.a" }, undefined);
  });

  it("shows the active state and follows updates", () => {
    const { el, hass } = create({ switches: { start: { entity: "switch.a" } } }, states);
    expect(q(el, ".sw-start").classList.contains("active")).toBe(true);
    el.hass = withState(hass, "switch.a", "off");
    expect(q(el, ".sw-start").classList.contains("active")).toBe(false);
  });
});

describe("hass updates", () => {
  it("skips re-rendering when no relevant entity changed", () => {
    const { el, hass } = create({});
    const update = vi.spyOn(el, "_update");
    el.hass = withState(hass, "light.unrelated", "on");
    expect(update).not.toHaveBeenCalled();
    el.hass = withState(el.hass, SELECT, "on", selectState().attributes);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("renders when hass arrives before the config", () => {
    const el = document.createElement("slabton-card");
    el.hass = createHass({ [SELECT]: selectState("on") });
    el.setConfig({ entity: SELECT });
    expect(q(el, ".handle").getAttribute("aria-valuetext")).toBe("on");
  });

  it("marks a missing entity as unavailable", () => {
    const { el } = create({}, {});
    expect(q(el, ".root").classList.contains("unavailable")).toBe(true);
  });
});

// --- counter, timer, clock --------------------------------------------------

const NOW = Date.UTC(2026, 0, 1, 12);
let pageHidden = false;

function stubVisibility() {
  beforeEach(() => {
    pageHidden = false;
    Object.defineProperty(document, "hidden", { configurable: true, get: () => pageHidden });
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    delete document.hidden;
  });
}

describe("counter mode", () => {
  stubVisibility();
  const COUNTER = "counter.visitors";
  const counterStates = (state = "3") => ({ [COUNTER]: makeState(COUNTER, state, { minimum: 0, maximum: 10 }) });

  it("shows the value and fills the bar", () => {
    const { el } = create({ entity: COUNTER }, counterStates());
    expect(q(el, ".h-text").textContent).toBe("3");
    expect(q(el, ".root").style.getPropertyValue("--slabton-p")).toBe("0.3");
    expect(q(el, ".root").classList.contains("nodrag")).toBe(true);
  });

  it("increments on tap and decrements on double tap", () => {
    const { el, hass } = create({ entity: COUNTER }, counterStates());
    tap(q(el, ".handle"));
    vi.advanceTimersByTime(1000);
    expect(hass.callService).toHaveBeenCalledTimes(1);
    expect(hass.callService).toHaveBeenLastCalledWith("counter", "increment", {}, { entity_id: COUNTER });
    tap(q(el, ".handle"));
    vi.advanceTimersByTime(100);
    tap(q(el, ".handle"));
    vi.advanceTimersByTime(1000);
    expect(hass.callService).toHaveBeenLastCalledWith("counter", "decrement", {}, { entity_id: COUNTER });
  });

  it("warns once and keeps the bar empty when the range is not valid", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const states = { [COUNTER]: makeState(COUNTER, "3", { minimum: 10, maximum: 10 }) };
    const { el, hass } = create({ entity: COUNTER }, states);
    el.hass = withState(hass, COUNTER, "4", { minimum: 10, maximum: 10 });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/maximum must be greater than the minimum/);
    expect(q(el, ".root").style.getPropertyValue("--slabton-p")).toBe("0");
  });

  it("does not tick", () => {
    create({ entity: COUNTER }, counterStates());
    expect(vi.getTimerCount()).toBe(0);
  });

  it("renders bar_text placeholders", () => {
    const { el } = create({ entity: COUNTER, bar_text: "{value} of 10 {name}", name: "Guests" }, counterStates());
    expect(q(el, ".bar-text").textContent).toBe("3 of 10 Guests");
    expect(q(el, ".bar-text").hidden).toBe(false);
  });
});

describe("timer mode", () => {
  stubVisibility();
  const TIMER = "timer.sauna";
  const running = (ms) => makeState(TIMER, "active", {
    duration: "0:10:00", remaining: "0:10:00", finishes_at: new Date(NOW + ms).toISOString(),
  });
  const idleTimer = () => makeState(TIMER, "idle", { duration: "0:10:00", remaining: "0:10:00" });
  const text = (el) => q(el, ".h-text").textContent;

  it("counts down once per second", () => {
    const { el } = create({ entity: TIMER }, { [TIMER]: running(300000) });
    expect(text(el)).toBe("5:00");
    vi.advanceTimersByTime(1000);
    expect(text(el)).toBe("4:59");
    vi.advanceTimersByTime(59000);
    expect(text(el)).toBe("4:00");
    expect(q(el, ".root").style.getPropertyValue("--slabton-p")).toBe("0.4");
  });

  it("ticks only while counting, connected and visible", () => {
    const { el, hass } = create({ entity: TIMER }, { [TIMER]: running(300000) });
    expect(vi.getTimerCount()).toBe(1);

    pageHidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    expect(vi.getTimerCount()).toBe(0);
    pageHidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
    expect(vi.getTimerCount()).toBe(1);

    el.hass = withState(hass, TIMER, "paused", { duration: "0:10:00", remaining: "0:04:00" });
    expect(vi.getTimerCount()).toBe(0);
    expect(text(el)).toBe("4:00");
    el.hass = { ...hass, states: { [TIMER]: running(300000) } };
    expect(vi.getTimerCount()).toBe(1);

    el.remove();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("restarts the tick when reconnected and never leaks on reconfiguration", () => {
    const { el } = create({ entity: TIMER }, { [TIMER]: running(300000) });
    el.remove();
    expect(vi.getTimerCount()).toBe(0);
    document.body.appendChild(el);
    vi.advanceTimersByTime(0);
    expect(vi.getTimerCount()).toBe(1);
    el.setConfig({ type: "custom:slabton-card", entity: TIMER });
    vi.advanceTimersByTime(0);
    expect(vi.getTimerCount()).toBe(1);
    el.setConfig({ type: "custom:slabton-card", entity: SELECT });
    vi.advanceTimersByTime(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does not tick for an idle timer and makes no service calls on its own", () => {
    const { hass } = create({ entity: TIMER }, { [TIMER]: idleTimer() });
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(5000);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("pulses when the timer runs out and ends the pulse after pulse_seconds", () => {
    const { el } = create({ entity: TIMER, timer: { pulse_seconds: 5 } }, { [TIMER]: running(3000) });
    const root = q(el, ".root");
    vi.advanceTimersByTime(2000);
    expect(root.classList.contains("expired")).toBe(false);
    vi.advanceTimersByTime(1000);
    expect(root.classList.contains("expired")).toBe(true);
    expect(text(el)).toBe("Expired");
    vi.advanceTimersByTime(4000);
    expect(root.classList.contains("expired")).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(root.classList.contains("expired")).toBe(false);
    vi.advanceTimersByTime(30000);
    expect(root.classList.contains("expired")).toBe(false);
  });

  it("pulses when Home Assistant reports the end first", () => {
    const { el, hass } = create({ entity: TIMER }, { [TIMER]: running(3000) });
    vi.setSystemTime(NOW + 3000);
    el.hass = withState(hass, TIMER, "idle", { duration: "0:10:00", remaining: "0:10:00" });
    expect(q(el, ".root").classList.contains("expired")).toBe(true);
  });

  it("does not pulse for a cancelled timer", () => {
    const { el, hass } = create({ entity: TIMER }, { [TIMER]: running(300000) });
    vi.advanceTimersByTime(1000);
    el.hass = withState(hass, TIMER, "idle", { duration: "0:10:00", remaining: "0:10:00" });
    vi.advanceTimersByTime(5000);
    expect(q(el, ".root").classList.contains("expired")).toBe(false);
  });

  it("does not pulse when pulse is off or when loaded already expired", () => {
    const off = create({ entity: TIMER, timer: { pulse: false } }, { [TIMER]: running(2000) });
    vi.advanceTimersByTime(5000);
    expect(q(off.el, ".root").classList.contains("expired")).toBe(false);
    const late = create({ entity: TIMER }, { [TIMER]: running(-5000) });
    expect(q(late.el, ".root").classList.contains("expired")).toBe(false);
  });

  it("stays on until a tap when pulse_seconds is 0, and the tap only ends the pulse", () => {
    const { el, hass } = create({ entity: TIMER, timer: { pulse_seconds: 0 } }, { [TIMER]: running(1000) });
    vi.advanceTimersByTime(60000);
    const root = q(el, ".root");
    expect(root.classList.contains("expired")).toBe(true);
    tap(q(el, ".handle"));
    vi.advanceTimersByTime(300); // a tap waits for a possible double tap (more-info)
    expect(root.classList.contains("expired")).toBe(false);
    expect(hass.callService).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60000);
    expect(root.classList.contains("expired")).toBe(false);
  });

  it("pulses again for the next run", () => {
    const { el, hass } = create({ entity: TIMER, timer: { pulse_seconds: 2 } }, { [TIMER]: running(1000) });
    vi.advanceTimersByTime(1000);
    expect(q(el, ".root").classList.contains("expired")).toBe(true);
    el.hass = withState(hass, TIMER, "idle", { duration: "0:10:00", remaining: "0:10:00" });
    vi.advanceTimersByTime(5000);
    expect(q(el, ".root").classList.contains("expired")).toBe(false);
    el.hass = { ...hass, states: { [TIMER]: makeState(TIMER, "active", {
      duration: "0:10:00", remaining: "0:10:00", finishes_at: new Date(Date.now() + 2000).toISOString(),
    }) } };
    vi.advanceTimersByTime(2000);
    expect(q(el, ".root").classList.contains("expired")).toBe(true);
  });

  it("starts, pauses and cancels the Home Assistant timer", () => {
    const { el, hass } = create({ entity: TIMER }, { [TIMER]: idleTimer() });
    tap(q(el, ".handle"));
    vi.advanceTimersByTime(300); // a tap waits for a possible double tap (more-info)
    expect(hass.callService).toHaveBeenLastCalledWith("timer", "start", {}, { entity_id: TIMER });
    el.hass = withState(hass, TIMER, "active", running(300000).attributes);
    vi.advanceTimersByTime(MIN_CALL_INTERVAL_MS + 1);
    tap(q(el, ".handle"));
    vi.advanceTimersByTime(300);
    expect(hass.callService).toHaveBeenLastCalledWith("timer", "pause", {}, { entity_id: TIMER });
    pointer(q(el, ".handle"), "pointerdown");
    vi.advanceTimersByTime(600);
    expect(hass.callService).toHaveBeenLastCalledWith("timer", "cancel", {}, { entity_id: TIMER });
  });

  it("opens more-info on a double tap, without a timer service call", () => {
    const { el, hass } = create({ entity: TIMER }, { [TIMER]: idleTimer() });
    const moreInfo = vi.fn();
    el.addEventListener("hass-more-info", moreInfo);
    tap(q(el, ".handle"));
    vi.advanceTimersByTime(100);
    tap(q(el, ".handle"));
    vi.advanceTimersByTime(1000);
    expect(moreInfo).toHaveBeenCalledTimes(1);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("renders bar_text and info with translated placeholders", () => {
    const el = document.createElement("slabton-card");
    el.setConfig({
      type: "custom:slabton-card", entity: TIMER, bar_text: "noch {remaining_text}", timer: { info: "{state}" },
    });
    el.hass = createHass({ [TIMER]: running(180000) }, { locale: { language: "de-DE" } });
    document.body.appendChild(el);
    expect(q(el, ".bar-text").textContent).toBe("noch 3 Minuten");
    expect(q(el, ".info").textContent).toBe("Läuft");
  });

  it("counts down to an input_datetime in the Home Assistant time zone", () => {
    const id = "input_datetime.fest";
    const el = document.createElement("slabton-card");
    el.setConfig({ type: "custom:slabton-card", entity: id, mode: "timer" });
    // 13:00 Berlin = 12:00 UTC = NOW + 1 day (2026-01-02).
    el.hass = createHass({ [id]: makeState(id, "2026-01-02 13:00:00", { has_date: true, has_time: true }) }, {
      config: { time_zone: "Europe/Berlin" },
    });
    document.body.appendChild(el);
    expect(text(el)).toBe("1 d");
    vi.advanceTimersByTime(0);
    expect(vi.getTimerCount()).toBe(1);
  });

  it("reads the view without advancing the pulse tracking; only an update tracks", () => {
    const { el } = create({ entity: TIMER }, { [TIMER]: running(3000) });
    const track = vi.spyOn(el, "_advance");
    el._view(NOW + 5000);
    expect(track).not.toHaveBeenCalled();
    expect(el._pulse.until).toBe(0);
    vi.advanceTimersByTime(3000);
    expect(track).toHaveBeenCalled();
    expect(q(el, ".root").classList.contains("expired")).toBe(true);
  });

  it("warns once about a countdown target without a date", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const id = "input_datetime.t";
    const { el, hass } = create({ entity: id, mode: "timer" }, { [id]: makeState(id, "18:00:00", { has_date: false }) });
    el.hass = withState(hass, id, "19:00:00", { has_date: false });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/without a date/);
    expect(q(el, ".root").classList.contains("unavailable")).toBe(true);
  });
});

describe("clock mode", () => {
  stubVisibility();
  const clock = (config = {}) => create(
    { entity: undefined, mode: "clock", clock: { time_zone: "UTC", hour_format: "24", ...config } },
    {},
  );

  it("works without an entity and shows the time", () => {
    const { el } = clock();
    expect(q(el, ".h-text").textContent).toBe("12:00");
    expect(q(el, ".root").style.getPropertyValue("--slabton-p")).toBe("0.5");
    expect(q(el, ".handle").getAttribute("aria-label")).toBe("slABton");
  });

  it("advances every second", () => {
    const { el } = clock({ seconds: true });
    expect(q(el, ".h-text").textContent).toBe("12:00:00");
    vi.advanceTimersByTime(1000);
    expect(q(el, ".h-text").textContent).toBe("12:00:01");
    vi.advanceTimersByTime(59000);
    expect(q(el, ".h-text").textContent).toBe("12:01:00");
    expect(vi.getTimerCount()).toBe(1);
  });

  it("stops ticking when removed and does nothing on tap", () => {
    const { el, hass } = clock();
    tap(q(el, ".handle"));
    expect(hass.callService).not.toHaveBeenCalled();
    el.remove();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("separate bar value", () => {
  const SENSOR = "sensor.t";
  const states = () => ({ [SELECT]: selectState("on"), [SENSOR]: makeState(SENSOR, "50") });

  it("fills the bar from bar.entity while the handle follows the entity", () => {
    const { el, hass } = create({ bar: { entity: SENSOR, min: 0, max: 200 } }, states());
    const root = q(el, ".root");
    expect(root.style.getPropertyValue("--slabton-p")).toBe("0.25");
    expect(root.style.getPropertyValue("--slabton-e")).toBe(String(2 / 3));
    el.hass = withState(hass, SENSOR, "100");
    expect(root.style.getPropertyValue("--slabton-p")).toBe("0.5");
  });

  it("offers the bar value as {value}", () => {
    const { el } = create({ bar_text: "{value}", bar: { entity: SENSOR, unit: "W", decimals: 0 } }, states());
    expect(q(el, ".bar-text").textContent).toBe("50 W");
  });

  it("empties the bar when the bar entity is missing", () => {
    const { el } = create({ bar: { entity: SENSOR } }, { [SELECT]: selectState("on") });
    expect(q(el, ".root").style.getPropertyValue("--slabton-p")).toBe("0");
  });
});

describe("bar.attribute", () => {
  const CLIMATE = "climate.room";
  const climate = (state, attributes) => ({ [CLIMATE]: makeState(CLIMATE, state, attributes) });
  const config = { entity: CLIMATE, mode: "state", bar: { attribute: "current_temperature", min: 10, max: 30, decimals: 0, unit: "°C" } };
  const fill = (el) => q(el, ".root").style.getPropertyValue("--slabton-p");

  it("fills the bar from the attribute and follows attribute changes at the same state", () => {
    const { el, hass } = create(config, climate("heat", { current_temperature: 20 }));
    expect(fill(el)).toBe("0.5");
    el.hass = withState(hass, CLIMATE, "heat", { current_temperature: 30 });
    expect(fill(el)).toBe("1");
  });

  it("puts the handle on the measured value, not on the state position", () => {
    const edge = (el) => q(el, ".root").style.getPropertyValue("--slabton-e");
    const { el, hass } = create(config, climate("heat", { current_temperature: 25 }));
    expect(edge(el)).toBe("0.75");
    el.hass = withState(hass, CLIMATE, "heat", { current_temperature: 10 });
    expect(edge(el)).toBe("0");
  });

  it("keeps the handle on the state with a separate bar entity", () => {
    const { el } = create({ entity: SELECT, states: ["Off", "Auto", "On", "Idle"], bar: { entity: "sensor.b", attribute: "level", min: 0, max: 100 } },
      { [SELECT]: makeState(SELECT, "On", selectState().attributes), "sensor.b": makeState("sensor.b", "5", { level: 20 }) });
    expect(q(el, ".root").style.getPropertyValue("--slabton-e")).toBe(String(2 / 3));
  });

  it("is not draggable in the state mode when the handle shows its own attribute", () => {
    const { el, hass } = create({ ...config }, climate("heat", { current_temperature: 20, hvac_modes: ["off", "heat", "cool"] }));
    expect(q(el, ".root").classList.contains("nodrag")).toBe(true);
    mockRect(q(el, ".rail"), { left: 0, width: 200 });
    const handle = q(el, ".handle");
    pointer(handle, "pointerdown", { clientX: 120 });
    pointer(handle, "pointermove", { clientX: 220 });
    pointer(handle, "pointerup", { clientX: 220 });
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("keeps the handle on the state when the attribute is broken or the position is fixed", () => {
    const edge = (el) => q(el, ".root").style.getPropertyValue("--slabton-e");
    const broken = create(config, climate("heat", {}));
    expect(edge(broken.el)).toBe("0");
    const fixed = create({ ...config, handle_position: "fixed", fixed_position: 100 }, climate("heat", { current_temperature: 20 }));
    expect(edge(fixed.el)).toBe("1");
  });

  it("moves a switch handle with the measured value, not with the state", () => {
    const edge = (el) => q(el, ".root").style.getPropertyValue("--slabton-e");
    const on = create({ ...config, handle_position: "switch" }, climate("off", { current_temperature: 20 }));
    expect(edge(on.el)).toBe("1");
    const zero = create({ ...config, handle_position: "switch" }, climate("heat", { current_temperature: 10 }));
    expect(edge(zero.el)).toBe("0");
  });

  it("starts a lock swipe from the lock position, not from the measured bar value", () => {
    const { el, hass } = create(
      { entity: "lock.front", bar: { entity: "sensor.b", attribute: "level", min: 0, max: 100 } },
      { "lock.front": makeState("lock.front", "locked"), "sensor.b": makeState("sensor.b", "5", { level: 80 }) },
    );
    mockRect(q(el, ".rail"), { left: 0, width: 200 });
    const handle = q(el, ".handle");
    pointer(handle, "pointerdown", { clientX: 20 });
    pointer(handle, "pointermove", { clientX: 200 });
    pointer(handle, "pointerup", { clientX: 200 });
    expect(hass.callService).toHaveBeenCalledWith("lock", "unlock", {}, { entity_id: "lock.front" });
  });

  it("offers the attribute as {value}", () => {
    const { el } = create({ ...config, bar_text: "{value}" }, climate("heat", { current_temperature: 20 }));
    expect(q(el, ".bar-text").textContent).toBe("20°C");
  });

  it("shows the reason and keeps the actions when the attribute is missing", () => {
    const { el } = create(config, climate("heat", {}));
    expect(fill(el)).toBe("0");
    expect(q(el, ".root").classList.contains("unavailable")).toBe(true);
    expect(q(el, ".root").getAttribute("title")).toBe("Attribute missing or not a number");
    expect(q(el, ".handle").getAttribute("aria-disabled")).toBe("false");
  });

  it("keeps taps working and the touch rule off when only the attribute is broken", () => {
    const { el, hass } = create({ entity: SELECT, states: ["Off", "Auto", "On", "Idle"], bar: { entity: "sensor.b", attribute: "level" } },
      { [SELECT]: selectState(), "sensor.b": makeState("sensor.b", "5") });
    expect(q(el, ".root").classList.contains("unavailable")).toBe(true);
    expect(q(el, ".root").classList.contains("blocked")).toBe(false);
    tap(q(el, ".handle"));
    expect(hass.callService).toHaveBeenCalledTimes(1);
  });

  it("blocks the card when the entity itself is unavailable, with its reason in aria", () => {
    const { el, hass } = create(config, climate("unavailable", {}));
    expect(q(el, ".root").classList.contains("blocked")).toBe(true);
    expect(q(el, ".handle").getAttribute("aria-valuetext")).toBe("Entity unavailable");
    tap(q(el, ".handle"));
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("names the entity state first when the entity is unavailable", () => {
    const { el } = create(config, climate("unavailable", {}));
    expect(q(el, ".root").getAttribute("title")).toBe("Entity unavailable");
  });

  it("leaves the bar read-only", () => {
    const { el } = create({ entity: "number.v", bar: { attribute: "level" } }, { "number.v": makeState("number.v", "5", { level: 50, min: 0, max: 100 }) });
    expect(q(el, ".root").classList.contains("nodrag")).toBe(true);
  });

  it("takes scale labels from min_temp / max_temp", () => {
    const { el } = create({ entity: CLIMATE, bar: { attribute: "current_temperature", decimals: 0 }, scale: { ticks: 4, labels: true } }, climate("heat", { current_temperature: 20, min_temp: 7, max_temp: 35 }));
    const labels = [...el.shadowRoot.querySelectorAll(".tick-label")].map((label) => label.textContent);
    expect(labels).toEqual(["7", "35"]);
  });
});

describe("bar_state_color", () => {
  const colored = [
    { value: "off", color: "blue" },
    { value: "auto" },
    { value: "on", color: "red" },
  ];

  it("sets the bar-state class only when the option is on", () => {
    expect(q(create({}).el, ".root").classList.contains("bar-state")).toBe(false);
    expect(q(create({ bar_state_color: false }).el, ".root").classList.contains("bar-state")).toBe(false);
    expect(q(create({ bar_state_color: true }).el, ".root").classList.contains("bar-state")).toBe(true);
  });

  it("colors the whole bar through a rule on the bar-state class", () => {
    const { el } = create({ bar_state_color: true });
    const css = q(el, "style").textContent;
    expect(css).toMatch(/\.bar-state \.bar\s*\{\s*background:\s*var\(--slabton-active-color,\s*var\(--slabton-bar-color/);
  });

  it("sets --slabton-active-color for a state with a color and removes it for one without", () => {
    const { el, hass } = create({ bar_state_color: true, states: colored }, { [SELECT]: selectState("off") });
    const root = q(el, ".root");
    expect(root.style.getPropertyValue("--slabton-active-color")).toBe("blue");
    el.hass = withState(hass, SELECT, "auto");
    expect(root.style.getPropertyValue("--slabton-active-color")).toBe("");
    el.hass = withState(hass, SELECT, "on");
    expect(root.style.getPropertyValue("--slabton-active-color")).toBe("red");
  });

  it("keeps bar_color as the bar color variable next to the option", () => {
    const { el } = create({ bar_state_color: true, bar_color: "navy" });
    expect(el.style.getPropertyValue("--slabton-bar-color")).toBe("navy");
  });
});

describe("handle zones", () => {
  const MODE_SENSOR = "sensor.cover_mode";
  const script = (id) => ({ action: "perform-action", perform_action: "script.turn_on", target: { entity_id: id } });
  const zones = {
    start: { hold_action: script("script.start") },
    end: {
      hold_action: script("script.end"),
      entity: MODE_SENSOR,
      states: [{ value: "auto", icon: "mdi:robot", color: "green" }],
    },
  };
  const modeStates = (state, mode = "auto") => ({
    [SELECT]: selectState(state),
    [MODE_SENSOR]: makeState(MODE_SENSOR, mode),
  });
  const hold = (el) => {
    pointer(q(el, ".handle"), "pointerdown");
    vi.advanceTimersByTime(600);
  };

  it("runs the hold action of the zone the handle sits in", () => {
    const start = create({ handle_zones: zones }, modeStates("off"));
    hold(start.el);
    expect(start.hass.callService).toHaveBeenLastCalledWith("script", "turn_on", {}, { entity_id: "script.start" });
    const end = create({ handle_zones: zones }, modeStates("idle"));
    hold(end.el);
    expect(end.hass.callService).toHaveBeenLastCalledWith("script", "turn_on", {}, { entity_id: "script.end" });
  });

  it("uses the card hold action in a zone without its own action", () => {
    const { el, hass } = create({ handle_zones: zones, hold_action: script("script.card") }, modeStates("auto"));
    hold(el);
    expect(hass.callService).toHaveBeenLastCalledWith("script", "turn_on", {}, { entity_id: "script.card" });
  });

  it("shows icon and color of the zone entity state and follows its changes", () => {
    const { el, hass } = create({ handle_zones: zones }, modeStates("idle", "auto"));
    const icon = q(el, ".h-icon");
    expect(icon.getAttribute("icon")).toBe("mdi:robot");
    // The zone color fills the handle (the CSS picks the icon color on it); the icon itself carries no color.
    const handle = q(el, ".handle");
    expect(handle.style.getPropertyValue("--slabton-handle-fill")).toBe("green");
    expect(icon.style.color).toBe("");
    el.hass = withState(hass, MODE_SENSOR, "nap");
    expect(handle.style.getPropertyValue("--slabton-handle-fill")).toBe("");
    expect(icon.hidden).toBe(true);
  });

  it("acts on the zone entity when the zone action has no target", () => {
    const own = { mid: { entity: MODE_SENSOR, hold_action: { action: "toggle" } } };
    const { el, hass } = create({ handle_zones: own }, modeStates("on"));
    hold(el);
    expect(hass.callService).toHaveBeenLastCalledWith("homeassistant", "toggle", { entity_id: MODE_SENSOR }, undefined);
  });

  it("keeps the main entity for card actions outside the zone", () => {
    const own = { end: { entity: MODE_SENSOR, hold_action: { action: "toggle" } } };
    const { el, hass } = create({ handle_zones: own, hold_action: { action: "toggle" } }, modeStates("off"));
    hold(el);
    expect(hass.callService).toHaveBeenLastCalledWith("homeassistant", "toggle", { entity_id: SELECT }, undefined);
  });
});

describe("bar.origin", () => {
  const NUMBER = "input_number.balance";
  const balance = (state, attributes = { min: -100, max: 100, step: 1 }) => ({ [NUMBER]: makeState(NUMBER, state, attributes) });
  const rootVar = (el, name) => q(el, ".root").style.getPropertyValue(name);

  it("starts the fill in the middle of the entity range and ends it at the value", () => {
    const { el } = create({ entity: NUMBER, mode: "value", bar: { origin: "center" } }, balance("30"));
    expect(rootVar(el, "--slabton-p")).toBe("0.65");
    expect(rootVar(el, "--slabton-o")).toBe("0.5");
    expect(q(el, ".root").classList.contains("org")).toBe(true);
  });

  it("follows a changed entity range and a numeric origin", () => {
    const { el } = create({ entity: NUMBER, mode: "value", bar: { origin: 0 } }, balance("5", { min: -10, max: 40 }));
    expect(rootVar(el, "--slabton-o")).toBe("0.2");
  });

  it("starts at the bar start without the option (no origin variable, no org class)", () => {
    const { el } = create({ entity: NUMBER, mode: "value" }, balance("30"));
    expect(rootVar(el, "--slabton-o")).toBe("");
    expect(q(el, ".root").classList.contains("org")).toBe(false);
  });

  it("draws no fill for an unavailable or non-numeric value (not a fill from the bar start to the origin)", () => {
    for (const state of ["unavailable", "unknown", "abc"]) {
      const { el } = create({ entity: NUMBER, mode: "value", bar: { origin: "center" } }, balance(state));
      expect(rootVar(el, "--slabton-o"), state).toBe("");
      expect(q(el, ".root").classList.contains("org"), state).toBe(false);
      expect(rootVar(el, "--slabton-p"), state).toBe("0");
    }
  });

  it("draws no fill while the separate bar entity has no readable value", () => {
    const { el } = create(
      { entity: SELECT, bar: { entity: NUMBER, origin: "center" } },
      { [SELECT]: selectState(), ...balance("unavailable") },
    );
    expect(q(el, ".root").classList.contains("org")).toBe(false);
    expect(rootVar(el, "--slabton-p")).toBe("0");
  });

  it("uses the min_temp / max_temp range of a bar attribute", () => {
    const CLIMATE = "climate.room";
    const states = { [CLIMATE]: makeState(CLIMATE, "heat", { current_temperature: 10, min_temp: 0, max_temp: 40 }) };
    const { el } = create({ entity: CLIMATE, mode: "state", bar: { attribute: "current_temperature", origin: 30 } }, states);
    expect(rootVar(el, "--slabton-o")).toBe("0.75");
    expect(rootVar(el, "--slabton-p")).toBe("0.25");
  });

  it("keeps an origin outside the range at the nearer end", () => {
    const { el } = create({ entity: NUMBER, mode: "value", bar: { origin: 500 } }, balance("30"));
    expect(rootVar(el, "--slabton-o")).toBe("1");
    expect(q(el, ".root").classList.contains("org")).toBe(true);
  });

  it("measures the origin the same way in the vertical and the rtl layout (the clip rules mirror it)", () => {
    for (const extra of [{ orientation: "vertical" }, { direction: "rtl" }, { orientation: "vertical", direction: "rtl" }]) {
      const { el } = create({ entity: NUMBER, mode: "value", bar: { origin: "center" }, ...extra }, balance("30"));
      expect(rootVar(el, "--slabton-o"), JSON.stringify(extra)).toBe("0.5");
      expect(rootVar(el, "--slabton-p"), JSON.stringify(extra)).toBe("0.65");
    }
  });

  it("combines with bar_state_color", () => {
    const { el } = create({ entity: NUMBER, mode: "value", bar_state_color: true, bar: { origin: "center" } }, balance("30"));
    const root = q(el, ".root");
    expect(root.classList.contains("org")).toBe(true);
    expect(root.classList.contains("bar-state")).toBe(true);
  });

  it("measures the range of a separate bar entity", () => {
    const { el } = create(
      { entity: SELECT, bar: { entity: NUMBER, origin: "center" } },
      { [SELECT]: selectState(), ...balance("-50") },
    );
    expect(rootVar(el, "--slabton-o")).toBe("0.5");
    expect(rootVar(el, "--slabton-p")).toBe("0.25");
  });
});

describe("double: label_text (whole card)", () => {
  const COST = "sensor.cost";
  const ENERGY = "sensor.energy";
  const states = () => ({
    [COST]: makeState(COST, "20", { friendly_name: "Cost" }),
    [ENERGY]: makeState(ENERGY, "60", { friendly_name: "Energy" }),
  });
  const card = (double, extra = {}) => create({ entity: COST, mode: "value", double, ...extra }, states());
  const labelled = { start: { entity: COST, label_text: {} }, end: { entity: ENERGY, label_text: { template: "{name}: {value}" } } };
  const moreInfo = (el) => {
    const seen = [];
    el.addEventListener("hass-more-info", (event) => seen.push(event.detail.entityId));
    return seen;
  };

  it("builds no label element without label_text", () => {
    const { el } = card({ start: { entity: COST }, end: { entity: ENERGY } });
    expect(q(el, ".d-lbl")).toBeNull();
    expect(q(el, ".stage").classList.contains("dl-start")).toBe(false);
    expect(q(el, ".stage").classList.contains("dl-end")).toBe(false);
  });

  it("shows the value text in the bar and a label beside it for each side", () => {
    const { el } = card(labelled);
    expect(q(el, ".d-text.d-in.d-s").textContent).toContain("20");
    expect(q(el, ".d-text.d-in.d-e").textContent).toContain("60");
    expect(q(el, ".d-text.d-out")).toBeNull();
    expect(q(el, ".d-lbl.d-s").textContent).toBe("Cost");
    expect(q(el, ".d-lbl.d-e").textContent).toContain("Energy");
    expect(q(el, ".d-lbl.d-e").textContent).toContain("60");
    expect(q(el, ".d-lbl.d-s").hidden).toBe(false);
  });

  it("puts the label on the bar side of its class and the room on the stage", () => {
    const { el } = card({ start: { entity: COST, label_text: { side: "end" } }, end: { entity: ENERGY, label_text: {} } });
    expect(q(el, ".d-lbl.d-s").classList.contains("lb-end")).toBe(true);
    expect(q(el, ".d-lbl.d-e").classList.contains("lb-start")).toBe(true);
    expect(q(el, ".stage").classList.contains("dl-start")).toBe(true);
    expect(q(el, ".stage").classList.contains("dl-end")).toBe(true);
  });

  it("keeps the value text beside the bar with an explicit value_text.position and puts the labels on the other side", () => {
    const { el } = card({ ...labelled, value_text: { position: "outside" } });
    expect(q(el, ".d-text.d-out.d-s").textContent).toContain("20");
    expect(q(el, ".d-lbl.d-s").classList.contains("lb-end")).toBe(true);
    expect(q(el, ".stage").classList.contains("ht-start")).toBe(true);
    expect(q(el, ".stage").classList.contains("dl-end")).toBe(true);
  });

  it("places the label over the half of its side and follows the entity", () => {
    const { el, hass } = card(labelled);
    const label = q(el, ".d-lbl.d-e");
    expect(label.style.getPropertyValue("--slabton-d-from")).toBe("0.5");
    expect(label.style.getPropertyValue("--slabton-d-to")).toBe("1");
    el.hass = withState(hass, ENERGY, "10");
    expect(label.textContent).toContain("10");
  });

  it("runs the actions of its side when the label is tapped (more-info of the side's entity by default)", () => {
    const { el } = card(labelled);
    const seen = moreInfo(el);
    tap(q(el, ".d-lbl.d-e"));
    tap(q(el, ".d-lbl.d-s"));
    expect(seen).toEqual([ENERGY, COST]);
  });

  it("takes the label font of text.label_start and text.label_end", () => {
    const { el } = card(labelled, { text: { label_start: { font_size: 20 }, label_end: { font_size: 11, color: "red" } } });
    const host = (name) => el.style.getPropertyValue(name);
    expect(host("--slabton-double-label-start-size")).toBe("20px");
    expect(host("--slabton-double-label-end-size")).toBe("11px");
    expect(host("--slabton-double-label-end-color")).toBe("red");
  });
});

describe("settable attribute (light brightness, player volume)", () => {
  const LAMP = "light.lamp";
  const TV = "media_player.tv";
  const lampStates = (state = "on", attributes = { brightness: 153 }) => ({
    [LAMP]: makeState(LAMP, state, { supported_color_modes: ["brightness"], ...attributes }),
  });
  const lampConfig = { entity: LAMP, mode: "value", bar: { attribute: "brightness", unit: "%" } };
  const rootVar = (el, name) => q(el, ".root").style.getPropertyValue(name);
  const hold = (el) => {
    pointer(q(el, ".handle"), "pointerdown");
    vi.advanceTimersByTime(1000);
    pointer(q(el, ".handle"), "pointerup");
  };

  it("shows the brightness as a percent on the bar and in the handle", () => {
    const { el } = create(lampConfig, lampStates());
    expect(rootVar(el, "--slabton-p")).toBe("0.6");
    expect(q(el, ".h-text").textContent).toBe("60%");
    expect(q(el, ".root").classList.contains("nodrag")).toBe(false);
  });

  it("shows an empty bar for a light that is off", () => {
    const { el } = create(lampConfig, lampStates("off", { brightness: null }));
    expect(rootVar(el, "--slabton-p")).toBe("0");
    expect(q(el, ".h-text").textContent).toBe("0%");
  });

  it("follows the entity when the brightness changes", () => {
    const { el, hass } = create(lampConfig, lampStates());
    el.hass = withState(hass, LAMP, "on", { supported_color_modes: ["brightness"], brightness: 255 });
    expect(q(el, ".h-text").textContent).toBe("100%");
  });

  it("leaves a light that cannot be dimmed read-only", () => {
    const { el } = create(lampConfig, lampStates("on", { brightness: null, supported_color_modes: ["onoff"] }));
    expect(q(el, ".root").classList.contains("nodrag")).toBe(true);
  });

  it("still switches an active light that cannot be dimmed off on tap", () => {
    const { el, hass } = create(lampConfig, lampStates("on", { brightness: null, supported_color_modes: ["onoff"] }));
    expect(q(el, ".h-text").textContent).toBe("–");
    tap(q(el, ".handle"));
    expect(hass.callService).toHaveBeenCalledWith("light", "toggle", {}, { entity_id: LAMP });
  });

  it("toggles on tap", () => {
    const { el, hass } = create(lampConfig, lampStates());
    tap(q(el, ".handle"));
    expect(hass.callService).toHaveBeenCalledTimes(1);
    expect(hass.callService).toHaveBeenCalledWith("light", "toggle", {}, { entity_id: LAMP });
  });

  const playerConfig = { entity: TV, mode: "value", bar: { attribute: "volume_level", unit: "%" } };

  it("toggles a media player with power control on tap", () => {
    const states = { [TV]: makeState(TV, "playing", { volume_level: 0.4, supported_features: 4 | 128 | 256 }) };
    const { el, hass } = create(playerConfig, states);
    expect(q(el, ".h-text").textContent).toBe("40%");
    tap(q(el, ".handle"));
    expect(hass.callService).toHaveBeenCalledWith("media_player", "toggle", {}, { entity_id: TV });
  });

  it("plays and pauses a media player without power control on tap", () => {
    const states = { [TV]: makeState(TV, "playing", { volume_level: 0.4, supported_features: 4 | 1 }) };
    const { el, hass } = create(playerConfig, states);
    tap(q(el, ".handle"));
    expect(hass.callService).toHaveBeenCalledWith("media_player", "media_play_pause", {}, { entity_id: TV });
  });

  it("opens more-info on tap for a media player that supports no tap service", () => {
    const states = { [TV]: makeState(TV, "playing", { volume_level: 0.4, supported_features: 4 }) };
    const { el, hass } = create(playerConfig, states);
    const moreInfo = vi.fn();
    el.addEventListener("hass-more-info", moreInfo);
    tap(q(el, ".handle"));
    expect(hass.callService).not.toHaveBeenCalled();
    expect(moreInfo).toHaveBeenCalledTimes(1);
  });

  it("drops a kept dragged value after the start timeout when the entity never reaches it", () => {
    const { el, hass } = create(lampConfig, lampStates());
    mockRect(q(el, ".rail"), { left: 0, width: 200 });
    const handle = q(el, ".handle");
    pointer(handle, "pointerdown", { clientX: 120 });
    pointer(handle, "pointermove", { clientX: 400 });
    pointer(handle, "pointerup", { clientX: 400 });
    el.hass = withState(hass, LAMP, "on", { supported_color_modes: ["brightness"], brightness: 153 });
    expect(q(el, ".h-text").textContent).toBe("100%");
    // The kept value does not restart the timer: it ends 10 s after the drag, not after the last update.
    vi.advanceTimersByTime(11000);
    expect(q(el, ".h-text").textContent).toBe("60%");
  });

  it("keeps the dragged value while the entity reports the old value first, then follows the target", () => {
    const { el, hass } = create(lampConfig, lampStates());
    mockRect(q(el, ".rail"), { left: 0, width: 200 });
    const handle = q(el, ".handle");
    pointer(handle, "pointerdown", { clientX: 120 });
    pointer(handle, "pointermove", { clientX: 400 });
    pointer(handle, "pointerup", { clientX: 400 });
    expect(q(el, ".h-text").textContent).toBe("100%");
    el.hass = withState(hass, LAMP, "on", { supported_color_modes: ["brightness"], brightness: 153 });
    expect(q(el, ".h-text").textContent).toBe("100%");
    el.hass = withState(hass, LAMP, "on", { supported_color_modes: ["brightness"], brightness: 255 });
    expect(q(el, ".h-text").textContent).toBe("100%");
    vi.advanceTimersByTime(20000);
    expect(q(el, ".h-text").textContent).toBe("100%");
  });

  it("does not toggle on hold (hold opens more-info)", () => {
    const { el, hass } = create(lampConfig, lampStates());
    const moreInfo = vi.fn();
    el.addEventListener("hass-more-info", moreInfo);
    hold(el);
    expect(hass.callService).not.toHaveBeenCalled();
    expect(moreInfo).toHaveBeenCalledTimes(1);
  });

  it("sets brightness_pct with light.turn_on when the handle is dragged to the end", () => {
    const { el, hass } = create(lampConfig, lampStates());
    mockRect(q(el, ".rail"), { left: 0, width: 200 });
    const handle = q(el, ".handle");
    pointer(handle, "pointerdown", { clientX: 120 });
    pointer(handle, "pointermove", { clientX: 400 });
    pointer(handle, "pointerup", { clientX: 400 });
    expect(hass.callService).toHaveBeenCalledWith("light", "turn_on", { brightness_pct: 100 }, { entity_id: LAMP });
  });

  it("keeps the dragged value until the entity answers, then drops it when the timeout runs out", () => {
    const { el } = create(lampConfig, lampStates());
    mockRect(q(el, ".rail"), { left: 0, width: 200 });
    const handle = q(el, ".handle");
    pointer(handle, "pointerdown", { clientX: 120 });
    pointer(handle, "pointermove", { clientX: 400 });
    pointer(handle, "pointerup", { clientX: 400 });
    expect(q(el, ".h-text").textContent).toBe("100%");
    vi.advanceTimersByTime(9000);
    expect(q(el, ".h-text").textContent).toBe("100%");
    vi.advanceTimersByTime(2000);
    expect(q(el, ".h-text").textContent).toBe("60%");
  });

  it("does not change a light card in the state mode", () => {
    const { el } = create({ entity: LAMP, bar: { attribute: "brightness", min: 0, max: 255 } }, lampStates());
    expect(el._config.settable_attribute).toBeNull();
    expect(el._config.mode).toBe("state");
  });
});

describe("target marker on the card", () => {
  const BAR = "sensor.level";
  const GOAL = "input_number.goal";
  const states = (goal = "75", goalAttributes = {}) => ({
    [BAR]: makeState(BAR, "40", {}),
    [GOAL]: makeState(GOAL, goal, goalAttributes),
  });
  const setup = (extra = {}, goal = "75", goalAttributes = {}) => create(
    { entity: BAR, mode: "value", min: 0, max: 100, target: { entity: GOAL }, ...extra },
    states(goal, goalAttributes),
  );
  const mark = (el) => q(el, ".tgt-mark");
  const edge = (el) => mark(el).style.getPropertyValue("--slabton-tgt-e");

  it("places the marker at the value of the target entity", () => {
    const { el } = setup();
    expect(mark(el).hidden).toBe(false);
    expect(edge(el)).toBe("0.75");
  });

  it("follows the entity when it changes", () => {
    const { el, hass } = setup();
    el.hass = withState(hass, GOAL, "20");
    expect(edge(el)).toBe("0.2");
  });

  it("reads an attribute of the target entity", () => {
    const { el } = setup({ target: { entity: GOAL, attribute: "temperature" } }, "heat", { temperature: 30 });
    expect(edge(el)).toBe("0.3");
  });

  it("clamps a target outside the range to the edge", () => {
    expect(edge(setup({}, "250").el)).toBe("1");
    expect(edge(setup({}, "-40").el)).toBe("0");
  });

  it("hides the marker while the target is unavailable, unknown or not a number", () => {
    for (const goal of ["unavailable", "unknown", "abc"]) {
      expect(mark(setup({}, goal).el).hidden, goal).toBe(true);
    }
  });

  it("hides the marker when the target entity does not exist", () => {
    const { el } = create(
      { entity: BAR, mode: "value", min: 0, max: 100, target: { entity: GOAL } },
      { [BAR]: makeState(BAR, "40", {}) },
    );
    expect(mark(el).hidden).toBe(true);
  });

  it("does not move the handle or the fill", () => {
    const { el } = setup();
    expect(q(el, ".root").style.getPropertyValue("--slabton-p")).toBe("0.4");
  });

  it("measures the target on the range of the bar entity", () => {
    const { el } = setup({ bar: { entity: "sensor.other", min: 0, max: 200 }, min: undefined, max: undefined }, "100");
    expect(edge(el)).toBe("0.5");
  });

  it("adds the target value to the screen reader text of the handle", () => {
    const { el } = setup();
    expect(q(el, ".handle").getAttribute("aria-valuetext")).toMatch(/40.*target 75/);
  });

  it("leaves the screen reader text alone while the target is unreadable", () => {
    const { el } = setup({}, "unavailable");
    expect(q(el, ".handle").getAttribute("aria-valuetext")).not.toContain("target");
  });

  it("reads the target in the label of a handle_shape none bar", () => {
    const { el } = setup({ handle_shape: "none" });
    expect(q(el, ".handle").getAttribute("aria-label")).toMatch(/40.*target 75/);
  });

  it("redraws when only the target entity changed", () => {
    const { el, hass } = setup();
    const before = edge(el);
    el.hass = { ...hass, states: { ...hass.states, [GOAL]: makeState(GOAL, "10", {}) } };
    expect(edge(el)).not.toBe(before);
  });
});

describe("handle_shape none on the card", () => {
  const BAR = "sensor.level";
  const setup = () => create(
    { entity: BAR, mode: "value", min: 0, max: 100, handle_shape: "none", handle_content: "text" },
    { [BAR]: makeState(BAR, "40", {}) },
  );

  it("shows the text at the handle position", () => {
    const { el } = setup();
    expect(q(el, ".h-text").textContent).toContain("40");
    expect(q(el, ".root").style.getPropertyValue("--slabton-e")).toBe("0.4");
  });

  it("sets no value on a tap on the handle and ignores the keyboard (it is no control)", () => {
    const { el, hass } = setup();
    tap(q(el, ".handle"));
    q(el, ".handle").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    vi.advanceTimersByTime(1000);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("opens more-info on a tap on the bar (the bar takes the taps)", () => {
    const { el, hass } = setup();
    const moreInfo = vi.fn();
    el.addEventListener("hass-more-info", moreInfo);
    tap(q(el, ".bar"));
    vi.advanceTimersByTime(1000);
    expect(moreInfo).toHaveBeenCalledTimes(1);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("leaves the taps on a switch to the switch (they do not reach the bar)", () => {
    const { el } = create(
      { entity: BAR, mode: "value", min: 0, max: 100, handle_shape: "none", handle_content: "text", switches: { end: { icon: "mdi:power", name: "Sw" } } },
      { [BAR]: makeState(BAR, "40", {}) },
    );
    const moreInfo = vi.fn();
    el.addEventListener("hass-more-info", moreInfo);
    tap(q(el, ".sw"));
    q(el, ".sw").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    vi.advanceTimersByTime(1000);
    expect(moreInfo).not.toHaveBeenCalled();
  });

  it("does not drag from the bar", () => {
    const { el, hass } = setup();
    pointer(q(el, ".bar"), "pointerdown", { clientX: 10 });
    pointer(q(el, ".bar"), "pointermove", { clientX: 80 });
    pointer(q(el, ".bar"), "pointerup", { clientX: 80 });
    vi.advanceTimersByTime(1000);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("keeps the bar of a card with a handle shape as before (no taps on the bar)", () => {
    const { el } = create(
      { entity: BAR, mode: "value", min: 0, max: 100 },
      { [BAR]: makeState(BAR, "40", {}) },
    );
    const moreInfo = vi.fn();
    el.addEventListener("hass-more-info", moreInfo);
    tap(q(el, ".bar"));
    vi.advanceTimersByTime(1000);
    expect(moreInfo).not.toHaveBeenCalled();
  });
});

describe("actions on the handle text outside the bar (whole card)", () => {
  const SENSOR = "sensor.temp";
  const states = (state = "21.5") => ({ [SENSOR]: makeState(SENSOR, state, { unit_of_measurement: "°C" }) });
  const perform = (service) => ({ action: "perform-action", perform_action: service, target: { entity_id: "light.lamp" } });
  const TAP = perform("light.turn_on");
  const DOUBLE = perform("light.toggle");
  const HOLD = perform("light.turn_off");
  const calls = (hass) => hass.callService.mock.calls.map(([domain, service]) => `${domain}.${service}`);
  const make = (extra = {}, stateMap = states()) => create({
    entity: SENSOR, mode: "value", handle_content: "text", handle_text_position: "outside", handle_text_tap_action: TAP, ...extra,
  }, stateMap);
  const hitOf = (el) => q(el, ".h-hit");

  it("runs the tap action on a tap on the text", () => {
    const { el, hass } = make();
    tap(hitOf(el));
    expect(hass.callService).toHaveBeenCalledWith("light", "turn_on", {}, { entity_id: "light.lamp" });
  });

  it("runs the tap action of outside-fixed, too", () => {
    const { el, hass } = make({ handle_text_position: "outside-fixed" });
    tap(hitOf(el));
    expect(calls(hass)).toEqual(["light.turn_on"]);
  });

  it("waits for a second tap while a double tap action is set, then runs the tap or the double tap action", () => {
    const { el, hass } = make({ handle_text_double_tap_action: DOUBLE });
    tap(hitOf(el));
    expect(hass.callService).not.toHaveBeenCalled();
    vi.advanceTimersByTime(DOUBLE_TAP_MS + 1);
    expect(calls(hass)).toEqual(["light.turn_on"]);
    hass.callService.mockClear();
    vi.advanceTimersByTime(MIN_CALL_INTERVAL_MS + 1);
    tap(hitOf(el));
    vi.advanceTimersByTime(DOUBLE_TAP_MS / 2);
    tap(hitOf(el));
    vi.advanceTimersByTime(DOUBLE_TAP_MS * 2);
    expect(calls(hass)).toEqual(["light.toggle"]);
  });

  it("runs the hold action after a long press and no tap action on release", () => {
    const { el, hass } = make({ handle_text_hold_action: HOLD });
    pointer(hitOf(el), "pointerdown");
    vi.advanceTimersByTime(LONG_PRESS_MS + 1);
    pointer(hitOf(el), "pointerup");
    vi.advanceTimersByTime(DOUBLE_TAP_MS * 2);
    expect(calls(hass)).toEqual(["light.turn_off"]);
  });

  it("takes a long press without a hold action for a tap, like the handle", () => {
    const { el, hass } = make();
    pointer(hitOf(el), "pointerdown");
    vi.advanceTimersByTime(LONG_PRESS_MS + 1);
    expect(hass.callService).not.toHaveBeenCalled();
    pointer(hitOf(el), "pointerup");
    expect(calls(hass)).toEqual(["light.turn_on"]);
  });

  it("does nothing on a gesture whose action is not set (only a hold action is set, a tap does nothing)", () => {
    const { el, hass } = make({ handle_text_tap_action: undefined, handle_text_hold_action: HOLD });
    tap(hitOf(el));
    vi.advanceTimersByTime(DOUBLE_TAP_MS * 2);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("does not take the handle's gestures: a tap on the handle runs its own action only", () => {
    const { el, hass } = make({ tap_action: { action: "perform-action", perform_action: "light.turn_off", target: { entity_id: "light.other" } } });
    tap(q(el, ".handle"));
    expect(calls(hass)).toEqual(["light.turn_off"]);
  });

  it("opens no more-info and does not drag when the text is used", () => {
    const { el } = make();
    const moreInfo = vi.fn();
    el.addEventListener("hass-more-info", moreInfo);
    tap(hitOf(el));
    expect(moreInfo).not.toHaveBeenCalled();
  });

  it("takes the keyboard: Enter and Space run the tap action, the arrow keys stay with the page", () => {
    const { el, hass } = make();
    const key = (name) => {
      const event = new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true });
      hitOf(el).dispatchEvent(event);
      return event;
    };
    expect(key("Enter").defaultPrevented).toBe(true);
    vi.advanceTimersByTime(MIN_CALL_INTERVAL_MS + 1);
    key(" ");
    expect(hass.callService).toHaveBeenCalledTimes(2);
    expect(key("ArrowRight").defaultPrevented).toBe(false);
    expect(key("ArrowUp").defaultPrevented).toBe(false);
    expect(hass.callService).toHaveBeenCalledTimes(2);
  });

  it("is not a control of the bar: with handle_shape none a tap on the text runs only the text action", () => {
    const bar = { action: "perform-action", perform_action: "light.toggle", target: { entity_id: "light.bar" } };
    for (const position of ["outside", "outside-fixed"]) {
      document.body.innerHTML = "";
      const { el, hass } = make({ handle_shape: "none", handle_text_position: position, tap_action: bar });
      tap(hitOf(el));
      expect(calls(hass), position).toEqual(["light.turn_on"]);
      hass.callService.mockClear();
      vi.advanceTimersByTime(MIN_CALL_INTERVAL_MS + 1);
      tap(q(el, ".bar"));
      expect(calls(hass), position).toEqual(["light.toggle"]);
    }
  });

  it("keeps a hold on the text away from the bar's hold action (handle_shape none)", () => {
    const { el, hass } = make({
      handle_shape: "none", handle_text_hold_action: HOLD, hold_action: perform("light.toggle"),
    });
    pointer(hitOf(el), "pointerdown");
    vi.advanceTimersByTime(LONG_PRESS_MS + 1);
    pointer(hitOf(el), "pointerup");
    expect(calls(hass)).toEqual(["light.turn_off"]);
  });

  it("does not run an action of the text while the entity is unavailable", () => {
    const { el, hass } = make({}, states("unavailable"));
    tap(hitOf(el));
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("runs it for an unavailable entity with allow_unavailable_actions (state mode), like the handle", () => {
    const { el, hass } = create(
      {
        entity: SELECT, handle_content: "text", handle_text_position: "outside", handle_text_tap_action: TAP,
        allow_unavailable_actions: true,
      },
      { [SELECT]: makeState(SELECT, "unavailable", { options: ["off", "on"] }) },
    );
    tap(hitOf(el));
    expect(calls(hass)).toEqual(["light.turn_on"]);
  });

  it("runs the action of a toggle on its own entity (an action may name any entity)", () => {
    const { el, hass } = make({ handle_text_tap_action: { action: "toggle", entity: "light.lamp" } });
    tap(hitOf(el));
    expect(hass.callService).toHaveBeenCalledWith("homeassistant", "toggle", { entity_id: "light.lamp" }, undefined);
  });

  it("takes the actions along with a new config and drops the old target", () => {
    const { el, hass } = make();
    const old = hitOf(el);
    el.setConfig({ type: "custom:slabton-card", entity: SENSOR, mode: "value", handle_content: "text", handle_text_position: "outside" });
    expect(hitOf(el)).toBeNull();
    tap(old);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("fills the target with the text of the handle on every update", () => {
    const { el, hass } = make();
    expect(hitOf(el).textContent).toBe("21.5°C");
    el.hass = withState(hass, SENSOR, "22.5", { unit_of_measurement: "°C" });
    expect(hitOf(el).textContent).toBe("22.5°C");
    expect(hitOf(el).getAttribute("aria-label")).toBe("22.5°C");
  });

  it("builds nothing for a card without the keys", () => {
    const { el, hass } = make({ handle_text_tap_action: undefined });
    expect(hitOf(el)).toBeNull();
    tap(q(el, ".h-text"));
    expect(calls(hass)).not.toContain("light.turn_on");
  });
});

describe("double bar", () => {
  const COST = "sensor.session_cost";
  const ENERGY = "sensor.session_energy";
  const doubleStates = (cost = "1.12", energy = "3.3") => ({
    [COST]: makeState(COST, cost, { unit_of_measurement: "€", friendly_name: "Cost" }),
    [ENERGY]: makeState(ENERGY, energy, { unit_of_measurement: "kWh", friendly_name: "Energy" }),
  });
  const doubleConfig = (extra = {}, block = {}) => ({
    entity: COST,
    mode: "value",
    double: {
      zero: 40,
      start: { entity: COST, max: 10, name: "kosten", color: "green" },
      end: { entity: ENERGY, max: 10, name: "energie", color: "purple" },
      ...block,
    },
    ...extra,
  });
  const make = (extra, block, states = doubleStates()) => create(doubleConfig(extra, block), states);
  const root = (el) => q(el, ".root");

  it("renders two fills, the zero mark, two texts and two touch targets", () => {
    const { el } = make();
    expect(root(el).classList.contains("dbl")).toBe(true);
    expect(el.shadowRoot.querySelectorAll(".d-fill")).toHaveLength(2);
    expect(el.shadowRoot.querySelectorAll(".d-hit")).toHaveLength(2);
    expect(el.shadowRoot.querySelectorAll(".d-text")).toHaveLength(2);
    expect(q(el, ".d-zero")).not.toBeNull();
    expect(q(el, ".fill")).toBeNull();
  });

  it("renders nothing of it without the option", () => {
    const { el } = create({});
    expect(root(el).classList.contains("dbl")).toBe(false);
    expect(q(el, ".d-fill")).toBeNull();
  });

  it("sets the zero point, the spans and the colors of each side", () => {
    const { el } = make();
    expect(parseFloat(root(el).style.getPropertyValue("--slabton-d-zp"))).toBeCloseTo(0.4);
    const [start, end] = [...el.shadowRoot.querySelectorAll(".d-fill")];
    expect(parseFloat(start.style.getPropertyValue("--slabton-d-lo"))).toBeCloseTo(0.4 - 0.112 * 0.4);
    expect(parseFloat(start.style.getPropertyValue("--slabton-d-hi"))).toBeCloseTo(0.4);
    expect(parseFloat(end.style.getPropertyValue("--slabton-d-lo"))).toBeCloseTo(0.4);
    expect(parseFloat(end.style.getPropertyValue("--slabton-d-hi"))).toBeCloseTo(0.4 + 0.33 * 0.6);
    expect(start.style.getPropertyValue("--slabton-d-c")).toBe("green");
    expect(end.style.getPropertyValue("--slabton-d-c")).toBe("purple");
  });

  it("marks the outer end of each fill and colors the track halves by side for bar_track_from_fill", () => {
    const { el } = make({ bar_track_from_fill: true });
    expect(root(el).classList.contains("track-fill")).toBe(true);
    const [start, end] = [...el.shadowRoot.querySelectorAll(".d-fill")];
    expect([start.dataset.at, end.dataset.at]).toEqual(["lo", "hi"]);
    expect(root(el).style.getPropertyValue("--slabton-d-cl")).toBe("green");
    expect(root(el).style.getPropertyValue("--slabton-d-ch")).toBe("purple");
  });

  it("mirrors the track colors with rtl", () => {
    const { el } = make({ bar_track_from_fill: true, direction: "rtl" });
    expect(root(el).style.getPropertyValue("--slabton-d-cl")).toBe("purple");
    expect(root(el).style.getPropertyValue("--slabton-d-ch")).toBe("green");
  });

  it("shows the value text of each side, outside by default and inside on request", () => {
    const { el } = make({}, { start: { entity: COST, max: 10, decimals: 2 } });
    const texts = [...el.shadowRoot.querySelectorAll(".d-text")].map((node) => node.textContent);
    expect(texts[0]).toContain("1.12");
    expect(texts[1]).toContain("3.3");
    expect(el.shadowRoot.querySelectorAll(".d-text.d-out")).toHaveLength(2);
    const inside = make({}, { value_text: { position: "inside" } });
    expect(inside.el.shadowRoot.querySelectorAll(".d-text.d-in")).toHaveLength(2);
  });

  it("renders the text template of a side", () => {
    const { el } = make({}, { start: { entity: COST, max: 10, name: "kosten", value_text: { template: "{name}: {value}" } } });
    expect(el.shadowRoot.querySelector(".d-text").textContent).toContain("kosten:");
  });

  it("updates when only one of the two entities changes", () => {
    const { el, hass } = make();
    const end = () => el.shadowRoot.querySelectorAll(".d-fill")[1].style.getPropertyValue("--slabton-d-hi");
    const before = end();
    el.hass = withState(hass, COST, "5");
    expect(end()).toBe(before);
    el.hass = withState(el.hass, ENERGY, "9", { unit_of_measurement: "kWh" });
    expect(end()).not.toBe(before);
    expect(el.shadowRoot.querySelectorAll(".d-text")[1].textContent).toContain("9");
  });

  it("shows an empty bar and a dash for an unavailable side, the other side stays", () => {
    const { el } = make({}, {}, doubleStates("unavailable"));
    expect(root(el).classList.contains("unavailable")).toBe(false);
    expect(el.shadowRoot.querySelectorAll(".d-text")[0].textContent).toContain("–");
    expect(el.shadowRoot.querySelectorAll(".d-text")[1].textContent).toContain("3.3");
  });

  it("colors the text of a side by its threshold", () => {
    const thresholds = [{ from: 0, color: "green", text_color: "lime" }, { from: 5, color: "red", text_color: "pink" }];
    const { el } = make({}, { start: { entity: COST, max: 10, thresholds } }, doubleStates("7"));
    const start = el.shadowRoot.querySelectorAll(".d-fill")[0];
    expect(start.style.getPropertyValue("--slabton-d-c")).toBe("red");
    expect(el.shadowRoot.querySelectorAll(".d-text")[0].style.getPropertyValue("--slabton-d-tc")).toBe("pink");
  });

  it("names both values in the aria text", () => {
    const { el } = make();
    const aria = [...el.shadowRoot.querySelectorAll(".d-hit")].map((hit) => hit.getAttribute("aria-label")).join("|");
    expect(aria).toContain("kosten");
    expect(aria).toContain("energie");
  });

  it("flips the geometry for a vertical bar", () => {
    const { el } = make({ orientation: "vertical" });
    expect(root(el).classList.contains("o-v")).toBe(true);
    const [start] = [...el.shadowRoot.querySelectorAll(".d-fill")];
    expect(parseFloat(start.style.getPropertyValue("--slabton-d-lo"))).toBeCloseTo(0.6);
    expect(parseFloat(start.style.getPropertyValue("--slabton-d-hi"))).toBeCloseTo(0.6 + 0.112 * 0.4);
  });

  describe("actions", () => {
    const hits = (el) => [...el.shadowRoot.querySelectorAll(".d-hit")];
    const watch = (el) => {
      const spy = vi.fn();
      el.addEventListener("hass-more-info", spy);
      return spy;
    };

    it("opens more-info of the entity of the tapped side by default", () => {
      const { el } = make();
      const moreInfo = watch(el);
      tap(hits(el)[1]);
      vi.advanceTimersByTime(600);
      expect(moreInfo).toHaveBeenCalledTimes(1);
      expect(moreInfo.mock.calls[0][0].detail).toEqual({ entityId: ENERGY });
      tap(hits(el)[0]);
      vi.advanceTimersByTime(600);
      expect(moreInfo.mock.calls[1][0].detail).toEqual({ entityId: COST });
    });

    it("runs the actions of a side from the text beside the bar as well", () => {
      const action = { action: "perform-action", perform_action: "script.turn_on", target: { entity_id: "script.x" } };
      const { el, hass } = make({}, { end: { entity: ENERGY, max: 10, tap_action: action } });
      const moreInfo = watch(el);
      const texts = [...el.shadowRoot.querySelectorAll(".d-text.d-out")];
      expect(texts).toHaveLength(2);
      tap(texts[1].querySelector("span"));
      vi.advanceTimersByTime(600);
      expect(hass.callService).toHaveBeenCalledWith("script", "turn_on", {}, { entity_id: "script.x" });
      tap(texts[0].querySelector("span"));
      vi.advanceTimersByTime(600);
      expect(moreInfo.mock.calls[0][0].detail).toEqual({ entityId: COST });
    });

    it("binds nothing on a text inside the bar: only the touch target of the side reacts", () => {
      const { el } = make({}, { value_text: { position: "inside" } });
      const moreInfo = watch(el);
      for (const text of el.shadowRoot.querySelectorAll(".d-text.d-in")) tap(text.querySelector("span") ?? text);
      vi.advanceTimersByTime(600);
      expect(moreInfo).not.toHaveBeenCalled();
      tap(hits(el)[0]);
      vi.advanceTimersByTime(600);
      expect(moreInfo).toHaveBeenCalledTimes(1);
    });

    it("runs the tap action of the tapped side only", () => {
      const action = { action: "perform-action", perform_action: "script.turn_on", target: { entity_id: "script.x" } };
      const { el, hass } = make({}, { end: { entity: ENERGY, max: 10, tap_action: action } });
      const moreInfo = watch(el);
      tap(hits(el)[1]);
      vi.advanceTimersByTime(600);
      expect(hass.callService).toHaveBeenCalledWith("script", "turn_on", {}, { entity_id: "script.x" });
      tap(hits(el)[0]);
      vi.advanceTimersByTime(600);
      expect(hass.callService).toHaveBeenCalledTimes(1);
      expect(moreInfo).toHaveBeenCalledTimes(1);
    });

    it("never changes a state by dragging", () => {
      const { el, hass } = make();
      mockRect(q(el, ".bar"), { left: 0, top: 0, width: 200, height: 20 });
      pointer(q(el, ".bar"), "pointerdown", { clientX: 10, clientY: 5 });
      pointer(q(el, ".bar"), "pointermove", { clientX: 150, clientY: 5 });
      pointer(q(el, ".bar"), "pointerup", { clientX: 150, clientY: 5 });
      vi.advanceTimersByTime(600);
      expect(hass.callService).not.toHaveBeenCalled();
    });
  });
});

describe("scale labels that follow the range of the bar entity (zero label and ticks)", () => {
  const MAIN = "sensor.main";
  const BAR = "input_number.bar";
  const barState = (min, max) => makeState(BAR, "10", { min, max, step: 1 });
  const states = (min, max) => ({ [MAIN]: makeState(MAIN, "5"), [BAR]: barState(min, max) });
  const labels = (el) => [...el.shadowRoot.querySelectorAll(".tick-label")];

  it("puts the zero label at the value 0 of the range the entity reports and moves it with the range", () => {
    const { el, hass } = create({ entity: MAIN, mode: "value", bar: { entity: BAR }, scale: { labels: "ends_zero" } }, states(-20, 60));
    const zero = q(el, ".tick-label.zero");
    expect(zero.hidden).toBe(false);
    expect(zero.style.getPropertyValue("--slabton-tick-e")).toBe("0.25");
    el.hass = withState(hass, BAR, "10", { min: -60, max: 20, step: 1 });
    expect(zero.style.getPropertyValue("--slabton-tick-e")).toBe("0.75");
    el.hass = withState(hass, BAR, "10", { min: 0, max: 100, step: 1 });
    expect(zero.hidden).toBe(true);
  });

  it("writes the value of each tick for the mode all", () => {
    const { el } = create({
      entity: MAIN, mode: "value", decimals: 0, bar: { entity: BAR }, scale: { labels: "all", ticks: 4 },
    }, states(-50, 50));
    expect(labels(el).map((label) => label.textContent)).toEqual(["-50", "-25", "0", "25", "50"]);
    expect(labels(el).map((label) => label.classList.contains("zero"))).toEqual([false, false, true, false, false]);
  });

  it("keeps the labels of the last range while the bar entity is unavailable", () => {
    const { el, hass } = create({
      entity: MAIN, mode: "value", decimals: 0, bar: { entity: BAR }, scale: { labels: "all", ticks: 4 },
    }, states(-50, 50));
    el.hass = withState(hass, BAR, "unavailable");
    expect(labels(el).map((label) => label.textContent)).toEqual(["-50", "-25", "0", "25", "50"]);
  });
});

describe("double card without an entity of its own", () => {
  it("renders both sides from their own entities", () => {
    const el = document.createElement("slabton-card");
    el.setConfig({
      type: "custom:slabton-card",
      double: { start: { entity: "sensor.a", min: 0, max: 10 }, end: { entity: "sensor.b", min: 0, max: 10 } },
    });
    el.hass = createHass({ "sensor.a": makeState("sensor.a", "4"), "sensor.b": makeState("sensor.b", "8") });
    document.body.appendChild(el);
    vi.advanceTimersByTime(0);
    const texts = [...el.shadowRoot.querySelectorAll(".d-text")].map((node) => node.textContent);
    expect(texts).toEqual(["4.0", "8.0"]);
    expect(el.getCardSize()).toBeGreaterThan(0);
  });
});

describe("thinning the scale labels on resize", () => {
  const observers = [];
  beforeEach(() => {
    observers.length = 0;
    vi.stubGlobal("ResizeObserver", class {
      constructor(callback) { this.callback = callback; this.observed = []; this.disconnected = 0; observers.push(this); }
      observe(el) { this.observed.push(el); }
      disconnect() { this.disconnected += 1; }
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const make = () => create(
    { entity: "sensor.x", mode: "value", min: -50, max: 50, scale: { ticks: 10, labels: "all" } },
    { "sensor.x": makeState("sensor.x", "10") },
  );

  it("watches the bar of a card whose labels can be thinned and stops when it leaves the page", () => {
    const { el } = make();
    expect(observers).toHaveLength(1);
    expect(observers[0].observed).toEqual([q(el, ".bar")]);
    el.remove();
    expect(observers[0].disconnected).toBeGreaterThan(0);
  });

  it("observes again after the card was attached anew and after a new config", () => {
    const { el } = make();
    el.remove();
    document.body.appendChild(el);
    expect(observers.length).toBeGreaterThan(1);
    expect(observers.at(-1).observed).toHaveLength(1);
    el.setConfig({ type: "custom:slabton-card", entity: "sensor.x", mode: "value", scale: { labels: "ends" } });
    expect(observers.at(-1).disconnected).toBeGreaterThan(0);
  });

  it("does not watch a card without optional labels", () => {
    create({ entity: "sensor.x", mode: "value", min: -50, max: 50, scale: { labels: "ends" } }, { "sensor.x": makeState("sensor.x", "10") });
    expect(observers).toHaveLength(0);
  });
});

describe("bar.gradient: range of the entity", () => {
  const NUM = "input_number.grad";
  const stops = [{ value: 0, color: "green" }, { value: 100, color: "red" }];
  const gradOf = (el) => q(el, ".root").style.getPropertyValue("--slabton-grad");

  it("takes min / max from the entity attributes when the config has none", () => {
    const states = { [NUM]: makeState(NUM, "50", { min: 0, max: 200 }) };
    const own = create({ entity: NUM, mode: "value", bar: { gradient: stops } }, states).el;
    const set = create({ entity: NUM, mode: "value", min: 0, max: 200, bar: { gradient: stops } }, states).el;
    expect(gradOf(own)).not.toBe("");
    expect(gradOf(own)).toBe(gradOf(set));
  });

  it("lets a min / max of the config win over the entity attributes", () => {
    const states = { [NUM]: makeState(NUM, "50", { min: 0, max: 200 }) };
    const cfg = create({ entity: NUM, mode: "value", min: 0, max: 100, bar: { gradient: stops } }, states).el;
    const plain = create({ entity: NUM, mode: "value", bar: { gradient: stops } }, { [NUM]: makeState(NUM, "50", {}) }).el;
    expect(gradOf(cfg)).toBe(gradOf(plain));
  });
});
