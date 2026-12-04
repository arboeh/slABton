import { describe, expect, it } from "vitest";
import { normalizeConfig } from "../../../src/core/config.js";
import {
  currentValue, cycleAction, defaultActions, isDraggable, onRelease, resolveStates, selectAction, view,
} from "../../../src/core/modes/state.js";
import { unavailableReason } from "../../../src/core/util.js";
import { makeState } from "../../helpers/mock-hass.js";

const select = (extra = {}) => normalizeConfig({ entity: "input_select.mode", ...extra });
const modeState = makeState("input_select.mode", "auto", { options: ["off", "auto", "on", "idle"] });

describe("resolveStates", () => {
  it("uses configured states first", () => {
    expect(resolveStates(select({ states: ["a", "b"] }), modeState).map((s) => s.value)).toEqual(["a", "b"]);
  });

  it("derives options, hvac modes and on/off", () => {
    expect(resolveStates(select(), modeState).map((s) => s.value)).toEqual(["off", "auto", "on", "idle"]);
    const climate = normalizeConfig({ entity: "climate.room" });
    expect(resolveStates(climate, makeState("climate.room", "heat", { hvac_modes: ["off", "heat"] })).map((s) => s.value)).toEqual(["off", "heat"]);
    const sw = normalizeConfig({ entity: "switch.a" });
    expect(resolveStates(sw, makeState("switch.a", "on")).map((s) => s.value)).toEqual(["off", "on"]);
  });
});

describe("resolveStates without the entity's list", () => {
  it("returns no states for select, input_select and climate", () => {
    const gone = (entity) => resolveStates(normalizeConfig({ entity }), makeState(entity, "unavailable"));
    expect(gone("select.a")).toEqual([]);
    expect(gone("input_select.a")).toEqual([]);
    expect(gone("climate.a")).toEqual([]);
    expect(resolveStates(select(), undefined)).toEqual([]);
  });

  it("sends nothing and cannot be dragged without a state list", () => {
    const config = select();
    const stateObj = makeState("input_select.mode", "unavailable");
    expect(cycleAction(config, stateObj, 1)).toBeNull();
    expect(onRelease({ frac: 1, config, stateObj })).toBeNull();
    expect(isDraggable(config, stateObj)).toBe(false);
  });

  it("still derives the list while unavailable when the entity keeps its options", () => {
    const stateObj = makeState("input_select.mode", "unavailable", modeState.attributes);
    expect(resolveStates(select(), stateObj)).toHaveLength(4);
  });

  it("cycles configured states and toggle domains from an unavailable entity", () => {
    const config = select({ states: ["a", "b"] });
    expect(cycleAction(config, makeState("input_select.mode", "unavailable"), 1).value).toBe("a");
    const sw = normalizeConfig({ entity: "switch.a" });
    expect(cycleAction(sw, makeState("switch.a", "unavailable"), 1).value).toBe("off");
  });
});

describe("unavailableReason", () => {
  it("names why an entity is unavailable and is null for a usable state", () => {
    expect(unavailableReason(undefined)).toBe("missing");
    expect(unavailableReason(makeState("switch.a", "unavailable"))).toBe("unavailable");
    expect(unavailableReason(makeState("switch.a", "unknown"))).toBe("unknown");
    expect(unavailableReason(makeState("switch.a", "on"))).toBeNull();
  });
});

describe("selectAction", () => {
  it("builds domain specific services", () => {
    expect(selectAction(select(), "on")).toMatchObject({ perform_action: "input_select.select_option", data: { option: "on" }, target: { entity_id: "input_select.mode" } });
    expect(selectAction(normalizeConfig({ entity: "climate.r" }), "heat")).toMatchObject({ perform_action: "climate.set_hvac_mode", data: { hvac_mode: "heat" } });
    expect(selectAction(normalizeConfig({ entity: "light.a" }), "off").perform_action).toBe("light.turn_off");
    expect(selectAction(normalizeConfig({ entity: "light.a" }), "on").perform_action).toBe("light.turn_on");
    expect(selectAction(normalizeConfig({ entity: "cover.a", mode: "state" }), "on").perform_action).toBe("homeassistant.turn_on");
  });
});

