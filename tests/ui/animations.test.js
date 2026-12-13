import { describe, expect, it } from "vitest";
import { ANIMATIONS, CHARGE_FLOW } from "../../src/core/constants.js";
import { animationClass, animationCss, chargeClass, chargeFlow, playsOnChange, restartAnimation } from "../../src/ui/animations.js";

describe("animations", () => {
  it("offers the predefined set", () => {
    expect(ANIMATIONS).toEqual(["none", "slide", "fade", "pulse", "shimmer"]);
  });

  it("maps names to classes and falls back to slide", () => {
    expect(animationClass("pulse")).toBe("anim-pulse");
    expect(animationClass("bogus")).toBe("anim-slide");
  });

  it("replays keyframes only for fade and pulse", () => {
    expect(playsOnChange("fade")).toBe(true);
    expect(playsOnChange("pulse")).toBe(true);
    expect(playsOnChange("slide")).toBe(false);
    expect(playsOnChange("none")).toBe(false);
  });

  it("restarts by re-adding the changed class", () => {
    const el = document.createElement("div");
    el.classList.add("changed");
    restartAnimation(el);
    expect(el.classList.contains("changed")).toBe(true);
  });

  it("disables motion for reduced-motion users", () => {
    expect(animationCss()).toMatch(/prefers-reduced-motion: reduce[\s\S]*animation: none !important/);
  });

  it("pulses the bar on expiry with opacity and box-shadow only, keeping a static highlight without motion", () => {
    const css = animationCss();
    const rule = /\.root\.expired \.bar \{([^}]*)\}/.exec(css)[1];
    expect(rule).toContain("box-shadow");
    expect(rule).toContain("animation: slabton-expire");
    const keyframes = /@keyframes slabton-expire \{([\s\S]*?)\n {4}\}/.exec(css)[1];
    expect(keyframes).toMatch(/opacity/);
    expect(keyframes).not.toMatch(/\b(width|height|top|left|margin|padding|font-size)\b/);
    // The reduced-motion rule removes the animation, the box-shadow in the rule above stays.
    expect(css.indexOf("@keyframes slabton-expire")).toBeLessThan(css.indexOf("prefers-reduced-motion"));
  });

  it("hangs the shimmer and the slide of the bar on the fill (gone with bar.segments), the fade and pulse on the handle", () => {
    const css = animationCss();
    expect(css).toMatch(/\.anim-shimmer \.fill::after \{/);
    expect(css).toMatch(/\.anim-slide \.fill, \.anim-shimmer \.fill \{/);
    expect(css).toContain(".anim-fade .content.changed");
    expect(css).toContain(".anim-pulse .handle.changed");
  });

  it("slides the clamped handle text along with the carrier (no jump) and stops that while dragging", () => {
    const css = animationCss();
    expect(css).toContain(".anim-slide .h-out:not(.h-fixed), .anim-shimmer .h-out:not(.h-fixed) { transition: transform 0.35s");
    expect(css).toContain(".dragging .carrier, .dragging .fill, .dragging .h-out { transition: none !important; }");
  });

  it("pulses the expired timer on the bar, which stays with bar.segments (only its background goes)", () => {
    expect(animationCss()).toMatch(/\.root\.expired \.bar \{/);
    expect(animationCss()).not.toMatch(/\.seg-on/);
  });
});

describe("chargeFlow (state of the charging entity)", () => {
  it.each([
    ["on", CHARGE_FLOW.CHARGING],
    ["charging", CHARGE_FLOW.CHARGING],
    ["Charging", CHARGE_FLOW.CHARGING],
    [" ON ", CHARGE_FLOW.CHARGING],
    ["discharging", CHARGE_FLOW.DISCHARGING],
    ["DISCHARGING", CHARGE_FLOW.DISCHARGING],
    ["off", null],
    ["idle", null],
    ["full", null],
    ["not_charging", null],
    ["unavailable", null],
    ["unknown", null],
    ["", null],
  ])("reads %j as %j", (state, flow) => {
    expect(chargeFlow({ state })).toBe(flow);
  });

  it("stays calm without an entity or a text state", () => {
    expect(chargeFlow(undefined)).toBeNull();
    expect(chargeFlow(null)).toBeNull();
    expect(chargeFlow({})).toBeNull();
    expect(chargeFlow({ state: 1 })).toBeNull();
    expect(chargeFlow({ state: true })).toBeNull();
  });

  it("maps the flows to the root classes chg and dchg, anything else to null", () => {
    expect(chargeClass(CHARGE_FLOW.CHARGING)).toBe("chg");
    expect(chargeClass(CHARGE_FLOW.DISCHARGING)).toBe("dchg");
    expect(chargeClass(null)).toBeNull();
    expect(chargeClass(undefined)).toBeNull();
    expect(chargeClass("bogus")).toBeNull();
  });
});

describe("charge flow CSS", () => {
  const css = animationCss();
  const flowPart = () => css.slice(css.indexOf(".root.chg .fill"), css.indexOf("@media (prefers-reduced-motion"));

  it("hangs the band on ::before of the fill and of the segment layer, leaving ::after to the shimmer", () => {
    for (const orientation of [".o-h", ".o-h.rev", ".o-v", ".o-v.rev"]) {
      for (const state of ["chg", "dchg"]) {
        expect(css, `${orientation} ${state} fill`).toContain(`${orientation}.${state} .fill::before`);
        expect(css, `${orientation} ${state} segs`).toContain(`${orientation}.${state} .segs::before`);
      }
    }
    expect(flowPart()).not.toContain("::after");
    expect(css).toMatch(/\.anim-shimmer \.fill::after \{/);
  });

  it("does nothing without the chg or dchg class", () => {
    const heads = [...flowPart().matchAll(/([^{}]+)\{/g)].map((match) => match[1]).filter((head) => head.includes("::before"));
    expect(heads.length).toBeGreaterThan(0);
    for (const head of heads) {
      for (const selector of head.split(",")) expect(selector.trim(), selector).toMatch(/\.d?chg \.(fill|segs)::before$/);
    }
  });

  it("covers the filled part: from the bar start, from the origin with bar.origin, from the first active segment with segments", () => {
    expect(css).toMatch(/\.root\.chg \.fill, \.root\.dchg \.fill \{ --slabton-fa: 0px; --slabton-fl: var\(--slabton-ext\); \}/);
    expect(css).toMatch(/\.root\.org\.chg \.fill, \.root\.org\.dchg \.fill \{ --slabton-fa: var\(--slabton-lo\); --slabton-fl: calc\(var\(--slabton-hi\) - var\(--slabton-lo\)\); \}/);
    const segs = /\.root\.chg \.segs, \.root\.dchg \.segs \{([^}]*)\}/.exec(css)[1];
    expect(segs).toContain("--slabton-seg-from");
    expect(segs).toContain("--slabton-seg-k");
    expect(segs).toContain("--slabton-seg-n");
  });

  it("anchors the band at the start edge the fill grows from: left, right (rtl), bottom (vertical), top (vertical rtl)", () => {
    const rule = (selector) => new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\.fill::before[^{]*\\{([^}]*)\\}`);
    expect(rule(".o-h.chg").exec(css)[1]).toMatch(/left: var\(--slabton-fa\); width: var\(--slabton-fl\)/);
    expect(rule(".o-h.rev.chg").exec(css)[1]).toMatch(/left: auto; right: var\(--slabton-fa\)/);
    expect(rule(".o-v.chg").exec(css)[1]).toMatch(/bottom: var\(--slabton-fa\); height: var\(--slabton-fl\)/);
    expect(rule(".o-v.rev.chg").exec(css)[1]).toMatch(/bottom: auto; top: var\(--slabton-fa\)/);
  });

  it("runs forward for charging and backwards for discharging, in every orientation and direction", () => {
    const reversed = /([^{}]+)\{ animation-direction: reverse; \}/.exec(css)[1].split(",").map((s) => s.trim());
    // Value rises to the right (ltr), to the left (rtl), upwards (vertical) or downwards (vertical rtl).
    const expected = [
      ".o-h:not(.rev).dchg .fill::before", ".o-h:not(.rev).dchg .segs::before",
      ".o-h.rev.chg .fill::before", ".o-h.rev.chg .segs::before",
      ".o-v:not(.rev).chg .fill::before", ".o-v:not(.rev).chg .segs::before",
      ".o-v.rev.dchg .fill::before", ".o-v.rev.dchg .segs::before",
    ];
    expect(reversed.sort()).toEqual(expected.sort());
  });

  it("moves the band of the fill with transform only, from one end of the filled part to the other", () => {
    for (const axis of ["x", "y"]) {
      const keyframes = new RegExp(`@keyframes slabton-flow-${axis} \\{([^@]*?)\\}\\s*(?:@keyframes|$)`).exec(flowPart());
      expect(keyframes, axis).not.toBeNull();
      expect(keyframes[1]).toMatch(/from \{ transform: translate[XY]\(-100%\); \}/);
      expect(keyframes[1]).toMatch(/to \{ transform: translate[XY]\(100%\); \}/);
      expect(keyframes[1]).not.toMatch(/\b(width|height|top|left|right|bottom|margin|padding)\b/);
    }
  });

  it("keeps the band of the segments inside the active segments: fixed box, only the paint moves", () => {
    const segRule = (selector) => new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\.segs::before[^{]*\\{([^}]*)\\}`).exec(css)[1];
    for (const rule of [segRule(".o-h.chg"), segRule(".o-v.chg")]) {
      expect(rule).not.toContain("transform");
      expect(rule).toContain("no-repeat");
    }
    expect(segRule(".o-h.chg")).toMatch(/left: var\(--slabton-fa\); width: var\(--slabton-fl\)/);
    expect(segRule(".o-h.chg")).toMatch(/background-size: 200% 100%; background-position: 100% 0; animation: slabton-flow-seg-x/);
    expect(segRule(".o-h.rev.chg")).toMatch(/left: auto; right: var\(--slabton-fa\)/);
    expect(segRule(".o-v.chg")).toMatch(/bottom: var\(--slabton-fa\); height: var\(--slabton-fl\)/);
    expect(segRule(".o-v.chg")).toMatch(/background-size: 100% 200%; background-position: 0 100%; animation: slabton-flow-seg-y/);
    expect(segRule(".o-v.rev.chg")).toMatch(/bottom: auto; top: var\(--slabton-fa\)/);
    expect(flowPart()).not.toMatch(/\.segs::before[^{]*\{[^}]*translate/);
    for (const axis of ["x", "y"]) {
      const keyframes = new RegExp(`@keyframes slabton-flow-seg-${axis} \\{([^@]*?)\\}\\s*(?:@keyframes|$)`).exec(flowPart());
      expect(keyframes, axis).not.toBeNull();
      expect(keyframes[1]).toMatch(/from \{ background-position: /);
      expect(keyframes[1]).toMatch(/to \{ background-position: /);
      expect(keyframes[1]).not.toContain("transform");
    }
  });

  it("rests outside the active part without a running animation (reduced motion switches every ::before animation off)", () => {
    expect(flowPart()).toMatch(/\.fill::before[^{]*\{[^}]*transform: translateX\(-100%\); animation: slabton-flow-x/);
    expect(flowPart()).toMatch(/\.fill::before[^{]*\{[^}]*transform: translateY\(-100%\); animation: slabton-flow-y/);
    // Segments: the resting paint (first keyframe) is the band pushed out of the box, so rest and start agree.
    expect(flowPart()).toMatch(/@keyframes slabton-flow-seg-x \{ from \{ background-position: 100% 0;/);
    expect(flowPart()).toMatch(/@keyframes slabton-flow-seg-y \{ from \{ background-position: 0 100%;/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.root \*, \.root \*::before, \.root \*::after \{ animation: none !important/);
    expect(css.indexOf("slabton-flow-x")).toBeLessThan(css.indexOf("prefers-reduced-motion"));
  });

  it("leaves the shimmer and the slide rules alone", () => {
    expect(css).toMatch(/\.anim-shimmer \.fill::after \{/);
    expect(css).toMatch(/@keyframes slabton-shimmer \{ to \{ transform: translateX\(100%\); \} \}/);
    expect(css).toMatch(/\.anim-slide \.fill, \.anim-shimmer \.fill \{/);
  });
});
