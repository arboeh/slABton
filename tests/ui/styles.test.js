import { describe, expect, it, vi } from "vitest";
import { normalizeConfig } from "../../src/core/config.js";
import { HANDLE_EDGE_GAP_PX, OVAL_RATIO, TEXT_HIT_MIN_PX } from "../../src/core/constants.js";
import {
  applyVars, buildCss, buildVars, cardChromePx, cardHeightPx, cardSideChromePx, gridColumns, handleDimensions, handleExtra,
  handleOverhang, labelRoomAlong,
} from "../../src/ui/styles.js";

const cfg = (extra = {}) => normalizeConfig({ entity: "input_select.x", ...extra });

describe("track from the fill color and handle text size (css)", () => {
  const css = buildCss();

  it("mixes the track of a track-fill root from the active color into the card background, behind @supports", () => {
    const rule = /\.root\.track-fill \{ --slabton-bar-color: color-mix\(in srgb, var\(--slabton-active-color, var\(--slabton-fill-color, var\(--primary-color, #03a9f4\)\)\) 20%, var\(--card-background-color, #fff\)\); \}/;
    expect(css).toMatch(rule);
    expect(css.indexOf("@supports (background: color-mix(in srgb, red, blue)) {\n      .root.track-fill")).toBeGreaterThan(-1);
  });

  it("keeps the old handle font size as the fallback of --slabton-handle-text-size (45 % cap only without the variable)", () => {
    expect(css).toContain("font-size: min(var(--slabton-handle-text-size, min(var(--slabton-button-size, 14px), calc(var(--slabton-hw) * 0.45))),");
  });

  it("does not cut the text of a handle without a shape when the size is set", () => {
    expect(css).toContain(".root.ht-size.shape-none .handle { overflow: visible; font-size: var(--slabton-handle-text-size); }");
    expect(css).toContain(".root.ht-size.shape-none .h-text { overflow: visible; text-overflow: clip; padding: 0; }");
  });

  it("anchors that text to the handle box by the handle position, so it grows inward and not over the bar ends", () => {
    expect(css).toContain(".root.ht-size.shape-none.o-h .content { left: calc(var(--slabton-e, 0) * 100%); top: 50%; transform: translate(calc(var(--slabton-e, 0) * -100% + (1 - 2 * var(--slabton-e, 0)) * (12px - var(--slabton-pad))), -50%); }");
    expect(css).toContain(".root.ht-size.shape-none.o-v .content { top: calc(var(--slabton-e, 0) * 100%); left: 50%; transform: translate(-50%, calc(var(--slabton-e, 0) * -100% + (1 - 2 * var(--slabton-e, 0)) * (12px - var(--slabton-pad)))); }");
    expect(css).toContain(".root.ht-size.shape-none .content { position: absolute; max-width: none; white-space: nowrap; }");
  });

  it("carries --slabton-handle-text-size from styles: to the host variables", () => {
    expect(buildVars(cfg({ styles: { "handle-text-size": "24px" } }))["--slabton-handle-text-size"]).toBe("24px");
  });
});

describe("handle text beside the bar stays inside the bar ends (css)", () => {
  const css = buildCss();
  const centre = "calc(var(--slabton-pad) + var(--slabton-hl) / 2 + var(--slabton-e, 0) * (100cqw - 2 * var(--slabton-pad) - var(--slabton-hl)))";
  const shift = `calc(-50% + max(0px, calc(50% - ${centre})) + min(0px, calc(100cqw - ${centre} - 50%)))`;

  it("clamps the centre of the label to half its width from each bar end, without measuring", () => {
    expect(css).toContain(`.o-h .stage.ht-out .h-out:not(.h-fixed) { transform: translateX(${shift}); }`);
  });

  it("makes the bar a size container only for text beside it, and only where container units exist", () => {
    const supports = css.indexOf("@supports (width: 1cqw) {");
    expect(supports).toBeGreaterThan(-1);
    expect(css.indexOf(".o-h .stage.ht-out .bar { container-type: inline-size; }", supports)).toBeGreaterThan(supports);
    expect(css.indexOf(".o-h .stage.ht-out .h-out:not(.h-fixed)", supports)).toBeGreaterThan(supports);
    expect(css).not.toContain(".o-v .stage.ht-out .bar { container-type");
  });

  it("keeps the plain rule (the fallback) and leaves the fixed text out", () => {
    expect(css).toContain(".o-h .h-out { left: calc(var(--slabton-hl) / 2); transform: translateX(-50%); }");
    expect(css).toContain(".o-h .h-out.h-fixed { left: 0; right: 0; transform: none;");
  });

  it("cuts the stage with overflow hidden where overflow clip is unknown, but not around text beside the bar", () => {
    expect(css).toMatch(/@supports not \(overflow: clip\) \{\s*\.o-h \.stage:not\(\.ht-out\) \{ overflow-x: hidden; \}\s*\}/);
    expect(css).toContain(".o-h .stage { overflow-x: clip; overflow-clip-margin: 18px; }");
  });
});

describe("thickness and handle_size as CSS variables (host variables)", () => {
  it("keeps the numbers as they were without a variable", () => {
    const config = cfg();
    expect(config).not.toHaveProperty("thickness_css");
    expect(config).not.toHaveProperty("handle_size_css");
    const vars = buildVars(config);
    expect(vars["--slabton-thickness"]).toBe("48px");
    expect(vars["--slabton-pad"]).toBe("4px");
  });

  it("hands a thickness variable to the host and derives pad, reach and radius from it with calc", () => {
    const vars = buildVars(cfg({ thickness: "var(--bar-h)" }));
    // The number the config resolved to (default 48) is the fallback: a variable the theme lacks must not collapse the bar.
    expect(vars["--slabton-thickness"]).toBe("var(--bar-h, 48px)");
    expect(vars["--slabton-hc"]).toBe("40px");
    expect(vars["--slabton-pad"]).toBe("calc((var(--bar-h, 48px) - 40px) / 2 - 0px)");
    expect(vars["--slabton-cross-extra"]).toBe("max(0px, calc((40px - var(--bar-h, 48px)) / 2))");
    expect(vars["--slabton-bar-radius"]).toBe("calc(var(--bar-h, 48px) * 0.5)");
    expect(vars["--slabton-gap-cross"]).toBe(`clamp(0px, calc(max(0px, calc((40px - var(--bar-h, 48px)) / 2)) * 1000), ${HANDLE_EDGE_GAP_PX}px)`);
  });

  it("keeps the fallback the user wrote and never adds a second one", () => {
    const vars = buildVars(cfg({ thickness: "var(--bar-h, 30px)", handle_size: "var( --handle-d )" }));
    expect(vars["--slabton-thickness"]).toBe("var(--bar-h, 30px)");
    expect(vars["--slabton-hc"]).toBe("var( --handle-d, 40px)");
  });

  it("gives a double card no reach beyond the bar, whatever the variable sizes (it has no handle)", () => {
    const vars = buildVars(cfg({ entity: "sensor.x", mode: "value", thickness: "var(--bar-h)", handle_size: "var(--handle-d, 80px)", double: { start: { entity: "sensor.a" }, end: { entity: "sensor.b" } } }));
    expect(vars["--slabton-cross-extra"]).toBe("0px");
    expect(vars["--slabton-overhang"]).toBe("0px");
    expect(vars["--slabton-gap-along"]).toBe(`clamp(0px, calc(0px * 1000), ${HANDLE_EDGE_GAP_PX}px)`);
    expect(vars["--slabton-gap-cross"]).toBe(`clamp(0px, calc(0px * 1000), ${HANDLE_EDGE_GAP_PX}px)`);
  });

  it("hands a handle size variable (with a px fallback) to the host and keeps the fallback as the number", () => {
    const config = cfg({ handle_size: "var(--handle-d, 30px)" });
    expect(config.handle_size).toBe(30);
    const vars = buildVars(config);
    expect(vars["--slabton-hc"]).toBe("var(--handle-d, 30px)");
    expect(vars["--slabton-hl"]).toBe("var(--handle-d, 30px)");
    expect(vars["--slabton-thickness"]).toBe("48px");
  });

  it("makes an oval handle longer along the bar by the oval ratio, a square one rounded by its own size", () => {
    expect(buildVars(cfg({ handle_size: "var(--handle-d)", handle_shape: "oval" }))["--slabton-hl"]).toBe(`calc(var(--handle-d, 40px) * ${OVAL_RATIO})`);
    expect(buildVars(cfg({ handle_size: "var(--handle-d)", handle_shape: "square" }))["--slabton-handle-radius"]).toMatch(/^calc\(var\(--handle-d, 40px\) \* /);
  });

  it("lets border_radius and the styles: overrides win over the derived values", () => {
    const vars = buildVars(cfg({ thickness: "var(--bar-h)", border_radius: 6, styles: { "handle-radius": "3px" } }));
    expect(vars["--slabton-bar-radius"]).toBe("6px");
    expect(vars["--slabton-handle-radius"]).toBe("3px");
  });
});

describe("bar.gradient (css)", () => {
  const css = buildCss();
  const clipH = "inset(0 calc((1 - var(--slabton-d-hi, 0)) * 100%) 0 calc(var(--slabton-d-lo, 0) * 100%)";
  const clipV = "inset(calc(var(--slabton-d-lo, 0) * 100%) 0 calc((1 - var(--slabton-d-hi, 0)) * 100%) 0";
  const round = "calc(var(--slabton-bar-radius) - var(--slabton-border-width))";

  it("paints the fill of a grad root from the gradient, the old color stays the fallback", () => {
    expect(css).toContain(".root.grad .fill { background: var(--slabton-grad, var(--slabton-active-color, var(--slabton-fill-color, var(--primary-color, #03a9f4)))); }");
  });

  it("hands the pitch of the segments and the gap to the gradient of render.js as variables", () => {
    expect(css).toContain("--slabton-seg-gapx: min(var(--slabton-seg-gap, 3px), calc(50% / (var(--slabton-seg-n, 10) - 1)));");
    expect(css).toContain("--slabton-seg-pitch: calc(");
  });

  it("lays the off color over the gradient of the segments, with and without an origin, again behind @supports", () => {
    const plain = ".root.grad .segs { background: linear-gradient(var(--slabton-seg-dir, to right), transparent 0, transparent calc(";
    const origin = ".root.grad.org .segs { background: linear-gradient(var(--slabton-seg-dir, to right), var(--slabton-seg-off-color, ";
    expect(css).toContain(plain);
    expect(css).toContain(origin);
    expect(css).toContain("var(--slabton-seg-grad, linear-gradient(");
    expect(css.indexOf(plain, css.indexOf(plain) + 1)).toBeGreaterThan(css.indexOf(plain));
  });

  it("cuts the fill of a side with a gradient to its span, so the gradient lies in the coordinates of the bar", () => {
    expect(css).toContain(`.o-h .d-fill.d-grad { left: 0; right: 0; clip-path: ${clipH}); }`);
    expect(css).toContain(`.o-v .d-fill.d-grad { top: 0; bottom: 0; clip-path: ${clipV}); }`);
    expect(css).toContain(".d-fill.d-grad { background: var(--slabton-d-grad, var(--slabton-d-c, var(--slabton-fill-color, var(--primary-color, #03a9f4)))); }");
  });

  it("rounds the outer end of such a side by the clip, not by border-radius", () => {
    expect(css).toContain(`.root.fill-round.o-h .d-fill.d-grad[data-at="lo"] { border-radius: 0; clip-path: ${clipH} round ${round} 0 0 ${round}); }`);
    expect(css).toContain(`.root.fill-round.o-h .d-fill.d-grad[data-at="hi"] { border-radius: 0; clip-path: ${clipH} round 0 ${round} ${round} 0); }`);
    expect(css).toContain(`.root.fill-round.o-v .d-fill.d-grad[data-at="lo"] { border-radius: 0; clip-path: ${clipV} round ${round} ${round} 0 0); }`);
    expect(css).toContain(`.root.fill-round.o-v .d-fill.d-grad[data-at="hi"] { border-radius: 0; clip-path: ${clipV} round 0 0 ${round} ${round}); }`);
  });

  it("lets the clip of such a side slide with the slide and shimmer animation", () => {
    expect(css).toContain(".anim-slide .d-fill.d-grad, .anim-shimmer .d-fill.d-grad { transition: clip-path 0.35s");
  });
});

describe("double: labels (css, variables and height)", () => {
  const dbl = (double, extra = {}) => cfg({ entity: "sensor.cost", mode: "value", double, ...extra });
  const plain = { start: { entity: "sensor.cost" }, end: { entity: "sensor.energy" } };
  const labelled = (own = {}, block = {}) => ({
    start: { entity: "sensor.cost", label_text: own.start ?? {} },
    end: { entity: "sensor.energy", label_text: own.end ?? {} },
    ...block,
  });
  const css = buildCss();

  it("puts a label on the bar side of its own class and keeps its room on the stage classes dl-start / dl-end", () => {
    expect(css).toContain(".o-h .d-lbl.lb-start { bottom: 100%; }");
    expect(css).toContain(".o-h .d-lbl.lb-end { top: 100%; }");
    expect(css).toContain(".o-v .d-lbl.lb-end { left: 100%; justify-content: flex-start; }");
    expect(css).toContain(".o-v .d-lbl.lb-start { right: 100%; justify-content: flex-end; }");
    expect(css).toMatch(/\.root\.dbl\.o-h \.stage\.dl-start \{ padding-top: calc\(/);
    expect(css).toMatch(/\.root\.dbl\.o-h \.stage\.dl-end \{ padding-bottom: calc\(/);
    expect(css).toMatch(/\.root\.dbl\.o-v \.stage\.dl-start \{ padding-left: calc\(/);
    expect(css).toMatch(/\.root\.dbl\.o-v \.stage\.dl-end \{ padding-right: calc\(/);
  });

  it("takes the font of each side from --slabton-double-label-<side>-*, with the value text as fallback", () => {
    expect(css).toContain("font-size: var(--slabton-double-label-start-size, var(--slabton-handle-label-size,");
    expect(css).toContain("color: var(--slabton-double-label-end-color, var(--slabton-handle-label-color, var(--slabton-d-tc,");
    expect(css).toContain("font-weight: var(--slabton-double-label-start-weight, var(--slabton-handle-label-weight, 600));");
  });

  it("gives the label the touch target of the text beside the bar and does not clip it across the bar", () => {
    expect(css).toContain(".d-lbl > span {");
    expect(css).toContain(".o-h .d-text.d-lbl { overflow: clip visible;");
    expect(css).toContain(".o-v .d-text.d-lbl { overflow: visible clip;");
    expect(css).toContain(`--slabton-thit-x: min(${TEXT_HIT_MIN_PX / 2}px, 25%);`);
  });

  it("leaves the rules of the value text beside the bar as they were", () => {
    expect(css).toContain(".o-h .ht-start .d-out { bottom: 100%; margin-bottom:");
    expect(css).toContain(".d-text.d-out.d-s {");
  });

  it("sets the label gap variables only for a card with labels, a side's only when it sets its own", () => {
    expect(buildVars(dbl(plain))).not.toHaveProperty("--slabton-double-label-gap");
    const vars = buildVars(dbl(labelled({ start: { gap: 9 } }, { label_text: { gap: 5 } })));
    expect(vars["--slabton-double-label-gap"]).toBe("5px");
    expect(vars["--slabton-double-label-start-gap"]).toBe("9px");
    expect(vars).not.toHaveProperty("--slabton-double-label-end-gap");
    expect(buildVars(dbl(labelled()))["--slabton-double-label-gap"]).toBe("3px");
  });

  it("carries the font of text.label_start and text.label_end to the host", () => {
    const vars = buildVars(dbl(labelled(), { text: { label_start: { font_size: 18 }, label_end: { color: "red" } } }));
    expect(vars["--slabton-double-label-start-size"]).toBe("18px");
    expect(vars["--slabton-double-label-end-color"]).toBe("red");
  });

  it("ignores text.label_start and text.label_end on a card without double", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(buildVars(cfg({ text: { label_start: { font_size: 18 } } }))).not.toHaveProperty("--slabton-double-label-start-size");
  });

  describe("height of a horizontal card", () => {
    const outside = { value_text: { position: "outside" } };

    it("takes a label inside the bar's value text height: one line of the text size plus the gap", () => {
      // The value text is in the bar then, the label is the only text beside it.
      expect(cardHeightPx(dbl(labelled()))).toBe(cardHeightPx(dbl(plain)));
    });

    it("adds the labels on the other side of the bar to the height of the value text beside it", () => {
      expect(cardHeightPx(dbl(labelled({}, outside)))).toBe(cardHeightPx(dbl(plain)) + 16);
    });

    it("shares one row between the value text and a label on the same side of the bar (the taller wins)", () => {
      const sameSide = labelled({ start: { side: "start" } }, { ...outside, end: { entity: "sensor.energy" } });
      vi.spyOn(console, "warn").mockImplementation(() => {});
      expect(cardHeightPx(dbl(sameSide, { text: { label_start: { font_size: 20 } } }))).toBe(cardHeightPx(dbl(plain)) + 7);
    });

    it("follows the larger label font and the larger label gap", () => {
      const base = cardHeightPx(dbl(labelled()));
      expect(cardHeightPx(dbl(labelled(), { text: { label_end: { font_size: 20 } } }))).toBe(base + 7);
      expect(cardHeightPx(dbl(labelled({}, { label_text: { gap: 10 } })))).toBe(base + 7);
      expect(cardHeightPx(dbl(labelled({ start: { gap: 10 } })))).toBe(base + 7);
    });

    it("counts both sides of the bar when the labels stand on both", () => {
      expect(cardHeightPx(dbl(labelled({ end: { side: "end" } })))).toBe(cardHeightPx(dbl(labelled())) + 16);
    });

    it("does not make a vertical card higher", () => {
      expect(cardHeightPx(dbl(labelled(), { orientation: "vertical" }))).toBe(cardHeightPx(dbl(plain, { orientation: "vertical" })));
    });
  });
});

describe("card frame sizes (card_frame)", () => {
  it("counts the border of ha-card only with a frame: padding 2 x 12 plus border 2 x 1", () => {
    expect(cardChromePx(cfg())).toBe(26);
    expect(cardChromePx(cfg({ card_frame: true }))).toBe(26);
    expect(cardChromePx(cfg({ card_frame: false }))).toBe(24);
    expect(cardSideChromePx(cfg())).toBe(13);
    expect(cardSideChromePx(cfg({ card_frame: false }))).toBe(12);
  });

  it("keeps the frame for a config without the option (a partial config)", () => {
    expect(cardChromePx({})).toBe(26);
    expect(cardChromePx(undefined)).toBe(26);
  });

  it("makes a horizontal card 2 px lower without a frame", () => {
    expect(cardHeightPx(cfg())).toBe(26 + 48);
    expect(cardHeightPx(cfg({ card_frame: false }))).toBe(24 + 48);
  });

  it("makes a vertical card 2 px lower without a frame", () => {
    const vertical = { orientation: "vertical", length: 200 };
    expect(cardHeightPx(cfg(vertical)) - cardHeightPx(cfg({ ...vertical, card_frame: false }))).toBe(2);
  });

  it("needs a column less where the missing border makes a vertical card fit", () => {
    const wide = { orientation: "vertical", thickness: 93 };
    expect(gridColumns(cfg(wide))).toBe(4);
    expect(gridColumns(cfg({ ...wide, card_frame: false }))).toBe(3);
  });

  it("leaves the padding alone", () => {
    expect(buildCss()).toContain("ha-card { padding: var(--slabton-card-padding, 12px)");
  });
});

describe("segmented bar css (bar.segments)", () => {
  const css = buildCss();
  const ruleOf = (selector) => new RegExp(`${selector.replace(/[.\\[\]()]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(css)?.[1];

  it("hides the fill with the segments on (the shimmer on the fill is gone with it)", () => {
    expect(ruleOf(".root.seg-on .fill-clip")).toContain("display: none");
  });

  it("only removes the background of the bar: its pulse (opacity, box-shadow, animation) still works", () => {
    const rule = ruleOf(".root.seg-on .bar");
    expect(rule).toContain("background: none");
    for (const property of ["opacity", "box-shadow", "animation", "display"]) expect(rule).not.toContain(property);
  });

  it("limits the gaps to half of the bar, so a large count with a large gap keeps the segments", () => {
    expect(css).toContain("min(var(--slabton-seg-gap, 3px), calc(50% / (var(--slabton-seg-n, 10) - 1)))");
  });

  it("reads the colors from the host variables, the on color before the state color", () => {
    expect(css).toMatch(/var\(--slabton-seg-on-color, var\(--slabton-active-color/);
    expect(css).toMatch(/var\(--slabton-seg-off-color, var\(--slabton-bar-color/);
  });
});

describe("bar text placement css", () => {
  const css = buildCss();
  const ruleOf = (selector) => new RegExp(`${selector.replace(/[.\\[\]():]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(css)?.[1];

  it("maps left / right to justify-content and top / bottom to align-items in a horizontal bar", () => {
    expect(ruleOf(".o-h.bt-a-start .bar-text")).toContain("justify-content: flex-start");
    expect(ruleOf(".o-h.bt-a-end .bar-text")).toContain("justify-content: flex-end");
    expect(ruleOf(".o-h.bt-v-start .bar-text")).toContain("align-items: flex-start");
    expect(ruleOf(".o-h.bt-v-end .bar-text")).toContain("align-items: flex-end");
  });

  it("maps top / bottom to justify-content and left / right to align-items in a vertical bar (vertical-rl: the cross axis runs right to left)", () => {
    expect(ruleOf(".o-v.bt-v-start .bar-text")).toContain("justify-content: flex-start");
    expect(ruleOf(".o-v.bt-v-end .bar-text")).toContain("justify-content: flex-end");
    expect(ruleOf(".o-v.bt-a-start .bar-text")).toContain("align-items: flex-end");
    expect(ruleOf(".o-v.bt-a-end .bar-text")).toContain("align-items: flex-start");
  });

  it("keeps air across the bar with padding-block in the vertical box, so the room for the handle along the bar stays", () => {
    // vertical-rl: padding-inline would be top / bottom and replace the handle room of `.o-v .bar-text`.
    expect(ruleOf(".o-v.bt-a-start .bar-text, .o-v.bt-a-end .bar-text")).toContain("padding-block: 4px");
    expect(css).not.toContain("padding-inline");
  });

  it("pushes the text to the very end of the bar: only the end it is pushed to loses the room kept for the handle", () => {
    // Horizontal: left / right; vertical: top / bottom. The centered default keeps the room on both sides (`.o-h .bar-text` / `.o-v .bar-text`).
    expect(ruleOf(".o-h.bt-a-start .bar-text")).toContain("padding-left: 12px");
    expect(ruleOf(".o-h.bt-a-end .bar-text")).toContain("padding-right: 12px");
    expect(ruleOf(".o-v.bt-v-start .bar-text")).toContain("padding-top: 12px");
    expect(ruleOf(".o-v.bt-v-end .bar-text")).toContain("padding-bottom: 12px");
  });

  it("keeps the centered default untouched: no rule for a centered text", () => {
    expect(css).not.toContain("bt-a-center");
    expect(css).not.toContain("bt-v-center");
  });

  it("takes the text centre from --slabton-bt-at, the middle without a placement", () => {
    expect(css).toContain("(var(--slabton-p, 0) - var(--slabton-bt-at, 0.5)) * 1000");
    expect(css).not.toContain("(var(--slabton-p, 0) - 0.5) * 1000");
    // Origin bars (bar.origin) use it as well.
    expect(css).toContain("min(var(--slabton-bt-at, 0.5) - min(var(--slabton-p, 0), var(--slabton-o, 0))");
  });

  it("puts the text centre near the low-value end for the left side of a normal horizontal bar and near the high-value end for the right side", () => {
    expect(ruleOf(".o-h:not(.rev).bt-a-start, .o-h.rev.bt-a-end, .o-v.rev.bt-v-start, .o-v:not(.rev).bt-v-end")).toContain("--slabton-bt-at: 0.1");
    expect(ruleOf(".o-h:not(.rev).bt-a-end, .o-h.rev.bt-a-start, .o-v:not(.rev).bt-v-start, .o-v.rev.bt-v-end")).toContain("--slabton-bt-at: 0.9");
  });
});

describe("bar text dodges the handle (centered placement)", () => {
  const css = buildCss();
  const ruleOf = (selector) => new RegExp(`${selector.replace(/[.\\[\]():]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(css)?.[1];
  const horizontal = ".o-h:not(.bt-a-start):not(.bt-a-end):not(.no-handle) .bar-text";
  const vertical = ".o-v:not(.bt-v-start):not(.bt-v-end):not(.no-handle) .bar-text";

  it("switches the side from the handle position: 1 in the far half, 0 in the near half", () => {
    expect(css).toContain("--slabton-bt-s: clamp(0, calc((var(--slabton-e, 0) - 0.5) * 1000), 1)");
  });

  it("computes the handle centre on the fill track, with the width of the box (length minus the borders)", () => {
    expect(css).toContain("--slabton-bt-c: calc(var(--slabton-pad) + var(--slabton-hl) / 2 + var(--slabton-e, 0) * (calc(var(--slabton-length) - 2 * var(--slabton-border-width)) - 2 * var(--slabton-pad) - var(--slabton-hl)))");
  });

  it("keeps the strip beside the handle in a horizontal bar: padding left while the handle is left, right while it is right", () => {
    const rule = ruleOf(horizontal);
    expect(rule).toContain("padding-left: calc(12px + (1 - var(--slabton-bt-s)) * (var(--slabton-bt-c) + var(--slabton-hl) / 2))");
    expect(rule).toContain("padding-right: calc(12px + var(--slabton-bt-s) * (");
  });

  it("does the same top / bottom in a vertical bar", () => {
    const rule = ruleOf(vertical);
    expect(rule).toContain("padding-top: calc(12px + (1 - var(--slabton-bt-s)) * (var(--slabton-bt-c) + var(--slabton-hl) / 2))");
    expect(rule).toContain("padding-bottom: calc(12px + var(--slabton-bt-s) * (");
  });

  it("leaves a text pushed to a side (start / end) to the old fixed room: the handle may cover it there", () => {
    expect(css).not.toContain(".bt-a-start .bar-text { justify-content: flex-start; padding-left: calc(");
    expect(ruleOf(".o-h .bar-text")).toContain("padding: 0 calc(var(--slabton-hl) + 12px)");
    expect(ruleOf(".o-v .bar-text")).toContain("padding: calc(var(--slabton-hl) + 12px) 0");
  });
});

describe("handle text outside css", () => {
  it("sizes and colors the outside label by its own variables, falling back to the bar text size", () => {
    const css = buildCss();
    expect(css).toMatch(/\.h-out \{[^}]*font-size: var\(--slabton-handle-label-size, var\(--slabton-bar-text-size, 13px\)\)/);
    expect(css).toMatch(/\.h-out \{[^}]*color: var\(--slabton-handle-label-color, var\(--slabton-threshold-text, var\(--slabton-text-color/);
  });

  const css = buildCss();
  const ruleOf = (selector) => new RegExp(`${selector.replace(/[.\\[\]():]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(css)?.[1];

  it("stands on the carrier beside the bar, with the card text color and without pointer events", () => {
    const rule = ruleOf(".h-out");
    expect(rule).toContain("position: absolute");
    expect(rule).toContain("pointer-events: none");
    expect(rule).toContain("var(--slabton-bar-text-size, 13px)");
    expect(rule).toContain("var(--slabton-text-color, var(--primary-text-color, #212121))");
  });

  it("sits above or below a horizontal bar and left or right of a vertical one", () => {
    expect(ruleOf(".o-h .ht-start .h-out")).toContain("bottom: 100%");
    expect(ruleOf(".o-h .ht-end .h-out")).toContain("top: 100%");
    expect(ruleOf(".o-v .ht-end .h-out")).toContain("left: 100%");
    expect(ruleOf(".o-v .ht-start .h-out")).toContain("right: 100%");
  });

  it("reserves its room as stage padding on its side", () => {
    expect(ruleOf(".o-h .stage.ht-start")).toContain("padding-top");
    expect(ruleOf(".o-h .stage.ht-end")).toContain("padding-bottom");
    expect(ruleOf(".o-v .stage.ht-start")).toContain("padding-left");
    expect(ruleOf(".o-v .stage.ht-end")).toContain("padding-right");
  });

  it("keeps a fixed text at its end of the bar: the full bar width horizontally, top / bottom vertically", () => {
    expect(ruleOf(".o-h .h-out.h-fixed")).toContain("left: 0");
    expect(ruleOf(".o-h .h-out.h-fixed")).toContain("right: 0");
    expect(ruleOf(".o-h .h-out.h-fixed")).toContain("padding: 0 12px");
    expect(ruleOf(".o-h .h-fixed.h-a-center")).toContain("text-align: center");
    expect(ruleOf(".o-h .h-fixed.h-a-end")).toContain("text-align: right");
    expect(ruleOf(".o-v .h-fixed.h-a-start")).toContain("top: 12px");
    expect(ruleOf(".o-v .h-fixed.h-a-center")).toContain("translateY(-50%)");
    expect(ruleOf(".o-v .h-fixed.h-a-end")).toContain("bottom: 12px");
  });

  it("makes the card as high for outside-fixed as for outside", () => {
    const inside = { entity: "sensor.x", mode: "value", handle_content: "text" };
    expect(cardHeightPx(cfg({ ...inside, handle_text_position: "outside-fixed" }))).toBe(cardHeightPx(cfg({ ...inside, handle_text_position: "outside" })));
  });

  it("cuts a long text beside a vertical bar (the room holds a few characters)", () => {
    expect(ruleOf(".o-v .h-out")).toContain("max-width");
    expect(ruleOf(".o-v .h-out")).toContain("text-overflow: ellipsis");
  });

  it("lets the weight and the opacity of the handle text outside be set", () => {
    expect(ruleOf(".h-out")).toContain("font-weight: var(--slabton-handle-label-weight, 600)");
    expect(ruleOf(".h-out")).toContain("opacity: var(--slabton-handle-label-opacity, 1)");
  });

  it("makes a horizontal card one line of text plus the gap higher", () => {
    const inside = { entity: "sensor.x", mode: "value", handle_content: "text" };
    expect(cardHeightPx(cfg({ ...inside, handle_text_position: "outside" }))).toBe(cardHeightPx(cfg(inside)) + 13 + 3);
    expect(cardHeightPx(cfg({ ...inside, handle_text_position: "outside", text: { value: { font_size: 20 } } }))).toBe(cardHeightPx(cfg(inside)) + 20 + 3);
    expect(cardHeightPx(cfg({ ...inside, handle_text_position: "outside", styles: { "handle-label-size": "18px" } }))).toBe(cardHeightPx(cfg(inside)) + 18 + 3);
  });

  it("leaves the height of a vertical card alone (the text widens it)", () => {
    const inside = { entity: "sensor.x", mode: "value", handle_content: "text", orientation: "vertical" };
    expect(cardHeightPx(cfg({ ...inside, handle_text_position: "outside" }))).toBe(cardHeightPx(cfg(inside)));
  });
});

describe("cardHeightPx", () => {
  it("is the chrome plus the larger of bar and handle (horizontal)", () => {
    // Seen in the Home Assistant default theme (screenshot): 74, 68 and 96 px high. A theme with a different
    // card padding or border changes the chrome; these tests pin the formula, not the theme.
    expect(cardHeightPx(cfg({ thickness: 48, handle_size: 40 }))).toBe(74);
    expect(cardHeightPx(cfg({ thickness: 18, handle_size: 42 }))).toBe(76);
    expect(cardHeightPx(cfg({ thickness: 18, handle_size: 70 }))).toBe(104);
  });

  it("is the bar length plus the chrome plus the overhang at both ends (vertical)", () => {
    const vertical = { orientation: "vertical" };
    expect(cardHeightPx(cfg({ ...vertical, thickness: 48, handle_size: 40 }))).toBe(186);
    expect(cardHeightPx(cfg({ ...vertical, thickness: 32, handle_size: 40 }))).toBe(202);
    expect(cardHeightPx(cfg({ ...vertical, length: 200 }))).toBe(226);
  });

  it("ignores the removed handle_overhang option: the card is as high as without it", () => {
    const vertical = { orientation: "vertical", thickness: 48, handle_size: 40 };
    expect(cardHeightPx(cfg({ ...vertical, handle_overhang: true }))).toBe(cardHeightPx(cfg(vertical)));
    expect(cardHeightPx(cfg({ thickness: 48, handle_size: 40, handle_overhang: true }))).toBe(74);
  });
});

describe("edge gap of a handle that sticks out of the stage", () => {
  const vertical = { orientation: "vertical" };

  it("adds the gap to the card height only where the handle sticks out", () => {
    expect(cardHeightPx(cfg({ thickness: 48, handle_size: 40 }))).toBe(74);
    expect(cardHeightPx(cfg({ thickness: 18, handle_size: 70 }))).toBe(104);
    expect(cardHeightPx(cfg({ ...vertical, thickness: 32, handle_size: 40 }))).toBe(202);
  });

  it("sets the gap variables across and along the bar", () => {
    const sticks = buildVars(cfg({ thickness: 18, handle_size: 70 }));
    expect(sticks["--slabton-gap-cross"]).toBe("4px");
    expect(sticks["--slabton-gap-along"]).toBe("4px");
  });

  it("sets no gap for a handle inside the bar", () => {
    const v = buildVars(cfg({ thickness: 48, handle_size: 40 }));
    expect(v["--slabton-gap-cross"]).toBe("0px");
    expect(v["--slabton-gap-along"]).toBe("0px");
  });

  it("leaves the overhang and cross-extra variables to the geometry (ticks hang on them)", () => {
    const v = buildVars(cfg({ thickness: 18, handle_size: 70 }));
    expect(v["--slabton-overhang"]).toBe("26px");
    expect(v["--slabton-cross-extra"]).toBe("26px");
  });
});

describe("gridColumns (vertical card width for the handle)", () => {
  const vertical = (extra = {}) => cfg({ orientation: "vertical", ...extra });

  it("keeps 3 columns for the default and for handles that fit", () => {
    expect(gridColumns(vertical())).toBe(3);
    expect(gridColumns(vertical({ thickness: 18, handle_size: 82 }))).toBe(3);
    expect(gridColumns(vertical({ thickness: 18, handle_size: 84 }))).toBe(3);
  });

  it("adds columns when the handle plus card padding and gap is wider than 3 columns", () => {
    expect(gridColumns(vertical({ thickness: 18, handle_size: 97 }))).toBe(4);
    expect(gridColumns(vertical({ thickness: 18, handle_size: 120 }))).toBe(4);
    expect(gridColumns(vertical({ thickness: 18, handle_size: 200 }))).toBe(6);
  });

  it("never exceeds the 12 columns of a section", () => {
    expect(gridColumns({ thickness: 18, handle_size: 900 })).toBe(12);
  });
});

describe("cardHeightPx with scale labels outside", () => {
  const outside = (extra = {}, scale = {}) => cfg({
    entity: "sensor.x", mode: "value", min: 0, max: 100,
    scale: { ticks: 4, labels: true, labels_placement: "outside", ...scale }, ...extra,
  });

  it("adds the label font size plus the gap (horizontal)", () => {
    expect(cardHeightPx(outside({ thickness: 48, handle_size: 40 }))).toBe(87);
    expect(cardHeightPx(outside({ thickness: 14, handle_size: 20 }))).toBe(67);
    expect(cardHeightPx(outside({ thickness: 18, handle_size: 70 }))).toBe(117);
  });

  it("follows text.scale.font_size", () => {
    expect(cardHeightPx(outside({ text: { scale: { font_size: 14 } } }))).toBe(91);
  });

  it("adds nothing for labels inside or without labels, and the room of the end labels to a vertical bar", () => {
    const inside = cfg({ entity: "sensor.x", mode: "value", min: 0, max: 100, scale: { labels: true } });
    expect(cardHeightPx(inside)).toBe(74);
    expect(cardHeightPx(cfg({ entity: "sensor.x", mode: "value", scale: { ticks: 4 } }))).toBe(74);
    const vertical = outside({ orientation: "vertical" });
    expect(labelRoomAlong(vertical)).toBeGreaterThan(0);
    expect(cardHeightPx(vertical)).toBe(186 + 2 * labelRoomAlong(vertical));
  });
});

describe("cardHeightPx with a styles: override of the scale sizes", () => {
  const scaleOut = (extra = {}, scale = {}) => cfg({
    entity: "sensor.x", mode: "value", min: 0, max: 100, thickness: 48, handle_size: 40,
    scale: { ticks: 4, labels: true, labels_placement: "outside", ...scale }, ...extra,
  });
  const ticksOut = (extra = {}, scale = {}) => scaleOut(extra, { ticks_placement: "outside", labels_placement: "inside", ...scale });

  it("counts a px label size from styles: like text.scale.font_size", () => {
    expect(cardHeightPx(scaleOut({ styles: { "scale-label-size": "14px" } }))).toBe(91);
    expect(cardHeightPx(scaleOut({ styles: { "scale-label-size": "14PX" } }))).toBe(91);
    expect(cardHeightPx(scaleOut({ styles: { "scale-label-size": "0" } }))).toBe(26 + 48 + 3);
    expect(cardHeightPx(scaleOut({ styles: { "--slabton-scale-label-size": "14px" } }))).toBe(91);
    expect(cardHeightPx(scaleOut({ styles: { "scale-label-size": "14px" } }))).toBe(cardHeightPx(scaleOut({ text: { scale: { font_size: 14 } } })));
  });

  it("ranks text.scale.font_size above styles:", () => {
    expect(cardHeightPx(scaleOut({ styles: { "scale-label-size": "20px" }, text: { scale: { font_size: 14 } } }))).toBe(91);
  });

  it("falls back to the default for units the card cannot resolve", () => {
    for (const value of ["1.2em", "1rem", "50%", "var(--my-size)", "calc(10px + 2px)", "large", "px", "14", "14 px", "-5px", "1e2", "+5px"]) {
      expect(cardHeightPx(scaleOut({ styles: { "scale-label-size": value } })), value).toBe(87);
    }
    expect(cardHeightPx(scaleOut({ styles: { "scale-label-size": 14 } })), "number 14").toBe(87);
  });

  it("counts a px tick length from styles: and lets it win over scale.size", () => {
    expect(cardHeightPx(ticksOut({ styles: { "scale-size": "12px" } }))).toBe(86);
    expect(cardHeightPx(ticksOut({ styles: { "scale-size": "12px" } }, { size: 6 }))).toBe(86);
    expect(cardHeightPx(ticksOut({}, { size: 6 }))).toBe(80);
  });

  it("falls back to scale.size or the default for a tick length in another unit", () => {
    expect(cardHeightPx(ticksOut({ styles: { "scale-size": "1em" } }))).toBe(82);
    expect(cardHeightPx(ticksOut({ styles: { "scale-size": "var(--x)" } }, { size: 6 }))).toBe(80);
  });

  it("counts both overrides when ticks and labels stand outside", () => {
    const both = scaleOut({ styles: { "scale-label-size": "14px", "scale-size": "12px" } }, { ticks_placement: "outside" });
    expect(cardHeightPx(both)).toBe(26 + 48 + 12 + 14 + 3);
  });

  it("ignores the overrides for labels and ticks inside, and counts only the label room for a vertical bar", () => {
    const styles = { "scale-label-size": "14px", "scale-size": "12px" };
    expect(cardHeightPx(cfg({ entity: "sensor.x", mode: "value", scale: { ticks: 4, labels: true }, styles }))).toBe(74);
    const vertical = scaleOut({ orientation: "vertical", styles }, { ticks_placement: "outside" });
    expect(cardHeightPx(vertical)).toBe(186 + 2 * labelRoomAlong(vertical));
  });
});

describe("scale labels outside (css)", () => {
  const css = buildCss();

  it("keeps the gap to the bar at the handle's excess plus the label gap", () => {
    expect(css).toContain("calc(var(--slabton-cross-extra, 0px) + 3px)");
  });

  it("takes the border as the margin of the label container in every mode (labels run over the whole bar)", () => {
    expect(css).toContain(".o-h .scale-labels { margin-inline: var(--slabton-border-width); }");
    expect(css).toContain(".o-v .scale-labels { margin-block: var(--slabton-border-width); }");
    expect(css).not.toContain("scale-full");
  });

  it("frees the stage padding on the label side", () => {
    expect(css).toContain(".o-h .stage.lbl-start, .o-h .stage.tk-start, .o-h .stage.tg-start { padding-top: 0; }");
    expect(css).toContain(".o-h .stage.lbl-end, .o-h .stage.tk-end, .o-h .stage.tg-end { padding-bottom: 0; }");
    expect(css).toContain(".o-v .stage.lbl-start, .o-v .stage.tk-start, .o-v .stage.tg-start { padding-left: 0; }");
    expect(css).toContain(".o-v .stage.lbl-end, .o-v .stage.tk-end, .o-v .stage.tg-end { padding-right: 0; }");
  });
});

describe("cardHeightPx with scale ticks outside", () => {
  const ticksOut = (extra = {}, scale = {}) => cfg({
    entity: "sensor.x", mode: "value", min: 0, max: 100,
    scale: { ticks: 4, ticks_placement: "outside", ...scale }, ...extra,
  });

  it("adds the tick length (default 8, or scale.size) horizontally", () => {
    expect(cardHeightPx(ticksOut({ thickness: 48, handle_size: 40 }))).toBe(82);
    expect(cardHeightPx(ticksOut({ thickness: 14, handle_size: 20 }))).toBe(62);
    expect(cardHeightPx(ticksOut({ thickness: 48, handle_size: 40 }, { size: 6 }))).toBe(80);
  });

  it("adds ticks and labels when both stand outside", () => {
    expect(cardHeightPx(ticksOut({ thickness: 48, handle_size: 40 }, { labels: true, labels_placement: "outside" }))).toBe(95);
    expect(cardHeightPx(ticksOut({ thickness: 14, handle_size: 20 }, { labels: true, labels_placement: "outside" }))).toBe(75);
  });

  it("adds only the ticks for ticks outside with labels inside", () => {
    expect(cardHeightPx(ticksOut({ thickness: 48, handle_size: 40 }, { labels: true }))).toBe(82);
  });

  it("adds no tick length for none, only the labels outside", () => {
    const none = (scale) => cfg({
      entity: "sensor.x", mode: "value", min: 0, max: 100,
      scale: { ticks: 4, labels: true, ticks_placement: "none", ...scale },
    });
    expect(cardHeightPx(none({}))).toBe(74);
    expect(cardHeightPx(none({ labels_placement: "outside" }))).toBe(87);
  });

  it("adds nothing for ticks inside or in a vertical bar", () => {
    expect(cardHeightPx(cfg({ entity: "sensor.x", mode: "value", scale: { ticks: 4 } }))).toBe(74);
    expect(cardHeightPx(ticksOut({ orientation: "vertical" }))).toBe(186);
  });
});

describe("scale ticks outside (css)", () => {
  const css = buildCss();

  it("lays the stage out as a grid for ticks outside too", () => {
    expect(css).toContain(".stage.tk-out");
  });

  it("frees the stage padding on the tick side", () => {
    expect(css).toContain(".o-h .stage.lbl-start, .o-h .stage.tk-start, .o-h .stage.tg-start { padding-top: 0; }");
    expect(css).toContain(".o-h .stage.lbl-end, .o-h .stage.tk-end, .o-h .stage.tg-end { padding-bottom: 0; }");
    expect(css).toContain(".o-v .stage.lbl-start, .o-v .stage.tk-start, .o-v .stage.tg-start { padding-left: 0; }");
    expect(css).toContain(".o-v .stage.lbl-end, .o-v .stage.tk-end, .o-v .stage.tg-end { padding-right: 0; }");
  });

  it("takes the border as the margin of the tick container and the tick length as its size", () => {
    expect(css).toContain(".o-h .scale-ticks { margin-inline: var(--slabton-border-width);");
    expect(css).toContain(".o-v .scale-ticks { margin-block: var(--slabton-border-width);");
    expect(css).not.toContain("scale-full");
    expect(css).toContain("height: var(--slabton-scale-size, 8px)");
    expect(css).toContain("width: var(--slabton-scale-size, 8px)");
  });

  it("keeps the gap from the bar to the ticks at the handle's excess", () => {
    expect(css).toContain(".o-h .scale-ticks.tk-start { margin-bottom: var(--slabton-cross-extra, 0px); }");
    expect(css).toContain(".o-h .scale-ticks.tk-end { margin-top: var(--slabton-cross-extra, 0px); }");
  });

  it("puts labels inside next to the edge when the ticks are outside", () => {
    expect(css).toContain(".o-h .scale.tk-out.sc-start .tick-label { top: 3px; }");
    expect(css).toContain(".o-h .scale.tk-out.sc-end .tick-label { bottom: 3px; }");
  });
});

describe("vertical info above scale outside the bar (css)", () => {
  const css = buildCss();

  it("keeps the info in its own row and puts ticks, labels and bar into the row below", () => {
    expect(css).toContain(".o-v .stage.has-info.lbl-out, .o-v .stage.has-info.tk-out { grid-template-rows: auto var(--slabton-length); gap: 0; row-gap: 6px; align-items: stretch; }");
    // `.o-v .stage.has-info` centres the items; the tick and label containers need the full row height, because
    // their percentage `top` resolves against it (centred, the ticks collapse into one).
    expect(css).toContain("> .info { grid-row: 1; grid-column: 1 / span 3; justify-self: center; }");
    expect(css).toContain("> :not(.info) { grid-row: 2; }");
  });
});

describe("handleOverhang", () => {
  it("is the excess of the handle over the bar: a handle inside the bar needs no room along it", () => {
    expect(handleOverhang(cfg({ thickness: 48, handle_size: 40 }))).toBe(0);
    expect(handleOverhang(cfg({ thickness: 18, handle_size: 70 }))).toBe(26);
  });

  it("ignores the removed handle_overhang option", () => {
    expect(handleOverhang(cfg({ thickness: 48, handle_size: 40, handle_overhang: true }))).toBe(0);
    expect(handleOverhang(cfg({ thickness: 18, handle_size: 70, handle_overhang: true }))).toBe(26);
    const oval = cfg({ thickness: 48, handle_size: 40, handle_shape: "oval", handle_overhang: true });
    expect(handleOverhang(oval)).toBe(0);
    expect(handleDimensions(oval).along).toBe(64);
  });
});

describe("fill edge and bar length (handle inside the bar)", () => {
  const css = buildCss();

  it("keeps the handle inside the bar: pad is the gap between handle and bar edge, never minus half the handle", () => {
    expect(buildVars(cfg({ thickness: 48, handle_size: 40 }))["--slabton-pad"]).toBe("4px");
    expect(buildVars(cfg({ thickness: 48, handle_size: 40, handle_overhang: true }))["--slabton-pad"]).toBe("4px");
  });

  it("sets no growth variable any more", () => {
    const v = buildVars(cfg({ thickness: 48, handle_size: 40, handle_overhang: true }));
    expect(v).not.toHaveProperty("--slabton-grow");
    expect(css).not.toContain("--slabton-grow");
    expect(css).not.toMatch(/--slabton-bar-a(?![\w-])/);
    expect(css).not.toMatch(/--slabton-bar-b(?![\w-])/);
    expect(css).not.toMatch(/--slabton-bar-s(?![\w-])/);
    expect(css).not.toMatch(/--slabton-bar-t(?![\w-])/);
  });

  it("puts the fill edge at p of the whole bar: empty at the minimum, full at the maximum", () => {
    expect(css).toContain("--slabton-ext: calc(var(--slabton-p, 0) * 100%);");
    expect(css).toContain("--slabton-ext0: calc(var(--slabton-o, 0) * 100%);");
  });

  it("draws the bar exactly as long as its length", () => {
    expect(css).toContain(".o-h .bar { width: var(--slabton-length); height: var(--slabton-thickness); }");
    expect(css).toContain(".o-v .bar { height: var(--slabton-length); width: var(--slabton-thickness); }");
  });

  it("keeps the bar text and the info on the whole bar, the rail, the switches and the stickshift on the handle-centre track, the scale on the whole bar", () => {
    expect(css).toContain(".o-h .bar-text { inset: 0; padding: 0 calc(var(--slabton-hl) + 12px); }");
    expect(css).toContain(".o-v .bar-text { inset: 0; padding: calc(var(--slabton-hl) + 12px) 0;");
    expect(css).toContain(".o-h .info { top: 0; bottom: 0; left: 0;");
    expect(css).toContain(".o-h .info.info-right { left: auto; right: 0; }");
    expect(css).toContain(".o-h .rail { left: var(--slabton-pad); top: 0; height: 100%; width: calc(100% - 2 * var(--slabton-pad) - var(--slabton-hl)); }");
    expect(css).toContain(".o-v .rail { top: var(--slabton-pad); left: 0; width: 100%; height: calc(100% - 2 * var(--slabton-pad) - var(--slabton-hl)); }");
    expect(css).toContain(".o-h .switches, .o-h .sx { left: calc(var(--slabton-pad) + var(--slabton-hl) / 2); top: 0; height: 100%; width: calc(100% - 2 * var(--slabton-pad) - var(--slabton-hl)); }");
    expect(css).toContain(".o-h .scale, .o-h .tgt { left: 0; top: 0; height: 100%; width: 100%; }");
    expect(css).toContain(".o-v .scale, .o-v .tgt { top: 0; left: 0; width: 100%; height: 100%; }");
  });
});

describe("target mark centered (css)", () => {
  const css = buildCss();
  const ruleOf = (selector) => new RegExp(`${selector.replace(/[.\\[\]():]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(css)?.[1];

  it("spans the bar across it: the mark runs from edge to edge, the ring stands in the middle", () => {
    expect(ruleOf(".o-h .tgt-mark.a-mid")).toContain("top: 0");
    expect(ruleOf(".o-h .tgt-mark.a-mid")).toContain("height: 100%");
    expect(ruleOf(".o-v .tgt-mark.a-mid")).toContain("left: 0");
    expect(ruleOf(".o-v .tgt-mark.a-mid")).toContain("width: 100%");
    expect(ruleOf(".o-h .tgt-mark.a-mid::after")).toContain("top: 50%");
    expect(ruleOf(".o-v .tgt-mark.a-mid::after")).toContain("left: 50%");
  });

  it("draws the crosshair of the edge mark: the line across the bar reaches both edges, the line along it stays the mark length, both through the ring", () => {
    expect(ruleOf(".o-h .tgt-mark.a-mid::before")).toContain("top: 0; height: 100%");
    expect(ruleOf(".o-v .tgt-mark.a-mid::before")).toContain("left: 0; width: 100%");
    // The two crossing lines of the edge mark stay (2px each) and nothing cuts the ring open.
    expect(ruleOf(".tgt-mark::before")).toContain("center / 2px 100% no-repeat");
    expect(ruleOf(".tgt-mark::before")).toContain("center / 100% 2px no-repeat");
    expect(css).not.toMatch(/\n\s*\.tgt-mark\.a-mid::before \{/);
    expect(css).not.toContain("radial-gradient(circle at 50% 50%");
  });

  it("leaves the edge marks (a-lo, a-hi) as they were", () => {
    expect(ruleOf(".o-h .tgt-mark.a-lo")).toBe(" top: 0; ");
    expect(ruleOf(".o-h .tgt-mark.a-hi")).toBe(" bottom: 0; ");
  });
});

describe("switch size", () => {
  // jsdom does not compute min() / calc(): check the rule text and the variables it reads.
  const css = buildCss();

  it("is 28px but never larger than the inside of the bar", () => {
    expect(css).toContain(
      "--slabton-sw-d: var(--slabton-switch-size, max(10px, min(28px, calc(var(--slabton-thickness) - 2 * var(--slabton-border-width)))));",
    );
    expect(css).toContain("width: var(--slabton-sw-d); height: var(--slabton-sw-d);");
  });

  it("scales the icon with the switch, up to 16px", () => {
    expect(css).toContain("--mdc-icon-size: min(16px, calc(var(--slabton-sw-d) * 0.6))");
  });

  it("gets the thickness and the border width as variables to read", () => {
    const v = buildVars(cfg({ thickness: 14, border_width: 2 }));
    expect(v["--slabton-thickness"]).toBe("14px");
    expect(v["--slabton-border-width"]).toBe("2px");
  });
});

describe("handleDimensions", () => {
  it("round and square are as long as wide, oval is longer", () => {
    expect(handleDimensions(cfg({ handle_size: 40 }))).toEqual({ cross: 40, along: 40 });
    expect(handleDimensions(cfg({ handle_size: 40, handle_shape: "square" }))).toEqual({ cross: 40, along: 40 });
    expect(handleDimensions(cfg({ handle_size: 40, handle_shape: "oval" }))).toEqual({ cross: 40, along: 64 });
  });
});

describe("buildVars", () => {
  it("derives geometry from the config", () => {
    const v = buildVars(cfg({ thickness: 48, handle_size: 40 }));
    expect(v["--slabton-length"]).toBe("100%");
    expect(v["--slabton-thickness"]).toBe("48px");
    expect(v["--slabton-pad"]).toBe("4px");
    expect(v["--slabton-bar-radius"]).toBe("24px");
    expect(v["--slabton-handle-radius"]).toBe("999px");
  });

  it("reserves room across and along the bar for a handle larger than the bar", () => {
    const v = buildVars(cfg({ thickness: 18, handle_size: 70 }));
    expect(v["--slabton-cross-extra"]).toBe("26px");
    expect(v["--slabton-overhang"]).toBe("26px");
  });

  it("reserves the same for every handle shape", () => {
    for (const handle_shape of ["round", "square", "oval"]) {
      const v = buildVars(cfg({ thickness: 18, handle_size: 70, handle_shape }));
      expect(v["--slabton-cross-extra"]).toBe("26px");
      expect(v["--slabton-overhang"]).toBe("26px");
    }
  });

  it("reserves nothing when the handle is not larger than the bar", () => {
    for (const handle_size of [40, 48]) {
      const v = buildVars(cfg({ thickness: 48, handle_size }));
      expect(v["--slabton-cross-extra"]).toBe("0px");
      expect(v["--slabton-overhang"]).toBe("0px");
    }
  });

  it("reserves nothing for a border around a handle that still fits in the bar", () => {
    const v = buildVars(cfg({ thickness: 48, handle_size: 40, border_width: 6 }));
    expect(v["--slabton-pad"]).toBe("-2px");
    expect(v["--slabton-cross-extra"]).toBe("0px");
    expect(v["--slabton-overhang"]).toBe("0px");
  });

  it("reserves the excess only, whatever the removed handle_overhang says", () => {
    expect(buildVars(cfg({ thickness: 48, handle_size: 40, handle_overhang: true }))["--slabton-overhang"]).toBe("0px");
    const big = buildVars(cfg({ thickness: 20, handle_size: 100, handle_overhang: true }));
    expect(big["--slabton-overhang"]).toBe("40px");
    expect(big["--slabton-cross-extra"]).toBe("40px");
  });

  it("reserves nothing for an oval handle inside the bar (its length stays in the bar)", () => {
    const v = buildVars(cfg({ thickness: 48, handle_size: 40, handle_shape: "oval" }));
    expect(v["--slabton-overhang"]).toBe("0px");
    expect(v["--slabton-cross-extra"]).toBe("0px");
  });

  it("subtracts the border from the padding", () => {
    expect(buildVars(cfg({ border_width: 2 }))["--slabton-pad"]).toBe("2px");
  });

  it("uses a fixed default length when vertical", () => {
    expect(buildVars(cfg({ orientation: "vertical" }))["--slabton-length"]).toBe("160px");
    expect(buildVars(cfg({ length: 300 }))["--slabton-length"]).toBe("300px");
  });

  it("uses square corners for the square shape", () => {
    const v = buildVars(cfg({ handle_shape: "square" }));
    expect(v["--slabton-handle-radius"]).toBe("8px");
    expect(v["--slabton-bar-radius"]).toBe("12px");
  });

  it("only sets colors that were configured and lets styles win", () => {
    const v = buildVars(cfg({ bar_color: "navy", styles: { "bar-color": "teal", "card-padding": "0px" } }));
    expect(v["--slabton-fill-color"]).toBeUndefined();
    expect(v["--slabton-bar-color"]).toBe("teal");
    expect(v["--slabton-card-padding"]).toBe("0px");
  });
});

const TEXT_VAR_NAMES = [
  "--slabton-header-size", "--slabton-header-color", "--slabton-header-weight", "--slabton-header-icon-color",
  "--slabton-bar-text-size", "--slabton-bar-text-color",
  "--slabton-info-size", "--slabton-info-color",
  "--slabton-button-size", "--slabton-button-color",
  "--slabton-scale-label-size", "--slabton-scale-label-color",
  "--slabton-handle-label-size", "--slabton-handle-label-color",
];

describe("double: text_gap per side", () => {
  /** The gap goes in as `value_text.gap` (the 1.5.0 `text_gap` key is gone); the card keeps it as `text_gap` inside. */
  const gapOf = ({ text_gap, ...rest } = {}) => (text_gap == null ? rest : { ...rest, value_text: { gap: text_gap } });
  const dbl = ({ block, start, end } = {}) => cfg({
    mode: "value",
    double: { start: { entity: "sensor.a", ...gapOf(start) }, end: { entity: "sensor.b", ...gapOf(end) }, ...gapOf(block) },
  });
  const BLOCK_GAP = "var(--slabton-double-text-gap, var(--slabton-handle-text-gap, 3px))";
  const sideGap = (key) => `var(--slabton-double-${key}-text-gap, ${BLOCK_GAP})`;

  it("sets a variable only for a side with its own gap, next to the one of the block", () => {
    const v = buildVars(dbl({ block: { value_text: { gap: 8 } }, start: { value_text: { gap: 20 } } }));
    expect(v["--slabton-double-text-gap"]).toBe("8px");
    expect(v["--slabton-double-start-text-gap"]).toBe("20px");
    expect(v["--slabton-double-end-text-gap"]).toBeUndefined();
  });

  it("sets no side variable when no side has its own gap, and none without double", () => {
    const v = buildVars(dbl({ block: { text_gap: 8 } }));
    expect(v["--slabton-double-start-text-gap"]).toBeUndefined();
    expect(v["--slabton-double-end-text-gap"]).toBeUndefined();
    expect(buildVars(cfg())["--slabton-double-start-text-gap"]).toBeUndefined();
  });

  it("copes with a double block that has no sides (a partial config)", () => {
    const partial = { ...cfg(), handle_text_position: "outside", double: { text_gap: 5 } };
    expect(() => buildVars(partial)).not.toThrow();
    expect(() => cardHeightPx(partial)).not.toThrow();
  });

  it("gives each side its own margin to the bar, falling back to the gap of the block", () => {
    const css = buildCss();
    for (const [key, side] of [["start", "d-s"], ["end", "d-e"]]) {
      const own = `calc(var(--slabton-border-width) + var(--slabton-cross-extra, 0px) + ${sideGap(key)})`;
      expect(css).toContain(`.o-h .ht-start .d-out.${side} { margin-bottom: ${own}; }`);
      expect(css).toContain(`.o-h .ht-end .d-out.${side} { margin-top: ${own}; }`);
      expect(css).toContain(`.o-v .ht-end .d-out.${side} { margin-left: ${own}; }`);
      expect(css).toContain(`.o-v .ht-start .d-out.${side} { margin-right: ${own}; }`);
    }
  });

  it("keeps the room of a double card at the larger side gap, in both orientations and on both sides", () => {
    const larger = `max(${sideGap("start")}, ${sideGap("end")})`;
    const rules = buildCss().match(new RegExp(`\\.root\\.dbl\\.o-[hv] \\.stage\\.ht-(?:start|end) \\{[^}]*\\+ ${escapeRe(larger)}\\); \\}`, "g"));
    expect(rules).toHaveLength(4);
  });

  it("leaves the room of a card without double on the block gap", () => {
    const css = buildCss();
    expect(css).toContain(`.o-h .stage.ht-start { padding-top: calc(var(--slabton-cross-extra, 0px) + var(--slabton-gap-cross, 0px) + max(var(--slabton-handle-label-size, var(--slabton-bar-text-size, 13px)), var(--slabton-double-start-size, var(--slabton-handle-label-size, var(--slabton-bar-text-size, 13px))), var(--slabton-double-end-size, var(--slabton-handle-label-size, var(--slabton-bar-text-size, 13px)))) + ${BLOCK_GAP}); }`);
  });

  it("makes the card as high as the larger side gap needs", () => {
    const base = cardHeightPx(dbl({ block: { text_gap: 3 } }));
    expect(cardHeightPx(dbl({ block: { text_gap: 10 } }))).toBe(base + 7);
    expect(cardHeightPx(dbl({ block: { text_gap: 3 }, end: { text_gap: 20 } }))).toBe(base + 17);
    expect(cardHeightPx(dbl({ block: { text_gap: 3 }, start: { text_gap: 20 }, end: { text_gap: 4 } }))).toBe(base + 17);
    expect(cardHeightPx(dbl({ block: { text_gap: 10 }, start: { text_gap: 2 }, end: { text_gap: 1 } }))).toBe(base - 1);
  });

  it("does not change the height of a card whose sides have no gap of their own", () => {
    expect(cardHeightPx(dbl({ block: { text_gap: 10 }, start: { text_gap: 10 } }))).toBe(cardHeightPx(dbl({ block: { text_gap: 10 } })));
  });
});

describe("header css", () => {
  it("lets a long header title shrink when the header is aligned with the icon on the right", () => {
    const css = buildCss();
    expect(css).toContain(".header.icon-right.align-center .title, .header.icon-right.align-end .title { flex: 0 1 auto; min-width: 0; }");
    expect(css).toContain(".header.align-center { justify-content: center; }");
    expect(css).toContain(".header.icon-right.align-end { justify-content: flex-start; }");
  });

  it("reads weight, opacity and icon size from variables with the old values as defaults", () => {
    const css = buildCss();
    expect(css).toContain("font-weight: var(--slabton-header-weight, 500)");
    expect(css).toContain("opacity: var(--slabton-header-opacity, 1)");
    expect(css).toContain("--mdc-icon-size: var(--slabton-header-icon-size, 20px)");
  });

  it("adds only the extra header gap on top of the root gap, default 8px adds nothing", () => {
    const css = buildCss();
    expect(css).toContain("margin-bottom: calc(var(--slabton-header-gap, 8px) - 8px)");
    expect(css).toMatch(/\.root \{[^}]*gap: 8px/);
  });

  it("takes the header gap from styles: like any other variable", () => {
    expect(buildVars(cfg({ styles: { "header-gap": "18px" } }))["--slabton-header-gap"]).toBe("18px");
    expect(buildVars(cfg({}))["--slabton-header-gap"]).toBeUndefined();
  });

  it("takes opacity and icon size from styles: like any other variable", () => {
    const v = buildVars(cfg({ styles: { "header-opacity": "0.7", "header-icon-size": "28px" } }));
    expect(v["--slabton-header-opacity"]).toBe("0.7");
    expect(v["--slabton-header-icon-size"]).toBe("28px");
  });
});

describe("buildVars text block", () => {
  it("sets none of the text variables without text:", () => {
    const v = buildVars(cfg());
    for (const name of TEXT_VAR_NAMES) expect(v[name], name).toBeUndefined();
  });

  it("maps every configured option to its variable, sizes in px", () => {
    const v = buildVars(cfg({
      text: {
        header: { font_size: 16, color: "#ff9800", font_weight: "700", icon_color: "#2196f3" },
        value: { font_size: 12, color: "var(--secondary-text-color)" },
        info: { font_size: 11, color: "grey" },
        scale: { font_size: 9, color: "#888" },
      },
    }));
    expect(v).toMatchObject({
      "--slabton-scale-label-size": "9px",
      "--slabton-scale-label-color": "#888",
      "--slabton-header-size": "16px",
      "--slabton-header-color": "#ff9800",
      "--slabton-header-weight": "700",
      "--slabton-header-icon-color": "#2196f3",
      "--slabton-bar-text-size": "12px",
      "--slabton-bar-text-color": "var(--secondary-text-color)",
      "--slabton-button-size": "12px",
      "--slabton-button-color": "var(--secondary-text-color)",
      "--slabton-handle-label-color": "var(--secondary-text-color)",
      "--slabton-info-size": "11px",
      "--slabton-info-color": "grey",
    });
  });

  it("only sets what was configured", () => {
    const v = buildVars(cfg({ text: { info: { font_size: 11 } } }));
    expect(v["--slabton-info-size"]).toBe("11px");
    for (const name of TEXT_VAR_NAMES.filter((n) => n !== "--slabton-info-size")) expect(v[name], name).toBeUndefined();
  });

  it("sets the text of the value (bar text, handle text, outside text) by text.value alone", () => {
    const v = buildVars(cfg({ text: { value: { font_size: 12 } } }));
    expect(v["--slabton-bar-text-size"]).toBe("12px");
    expect(v["--slabton-button-size"]).toBe("12px");
    expect(v["--slabton-handle-label-size"]).toBe("12px");
  });

  it("lets text.value win over a styles: override of the handle label size", () => {
    const v = buildVars(cfg({ styles: { "handle-label-size": "30px" }, text: { value: { font_size: 12 } } }));
    expect(v["--slabton-handle-label-size"]).toBe("12px");
  });

  it("ranks text: above styles: above the default", () => {
    const styles = { "header-size": "20px", "info-color": "teal" };
    const both = buildVars(cfg({ styles, text: { header: { font_size: 16 } } }));
    expect(both["--slabton-header-size"]).toBe("16px");
    expect(both["--slabton-info-color"]).toBe("teal");
    expect(buildVars(cfg({ styles }))["--slabton-header-size"]).toBe("20px");
  });

  it("copes with a config without text", () => {
    const { text, ...rest } = cfg();
    expect(text).toBeDefined();
    expect(() => buildVars(rest)).not.toThrow();
  });
});

describe("buildVars scale", () => {
  it("sets no scale variable without scale: or without size and color", () => {
    for (const config of [cfg(), cfg({ scale: true }), cfg({ scale: { ticks: 4, position: "start" } })]) {
      const v = buildVars(config);
      expect(v["--slabton-scale-size"]).toBeUndefined();
      expect(v["--slabton-scale-color"]).toBeUndefined();
    }
  });

  it("maps size to px and passes the color through", () => {
    const v = buildVars(cfg({ scale: { size: 6, color: "var(--divider-color)" } }));
    expect(v["--slabton-scale-size"]).toBe("6px");
    expect(v["--slabton-scale-color"]).toBe("var(--divider-color)");
  });

  it("only sets what was configured", () => {
    const v = buildVars(cfg({ scale: { color: "red" } }));
    expect(v["--slabton-scale-color"]).toBe("red");
    expect(v["--slabton-scale-size"]).toBeUndefined();
  });

  it("lets styles: override the scale variables", () => {
    const v = buildVars(cfg({ scale: { size: 6 }, styles: { "scale-size": "12px", "scale-color": "teal" } }));
    expect(v["--slabton-scale-size"]).toBe("12px");
    expect(v["--slabton-scale-color"]).toBe("teal");
  });

  it("copes with a config without scale", () => {
    const { scale, ...rest } = cfg({ scale: true });
    expect(scale).not.toBeNull();
    expect(() => buildVars(rest)).not.toThrow();
  });

  it("removes the scale variables again when the option is dropped", () => {
    const host = document.createElement("div");
    const keys = applyVars(host, cfg({ scale: { size: 6, color: "red" } }));
    expect(host.style.getPropertyValue("--slabton-scale-size")).toBe("6px");
    applyVars(host, cfg(), keys);
    expect(host.style.getPropertyValue("--slabton-scale-size")).toBe("");
    expect(host.style.getPropertyValue("--slabton-scale-color")).toBe("");
  });
});

describe("dial variables from styles:", () => {
  it("sets and overrides the dial colors through styles:", () => {
    const v = buildVars(cfg({
      styles: { "dial-color": "teal", "hands-color": "var(--primary-text-color)", "second-hand-color": "#f44336" },
    }));
    expect(v["--slabton-dial-color"]).toBe("teal");
    expect(v["--slabton-hands-color"]).toBe("var(--primary-text-color)");
    expect(v["--slabton-second-hand-color"]).toBe("#f44336");
  });

  it("sets none of them by default", () => {
    const v = buildVars(cfg());
    for (const name of ["--slabton-dial-color", "--slabton-hands-color", "--slabton-second-hand-color"]) {
      expect(v[name], name).toBeUndefined();
    }
  });

  it("drops unsafe values (S5)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const v = buildVars(cfg({
      styles: { "dial-color": "red;}", "hands-color": "url(http://x/y.png)", "second-hand-color": "javascript:alert(1)" },
    }));
    for (const name of ["--slabton-dial-color", "--slabton-hands-color", "--slabton-second-hand-color"]) {
      expect(v[name], name).toBeUndefined();
    }
    expect(warn).toHaveBeenCalledTimes(3);
    warn.mockRestore();
  });

  it("lets the text: scale colors win over styles:", () => {
    const v = buildVars(cfg({
      styles: { "scale-label-color": "teal", "scale-label-size": "20px" },
      text: { scale: { color: "red" } },
    }));
    expect(v["--slabton-scale-label-color"]).toBe("red");
    expect(v["--slabton-scale-label-size"]).toBe("20px");
  });
});

describe("applyVars", () => {
  it("sets text variables and removes them again when the option is dropped", () => {
    const host = document.createElement("div");
    const keys = applyVars(host, cfg({ text: { header: { font_size: 16, icon_color: "red" } } }));
    expect(host.style.getPropertyValue("--slabton-header-size")).toBe("16px");
    expect(host.style.getPropertyValue("--slabton-header-icon-color")).toBe("red");
    applyVars(host, cfg(), keys);
    expect(host.style.getPropertyValue("--slabton-header-size")).toBe("");
    expect(host.style.getPropertyValue("--slabton-header-icon-color")).toBe("");
  });

  it("sets variables and removes stale ones", () => {
    const host = document.createElement("div");
    const keys = applyVars(host, cfg({ bar_color: "navy" }));
    expect(host.style.getPropertyValue("--slabton-bar-color")).toBe("navy");
    applyVars(host, cfg(), keys);
    expect(host.style.getPropertyValue("--slabton-bar-color")).toBe("");
    expect(host.style.getPropertyValue("--slabton-thickness")).toBe("48px");
  });
});

describe("handleExtra", () => {
  it("is half the excess of the handle over the bar, never negative", () => {
    expect(handleExtra(cfg({ thickness: 18, handle_size: 70 }))).toBe(26);
    expect(handleExtra(cfg({ thickness: 48, handle_size: 48 }))).toBe(0);
    expect(handleExtra(cfg({ thickness: 48, handle_size: 40 }))).toBe(0);
  });
});

describe("buildCss", () => {
  it("pads the stage across and along the bar for both orientations", () => {
    const css = buildCss();
    expect(css).toContain(".o-h .stage { padding: calc(var(--slabton-cross-extra, 0px) + var(--slabton-gap-cross, 0px)) max(calc(var(--slabton-overhang, 0px) + var(--slabton-gap-along, 0px)), var(--slabton-label-room, 0px), calc((100% - var(--slabton-length-pct, 100) * 1%) / 2)); }");
    expect(css).toContain(".o-v .stage { padding: max(calc(var(--slabton-overhang, 0px) + var(--slabton-gap-along, 0px)), var(--slabton-label-room, 0px)) calc(var(--slabton-cross-extra, 0px) + var(--slabton-gap-cross, 0px)); }");
  });

  it("clips the stage along the main axis only, so the shifted carrier box cannot widen the page", () => {
    const css = buildCss();
    expect(css).toMatch(/\.o-h \.stage \{ overflow-x: clip; overflow-clip-margin: 18px; \}/);
    expect(css).toMatch(/\.o-v \.stage \{ overflow-y: clip; overflow-clip-margin: 18px; \}/);
    expect(css).not.toMatch(/\.o-[hv] \.bar \{[^}]*overflow-[xy]: clip/);
  });

  it("contains theme fallbacks and motion handling", () => {
    const css = buildCss();
    expect(css).toContain("var(--slabton-bar-color, color-mix(in srgb, var(--slabton-text-color, var(--primary-text-color, #212121)) 12%, var(--card-background-color, #fff)))");
    expect(css).toContain("prefers-reduced-motion");
    expect(css).toContain(".o-v .carrier");
  });

  it("draws the track as a tonal surface (text color over the card color) behind @supports, with the theme background as fallback", () => {
    const css = buildCss();
    const tone = "color-mix(in srgb, var(--slabton-text-color, var(--primary-text-color, #212121)) 12%, var(--card-background-color, #fff))";
    const plain = "var(--secondary-background-color, #e0e0e0)";
    expect(css).toContain(`.bar {\n      position: relative; box-sizing: border-box; flex: none;\n      background: var(--slabton-bar-color, ${plain});`);
    expect(css).toContain(`.bar-state .bar { background: var(--slabton-active-color, var(--slabton-bar-color, ${plain})); }`);
    expect(css).toMatch(/@supports \(background: color-mix\(in srgb, red, blue\)\) \{\s*\.bar \{ background: var\(--slabton-bar-color, color-mix\(/);
    expect(css).toContain(`.bar-state .bar { background: var(--slabton-active-color, var(--slabton-bar-color, ${tone})); }`);
  });

  it("fills with the full state color and keeps the opacity adjustable through --slabton-fill-opacity", () => {
    const css = buildCss();
    expect(css).toMatch(/\.fill \{[^}]*opacity: var\(--slabton-fill-opacity, 1\);/);
    expect(css).not.toMatch(/\.fill \{[^}]*opacity: 0\.85/);
  });

  it("gives the switches state layers like the handle", () => {
    const css = buildCss();
    expect(css).toMatch(/\.sx-pt::before, \.handle::before, \.sw::before \{[^}]*background: currentColor/);
    expect(css).toContain(".sw:hover::before");
    expect(css).toMatch(/\.sw:focus-visible::before, \.sw:active::before \{ opacity: 0\.1; \}/);
  });

  it("styles bar text and info without letting them capture the pointer", () => {
    const css = buildCss();
    expect(css).toMatch(/\.bar-text, \.info \{[^}]*pointer-events: none/);
    expect(css).toContain(".o-v .stage.has-info");
    expect(css).toContain(".o-h .info.info-right");
  });

  it("keeps the shared layout of bar text and info after splitting the size and color rules", () => {
    const css = buildCss();
    expect(css).toMatch(/\.bar-text, \.info \{[^}]*overflow: hidden[^}]*text-overflow: ellipsis/);
    expect(css).toMatch(/\.bar-text, \.info \{[^}]*font-weight: 500/);
    expect(css).toContain(".o-v .bar-text { inset: 0; padding: calc(var(--slabton-hl) + 12px) 0; writing-mode: vertical-rl; }");
    expect(css).toContain(".o-v .info { position: static; max-width: 100%; }");
  });

  it("keeps today's sizes as defaults of the text variables", () => {
    const css = buildCss();
    expect(css).toMatch(/\.header \{[^}]*font-size: var\(--slabton-header-size, 14px\)/);
    expect(css).toMatch(/\.bar-text \{[^}]*font-size: var\(--slabton-bar-text-size, 13px\)/);
    expect(css).toMatch(/\.info \{[^}]*font-size: var\(--slabton-info-size, 13px\)/);
    expect(css).toMatch(/\.handle \{[^}]*font-size: min\(var\(--slabton-handle-text-size, min\(var\(--slabton-button-size, 14px\), /);
  });

  it("shrinks the handle text and its padding with the handle width so thin bars do not cut the value", () => {
    const css = buildCss();
    // 45 % of the width: the default handle (40 px) keeps the 14 px text, a 20 px handle gets 9 px.
    expect(css).toMatch(/\.handle \{[^}]*font-size: min\(var\(--slabton-handle-text-size, min\(var\(--slabton-button-size, 14px\), calc\(var\(--slabton-hw\) \* 0\.45\)\)\),/);
    expect(css).toMatch(/\.h-text \{[^}]*padding: 0 min\(4px, calc\(var\(--slabton-hw\) \/ 10\)\)/);
    // The on-screen width is the length horizontally and the cross size vertically.
    expect(css).toContain(".o-h .handle { --slabton-hw: var(--slabton-hl); }");
    expect(css).toContain(".o-v .handle { --slabton-hw: var(--slabton-hc); }");
  });

  it("shrinks a long handle text further, by its character count, down to the smallest font size", () => {
    const css = buildCss();
    // (width - 8 px) / (characters * 0.7 em), never below 8 px; the other two limits stay in force.
    expect(css).toMatch(/\.handle \{[^}]*max\(8px, calc\(\(var\(--slabton-hw\) - 8px\) \/ \(var\(--slabton-chars, 1\) \* 0\.7\)\)\)\);/);
  });

  it("lets the threshold text color sit behind the explicit text variables", () => {
    const css = buildCss();
    expect(css).toMatch(/\.h-out \{[^}]*color: var\(--slabton-handle-label-color, var\(--slabton-threshold-text, var\(--slabton-text-color/);
    expect(css).toMatch(/\.bar-text \{[^}]*color: var\(--slabton-bar-text-color, var\(--slabton-threshold-text, var\(--slabton-text-color/);
    expect(css).not.toMatch(/\.info \{[^}]*--slabton-threshold-text/);
  });

  it("falls back to the common text color for every area", () => {
    const css = buildCss();
    const fallback = "var(--slabton-text-color, var(--primary-text-color, #212121))";
    expect(css).toMatch(new RegExp(`\\.bar-text \\{[^}]*color: var\\(--slabton-bar-text-color, var\\(--slabton-threshold-text, ${escapeRe(fallback)}\\)\\)`));
    expect(css).toMatch(new RegExp(`\\.info \\{[^}]*color: var\\(--slabton-info-color, ${escapeRe(fallback)}\\)`));
  });

  it("fills the handle with the state color, the theme's text color on primary as fallback; button_color wins", () => {
    const css = buildCss();
    expect(css).toMatch(/\.handle \{\s*--slabton-handle-surface: var\(--slabton-handle-color, var\(--slabton-handle-fill, var\(--primary-color, #03a9f4\)\)\);[^}]*color: var\(--slabton-button-color, var\(--slabton-handle-ink, var\(--text-primary-color, #fff\)\)\);/);
    expect(css).not.toMatch(/\.handle \{[^}]*color: var\(--slabton-button-color, var\(--slabton-text-color/);
  });

  it("shapes the switches like the handle: oval along the bar, square with rounded corners, round by default", () => {
    const css = buildCss();
    expect(css).toContain(".shape-square .sw { border-radius: calc(var(--slabton-sw-d) * 0.2); }");
    expect(css).toContain(".o-h.shape-oval .sw { width: min(calc(var(--slabton-sw-d) * 1.6), max(var(--slabton-sw-d), var(--slabton-hl))); }");
    expect(css).toContain(".o-v.shape-oval .sw { height: min(calc(var(--slabton-sw-d) * 1.6), max(var(--slabton-sw-d), var(--slabton-hl))); }");
    expect(css).toMatch(/\.sw \{[^}]*border-radius: 999px/);
  });

  it("colors bar_text and info with the on-color of the fill where they sit on it, the theme's text color otherwise", () => {
    const css = buildCss();
    expect(css).toContain("--slabton-fill-surface: var(--slabton-active-color, var(--slabton-fill-color, var(--primary-color, #03a9f4)));");
    expect(css).toMatch(/--slabton-over-bar: clamp\(0, calc\(\(var\(--slabton-p, 0\) - var\(--slabton-bt-at, 0\.5\)\) \* 1000\), 1\);/);
    expect(css).toMatch(/\.bar-state \{ --slabton-over-bar: 1; --slabton-over-far: 1; \}/);
    expect(css).toMatch(/\.root\.sx-on \{ --slabton-over-bar: 0; --slabton-over-far: 0; \}/);
    expect(css).toMatch(/@supports \(color: oklch\(from red l c h\)\) \{\s*\.bar-text \{ color: var\(--slabton-bar-text-color, var\(--slabton-threshold-text, var\(--slabton-text-color, color-mix\(in srgb, oklch\(from var\(--slabton-fill-surface\) /);
    expect(css).toMatch(/\.o-h \.info:not\(\.info-right\) \{ --slabton-over-info: 1; \}/);
    // The plain theme text color stays the base rule (browsers without relative colors) and explicit colors win.
    expect(css).toMatch(/\.bar-text \{[^}]*color: var\(--slabton-bar-text-color, var\(--slabton-threshold-text, var\(--slabton-text-color, var\(--primary-text-color, #212121\)\)\)\);/);
    expect(css).toMatch(/\.info \{[^}]*color: var\(--slabton-info-color, var\(--slabton-text-color, var\(--primary-text-color, #212121\)\)\);/);
  });

  it("lets text_color reach the handle only together with handle_color", () => {
    expect(buildVars(cfg({ handle_color: "white", text_color: "black" }))["--slabton-handle-ink"]).toBe("black");
    expect(buildVars(cfg({ text_color: "black" }))["--slabton-handle-ink"]).toBeUndefined();
    expect(buildVars(cfg({ handle_color: "white" }))["--slabton-handle-ink"]).toBeUndefined();
  });

  it("draws the scale behind the handle without capturing the pointer", () => {
    const css = buildCss();
    expect(css).toMatch(/\.rail, \.switches, \.scale, \.sx, \.tgt \{[^}]*pointer-events: none/);
    expect(css).toMatch(/\.o-h \.switches, \.o-h \.sx \{[^}]*left: calc\(var\(--slabton-pad\) \+ var\(--slabton-hl\) \/ 2\)/);
    expect(css).toMatch(/\.o-v \.switches, \.o-v \.sx \{[^}]*top: calc\(var\(--slabton-pad\) \+ var\(--slabton-hl\) \/ 2\)/);
  });

  it("runs the scale over the whole bar in every mode, the switches and the stickshift stay on the handle-centre track", () => {
    const css = buildCss();
    expect(css).not.toContain("scale-full");
    expect(css).toMatch(/\.o-h \.scale, \.o-h \.tgt \{[^}]*left: 0;[^}]*width: 100%/);
    expect(css).toMatch(/\.o-v \.scale, \.o-v \.tgt \{[^}]*top: 0;[^}]*height: 100%/);
    expect(css).toMatch(/\.o-h \.switches, \.o-h \.sx \{[^}]*width: calc\(100% - 2 \* var\(--slabton-pad\) - var\(--slabton-hl\)\)/);
  });

  it("centres every label on its tick, the first and the last one too (no edge alignment)", () => {
    const css = buildCss();
    expect(css).not.toContain("data-edge");
    expect(css).toContain(".o-h .tick-label { left: calc(var(--slabton-tick-e, 0) * 100%); transform: translateX(-50%); }");
    expect(css).toContain(".o-v .tick-label { top: calc(var(--slabton-tick-e, 0) * 100%); transform: translateY(-50%); }");
  });

  it("ends the fill at p of the whole bar, not at the handle-centre track (empty at the minimum, full at the maximum)", () => {
    const css = buildCss();
    expect(css).toContain("--slabton-ext: calc(var(--slabton-p, 0) * 100%);");
    expect(css).not.toContain("--slabton-ext: calc(var(--slabton-pad)");
  });

  it("places the ticks per orientation and position from the tick fraction", () => {
    const css = buildCss();
    expect(css).toMatch(/\.o-h \.tick \{[^}]*left: calc\(var\(--slabton-tick-e, 0\) \* 100%\)/);
    expect(css).toMatch(/\.o-v \.tick \{[^}]*top: calc\(var\(--slabton-tick-e, 0\) \* 100%\)/);
    for (const rule of [
      ".o-h .sc-start .tick { top: 0; }", ".o-h .sc-end .tick { bottom: 0; }",
      ".o-v .sc-start .tick { left: 0; }", ".o-v .sc-end .tick { right: 0; }",
    ]) expect(css).toContain(rule);
    expect(css).toMatch(/\.o-h \.sc-center \.tick \{[^}]*top: 50%/);
    expect(css).toMatch(/\.o-v \.sc-center \.tick \{[^}]*left: 50%/);
  });

  it("sizes and colors the ticks from variables with theme fallbacks", () => {
    const css = buildCss();
    expect(css).toContain("var(--slabton-scale-size, 8px)");
    expect(css).toMatch(/\.tick \{[^}]*background: var\(--slabton-scale-color, color-mix\(in srgb, var\(--slabton-text-color, var\(--primary-text-color, #212121\)\) 45%, transparent\)\)/);
  });

  it("places the tick labels on the tick track, on the side of the bar's middle", () => {
    const css = buildCss();
    expect(css).toMatch(/\.tick-label \{[^}]*position: absolute[^}]*pointer-events: none/);
    expect(css).toMatch(/\.o-h \.tick-label \{[^}]*left: calc\(var\(--slabton-tick-e, 0\) \* 100%\)[^}]*translateX\(-50%\)/);
    expect(css).toMatch(/\.o-v \.tick-label \{[^}]*top: calc\(var\(--slabton-tick-e, 0\) \* 100%\)[^}]*translateY\(-50%\)/);
    const clear = "calc(var(--slabton-scale-size, 8px) + 3px)";
    expect(css).toContain(`.o-h .sc-start .tick-label { top: ${clear}; }`);
    expect(css).toContain(`.o-h .sc-end .tick-label { bottom: ${clear}; }`);
    expect(css).toContain(`.o-v .sc-start .tick-label { left: ${clear}; }`);
    expect(css).toContain(`.o-v .sc-end .tick-label { right: ${clear}; }`);
    expect(css).toMatch(/\.o-h \.sc-center \.tick-label \{[^}]*top: 2px/);
    expect(css).toMatch(/\.o-v \.sc-center \.tick-label \{[^}]*left: 3px/);
  });

  it("sizes and colors the tick labels from variables with theme fallbacks", () => {
    const css = buildCss();
    expect(css).toMatch(/\.tick-label \{[^}]*font-size: var\(--slabton-scale-label-size, 10px\)/);
    expect(css).toMatch(new RegExp(
      `\\.tick-label \\{[^}]*color: var\\(--slabton-scale-label-color, ${escapeRe("var(--slabton-text-color, var(--primary-text-color, #212121))")}\\)`,
    ));
  });

  it("sizes the dial to the handle's cross size", () => {
    expect(buildCss()).toMatch(/\.dial \{[^}]*width: var\(--slabton-hc\)[^}]*height: var\(--slabton-hc\)/);
  });

  it("colors the dial and the hands from variables with theme fallbacks", () => {
    const css = buildCss();
    expect(css).toMatch(/\.dial-tick \{[^}]*stroke: var\(--slabton-dial-color, currentColor\)/);
    expect(css).toMatch(/\.dial-num \{[^}]*fill: var\(--slabton-dial-color, currentColor\)/);
    expect(css).toMatch(/\.hand line \{[^}]*stroke: var\(--slabton-hands-color, currentColor\)/);
    expect(css).toMatch(/\.dial-hub \{[^}]*fill: var\(--slabton-hands-color, currentColor\)/);
    expect(css).toMatch(/\.hand-second line \{[^}]*stroke: var\(--slabton-second-hand-color, var\(--error-color, #db4437\)\)/);
  });

  it("turns the hands through the transform attribute without a transition or layout animation", () => {
    const css = buildCss();
    const dial = css.slice(css.indexOf(".dial {"), css.indexOf(".dial-hub"));
    expect(dial).not.toMatch(/transition|animation|transform/);
  });

  it("dims an unavailable bar but keeps the handle tappable for more-info", () => {
    const css = buildCss();
    expect(css).toMatch(/\.unavailable \.bar \{[^}]*opacity: 0\.5/);
    expect(css).not.toMatch(/\.unavailable[^{]*\.handle \{[^}]*pointer-events: none/);
    expect(css).toMatch(/\.blocked:not\(\.allow-actions\) \.handle \{[^}]*cursor: pointer[^}]*touch-action: auto/);
    expect(css).not.toMatch(/\.unavailable:not\(\.allow-actions\)/);
  });

  it("colors the unavailable icon with a variable and a warning fallback", () => {
    expect(buildCss()).toMatch(/\.unavailable \.h-icon \{[^}]*color: var\(--slabton-unavailable-color, var\(--warning-color, #ffa600\)\)/);
  });

  it("colors the header title and icon independently", () => {
    const css = buildCss();
    expect(css).toMatch(/\.title \{[^}]*color: var\(--slabton-header-color, inherit\)/);
    expect(css).toMatch(/\.header ha-icon \{[^}]*color: var\(--slabton-header-icon-color, inherit\)/);
    // The title color must not sit on .header, or the icon would inherit it.
    expect(css).not.toMatch(/\.header \{[^}]*--slabton-header-color/);
  });
});

describe("segmented bar", () => {
  const EFFECTIVE_GAP = "min(var(--slabton-seg-gap, 3px), calc(50% / (var(--slabton-seg-n, 10) - 1)))";
  const segCfg = (segments, extra = {}) => cfg({ entity: "sensor.x", mode: "value", bar: { segments }, ...extra });

  it("sets count and gap as variables, and the colors only when configured", () => {
    expect(buildVars(segCfg(true))).toMatchObject({ "--slabton-seg-n": "10", "--slabton-seg-gap": "3px" });
    expect(buildVars(segCfg(true))).not.toHaveProperty("--slabton-seg-on-color");
    expect(buildVars(segCfg(true))).not.toHaveProperty("--slabton-seg-off-color");
    const colored = buildVars(segCfg({ count: 7, gap: 0, on_color: "#2196f3", off_color: "grey" }));
    expect(colored).toMatchObject({
      "--slabton-seg-n": "7", "--slabton-seg-gap": "0px", "--slabton-seg-on-color": "#2196f3", "--slabton-seg-off-color": "grey",
    });
  });

  it("sets no segment variable without segments", () => {
    const vars = buildVars(cfg({ entity: "sensor.x", mode: "value" }));
    expect(Object.keys(vars).filter((key) => key.startsWith("--slabton-seg-"))).toEqual([]);
  });

  it("applies and removes the variables like the others", () => {
    const host = document.createElement("div");
    const keys = applyVars(host, segCfg(5));
    expect(host.style.getPropertyValue("--slabton-seg-n")).toBe("5");
    applyVars(host, cfg({ entity: "sensor.x", mode: "value" }), keys);
    expect(host.style.getPropertyValue("--slabton-seg-n")).toBe("");
  });

  it("cuts the segments with a repeating mask and colors them with a hard-stop gradient", () => {
    const css = buildCss();
    expect(css).toMatch(/\.segs \{[^}]*mask-image: repeating-linear-gradient\(var\(--slabton-seg-dir, to right\), #000 0/);
    expect(css).toMatch(/\.segs \{[^}]*-webkit-mask-image:/);
    expect(css).toMatch(/\.segs \{[^}]*background: linear-gradient\(var\(--slabton-seg-dir, to right\), var\(--slabton-seg-on-color/);
    // The last segment ends at the end of the bar: n segments plus n - 1 gaps fill the 100 %.
    expect(css).toContain(`calc((100% - (var(--slabton-seg-n, 10) - 1) * ${EFFECTIVE_GAP}) / var(--slabton-seg-n, 10))`);
    expect(css).toContain("var(--slabton-seg-k, 0)");
  });

  it("colors only the segments between the origin and the value with bar.origin", () => {
    const css = buildCss();
    expect(css).toContain("var(--slabton-seg-from, 0)");
    expect(css).toMatch(/\.root\.org \.segs \{ background: linear-gradient\(var\(--slabton-seg-dir, to right\), var\(--slabton-seg-off-color/);
  });

  it("fills from the origin edge to the value edge in all four directions, the default clips stay", () => {
    const css = buildCss();
    expect(css).toContain(".o-h:not(.rev) .fill { clip-path: inset(0 calc(100% - var(--slabton-ext)) 0 0); }");
    const lo = "var(--slabton-lo)";
    const hi = "calc(100% - var(--slabton-hi))";
    expect(css).toContain(`.root.org.o-h:not(.rev) .fill { clip-path: inset(0 ${hi} 0 ${lo}); }`);
    expect(css).toContain(`.root.org.o-h.rev .fill { clip-path: inset(0 ${lo} 0 ${hi}); }`);
    expect(css).toContain(`.root.org.o-v:not(.rev) .fill { clip-path: inset(${hi} 0 ${lo} 0); }`);
    expect(css).toContain(`.root.org.o-v.rev .fill { clip-path: inset(${lo} 0 ${hi} 0); }`);
    expect(css).toContain("--slabton-lo: min(var(--slabton-ext), var(--slabton-ext0));");
    expect(css).toContain("--slabton-hi: max(var(--slabton-ext), var(--slabton-ext0));");
  });

  it("puts bar text on the fill only when its centre lies between the origin and the value", () => {
    const css = buildCss();
    const between = "clamp(0, calc(min(var(--slabton-bt-at, 0.5) - min(var(--slabton-p, 0), var(--slabton-o, 0)), max(var(--slabton-p, 0), var(--slabton-o, 0)) - var(--slabton-bt-at, 0.5)) * 1000), 1)";
    expect(css).toContain(`.root.org {`);
    expect(css).toMatch(new RegExp("\\.root\\.org \\{[^}]*--slabton-over-bar: " + between.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    // A bar_state_color bar is filled everywhere; with segments the progress rule has to know the origin as well.
    expect(css).toContain(".root.org.bar-state:not(.seg-on) { --slabton-over-bar: 1; }");
    expect(css).toContain(`.root.org.seg-on.bar-state { --slabton-over-bar: ${between}; }`);
  });

  it("puts the timer info at the bar start on the track with an origin, unless bar_state_color colors the whole bar", () => {
    const css = buildCss();
    expect(css).toContain(".root.org.o-h .info { --slabton-over-info: 0; }");
    expect(css).toContain(".root.org.bar-state.o-h .info { --slabton-over-info: 1; }");
  });

  it("limits the gap to half the bar, so the segments never get a negative width", () => {
    // n - 1 gaps take at most 50 % of the bar: the segments keep at least the other half, however large count and gap are.
    const css = buildCss();
    expect(EFFECTIVE_GAP).toContain("calc(50% / (var(--slabton-seg-n, 10) - 1))");
    expect(css).not.toMatch(/\* var\(--slabton-seg-gap, 3px\)\) \/ var/);
    expect(css).toContain(`calc(var(--slabton-seg-k, 0) * calc(calc((100% - (var(--slabton-seg-n, 10) - 1) * ${EFFECTIVE_GAP}) / var(--slabton-seg-n, 10)) + ${EFFECTIVE_GAP}) - ${EFFECTIVE_GAP} / 2)`);
  });

  it("picks the bar text contrast against the segment on-color", () => {
    expect(buildCss()).toMatch(/\.root\.seg-on \{ --slabton-fill-surface: var\(--slabton-seg-on-color, var\(--slabton-active-color/);
  });

  it("keeps the bar text on the progress rule with bar_state_color, since the off segments stay grey", () => {
    const css = buildCss();
    expect(css).toMatch(/\.root\.seg-on\.bar-state \{ --slabton-over-bar: clamp\(0, calc\(\(var\(--slabton-p, 0\) - var\(--slabton-bt-at, 0\.5\)\) \* 1000\), 1\); --slabton-over-far: 0; \}/);
    // Later and more specific than the plain bar-state rule, so it wins.
    expect(css.indexOf(".root.seg-on.bar-state")).toBeGreaterThan(css.indexOf(".bar-state { --slabton-over-bar: 1;"));
  });

  it("takes the fill color and the track color without on and off colors", () => {
    const css = buildCss();
    expect(css).toContain("var(--slabton-seg-on-color, var(--slabton-active-color, var(--slabton-fill-color, var(--primary-color, #03a9f4))))");
    expect(css).toContain("var(--slabton-seg-off-color, var(--slabton-bar-color, var(--secondary-background-color, #e0e0e0)))");
    // With color-mix the off color is the tonal track like the bar itself.
    expect(css).toMatch(/@supports \(background: color-mix\(in srgb, red, blue\)\) \{\s*\.segs \{ background: [^}]*color-mix\(in srgb, var\(--slabton-text-color/);
  });

  it("grows from the start of the bar: left, right with rtl, bottom, top with rtl", () => {
    const css = buildCss();
    expect(css).toContain(".o-h:not(.rev) .segs { --slabton-seg-dir: to right; }");
    expect(css).toContain(".o-h.rev .segs { --slabton-seg-dir: to left; }");
    expect(css).toContain(".o-v:not(.rev) .segs { --slabton-seg-dir: to top; }");
    expect(css).toContain(".o-v.rev .segs { --slabton-seg-dir: to bottom; }");
  });

  it("drops the track and the fill behind the segments, only with seg-on", () => {
    const css = buildCss();
    expect(css).toContain(".root.seg-on .fill-clip { display: none; }");
    expect(css).toContain(".root.seg-on .bar { background: none; }");
  });

  it("follows the bar corners and does not take pointer events", () => {
    expect(buildCss()).toMatch(/\.segs \{[^}]*pointer-events: none;[^}]*border-radius: calc\(var\(--slabton-bar-radius\) - var\(--slabton-border-width\)\)/);
  });

  it("does not change the card height", () => {
    expect(cardHeightPx(segCfg(10))).toBe(cardHeightPx(cfg({ entity: "sensor.x", mode: "value" })));
  });
});

function escapeRe(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

describe("handle_shape none (display only)", () => {
  const cfg = (extra = {}) => normalizeConfig({ entity: "sensor.x", mode: "value", handle_shape: "none", ...extra });

  it("sizes the invisible handle like a round one", () => {
    expect(handleDimensions(cfg({ handle_size: 30 }))).toEqual({ cross: 30, along: 30 });
  });

  it("draws no surface and takes no pointer", () => {
    const css = buildCss();
    const rule = css.match(/\.shape-none \.handle\s*\{[^}]*\}/)?.[0] ?? "";
    expect(rule).toContain("pointer-events: none");
    expect(rule).toContain("background: transparent");
    expect(rule).toContain("box-shadow: none");
  });

  it("keeps the round bar radius", () => {
    expect(buildVars(cfg({ thickness: 20 }))["--slabton-bar-radius"]).toBe("10px");
  });
});

describe("target marker styles", () => {
  const cfg = (target) => normalizeConfig({ entity: "sensor.x", mode: "value", target });

  it("positions the marker on the track like the switches and ticks", () => {
    const css = buildCss();
    expect(css).toMatch(/\.o-h \.tgt[\s,]/);
    expect(css).toContain("--slabton-tgt-e");
    expect(css).toContain(".tgt-mark");
  });

  it("draws the target as a crosshair: two crossing lines and a thin ring, no frame, no fill", () => {
    const css = buildCss();
    const lines = css.match(/\.tgt-mark::before \{[^}]*\}/)?.[0] ?? "";
    expect(lines.match(/linear-gradient/g)).toHaveLength(2);
    expect(lines).toContain("center / 2px 100%");
    expect(lines).toContain("center / 100% 2px");
    const ring = css.match(/\n\s*\.tgt-mark::after \{[^}]*\}/)?.[0] ?? "";
    expect(ring).toContain("border: 2px solid currentColor");
    expect(ring).not.toMatch(/background|box-shadow|radial-gradient/);
    expect(css.match(/\.tgt-mark[^{]*\{[^}]*box-shadow/)).toBeNull();
  });

  it("takes color and size from the ticks unless the target sets its own", () => {
    const css = buildCss();
    expect(css).toMatch(/\.tgt-mark \{[^}]*color: var\(--slabton-target-color, var\(--slabton-scale-color, color-mix\(/);
    expect(css).toContain("var(--slabton-target-size, calc(var(--slabton-scale-size, 8px) * 1.5))");
  });

  it("sets size and color only when configured", () => {
    expect(buildVars(cfg({ entity: "input_number.goal" }))["--slabton-target-size"]).toBeUndefined();
    expect(buildVars(cfg({ entity: "input_number.goal" }))["--slabton-target-color"]).toBeUndefined();
    const vars = buildVars(cfg({ entity: "input_number.goal", size: 20, color: "tomato" }));
    expect(vars["--slabton-target-size"]).toBe("20px");
    expect(vars["--slabton-target-color"]).toBe("tomato");
  });

  it("keeps the marker out of the way of the pointer and of the handle", () => {
    const css = buildCss();
    expect(css).toMatch(/\.rail,[^{]*\.tgt[^{]*\{\s*position: absolute; pointer-events: none/);
  });
});

describe("target marker at the edge (css)", () => {
  const cfg = (target, extra = {}) => normalizeConfig({ entity: "sensor.x", mode: "value", target, ...extra });
  const goal = { entity: "input_number.goal" };

  it("hangs the mark from the low or the high edge of its track", () => {
    const css = buildCss();
    expect(css).toContain(".o-h .tgt-mark.a-lo { top: 0; }");
    expect(css).toContain(".o-h .tgt-mark.a-hi { bottom: 0; }");
    expect(css).toContain(".o-v .tgt-mark.a-lo { left: 0; }");
    expect(css).toContain(".o-v .tgt-mark.a-hi { right: 0; }");
  });

  it("gives the track beside the bar the margin of the border and the mark length as its size", () => {
    const css = buildCss();
    expect(css).toMatch(/\.o-h \.tgt-out \{ margin-inline: var\(--slabton-border-width\); height: calc\(var\(--slabton-target-size, calc\(var\(--slabton-scale-size, 8px\) \* 1\.5\)\) \+ 4px\)/);
    expect(css).toContain(".stage.lbl-out, .stage.tk-out, .stage.tg-out { display: grid; justify-content: center; }");
  });

  it("adds the mark length (ring plus an arm at each end) to a horizontal card only when the mark stands outside", () => {
    const inside = cardHeightPx(cfg(goal));
    expect(cardHeightPx(cfg({ ...goal, placement: "outside" }))).toBe(inside + 16);
    expect(cardHeightPx(cfg({ ...goal, placement: "outside", size: 20 }))).toBe(inside + 24);
    // Without an own size the ring is 1.5 x the tick: scale.size 12 gives a ring of 18 and a mark of 22.
    const scaled = cfg({ ...goal, placement: "outside" }, { scale: { size: 12 } });
    expect(cardHeightPx(scaled)).toBe(cardHeightPx(cfg(goal, { scale: { size: 12 } })) + 22);
  });

  it("leaves a vertical card as high as before", () => {
    const vertical = { orientation: "vertical", length: 200 };
    expect(cardHeightPx(cfg({ ...goal, placement: "outside" }, vertical))).toBe(cardHeightPx(cfg(goal, vertical)));
  });
});

describe("room of the scale end labels", () => {
  const scaled = (extra = {}, scale = {}) => normalizeConfig({
    entity: "sensor.x", mode: "value", min: 0, max: 100, scale: { ticks: 4, labels: true, ...scale }, ...extra,
  });

  it("is zero without labels", () => {
    expect(labelRoomAlong(normalizeConfig({ entity: "sensor.x", mode: "value", scale: { ticks: 4 } }))).toBe(0);
    expect(buildVars(normalizeConfig({ entity: "sensor.x", mode: "value" }))["--slabton-label-room"]).toBe("0px");
  });

  it("is half the estimated width of the widest end label (the text with its unit, 5 characters at 10 px: 15 px)", () => {
    expect(labelRoomAlong(scaled())).toBe(15);
    expect(buildVars(scaled())["--slabton-label-room"]).toBe("15px");
  });

  it("grows with the label font size", () => {
    expect(labelRoomAlong(scaled({ text: { scale: { font_size: 20 } } }))).toBe(2 * labelRoomAlong(scaled()));
  });

  it("is half the font height in a vertical bar, whatever the text (10 px: 5 px)", () => {
    expect(labelRoomAlong(scaled({ orientation: "vertical" }))).toBe(5);
    expect(labelRoomAlong(scaled({ orientation: "vertical", text: { scale: { font_size: 20 } } }))).toBe(10);
  });

  it("counts for labels inside as well as outside", () => {
    expect(labelRoomAlong(scaled({}, { labels_placement: "outside" }))).toBe(labelRoomAlong(scaled()));
  });
});

describe("length in percent", () => {
  it("sets the bar length of a horizontal bar to the percent of the free width", () => {
    const config = normalizeConfig({ entity: "sensor.x", mode: "value", length: "80%" });
    expect(config.length).toBe(0);
    expect(config.length_percent).toBe(80);
    expect(buildVars(config)["--slabton-length"]).toBe("100%");
    expect(buildVars(config)["--slabton-length-pct"]).toBe("80");
  });

  it("keeps a number as px and no percent set", () => {
    const config = normalizeConfig({ entity: "sensor.x", mode: "value", length: 200 });
    expect(config.length).toBe(200);
    expect(config.length_percent).toBe(0);
    expect(buildVars(config)["--slabton-length"]).toBe("200px");
    expect(buildVars(config)["--slabton-length-pct"]).toBe("100");
  });

  it("clamps the percent to 1..100 and warns", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(normalizeConfig({ entity: "sensor.x", length: "250%" }).length_percent).toBe(100);
    expect(normalizeConfig({ entity: "sensor.x", length: "0%" }).length_percent).toBe(1);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it("does not warn for a percent inside the range", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(normalizeConfig({ entity: "sensor.x", length: " 50.5 % " }).length_percent).toBe(50.5);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("ignores a negative or malformed percent and warns", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const bad of ["-5%", "abc%"]) {
      const config = normalizeConfig({ entity: "sensor.x", length: bad });
      expect(config.length).toBe(0);
      expect(config.length_percent).toBe(0);
    }
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it("ignores a percent in a vertical bar and warns", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const config = normalizeConfig({ entity: "sensor.x", mode: "value", orientation: "vertical", length: "80%" });
    expect(config.length).toBe(0);
    expect(config.length_percent).toBe(0);
    expect(buildVars(config)["--slabton-length"]).toBe("160px");
    expect(buildVars(config)["--slabton-length-pct"]).toBe("100");
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("touch target of the handle text outside the bar (.h-hit)", () => {
  const css = buildCss();
  const rule = (selector) => {
    const start = css.indexOf(`${selector} {`);
    expect(start, `rule ${selector}`).toBeGreaterThanOrEqual(0);
    return css.slice(start, css.indexOf("}", start));
  };

  it("is at least 44 x 44 px, the size comes from the constant", () => {
    expect(TEXT_HIT_MIN_PX).toBe(44);
    const hit = rule(".h-hit");
    expect(hit).toContain(`min-width: ${TEXT_HIT_MIN_PX}px`);
    expect(hit).toContain(`min-height: ${TEXT_HIT_MIN_PX}px`);
  });

  it("takes the pointer events the text itself gives up, and shows nothing", () => {
    expect(rule(".h-out")).toContain("pointer-events: none");
    const hit = rule(".h-hit");
    expect(hit).toContain("pointer-events: auto");
    expect(hit).toContain("color: transparent");
    expect(hit).toContain("cursor: pointer");
    expect(hit).toContain("user-select: none");
    expect(css).toMatch(/\.h-hit \*[^{]*\{[^}]*color: transparent/);
  });

  it("leaves touch scrolling alone (no touch-action on the target)", () => {
    expect(rule(".h-hit")).not.toContain("touch-action");
  });

  it("goes away with the hidden attribute and has a focus ring like the handle", () => {
    expect(css).toMatch(/\.h-hit\[hidden\] \{[^}]*display: none/);
    expect(rule(".h-hit:focus-visible")).toContain("outline: 2px solid var(--primary-color");
  });

  it("is placed after the base rule of the text, so the same specificity wins by order", () => {
    expect(css.indexOf(".h-hit {")).toBeGreaterThan(css.indexOf(".h-out {"));
  });

  it("is only as wide as its text at outside-fixed, horizontal: not the whole bar", () => {
    const fixed = rule(".o-h .h-out.h-fixed.h-hit");
    expect(fixed).toContain("width: fit-content");
    expect(fixed).toContain("left: auto");
    expect(fixed).toContain("right: auto");
    expect(rule(".o-h .h-fixed.h-hit.h-a-start")).toContain("left:");
    expect(rule(".o-h .h-fixed.h-hit.h-a-center")).toContain("translateX(-50%)");
    expect(rule(".o-h .h-fixed.h-hit.h-a-end")).toContain("right:");
  });

  it("does not change the rules of the text and the stage padding", () => {
    expect(rule(".o-h .h-out.h-fixed")).toContain("left: 0; right: 0");
    expect(css).toContain(".o-h .stage.ht-start { padding-top:");
  });
});

describe("rounded fill css", () => {
  const css = buildCss();

  it("rounds the value end of the fill with the radius inside the border, in all four directions, not with an origin", () => {
    for (const direction of [".o-h:not(.rev)", ".o-h.rev", ".o-v:not(.rev)", ".o-v.rev"]) {
      expect(css).toContain(`.root.fill-round:not(.org)${direction} .fill { clip-path: inset(`);
    }
    expect(css).toMatch(/\.root\.fill-round:not\(\.org\)\.o-h:not\(\.rev\) \.fill \{[^}]*round calc\(var\(--slabton-bar-radius\) - var\(--slabton-border-width\)\)/);
  });
});

describe("double bar css", () => {
  const css = buildCss();

  it("spans each fill by its lo/hi and rounds only its outer end with fill-round, the zero end stays straight", () => {
    expect(css).toContain(".d-fill");
    expect(css).toContain("--slabton-d-lo");
    expect(css).toContain("--slabton-d-hi");
    expect(css).not.toMatch(/\.d-fill \{[^}]*clip-path/);
    expect(css).toMatch(/\.root\.fill-round\.o-h \.d-fill\[data-at="lo"\] \{ border-radius: [^;]* 0 0 [^;]*; \}/);
    expect(css).toMatch(/\.root\.fill-round\.o-h \.d-fill\[data-at="hi"\] \{ border-radius: 0 /);
    expect(css).toMatch(/\.root\.fill-round\.o-v \.d-fill\[data-at="lo"\]/);
  });

  it("tints each half of the track with the color of its side for bar_track_from_fill", () => {
    expect(css).toMatch(/\.root\.dbl\.track-fill\.o-h \.bar \{ background: linear-gradient\(to right,/);
    expect(css).toMatch(/\.root\.dbl\.track-fill\.o-v \.bar \{ background: linear-gradient\(to bottom,/);
    expect(css).toContain("--slabton-d-cl");
    expect(css).toContain("--slabton-d-ch");
  });

  it("places the zero mark and the middle bar text at the zero point", () => {
    expect(css).toContain(".d-zero");
    expect(css).toContain("--slabton-d-zp");
    expect(css).toContain(".root.dbl.o-h .bar-text");
  });

  it("sizes the texts like the bar text (no scale by bar length) and places them by data-ax / data-cx", () => {
    expect(css).not.toMatch(/--slabton-d-f\b/);
    expect(css).toContain('.o-h .d-text[data-ax="center"] { justify-content: center; }');
    expect(css).toContain('.o-v .d-text[data-ax="end"] { align-items: flex-end; }');
    expect(css).toContain('.o-h .d-in[data-cx="start"]');
    expect(css).toContain('.o-v .d-in[data-cx="end"]');
  });

  it("gives each side its own size, color, weight and opacity, falling back to the text beside / in the bar", () => {
    const rule = (place, side) => css.match(new RegExp(String.raw`\.d-text\.${place}\.${side} \{([^}]*)\}`))?.[1] ?? "";
    for (const [key, side] of [["start", "d-s"], ["end", "d-e"]]) {
      const out = rule("d-out", side);
      expect(out).toContain(`font-size: var(--slabton-double-${key}-size, var(--slabton-handle-label-size`);
      expect(out).toContain(`color: var(--slabton-double-${key}-color, var(--slabton-handle-label-color`);
      expect(out).toContain(`opacity: var(--slabton-double-${key}-opacity, var(--slabton-handle-label-opacity, 1))`);
      const inside = rule("d-in", side);
      expect(inside).toContain(`color: var(--slabton-double-${key}-color, var(--slabton-bar-text-color`);
      expect(inside).toContain(`font-weight: var(--slabton-double-${key}-weight, 600)`);
      expect(inside).toContain(`opacity: var(--slabton-double-${key}-opacity, 1)`);
    }
  });

  it("keeps room beside the bar for the larger of the two sides", () => {
    const rule = css.match(/\.o-h \.stage\.ht-start \{ padding-top: ([^}]*)\}/)?.[1] ?? "";
    expect(rule).toContain("max(var(--slabton-handle-label-size");
    expect(rule).toContain("var(--slabton-double-start-size");
    expect(rule).toContain("var(--slabton-double-end-size");
  });

  it("makes the card as high as the larger side of a double bar outside", () => {
    const double = { entity: "sensor.x", mode: "value", double: { start: { entity: "sensor.a" }, end: { entity: "sensor.b" } } };
    const small = cardHeightPx(normalizeConfig(double));
    expect(cardHeightPx(normalizeConfig({ ...double, text: { end: { font_size: 30 } } }))).toBe(small + 30 - 13);
    expect(cardHeightPx(normalizeConfig({ ...double, text: { start: { font_size: 10 } } }))).toBe(small);
  });

  it("has outside and inside text, a touch target per side and an ellipsis", () => {
    expect(css).toContain(".d-text.d-out");
    expect(css).toContain(".d-text.d-in");
    expect(css).toContain(".d-hit");
    expect(css).toContain("text-overflow: ellipsis");
  });
});

describe("zero label of the scale", () => {
  const css = buildCss();

  it("draws no strokes: the zero label is the plain digit", () => {
    expect(css).not.toContain(".tick-label.zero::before");
    expect(css).not.toContain(".tick-label.zero::after");
  });

  it("takes no room while the card hides the label", () => {
    expect(css).toContain(".tick-label[hidden], .tick[hidden] { display: none; }");
  });

  it("keeps the place of a thinned label (visibility), so it can be measured again", () => {
    expect(css).toContain(".tick-label.thin { visibility: hidden; }");
  });

  it("adds no height for the zero label: labels outside stay one line", () => {
    const outside = (labels) => cfg({
      entity: "sensor.x", mode: "value", min: -50, max: 50, scale: { labels, labels_placement: "outside" },
    });
    const ends = cardHeightPx(outside("ends"));
    expect(cardHeightPx(outside("ends_zero"))).toBe(ends);
    expect(cardHeightPx(outside("zero"))).toBe(ends);
    expect(cardHeightPx(outside("all"))).toBe(ends);
  });});

describe("value_text.gap and the touch target of a double text", () => {
  const css = buildCss();
  const gap = (value) => ({ value_text: { position: "outside", ...(value == null ? {} : { gap: value }) } });
  const single = (extra = {}) => normalizeConfig({ entity: "sensor.x", mode: "value", handle_content: "text", ...gap(), ...extra });
  const dbl = (extra = {}) => normalizeConfig({ entity: "sensor.x", mode: "value", double: { start: { entity: "sensor.a" }, end: { entity: "sensor.b" } }, ...extra });

  it("writes --slabton-handle-text-gap only for a value other than the default", () => {
    expect(buildVars(single(gap(10)))["--slabton-handle-text-gap"]).toBe("10px");
    expect(buildVars(single())["--slabton-handle-text-gap"]).toBeUndefined();
    expect(buildVars(dbl(gap(10)))["--slabton-handle-text-gap"]).toBeUndefined();
  });

  it("lets the card height follow value_text.gap, and a styles: override win", () => {
    const base = cardHeightPx(single());
    expect(cardHeightPx(single(gap(13)))).toBe(base + 10);
    expect(cardHeightPx(single({ ...gap(13), styles: { "--slabton-handle-text-gap": "3px" } }))).toBe(base);
  });

  it("makes the text beside a double bar a touch target that reaches TEXT_HIT_MIN_PX", () => {
    expect(css).toMatch(/\.d-text\.d-out \{ overflow: visible; \}/);
    expect(css).toMatch(new RegExp(String.raw`\.d-out > span \{[^}]*pointer-events: auto;[^}]*${TEXT_HIT_MIN_PX}px`));
    // The sideways reach is a share of the width of its half (a text on a half of almost no length gets no ghost target).
    expect(css).toContain(`--slabton-thit-x: min(${TEXT_HIT_MIN_PX / 2}px, 25%)`);
    expect(css).toMatch(/\.d-text \{[^}]*pointer-events: none/);
  });

  it("clips the touch target along the bar at its half, so it cannot cross the zero point", () => {
    expect(css).toContain(".o-h .d-text.d-out { overflow: clip visible; }");
    expect(css).toContain(".o-v .d-text.d-out { overflow: visible clip; }");
  });

  it("gives the vertical bar the same height formula and a fixed reach across (no percentage of an auto width)", () => {
    expect(css).toContain(`.o-v .d-out > span { --slabton-thit-x: ${TEXT_HIT_MIN_PX / 2}px; }`);
    // Outside the @supports fallback no rule sets a vertical reach.
    const at = css.search(/@supports not \(overflow: clip\) \{\s*\.o-h \.d-out/);
    const end = css.indexOf("\n    }", at);
    expect(at).toBeGreaterThan(-1);
    expect(css.slice(0, at) + css.slice(end)).not.toMatch(/\.o-v \.d-out > span \{[^}]*thit-y/);
  });

  it("falls back to a target inside the text along the bar where overflow clip is missing (Safari before 16)", () => {
    expect(css).toContain("@supports not (overflow: clip)");
    expect(css).toContain(".o-h .d-out > span { --slabton-thit-x: 0px; }");
    expect(css).toContain(".o-v .d-out > span { --slabton-thit-y: 0px; }");
  });

  it("ignores value_text.gap for a text inside the bar (card height and variable only follow the outside text)", () => {
    const inside = { entity: "sensor.x", mode: "value", handle_content: "text" };
    expect(cardHeightPx(normalizeConfig({ ...inside, value_text: { gap: 30 } }))).toBe(cardHeightPx(normalizeConfig(inside)));
  });
});

describe("double bar text placement css", () => {
  const css = buildCss();
  const double = (block = {}, extra = {}) => normalizeConfig({
    entity: "sensor.x", mode: "value", double: { start: { entity: "sensor.a" }, end: { entity: "sensor.b" }, ...block }, ...extra,
  });

  it("sets the gap as a variable and uses it for the room and the distance to the bar", () => {
    expect(buildVars(double({ value_text: { gap: 9 } }))["--slabton-double-text-gap"]).toBe("9px");
    expect(buildVars(double())["--slabton-double-text-gap"]).toBe("3px");
    expect(css).toMatch(/\.o-h \.stage\.ht-start \{ padding-top: [^}]*var\(--slabton-double-text-gap, var\(--slabton-handle-text-gap, 3px\)\)/);
    expect(css).toMatch(/\.o-h \.ht-start \.d-out \{[^}]*margin-bottom: calc\([^}]*var\(--slabton-double-text-gap, var\(--slabton-handle-text-gap, 3px\)\)/);
  });

  it("lets styles: override the gap", () => {
    expect(buildVars(double({}, { styles: { "--slabton-double-text-gap": "12px" } }))["--slabton-double-text-gap"]).toBe("12px");
  });

  it("adds the gap to the height of the card", () => {
    const small = cardHeightPx(double({ value_text: { gap: 3 } }));
    expect(cardHeightPx(double({ value_text: { gap: 10 } }))).toBe(small + 7);
  });

  it("needs no room for a handle: a double card is as high as bar plus text", () => {
    const base = double({}, { handle_size: 60 });
    expect(cardHeightPx(base)).toBe(cardHeightPx(double({}, { handle_size: 20 })));
  });

  it("puts the root class of the baseline mode, and the rules shift the smaller text onto the baseline of the larger", () => {
    expect(css).toMatch(/\.root\.dbl-baseline\.o-h \.ht-start \.d-out\.d-s \{[^}]*align-items: flex-end;[^}]*translateY\(calc\(\(max\([^}]*\* -0\.16\)\)/);
    expect(css).toMatch(/\.root\.dbl-baseline\.o-h \.ht-end \.d-out\.d-e \{[^}]*align-items: flex-start;[^}]*\* 0\.84\)\)/);
    expect(css).toMatch(/\.o-h \.d-out \{ height: max\(/);
  });
});

describe("text sides of double only count on a double card", () => {
  const text = { start: { font_size: 30 }, end: { font_size: 20 } };
  it("sets the variables for a double card", () => {
    const double = normalizeConfig({ entity: "sensor.x", mode: "value", text, double: { start: { entity: "sensor.a" }, end: { entity: "sensor.b" } } });
    expect(buildVars(double)["--slabton-double-start-size"]).toBe("30px");
  });
  it("leaves them out of a card without double", () => {
    const vars = buildVars(normalizeConfig({ entity: "sensor.x", mode: "value", text }));
    expect(vars["--slabton-double-start-size"]).toBeUndefined();
    expect(vars["--slabton-double-end-size"]).toBeUndefined();
  });
});