describe("view", () => {
  it("positions the handle by state index", () => {
    const v = view(select(), modeState);
    expect(v.fillPos).toBeCloseTo(1 / 3);
    expect(v.pos).toBeCloseTo(1 / 3);
    expect(v.positionText).toBe("2");
    expect(v.text).toBe("auto");
    expect(v.unavailable).toBe(false);
  });

  it("uses per-state icon, text and color", () => {
    const cfg = select({ states: [{ value: "off", icon: "mdi:power" }, { value: "auto", icon: "mdi:auto-fix", text: "A", color: "orange" }] });
    const v = view(cfg, modeState);
    expect(v).toMatchObject({ icon: "mdi:auto-fix", text: "A", color: "orange" });
  });

  it("honors handle_position", () => {
    expect(view(select({ handle_position: "end" }), modeState).pos).toBe(1);
    expect(view(select({ handle_position: "fixed", fixed_position: 20 }), modeState).pos).toBe(0.2);
    expect(view(select({ handle_position: "switch" }), modeState).pos).toBe(1);
    expect(view(select({ handle_position: "switch" }), makeState("input_select.mode", "off", { options: ["off", "on"] })).pos).toBe(0);
  });

  it("prefers a pending value", () => {
    expect(view(select(), modeState, "idle").pos).toBe(1);
  });

  it("flags unavailable and unknown states", () => {
    expect(view(select(), undefined).unavailable).toBe(true);
    for (const state of ["unavailable", "unknown"]) {
      expect(view(select(), makeState("input_select.mode", state, modeState.attributes)).unavailable, state).toBe(true);
    }
    const v = view(select(), makeState("input_select.mode", "weird", { options: ["a", "b"] }));
    expect(v.positionText).toBe("–");
    expect(v.pos).toBe(0);
  });
});

describe("cycleAction", () => {
  it("steps forward and wraps", () => {
    expect(cycleAction(select(), modeState, 1).value).toBe("on");
    expect(cycleAction(select(), makeState("input_select.mode", "idle", modeState.attributes), 1).value).toBe("off");
  });

  it("steps backward and wraps", () => {
    expect(cycleAction(select(), modeState, -1).value).toBe("off");
    expect(cycleAction(select(), makeState("input_select.mode", "off", modeState.attributes), -1).value).toBe("idle");
  });

  it("continues from a pending value", () => {
    expect(cycleAction(select(), modeState, 1, "on").value).toBe("idle");
  });

  it("starts at an end when the current state is unknown", () => {
    const unknown = makeState("input_select.mode", "zzz", modeState.attributes);
    expect(cycleAction(select(), unknown, 1).value).toBe("off");
    expect(cycleAction(select(), unknown, -1).value).toBe("idle");
  });

  it("returns null with fewer than two states", () => {
    expect(cycleAction(select({ states: ["only"] }), modeState, 1)).toBeNull();
  });
});

describe("drag and defaults", () => {
  it("snaps to the nearest state on release", () => {
    expect(onRelease({ frac: 1, config: select(), stateObj: modeState }).pending).toBe("idle");
    expect(onRelease({ frac: 0.34, config: select(), stateObj: modeState })).toBeNull();
  });

  it("is only draggable with flex positioning", () => {
    expect(isDraggable(select(), modeState)).toBe(true);
    expect(isDraggable(select({ handle_position: "end" }), modeState)).toBe(false);
    expect(isDraggable(select({ drag: false }), modeState)).toBe(false);
  });

  it("defaults tap to cycle and hold to more-info or reverse", () => {
    expect(defaultActions(select()).tap_action.action).toBe("cycle");
    expect(defaultActions(select()).hold_action.action).toBe("more-info");
    expect(defaultActions(select({ hold_reverse: true })).hold_action.action).toBe("cycle_back");
  });

  it("leaves the double tap without an action", () => {
    expect(defaultActions(select()).double_tap_action.action).toBe("none");
  });
});

