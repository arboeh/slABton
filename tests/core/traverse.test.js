import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeConfig } from "../../src/core/config.js";
import { MODE, TRAVERSE_DIRECTIONS } from "../../src/core/constants.js";
import { crossSize, crossWidth, knobWidth, pieceLength } from "../../src/core/traverse.js";

afterEach(() => vi.restoreAllMocks());

const warnSpy = () => vi.spyOn(console, "warn").mockImplementation(() => {});
const base = { type: "custom:slabton-card", mode: "traverse" };
const toggle = { action: "toggle", entity: "light.lamp" };
/** Valid values for the options that would otherwise throw in `normalizeConfig`. */
const VALUES = { animation: "pulse", bar_state_color: true, bar_track_from_fill: true, bar_fill_rounded: true };

describe("traverseshift config", () => {
  it("needs no entity and takes the traverse mode", () => {
    const config = normalizeConfig(base);
    expect(config.mode).toBe(MODE.TRAVERSE);
    expect(config.entity).toBeNull();
  });

  it("gives every direction a default chevron icon and no action", () => {
    const { traverse } = normalizeConfig(base);
    expect(Object.keys(traverse)).toEqual(TRAVERSE_DIRECTIONS);
    expect(traverse.up).toEqual({ tap_action: undefined, hold_action: undefined, icon: "mdi:chevron-up", text: null, name: null });
    expect(traverse.left.icon).toBe("mdi:chevron-left");
  });

  it("reads the actions, icon and name of a direction", () => {
    const { traverse } = normalizeConfig({
      ...base, traverseshift: { right: { tap_action: toggle, hold_action: { action: "more-info", entity: "light.lamp" }, icon: "mdi:plus", name: "Brighter" } },
    });
    expect(traverse.right.tap_action).toMatchObject({ action: "toggle", entity: "light.lamp" });
    expect(traverse.right.hold_action).toMatchObject({ action: "more-info" });
    expect(traverse.right.icon).toBe("mdi:plus");
    expect(traverse.right.name).toBe("Brighter");
  });

  it("checks the entity when one is set", () => {
    expect(normalizeConfig({ ...base, entity: "light.lamp" }).entity).toBe("light.lamp");
    expect(() => normalizeConfig({ ...base, entity: "nonsense" })).toThrow(/entity/);
  });

  it("reads handle_effect: flat by default, raised on request, an error for the rest", () => {
    expect(normalizeConfig(base).handle_effect).toBe("flat");
    expect(normalizeConfig({ ...base, handle_effect: "raised" }).handle_effect).toBe("raised");
    expect(() => normalizeConfig({ ...base, handle_effect: "glossy" })).toThrow(/handle_effect/);
  });

  it("rejects an invalid action", () => {
    expect(() => normalizeConfig({ ...base, traverseshift: { up: { tap_action: { action: "bogus" } } } })).toThrow(/tap_action/);
  });

  it("drops cycle actions with a warning", () => {
    const warn = warnSpy();
    const { traverse } = normalizeConfig({ ...base, traverseshift: { up: { tap_action: { action: "cycle" } } } });
    expect(traverse.up.tap_action).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/traverseshift\.up\.tap_action "cycle"/));
  });

  it("drops toggle and more-info without an entity, keeps them with one", () => {
    const warn = warnSpy();
    const { traverse } = normalizeConfig({ ...base, traverseshift: { up: { tap_action: { action: "toggle" } }, down: { tap_action: { action: "more-info" } } } });
    expect(traverse.up.tap_action).toBeUndefined();
    expect(traverse.down.tap_action).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/traverseshift\.up\.tap_action "toggle" needs an entity/));
    warn.mockClear();
    const withEntity = normalizeConfig({ ...base, entity: "light.lamp", traverseshift: { up: { tap_action: { action: "toggle" } } } });
    expect(withEntity.traverse.up.tap_action).toMatchObject({ action: "toggle" });
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns when the thickness is cut to the handle size and when allow_unavailable_actions is no boolean", () => {
    const warn = warnSpy();
    const config = normalizeConfig({ ...base, handle_size: 20, thickness: 40, allow_unavailable_actions: "yes" });
    expect(config.thickness).toBe(20);
    expect(config.allow_unavailable_actions).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/thickness 40 is larger than handle_size 20/));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/allow_unavailable_actions must be true or false/));
  });

  it.each(["min", "max", "unit", "handle_content", "border_width", "border_radius", "animation", "bar_state_color", "bar_track_from_fill", "bar_fill_rounded"])(
    "warns that %s has no effect on a traverseshift",
    (key) => {
      const warn = warnSpy();
      normalizeConfig({ ...base, [key]: VALUES[key] ?? "x" });
      expect(warn).toHaveBeenCalledWith(expect.stringContaining(`${key} has no effect`));
    },
  );

  it("warns about an unknown direction and an unknown direction option", () => {
    const warn = warnSpy();
    normalizeConfig({ ...base, traverseshift: { diagonal: {}, up: { colour: "red" } } });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/traverseshift\.diagonal is not a known direction/));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/traverseshift\.up\.colour is not a known option/));
  });

  it("reads a text per direction and the arms / knob display options", () => {
    const config = normalizeConfig({ ...base, handle_text: "OK", traverseshift: { arms: "text", knob: "text", up: { text: "+" } } });
    expect(config.traverse.up.text).toBe("+");
    expect(config.traverse.down.text).toBeNull();
    expect(config).toMatchObject({ traverse_arms: "text", traverse_knob: "text", handle_text: "OK" });
  });

  it("shows nothing on the arms and the icon on the moving handle by default", () => {
    expect(normalizeConfig(base)).toMatchObject({ traverse_arms: "none", traverse_knob: "icon", handle_text: null });
  });

  it("rejects a bad arms or knob value, like every enum option; the two are no directions", () => {
    expect(() => normalizeConfig({ ...base, traverseshift: { arms: "x" } })).toThrow(/traverseshift\.arms/);
    expect(() => normalizeConfig({ ...base, traverseshift: { arms: "both" } })).toThrow(/traverseshift\.arms/);
    expect(() => normalizeConfig({ ...base, traverseshift: { knob: "none" } })).toThrow(/traverseshift\.knob/);
    expect(() => normalizeConfig({ ...base, traverseshift: { knob: "both" } })).toThrow(/traverseshift\.knob/);
    const warn = warnSpy();
    normalizeConfig({ ...base, traverseshift: { arms: "icon", knob: "text" } });
    expect(warn).not.toHaveBeenCalled();
  });

  it("rejects a block that is not a map", () => {
    expect(() => normalizeConfig({ ...base, traverseshift: [] })).toThrow(/traverseshift must be a map/);
    expect(() => normalizeConfig({ ...base, traverseshift: { up: "x" } })).toThrow(/traverseshift\.up must be a map/);
  });

  it("takes round, square and oval, and falls back to round for none, with a warning", () => {
    const warn = warnSpy();
    for (const shape of ["round", "square", "oval"]) expect(normalizeConfig({ ...base, handle_shape: shape }).handle_shape).toBe(shape);
    expect(normalizeConfig(base).handle_shape).toBe("round");
    expect(warn).not.toHaveBeenCalled();
    expect(normalizeConfig({ ...base, handle_shape: "none" }).handle_shape).toBe("round");
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("starts with a stout handle on slim arms", () => {
    const config = normalizeConfig(base);
    expect(config).toMatchObject({ handle_size: 60, thickness: 30, arm_length: 20 });
  });

  it("limits the piece thickness to the handle size", () => {
    expect(normalizeConfig({ ...base, handle_size: 40, thickness: 90 }).thickness).toBe(40);
    expect(normalizeConfig({ ...base, handle_size: 60, thickness: 24 }).thickness).toBe(24);
  });

  it("warns about bar options it ignores", () => {
    const warn = warnSpy();
    normalizeConfig({ ...base, orientation: "vertical", scale: true });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/orientation has no effect/));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/scale has no effect/));
  });

  it("keeps look options and allow_unavailable_actions", () => {
    const config = normalizeConfig({ ...base, handle_color: "red", card_frame: false, allow_unavailable_actions: true, name: "Pad" });
    expect(config).toMatchObject({ handle_color: "red", card_frame: false, allow_unavailable_actions: true, name: "Pad" });
  });

  it("sizes the cross from the handle: handle plus a short piece on each side", () => {
    expect(crossSize({ handle_size: 50, arm_length: 25 })).toBe(50 + 2 * 25);
    expect(pieceLength({ arm_length: 25 })).toBe(25);
  });

  it("takes the arm length in px, limits it, and keeps it whatever the handle size", () => {
    expect(normalizeConfig({ ...base, arm_length: 14 }).arm_length).toBe(14);
    expect(normalizeConfig({ ...base, arm_length: 1 }).arm_length).toBe(8);
    expect(normalizeConfig({ ...base, arm_length: 900 }).arm_length).toBe(120);
    expect(normalizeConfig({ ...base, handle_size: 100 }).arm_length).toBe(20);
  });

  it("makes an oval handle wider than high, and the cross as wide as that handle plus the arms", () => {
    const round = { handle_size: 50, arm_length: 25, handle_shape: "round" };
    const oval = { handle_size: 50, arm_length: 25, handle_shape: "oval" };
    expect(knobWidth(round)).toBe(50);
    expect(knobWidth(oval)).toBe(80);
    expect(crossWidth(round)).toBe(100);
    expect(crossWidth(oval)).toBe(130);
    expect(crossSize(oval)).toBe(100);
  });
});