describe("media keys (media_player with stickshift)", () => {
  const PLAYER = "media_player.tv";
  // PAUSE 1, PREVIOUS_TRACK 16, NEXT_TRACK 32, STOP 4096, PLAY 16384.
  const ALL_KEYS = 1 + 16 + 32 + 4096 + 16384;
  const player = (state = "playing", features = ALL_KEYS) => makeState(PLAYER, state, { supported_features: features });
  const keys = (extra = {}) => normalizeConfig({ entity: PLAYER, mode: "state", stickshift: true, ...extra });
  const values = (config, stateObj) => resolveStates(config, stateObj).map((s) => s.value);

  it("derives rev, stop, pause, play and ff from the supported features, in this order", () => {
    expect(values(keys(), player())).toEqual(["previous", "stop", "pause", "play", "next"]);
  });

  it("leaves out the keys the player does not support", () => {
    expect(values(keys(), player("playing", 1 + 16384))).toEqual(["pause", "play"]);
    expect(values(keys(), player("playing", 16 + 32 + 4096))).toEqual(["previous", "stop", "next"]);
    expect(values(keys(), player("playing", 0))).toEqual([]);
    // Only rev / ff: no state point for the handle to rest on, so no points at all (never a handle on rev).
    expect(values(keys(), player("playing", 16 + 32))).toEqual([]);
    expect(view(keys(), player("playing", 16 + 32)).pos).toBe(0);
    expect(values(keys(), makeState(PLAYER, "playing"))).toEqual([]);
    expect(values(keys(), undefined)).toEqual([]);
  });

  it("marks only rev and ff as momentary (action points) and gives every key an icon and a label key", () => {
    const states = resolveStates(keys(), player());
    expect(states.map((s) => Boolean(s.momentary))).toEqual([true, false, false, false, true]);
    expect(states.map((s) => s.icon)).toEqual(["mdi:skip-previous", "mdi:stop", "mdi:pause", "mdi:play", "mdi:skip-next"]);
    for (const state of states) expect(state.labelKey).toMatch(/^media_key\./);
  });

  it("keeps a player without stickshift on off/on and configured states in charge", () => {
    expect(values(normalizeConfig({ entity: PLAYER, mode: "state" }), player())).toEqual(["off", "on"]);
    expect(values(keys({ states: ["a", "b"] }), player())).toEqual(["a", "b"]);
  });

  it("calls the media service of a key on the entity", () => {
    const call = (value) => selectAction(keys(), value);
    expect(call("play")).toEqual({ action: "perform-action", perform_action: "media_player.media_play", target: { entity_id: PLAYER } });
    expect(call("pause").perform_action).toBe("media_player.media_pause");
    expect(call("stop").perform_action).toBe("media_player.media_stop");
    expect(call("previous").perform_action).toBe("media_player.media_previous_track");
    expect(call("next").perform_action).toBe("media_player.media_next_track");
  });

  it("leaves selectAction of a player without stickshift unchanged", () => {
    expect(selectAction(normalizeConfig({ entity: PLAYER, mode: "state" }), "on").perform_action).toBe("homeassistant.turn_on");
  });

  it("maps the player state to the active key", () => {
    const active = (state) => currentValue(keys(), player(state));
    expect(active("playing")).toBe("play");
    expect(active("buffering")).toBe("play");
    expect(active("paused")).toBe("pause");
    for (const state of ["idle", "standby", "off", "on"]) expect(active(state), state).toBe("stop");
    expect(active("unknown")).toBeNull();
  });

  it("prefers a pending value and passes the state through for other entities", () => {
    expect(currentValue(keys(), player("playing"), "pause")).toBe("pause");
    expect(currentValue(select(), modeState)).toBe("auto");
    expect(currentValue(select(), modeState, "on")).toBe("on");
  });

  it("puts the handle on the active key and never onto an action point", () => {
    const at = (state, features) => view(keys(), player(state, features)).pos;
    expect(at("stop")).toBeCloseTo(1 / 4);
    expect(at("paused")).toBeCloseTo(2 / 4);
    expect(at("playing")).toBeCloseTo(3 / 4);
    // Unknown state, or no stop key: the first state key, not rev.
    expect(at("unknown")).toBeCloseTo(1 / 4);
    expect(at("idle", 1 + 16 + 32 + 16384)).toBeCloseTo(1 / 3);
  });

  it("shows the icon and the translated name of the active key", () => {
    const v = view(keys(), player("paused"), undefined, { lang: "de" });
    expect(v.icon).toBe("mdi:pause");
    expect(v.text).toBe("Pause");
    expect(view(keys(), player("playing"), undefined, { lang: "en" }).text).toBe("Play");
    expect(view(keys(), player("playing")).text).toBe("Play");
  });

  it("cycles only through the state keys, never onto rev or ff", () => {
    const next = (state, step) => cycleAction(keys(), player(state), step).value;
    expect(next("playing", 1)).toBe("stop");
    expect(next("idle", 1)).toBe("pause");
    expect(next("idle", -1)).toBe("play");
    expect(next("paused", -1)).toBe("stop");
    expect(cycleAction(keys(), player("playing", 16 + 32), 1)).toBeNull();
  });

  it("snaps a drag to the nearest state key; rev and ff sit at the ends and are not snap targets", () => {
    const release = (frac, state = "idle", features = ALL_KEYS) => onRelease({ frac, config: keys(), stateObj: player(state, features) });
    expect(release(0.75)?.pending).toBe("play");
    expect(release(0.25, "playing")?.pending).toBe("stop");
    expect(release(0.5)?.pending).toBe("pause");
    expect(release(0.25)).toBeNull();
    // Without ff, the end of the row is a state key again.
    expect(release(1, "idle", 1 + 16 + 4096 + 16384)?.pending).toBe("play");
  });

  it("runs rev and ff on a drag release over them, like a tap: no pending value, the point is named", () => {
    const release = (frac, state = "idle") => onRelease({ frac, config: keys(), stateObj: player(state) });
    expect(release(0)).toEqual({ action: expect.objectContaining({ perform_action: "media_player.media_previous_track" }), point: 0 });
    expect(release(1, "playing")).toEqual({ action: expect.objectContaining({ perform_action: "media_player.media_next_track" }), point: 4 });
    expect(release(0)?.pending).toBeUndefined();
  });

  it("can be dragged with two state keys, not with only action keys", () => {
    expect(isDraggable(keys(), player())).toBe(true);
    expect(isDraggable(keys(), player("playing", 16 + 32))).toBe(false);
    expect(isDraggable(keys(), player("playing", 16 + 32 + 4096))).toBe(false);
  });

  it("does nothing on a tap of the active key unless the user sets an action", () => {
    expect(defaultActions(keys(), player()).tap_action.action).toBe("none");
    expect(defaultActions(select(), modeState).tap_action.action).toBe("cycle");
  });

  it("opens more-info on hold, so the entity stays reachable without a tap action", () => {
    expect(defaultActions(keys(), player()).hold_action.action).toBe("more-info");
  });
});
