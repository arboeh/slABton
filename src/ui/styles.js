// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * CSS generation. Layout sizes and configured colors travel as CSS custom
 * properties set on the host element, so themes, `styles:` overrides and
 * card-mod (set on ha-card) can override them without touching the DOM.
 */

import { animationCss } from "./animations.js";
import {
  CARD_BORDER_PX, CARD_CHROME_PX, DEFAULT_UNIT_OPACITY, DEFAULT_UNIT_SIZE, DEFAULT_BAR_TEXT_SIZE, OUTSIDE_TEXT_CHARS, OUTSIDE_TEXT_GAP_PX, DEFAULT_SCALE_LABEL_SIZE, DEFAULT_SCALE_SIZE, DEFAULT_VERTICAL_LENGTH, TARGET_ARM_PX, TARGET_SIZE_FACTOR, GRID, GRID_COLUMN_GAP_PX,
  GRID_COLUMN_PX, GRID_MAX_COLUMNS, HANDLE_CHAR_WIDTH_EM, HANDLE_EDGE_GAP_PX, HANDLE_TEXT_SIZE_VAR, HANDLE_TEXT_SPACE_PX, MIN_FONT_SIZE, OVAL_RATIO, PILL_RADIUS,
  SCALE_LABEL_GAP_PX, SQUARE_BAR_RADIUS_RATIO, SQUARE_HANDLE_RADIUS_RATIO, STICKSHIFT_DEFAULT_OPACITY, TEXT_HIT_MIN_PX, TEXT_OPTIONS,
  TRACK_FROM_FILL_PERCENT,
  TEXT_BASELINE_EM, DOUBLE_SIDES, DOUBLE_TEXT_AREAS, DOUBLE_TEXT_SIDES,
} from "../core/constants.js";

/** Material 3 state layer: opacity of the overlay in the content color on hover, and on focus and press. */
const STATE_LAYER_HOVER = 0.08;
const STATE_LAYER_ACTIVE = 0.1;
/** Tone of an inactive stickshift point (text color over the card color, in % at full `point_opacity`) and of its frame. */
const POINT_TONE_PERCENT = 14;
const POINT_OUTLINE_PERCENT = 18;
/** Material 3 elevation level 1: two shadow layers. */
const ELEVATION_1 = "0 1px 2px rgba(0, 0, 0, 0.3), 0 1px 3px 1px rgba(0, 0, 0, 0.15)";
/** Ring in the card color around a filled handle (outside a stickshift), in px: keeps it apart from a fill of the same color. */
const HANDLE_RING_PX = 2;
/** Average glyph width of a scale label as a share of its font size (digits and short words), for the room of the end labels. */
const SCALE_LABEL_CHAR_RATIO = 0.6;
/** Material 3 tonal track: strength of the text color over the card color (surface container highest), in %. */
const TRACK_TONE_PERCENT = 12;
const TRACK_TONE = `color-mix(in srgb, var(--slabton-text-color, var(--primary-text-color, #212121)) ${TRACK_TONE_PERCENT}%, var(--card-background-color, #fff))`;
/**
 * OKLCH lightness above which the icon on the filled handle turns dark (below it stays white), about HCT tone
 * 60, the middle where Material 3 switches between a light and a dark on-color. The dark on-color is a dark tint of the
 * fill's own hue (lightness `HANDLE_CONTRAST_DARK_L`, chroma scaled by `HANDLE_CONTRAST_DARK_CHROMA`), not neutral black.
 */
const HANDLE_CONTRAST_SWITCH_L = 0.65;
/**
 * Air between the bar and a text beside it: `double.value_text.gap` (`--slabton-double-text-gap`, also settable in `styles:`), else the
 * `value_text.gap` of a single bar (`--slabton-handle-text-gap`), else the default. A `double:` card always writes its own variable, so
 * the second step never applies to it.
 */
const DOUBLE_GAP = `var(--slabton-double-text-gap, var(--slabton-handle-text-gap, ${OUTSIDE_TEXT_GAP_PX}px))`;
/** The same for one side of `double:` (`key` start / end): its own `value_text.gap` (`--slabton-double-<key>-text-gap`), else the one of the block. */
const doubleSideGap = (key) => `var(--slabton-double-${key}-text-gap, ${DOUBLE_GAP})`;
/** Weight and opacity of a text beside the bar (`text.value`; the sides of `double:` start from them). */
const HANDLE_LABEL_WEIGHT = "var(--slabton-handle-label-weight, 600)";
const HANDLE_LABEL_OPACITY = "var(--slabton-handle-label-opacity, 1)";
const HANDLE_CONTRAST_DARK_L = 0.22;
const HANDLE_CONTRAST_DARK_CHROMA = 0.4;

/** The card has no frame (`card_frame: false`): a config without the option (a partial one) keeps its frame. */
const isFrameless = (config) => config?.card_frame === false;

/** Card padding plus border on both sides, in px: the border (2 x `CARD_BORDER_PX`) goes with `card_frame: false`. */
export function cardChromePx(config) {
  return isFrameless(config) ? CARD_CHROME_PX - 2 * CARD_BORDER_PX : CARD_CHROME_PX;
}

/** The same on one side, in px. */
export function cardSideChromePx(config) {
  return cardChromePx(config) / 2;
}

/** Handle size in px; a `double:` card has no handle. */
const handleSizeOf = (config) => (config.double ? 0 : config.handle_size);

/** Handle size across and along the bar axis, in px. */
export function handleDimensions(config) {
  const cross = config.handle_size;
  const along = config.handle_shape === "oval" ? Math.round(cross * OVAL_RATIO) : cross;
  return { cross, along };
}

/**
 * How far the handle sticks out of the bar on each side across the bar axis, in px.
 * Derived from the sizes, not from `pad` (a border makes `pad` negative for a handle
 * that still fits inside the bar). Zero when the handle is not larger than the bar, and for a `double:` card.
 */
export function handleExtra(config) {
  // A `double:` card has no handle: nothing sticks out, whatever `handle_size` says.
  if (config.double) return 0;
  return Math.max(0, (config.handle_size - config.thickness) / 2);
}

/**
 * How far the handle sticks out of the stage along the bar, on each end, in px: its excess across the bar (a handle
 * thicker than the bar is wider than it, too) or the excess of an oval stickshift point. The handle itself stays inside the bar
 * (flush with the bar ends at the minimum and the maximum), so a handle not larger than the bar needs no room.
 */
export function handleOverhang(config) {
  return Math.max(handleExtra(config), stickshiftOvalExcess(config));
}

/**
 * How far an oval stickshift point sticks out of the track beyond a round one (it is longer along the bar), in px; zero for
 * round and square points, so those cards keep their width. Keeps the end points of an oval row inside the card.
 */
function stickshiftOvalExcess(config) {
  const sx = config.stickshift;
  return sx?.shape === "oval" ? (sx.point_size * (OVAL_RATIO - 1)) / 2 : 0;
}

/**
 * Air kept between a handle that sticks out of the stage and the card edge, along the bar, in px. Zero when the handle
 * does not stick out along the bar (the stage then ends at the bar).
 */
export function handleGapAlong(config) {
  return handleOverhang(config) > 0 ? HANDLE_EDGE_GAP_PX : 0;
}

/** The same across the bar: zero when the handle is not larger than the bar. */
export function handleGapCross(config) {
  return handleExtra(config) > 0 ? HANDLE_EDGE_GAP_PX : 0;
}

/**
 * Columns a vertical card needs in the sections view so that the handle fits across the card (handle or bar width,
 * the card padding and, when it sticks out, its edge gap). At least the default columns, at most `GRID_MAX_COLUMNS` (one section).
 */
export function gridColumns(config) {
  const needed = Math.max(config.thickness, handleSizeOf(config)) + 2 * (cardSideChromePx(config) + handleGapCross(config));
  const columns = Math.ceil((needed + GRID_COLUMN_GAP_PX) / (GRID_COLUMN_PX + GRID_COLUMN_GAP_PX));
  return Math.min(GRID_MAX_COLUMNS, Math.max(GRID.vertical.columns, columns));
}

/** A length in `px` ("14px", "14.5px", ".5px", "14PX") or a bare "0"; nothing else. CSS rejects a unitless non-zero length. */
const PX_VALUE_RE = /^(?:(\d*\.?\d+)px|0)$/i;

/**
 * Value of a `styles:` override in px, or undefined when it is not set or not a px value (`em`, `rem`, `%`,
 * `var()`, `calc()`): the card cannot know what those resolve to, so they count as not set.
 */
function stylePx(config, name) {
  const match = PX_VALUE_RE.exec(String(config.styles?.[name] ?? "").trim());
  return match ? Number(match[1] ?? 0) : undefined;
}

/**
 * Height the scale labels outside the bar add to a horizontal card, in px: the label font size (one line,
 * `line-height: 1`) plus the gap. Zero without labels outside. The font size ranks `text.scale.font_size`, then a
 * `styles:` override in px, then the default.
 */
function outsideLabelsPx(config) {
  const labels = config.scale?.labels;
  if (!labels || config.scale.labelsPlacement !== "outside") return 0;
  const size = config.text?.scale?.font_size ?? stylePx(config, "--slabton-scale-label-size") ?? DEFAULT_SCALE_LABEL_SIZE;
  return size + SCALE_LABEL_GAP_PX;
}

/**
 * Room the scale labels at the two bar ends need along the bar on each side, in px: a label is centred on its tick and would reach past
 * the bar by half its extent along the bar. Horizontal that is half the width of the widest end label (estimated from its characters
 * and font size), vertical half the font height (one line). With a stickshift the labels stand over the points on the handle-centre
 * track, which already lies half a handle (plus `pad`) inside the bar: only the excess beyond that counts. Zero without labels.
 */
export function labelRoomAlong(config) {
  const labels = config.scale?.labels;
  if (!labels?.length) return 0;
  const size = config.text?.scale?.font_size ?? stylePx(config, "--slabton-scale-label-size") ?? DEFAULT_SCALE_LABEL_SIZE;
  const inset = config.stickshift ? trackInset(config) : 0;
  if (config.orientation === "vertical") return Math.max(0, Math.ceil(size / 2) - inset);
  const indexes = labels.map((label) => label.index);
  const first = Math.min(...indexes);
  const last = Math.max(...indexes);
  const chars = Math.max(...labels.filter((label) => label.index === first || label.index === last).map((label) => [...String(label.text)].length));
  return Math.max(0, Math.ceil((chars * size * SCALE_LABEL_CHAR_RATIO) / 2) - inset);
}

/** Distance of the handle-centre track from the bar end, in px: half the handle along the bar plus `pad` (see `buildVars`). */
function trackInset(config) {
  const { cross, along } = handleDimensions(config);
  return Math.max(0, along / 2 + (config.thickness - cross) / 2 - config.border_width);
}

/** Room the stage keeps free at each end of the bar: the larger of the handle's overhang plus its gap and the end labels. */
function stageRoomAlong(config) {
  return Math.max(handleOverhang(config) + handleGapAlong(config), labelRoomAlong(config));
}

/**
 * Height the scale ticks outside the bar add to a horizontal card, in px: the tick length (`scale.size`, then a
 * `styles:` override in px, then the default; the same order as in `buildVars`). Zero for ticks inside.
 */
function outsideTicksPx(config) {
  if (config.scale?.ticksPlacement !== "outside") return 0;
  return stylePx(config, "--slabton-scale-size") ?? config.scale.size ?? DEFAULT_SCALE_SIZE;
}

/** Height the target mark outside the bar adds to a horizontal card, in px: the mark length (its size plus an arm at each end, the size defaults to 1.5 x the tick size). Zero inside. */
function outsideTargetPx(config) {
  if (config.target?.placement !== "outside") return 0;
  const tick = stylePx(config, "--slabton-scale-size") ?? config.scale?.size ?? DEFAULT_SCALE_SIZE;
  const size = stylePx(config, "--slabton-target-size") ?? config.target.size ?? tick * TARGET_SIZE_FACTOR;
  return Math.ceil(size + 2 * TARGET_ARM_PX);
}

/**
 * Height the value text outside the bar adds to a horizontal card, in px: one line of the value text size plus the gap. Zero
 * for a text inside the handle. The font size ranks `text.value.font_size`, then a `styles:` override in px, then the default.
 */
function outsideHandleTextPx(config) {
  const value = valueTextOutsidePx(config);
  const labels = config.double ? labelTextOutsidePx(config) : null;
  if (!labels) return value;
  // A bar side that has both the value text and a label gets the taller of the two (they share the stage padding); the other side its own.
  return DOUBLE_TEXT_SIDES.reduce((sum, side) => sum + Math.max(side === config.double.text_side ? value : 0, labels[side]), 0);
}

/**
 * Height the labels of `double:` (`label_text`, always beside the bar) add to a horizontal card, in px, per bar side (`start` above,
 * `end` below): one line of the larger label font size plus the larger of the two label gaps (the stage padding does the same, see
 * `doubleLabelCss`). Null without a label.
 */
function labelTextOutsidePx(config) {
  const used = DOUBLE_SIDES.map((key) => config.double[key]?.label?.side).filter(Boolean);
  if (!used.length) return null;
  const base = config.text?.value?.font_size ?? stylePx(config, "--slabton-handle-label-size")
    ?? stylePx(config, "--slabton-bar-text-size") ?? DEFAULT_BAR_TEXT_SIZE;
  const sizes = DOUBLE_SIDES.map((key) => config.text?.[`label_${key}`]?.font_size).filter(Number.isFinite);
  const blockGap = stylePx(config, "--slabton-double-label-gap") ?? config.double.label_gap ?? OUTSIDE_TEXT_GAP_PX;
  const gap = Math.max(...DOUBLE_SIDES.map((key) => stylePx(config, `--slabton-double-label-${key}-gap`) ?? config.double[key]?.label?.gap ?? blockGap));
  const height = Math.max(base, ...sizes) + gap;
  return { start: used.includes("start") ? height : 0, end: used.includes("end") ? height : 0 };
}

/** Height the value text outside the bar adds to a horizontal card (see `outsideHandleTextPx`), in px; zero for a text inside. */
function valueTextOutsidePx(config) {
  if (config.handle_text_position === "inside") return 0;
  const size = config.text?.value?.font_size ?? stylePx(config, "--slabton-handle-label-size")
    ?? stylePx(config, "--slabton-bar-text-size") ?? DEFAULT_BAR_TEXT_SIZE;
  const sides = config.double ? [config.text?.start?.font_size, config.text?.end?.font_size] : [];
  // The gap of a `double:` card is the larger one of its two sides (a side without its own takes the one of the block): the stage padding does the same (`max()`).
  const blockGap = config.double
    ? (stylePx(config, "--slabton-double-text-gap") ?? config.double.text_gap)
    : (stylePx(config, "--slabton-handle-text-gap") ?? config.handle_text_gap ?? OUTSIDE_TEXT_GAP_PX);
  const sideGap = (key) => (config.double ? (stylePx(config, `--slabton-double-${key}-text-gap`) ?? config.double[key]?.text_gap ?? blockGap) : blockGap);
  const gap = Math.max(...DOUBLE_SIDES.map(sideGap));
  return Math.max(size, ...sides.filter(Number.isFinite)) + gap;
}

/**
 * Height the card needs in px (without a header): horizontal, the chrome plus the larger of bar and handle
 * (plus the ticks, labels and handle text outside the bar); vertical, the bar length (or its default) plus the chrome plus the overhang
 * at both ends (labels and handle text outside widen the card, they do not make it higher).
 */
export function cardHeightPx(config) {
  if (config.orientation !== "vertical") {
    return cardChromePx(config) + 2 * handleGapCross(config) + Math.max(config.thickness, handleSizeOf(config))
      + outsideTicksPx(config) + outsideLabelsPx(config) + outsideTargetPx(config) + outsideHandleTextPx(config);
  }
  const length = config.length > 0 ? config.length : DEFAULT_VERTICAL_LENGTH;
  return length + cardChromePx(config) + 2 * stageRoomAlong(config);
}

/** Variables for the configured `text:` options only; unset options keep the CSS default. One option may set several variables. */
function textVars(text, double) {
  const vars = {};
  for (const [area, options] of Object.entries(TEXT_OPTIONS)) {
    // The sides of `double:` only count on a double card (they also widen the room for the text beside the bar).
    if (!double && DOUBLE_TEXT_AREAS.includes(area)) continue;
    for (const [option, { css, unit }] of Object.entries(options)) {
      const value = text?.[area]?.[option];
      if (value == null) continue;
      for (const name of [].concat(css)) vars[name] = unit ? `${value}${unit}` : value;
    }
  }
  return vars;
}

/**
 * Target marker (`target:`): a crosshair at the edge of the bar (inside it, or outside beside it), drawn like a scale tick: the
 * same stroke (2px), the same color (`scale.color`, else the tick default) and a size of 1.5 x the tick (`scale.size`, else the tick
 * default), overridable by `target.color` / `target.size`. Two crossing lines in a square of the size plus an arm of 2px at each end and a thin ring
 * of the size around the crossing; no frame, no fill. `a-lo` hangs from the low edge (top / left), `a-hi` from the high one
 * (bottom / right). It sits on the handle-centre track, inside the bar under the handle. `a-mid` (`placement: center`) stands in
 * the middle across the bar: the same crosshair and ring, the line across the bar reaching to both edges of the bar.
 */
function targetCss() {
  const d = `var(--slabton-target-size, calc(var(--slabton-scale-size, ${DEFAULT_SCALE_SIZE}px) * ${TARGET_SIZE_FACTOR}))`;
  const length = `calc(${d} + ${2 * TARGET_ARM_PX}px)`;
  const ringOffset = `${TARGET_ARM_PX}px`;
  const tick = "color-mix(in srgb, var(--slabton-text-color, var(--primary-text-color, #212121)) 45%, transparent)";
  const line = "linear-gradient(currentColor, currentColor)";
  return `
    .tgt-mark {
      position: absolute; width: 0; height: 0;
      color: var(--slabton-target-color, var(--slabton-scale-color, ${tick}));
    }
    .tgt-mark[hidden] { display: none; }
    .o-h .tgt-mark { left: calc(var(--slabton-tgt-e, 0) * 100%); }
    .o-v .tgt-mark { top: calc(var(--slabton-tgt-e, 0) * 100%); }
    .o-h .tgt-mark.a-lo { top: 0; }
    .o-h .tgt-mark.a-hi { bottom: 0; }
    .o-v .tgt-mark.a-lo { left: 0; }
    .o-v .tgt-mark.a-hi { right: 0; }
    .tgt-mark::before, .tgt-mark::after { content: ""; position: absolute; }
    .tgt-mark::before {
      width: ${length}; height: ${length};
      background: ${line} center / 2px 100% no-repeat, ${line} center / 100% 2px no-repeat;
    }
    .o-h .tgt-mark::before { left: calc(${length} / -2); }
    .o-v .tgt-mark::before { top: calc(${length} / -2); }
    .o-h .a-lo::before, .o-h .a-lo::after { top: 0; }
    .o-h .a-hi::before, .o-h .a-hi::after { bottom: 0; }
    .o-v .a-lo::before, .o-v .a-lo::after { left: 0; }
    .o-v .a-hi::before, .o-v .a-hi::after { right: 0; }
    .tgt-mark::after { box-sizing: border-box; border-radius: 50%; width: ${d}; height: ${d}; border: 2px solid currentColor; }
    .o-h .tgt-mark::after { left: calc(${d} / -2); margin-block: ${ringOffset}; }
    .o-v .tgt-mark::after { top: calc(${d} / -2); margin-inline: ${ringOffset}; }
    /* Centered (a-mid): the same crosshair and ring as at the edge, in the middle of the bar. The line across the bar runs from edge to edge,
       the one along it stays the length of the mark, both through the ring. */
    .o-h .tgt-mark.a-mid { top: 0; height: 100%; }
    .o-h .tgt-mark.a-mid::before { top: 0; height: 100%; }
    .o-h .tgt-mark.a-mid::after { top: 50%; margin: calc(${d} / -2) 0 0; }
    .o-v .tgt-mark.a-mid { left: 0; width: 100%; }
    .o-v .tgt-mark.a-mid::before { left: 0; width: 100%; }
    .o-v .tgt-mark.a-mid::after { left: 50%; margin: 0 0 0 calc(${d} / -2); }
    /* Outside the bar: a track beside it like the ticks outside, nearest to the bar; the gap is the handle's reach out of it. */
    .tgt-out { position: relative; pointer-events: none; }
    .o-h .tgt-out { margin-inline: ${OUTSIDE_TRACK}; height: ${length}; }
    .o-v .tgt-out { margin-block: ${OUTSIDE_TRACK}; width: ${length}; }
    .o-h .tgt-out.tg-start { margin-bottom: var(--slabton-cross-extra, 0px); }
    .o-h .tgt-out.tg-end { margin-top: var(--slabton-cross-extra, 0px); }
    .o-v .tgt-out.tg-start { margin-right: var(--slabton-cross-extra, 0px); }
    .o-v .tgt-out.tg-end { margin-left: var(--slabton-cross-extra, 0px); }
    /* Ticks outside on the same side lie behind the target: the gap to the bar is already taken by the target. */
    .o-h .scale-ticks.tk-start:has(~ .tgt-out.tg-start) { margin-bottom: 0; }
    .o-h .tgt-out.tg-end + .scale-ticks.tk-end { margin-top: 0; }
    .o-v .scale-ticks.tk-start:has(~ .tgt-out.tg-start) { margin-right: 0; }
    .o-v .tgt-out.tg-end + .scale-ticks.tk-end { margin-left: 0; }
  `;
}

/**
 * `handle_shape: none`: no surface, ring or shadow, no pointer; the text or icon stays at the handle position. It takes the
 * text color (the contrast pick of the handle fill has no fill to read against). Placed after the handle rules: same specificity wins by order.
 */
function handleNoneCss() {
  return `
    .root.shape-none .handle {
      pointer-events: none; cursor: default; background: transparent; box-shadow: none;
      --slabton-none-ink: var(--slabton-text-color, var(--primary-text-color, #212121));
      color: var(--slabton-button-color, var(--slabton-none-ink));
    }
    .root.shape-none .bar { cursor: pointer; }`;
}

/**
 * `--slabton-handle-text-size` on a handle without a shape (root class `ht-size`, set by render.js when `styles:` carries the
 * variable): the handle box is invisible, so the text takes the size as it is and is not cut at the box. It is anchored to the box
 * by the handle position (--slabton-e): flush with the box start at the bar start, flush with the box end at the bar end, so a text
 * wider than the box grows inward and never stands over the bar ends, whatever its width. It keeps `TEXT_END_GAP_PX` from the bar end
 * (the gap runs from +gap at the start to -gap at the end, less the handle box's own inset `--slabton-pad`), like the text beside the bar.
 */
function handleTextSizeCss() {
  return `
    .root.ht-size.shape-none .handle { overflow: visible; font-size: var(${HANDLE_TEXT_SIZE_VAR}); }
    .root.ht-size.shape-none .content { position: absolute; max-width: none; white-space: nowrap; }
    .root.ht-size.shape-none.o-h .content { left: calc(var(--slabton-e, 0) * 100%); top: 50%; transform: translate(calc(var(--slabton-e, 0) * -100% + (1 - 2 * var(--slabton-e, 0)) * (${TEXT_END_GAP_PX}px - var(--slabton-pad))), -50%); }
    .root.ht-size.shape-none.o-v .content { top: calc(var(--slabton-e, 0) * 100%); left: 50%; transform: translate(-50%, calc(var(--slabton-e, 0) * -100% + (1 - 2 * var(--slabton-e, 0)) * (${TEXT_END_GAP_PX}px - var(--slabton-pad)))); }
    .root.ht-size.shape-none .h-text { overflow: visible; text-overflow: clip; padding: 0; }`;
}

/**
 * `bar_track_from_fill` (root class `track-fill`): the track is a share of the active color (threshold, state or fill color)
 * mixed into the card background, so it is opaque. It sets `--slabton-bar-color` on the root, so the bar and the off segments follow.
 * The config drops the option when `bar_color` or `bar_state_color` is set.
 */
function trackFromFillCss() {
  const active = "var(--slabton-active-color, var(--slabton-fill-color, var(--primary-color, #03a9f4)))";
  return `
    @supports (background: color-mix(in srgb, red, blue)) {
      .root.track-fill { --slabton-bar-color: color-mix(in srgb, ${active} ${TRACK_FROM_FILL_PERCENT}%, var(--card-background-color, #fff)); }
    }`;
}

/** Variables of the stickshift layer: point size and opacity and the gate; colors only when configured. */
function stickshiftVars(sx) {
  if (!sx) return {};
  const vars = {
    "--slabton-sx-d": `${sx.point_size}px`,
    "--slabton-sx-opacity": String(sx.point_opacity),
    "--slabton-sx-gate-size": `${sx.gate.size}px`,
  };
  if (sx.gate.color) vars["--slabton-sx-gate-color"] = sx.gate.color;
  return vars;
}

/** Variables of the segmented bar: count and gap always, colors only when configured. */
function segmentVars(segments) {
  if (!segments) return {};
  const vars = { "--slabton-seg-n": String(segments.count), "--slabton-seg-gap": `${segments.gap}px` };
  if (segments.on_color) vars["--slabton-seg-on-color"] = segments.on_color;
  if (segments.off_color) vars["--slabton-seg-off-color"] = segments.off_color;
  return vars;
}

/**
 * `--slabton-length`: the px length or the default (100 % horizontal, a fixed length vertical). A percent length does not set it: the
 * stage narrows to that share of the card (`--slabton-length-pct`) and the bar stays 100 % of it, so ticks and labels beside the bar follow.
 */
function barLengthCss(config, vertical) {
  if (config.length > 0) return `${config.length}px`;
  return vertical ? `${DEFAULT_VERTICAL_LENGTH}px` : "100%";
}

/** A `var(--name)` size gets the number the config resolved to as its fallback, so a variable the theme lacks does not collapse the bar. */
function withVarFallback(css, number) {
  if (css == null) return `${number}px`;
  return css.includes(",") ? css : css.replace(/\s*\)$/, `, ${number}px)`);
}

/**
 * Variables that depend on the bar thickness `T` and the handle size `C` for a card that gives one of them as a CSS variable
 * (`thickness_css` / `handle_size_css`, see `sizeOption` in config.js). The number is not known here, so the variables the JS side
 * computes from it (`buildVars`) become `calc()` of the CSS texts: same formulas, without the rounding of the radii and of the oval
 * length. The edge gaps switch on as soon as the handle sticks out at all (`clamp()` of the overhang times 1000, 0 .. gap).
 */
function varSizeVars(config, square) {
  const bar = withVarFallback(config.thickness_css, config.thickness);
  const handle = withVarFallback(config.handle_size_css, config.handle_size);
  // A `double:` card has no handle (see `handleExtra`): nothing sticks out, whatever the sizes say.
  const extra = config.double ? "0px" : `max(0px, calc((${handle} - ${bar}) / 2))`;
  const ovalExcess = config.double ? 0 : stickshiftOvalExcess(config);
  const overhang = ovalExcess > 0 ? `max(${extra}, ${ovalExcess}px)` : extra;
  const gap = (reach) => `clamp(0px, calc(${reach} * 1000), ${HANDLE_EDGE_GAP_PX}px)`;
  const vars = {
    "--slabton-thickness": bar,
    "--slabton-hc": handle,
    "--slabton-hl": config.handle_shape === "oval" ? `calc(${handle} * ${OVAL_RATIO})` : handle,
    "--slabton-pad": `calc((${bar} - ${handle}) / 2 - ${config.border_width}px)`,
    "--slabton-overhang": overhang,
    "--slabton-cross-extra": extra,
    "--slabton-gap-along": gap(overhang),
    "--slabton-gap-cross": gap(extra),
  };
  if (config.border_radius == null) vars["--slabton-bar-radius"] = `calc(${bar} * ${square ? SQUARE_BAR_RADIUS_RATIO : 0.5})`;
  if (square) vars["--slabton-handle-radius"] = `calc(${handle} * ${SQUARE_HANDLE_RADIUS_RATIO})`;
  return vars;
}

/** CSS custom properties derived from the config (name -> value). */
export function buildVars(config) {
  const { cross, along } = handleDimensions(config);
  const vertical = config.orientation === "vertical";
  const square = config.handle_shape === "square";
  const barRadius = config.border_radius ?? (square ? Math.round(config.thickness * SQUARE_BAR_RADIUS_RATIO) : Math.round(config.thickness / 2));
  // The handle stays inside the bar: flush with its ends at the minimum and the maximum (a thicker handle sticks out by `pad` < 0).
  const pad = (config.thickness - cross) / 2 - config.border_width;
  const extra = handleExtra(config);

  const vars = {
    "--slabton-length": barLengthCss(config, vertical),
    "--slabton-label-room": `${labelRoomAlong(config)}px`,
    "--slabton-length-pct": String(!vertical && config.length_percent > 0 ? config.length_percent : 100),
    "--slabton-thickness": `${config.thickness}px`,
    "--slabton-hc": `${cross}px`,
    "--slabton-hl": `${along}px`,
    "--slabton-pad": `${pad}px`,
    // Room the stage keeps free for the handle: along the bar its excess over the bar (or an oval stickshift point's),
    // across the bar the excess only.
    "--slabton-overhang": `${handleOverhang(config)}px`,
    "--slabton-cross-extra": `${extra}px`,
    // Air between the handle and the card edge where it sticks out (the stage padding adds it; ticks keep using the two above).
    "--slabton-gap-along": `${handleGapAlong(config)}px`,
    "--slabton-gap-cross": `${handleGapCross(config)}px`,
    "--slabton-bar-radius": `${barRadius}px`,
    "--slabton-handle-radius": square ? `${Math.round(cross * SQUARE_HANDLE_RADIUS_RATIO)}px` : PILL_RADIUS,
    "--slabton-border-width": `${config.border_width}px`,
  };
  if (config.thickness_css || config.handle_size_css) Object.assign(vars, varSizeVars(config, square));
  if (config.bar_color) vars["--slabton-bar-color"] = config.bar_color;
  if (config.fill_color) vars["--slabton-fill-color"] = config.fill_color;
  if (config.handle_color) vars["--slabton-handle-color"] = config.handle_color;
  if (config.text_color) vars["--slabton-text-color"] = config.text_color;
  // An own handle color has no known tone: the text color then also reaches the handle (the contrast pick needs a derived fill).
  if (config.handle_color && config.text_color) vars["--slabton-handle-ink"] = config.text_color;
  if (config.border_color) vars["--slabton-border-color"] = config.border_color;
  Object.assign(vars, stickshiftVars(config.stickshift), segmentVars(config.bar_segments));
  if (config.scale?.size != null) vars["--slabton-scale-size"] = `${config.scale.size}px`;
  if (config.scale?.color) vars["--slabton-scale-color"] = config.scale.color;
  if (config.target?.size != null) vars["--slabton-target-size"] = `${config.target.size}px`;
  if (config.target?.color) vars["--slabton-target-color"] = config.target.color;
  if (!config.double && config.handle_text_gap != null && config.handle_text_gap !== OUTSIDE_TEXT_GAP_PX) {
    vars["--slabton-handle-text-gap"] = `${config.handle_text_gap}px`;
  }
  if (config.double) {
    vars["--slabton-double-text-gap"] = `${config.double.text_gap}px`;
    // Only a side with its own `text_gap` gets a variable; the CSS falls back to the one of the block.
    for (const key of DOUBLE_SIDES) {
      const own = config.double[key]?.text_gap;
      if (own != null) vars[`--slabton-double-${key}-text-gap`] = `${own}px`;
    }
    // The gaps of the labels (`label_text.gap`): the block's exists only on a card with a label, a side's only when it sets its own.
    if (config.double.label_gap != null) {
      vars["--slabton-double-label-gap"] = `${config.double.label_gap}px`;
      for (const key of DOUBLE_SIDES) {
        const own = config.double[key]?.label?.gap;
        if (own != null) vars[`--slabton-double-label-${key}-gap`] = `${own}px`;
      }
    }
  }
  // `text:` comes after `styles:` so that it wins: text option > styles > default.
  return { ...vars, ...config.styles, ...textVars(config.text, config.double) };
}

/**
 * Apply the variables to `host`, removing ones set by a previous config.
 * @returns {string[]} the keys now set (pass back as `previousKeys`)
 */
export function applyVars(host, config, previousKeys = []) {
  for (const key of previousKeys) host.style.removeProperty(key);
  const vars = buildVars(config);
  for (const [key, value] of Object.entries(vars)) host.style.setProperty(key, value);
  return Object.keys(vars);
}

/**
 * Labels at the scale ticks (`scale.labels`): on the track of the ticks, next to the tick on the side
 * that faces the middle of the bar (centred scales: at the start edge).
 */
function scaleLabelCss() {
  const clear = `calc(var(--slabton-scale-size, ${DEFAULT_SCALE_SIZE}px) + ${SCALE_LABEL_GAP_PX}px)`;
  return `
    .tick-label {
      position: absolute; line-height: 1; white-space: nowrap; pointer-events: none;
      font-size: var(--slabton-scale-label-size, ${DEFAULT_SCALE_LABEL_SIZE}px);
      color: var(--slabton-scale-label-color, var(--slabton-text-color, var(--primary-text-color, #212121)));
    }
    .o-h .tick-label { left: calc(var(--slabton-tick-e, 0) * 100%); transform: translateX(-50%); }
    .o-v .tick-label { top: calc(var(--slabton-tick-e, 0) * 100%); transform: translateY(-50%); }
    .o-h .sc-start .tick-label { top: ${clear}; }
    .o-h .sc-end .tick-label { bottom: ${clear}; }
    .o-h .sc-center .tick-label { top: 2px; }
    .o-v .sc-start .tick-label { left: ${clear}; }
    .o-v .sc-end .tick-label { right: ${clear}; }
    .o-v .sc-center .tick-label { left: 3px; }
    .o-h .scale.tk-out.sc-start .tick-label { top: ${SCALE_LABEL_GAP_PX}px; }
    .o-h .scale.tk-out.sc-end .tick-label { bottom: ${SCALE_LABEL_GAP_PX}px; }
    .o-v .scale.tk-out.sc-start .tick-label { left: ${SCALE_LABEL_GAP_PX}px; }
    .o-v .scale.tk-out.sc-end .tick-label { right: ${SCALE_LABEL_GAP_PX}px; }
    .tick-label[hidden], .tick[hidden] { display: none; }
    .tick-label.thin { visibility: hidden; }
    ${outsideLabelCss()}
    ${outsideTickCss()}`;
}

/**
 * Margin along the bar of the containers outside the bar: the border only, so ticks, labels and the target mark
 * run over the whole bar (padding box) like the fill edge: the first at its start, the last at its end.
 */
const OUTSIDE_TRACK = "var(--slabton-border-width)";

/**
 * Labels outside the bar (`scale.labels_placement: outside`). The stage becomes a grid with the labels and the
 * bar in flow, so the card grows by itself. The label container leaves the tick track as margin, so every label
 * stands exactly over its tick. The gap to the bar is the handle's reach out of the bar plus a little air; the
 * stage padding on the label side (and on the tick side, see `outsideTickCss`) is dropped.
 */
function outsideLabelCss() {
  const gap = `calc(var(--slabton-cross-extra, 0px) + ${SCALE_LABEL_GAP_PX}px)`;
  return `
    .stage.lbl-out, .stage.tk-out, .stage.tg-out { display: grid; justify-content: center; }
    .o-h .stage.lbl-out, .o-h .stage.tk-out, .o-h .stage.tg-out { grid-template-columns: var(--slabton-length); }
    .o-v .stage.lbl-out, .o-v .stage.tk-out, .o-v .stage.tg-out { grid-template-rows: var(--slabton-length); grid-auto-flow: column; }
    .o-h .stage.lbl-start, .o-h .stage.tk-start, .o-h .stage.tg-start { padding-top: 0; }
    .o-h .stage.lbl-end, .o-h .stage.tk-end, .o-h .stage.tg-end { padding-bottom: 0; }
    .o-v .stage.lbl-start, .o-v .stage.tk-start, .o-v .stage.tg-start { padding-left: 0; }
    .o-v .stage.lbl-end, .o-v .stage.tk-end, .o-v .stage.tg-end { padding-right: 0; }
    .o-h .scale-labels.lbl-start { margin-bottom: ${gap}; }
    .o-h .scale-labels.lbl-end { margin-top: ${gap}; }
    .o-v .scale-labels.lbl-start { margin-right: ${gap}; }
    .o-v .scale-labels.lbl-end { margin-left: ${gap}; }
    .o-h .stage.tk-out .scale-labels.lbl-start { margin-bottom: ${SCALE_LABEL_GAP_PX}px; }
    .o-h .stage.tk-out .scale-labels.lbl-end { margin-top: ${SCALE_LABEL_GAP_PX}px; }
    .o-v .stage.tk-out .scale-labels.lbl-start { margin-right: ${SCALE_LABEL_GAP_PX}px; }
    .o-v .stage.tk-out .scale-labels.lbl-end { margin-left: ${SCALE_LABEL_GAP_PX}px; }
    .scale-labels { display: grid; pointer-events: none; }
    .o-h .scale-labels { margin-inline: ${OUTSIDE_TRACK}; }
    .o-v .scale-labels { margin-block: ${OUTSIDE_TRACK}; }
    .scale-labels .tick-label { position: relative; grid-area: 1 / 1; }
    .o-h .scale-labels .tick-label { justify-self: start; }
    .o-v .scale-labels .tick-label { align-self: start; }
    .o-v .scale-labels.lbl-start .tick-label { justify-self: end; }
    .o-v .scale-labels.lbl-end .tick-label { justify-self: start; }
    /* Vertical timer with info: the info keeps its own row above the bar, ticks and labels (they share row 2). */
    .o-v .stage.has-info.lbl-out, .o-v .stage.has-info.tk-out { grid-template-rows: auto var(--slabton-length); gap: 0; row-gap: 6px; align-items: stretch; }
    .o-v .stage.has-info.lbl-out > .info, .o-v .stage.has-info.tk-out > .info { grid-row: 1; grid-column: 1 / span 3; justify-self: center; }
    .o-v .stage.has-info.lbl-out > :not(.info), .o-v .stage.has-info.tk-out > :not(.info) { grid-row: 2; }`;
}

/**
 * Ticks outside the bar (`scale.ticks_placement: outside`): a container between bar and labels on the same grid.
 * Its margin along the bar is the tick track (as for the labels), its size across the bar the tick length; the
 * gap to the bar is the handle's reach out of it (the stage padding on the tick side is dropped in `outsideLabelCss`).
 */
function outsideTickCss() {
  const extra = "var(--slabton-cross-extra, 0px)";
  const size = `var(--slabton-scale-size, ${DEFAULT_SCALE_SIZE}px)`;
  return `
    .scale-ticks { position: relative; pointer-events: none; }
    .o-h .scale-ticks { margin-inline: ${OUTSIDE_TRACK}; height: ${size}; }
    .o-v .scale-ticks { margin-block: ${OUTSIDE_TRACK}; width: ${size}; }
    .o-h .scale-ticks .tick { top: 0; }
    .o-v .scale-ticks .tick { left: 0; }
    .o-h .scale-ticks.tk-start { margin-bottom: ${extra}; }
    .o-h .scale-ticks.tk-end { margin-top: ${extra}; }
    .o-v .scale-ticks.tk-start { margin-right: ${extra}; }
    .o-v .scale-ticks.tk-end { margin-left: ${extra}; }`;
}

/**
 * Dial of the analog clock (inline SVG in the handle). Colors come from variables with theme fallbacks:
 * `--slabton-dial-color` (ticks, numbers), `--slabton-hands-color`, `--slabton-second-hand-color`.
 * The hands turn through their `transform` attribute; there is no transition (they jump once per second).
 */
function dialCss() {
  return `
    .dial { display: block; flex: none; width: var(--slabton-hc); height: var(--slabton-hc); }
    .dial-tick { stroke: var(--slabton-dial-color, currentColor); stroke-width: 1.4; stroke-linecap: round; }
    .dial-tick.quarter { stroke-width: 2.4; }
    .dial-num { fill: var(--slabton-dial-color, currentColor); font-size: 11px; font-weight: 600; text-anchor: middle; dominant-baseline: central; }
    .hand line { stroke: var(--slabton-hands-color, currentColor); stroke-linecap: round; }
    .hand-hour line { stroke-width: 3.4; }
    .hand-minute line { stroke-width: 2.4; }
    .hand-second line { stroke: var(--slabton-second-hand-color, var(--error-color, #db4437)); stroke-width: 1.2; }
    .dial-hub { fill: var(--slabton-hands-color, currentColor); }`;
}

/** Gate of the stickshift layer: one segment per pair of neighbours, cut along the outline of the points (see below). */
function stickshiftGateCss(d, gate, ink) {
  return `
    /* Gate: one segment per pair of neighbours (a and b are the track fractions of the two point centres, a < b). It runs
       from centre to centre, under the points, and a mask cuts it along the outline of each point (a round or oval point
       is cut by its ellipse), so it meets the points seamlessly. A square point has a straight edge: there the segment
       stops at the edge (half a point length off each end) with a straight cut. */
    .sx-seg { position: absolute; pointer-events: none; background: var(--slabton-sx-gate-color, color-mix(in srgb, ${ink} 50%, transparent)); }
    .o-h .sx-seg { top: 50%; height: ${gate}; margin-top: calc(${gate} / -2); left: calc(var(--slabton-sx-a, 0) * 100%); width: calc((var(--slabton-sx-b, 1) - var(--slabton-sx-a, 0)) * 100%); }
    .o-v .sx-seg { left: 50%; width: ${gate}; margin-left: calc(${gate} / -2); top: calc(var(--slabton-sx-a, 0) * 100%); height: calc((var(--slabton-sx-b, 1) - var(--slabton-sx-a, 0)) * 100%); }
    .o-h .sxs-round .sx-seg, .o-h .sxs-oval .sx-seg {
      -webkit-mask: radial-gradient(ellipse calc(var(--slabton-sx-pl) / 2) calc(${d} / 2) at 0 50%, transparent 99.5%, #000 100%), radial-gradient(ellipse calc(var(--slabton-sx-pl) / 2) calc(${d} / 2) at 100% 50%, transparent 99.5%, #000 100%);
      -webkit-mask-composite: source-in;
      mask: radial-gradient(ellipse calc(var(--slabton-sx-pl) / 2) calc(${d} / 2) at 0 50%, transparent 99.5%, #000 100%), radial-gradient(ellipse calc(var(--slabton-sx-pl) / 2) calc(${d} / 2) at 100% 50%, transparent 99.5%, #000 100%);
      mask-composite: intersect;
    }
    .o-v .sxs-round .sx-seg, .o-v .sxs-oval .sx-seg {
      -webkit-mask: radial-gradient(ellipse calc(${d} / 2) calc(var(--slabton-sx-pl) / 2) at 50% 0, transparent 99.5%, #000 100%), radial-gradient(ellipse calc(${d} / 2) calc(var(--slabton-sx-pl) / 2) at 50% 100%, transparent 99.5%, #000 100%);
      -webkit-mask-composite: source-in;
      mask: radial-gradient(ellipse calc(${d} / 2) calc(var(--slabton-sx-pl) / 2) at 50% 0, transparent 99.5%, #000 100%), radial-gradient(ellipse calc(${d} / 2) calc(var(--slabton-sx-pl) / 2) at 50% 100%, transparent 99.5%, #000 100%);
      mask-composite: intersect;
    }
    .o-h .sxs-square .sx-seg { left: calc(var(--slabton-sx-a, 0) * 100% + var(--slabton-sx-pl) / 2); width: max(0px, calc((var(--slabton-sx-b, 1) - var(--slabton-sx-a, 0)) * 100% - var(--slabton-sx-pl))); }
    .o-v .sxs-square .sx-seg { top: calc(var(--slabton-sx-a, 0) * 100% + var(--slabton-sx-pl) / 2); height: max(0px, calc((var(--slabton-sx-b, 1) - var(--slabton-sx-a, 0)) * 100% - var(--slabton-sx-pl))); }`;
}

/**
 * Centered `bar_text` dodges the handle: the text box (the bar's own length) keeps the free strip on the longer
 * side of the handle and the text stands in the middle of that strip. The handle centre in box coordinates is
 * `pad + hl / 2 + e * (W - 2 * pad - hl)` (the same track as the fill edge, `W` = length minus the borders); `--slabton-bt-s` is 1 while
 * the handle is in the far half (text goes to the near side), else 0. `start` / `end` placements are left alone: the handle may cover them.
 * Padding is the room: the strip's far side keeps `TEXT_END_GAP_PX`, the handle side the handle's half length plus the distance to the centre.
 */
function textDodgeCss() {
  const gap = `${TEXT_END_GAP_PX}px`;
  const width = "calc(var(--slabton-length) - 2 * var(--slabton-border-width))";
  const centre = `calc(var(--slabton-pad) + var(--slabton-hl) / 2 + var(--slabton-e, 0) * (${width} - 2 * var(--slabton-pad) - var(--slabton-hl)))`;
  return `
    .root { --slabton-bt-s: clamp(0, calc((var(--slabton-e, 0) - 0.5) * 1000), 1); --slabton-bt-c: ${centre}; }
    .o-h:not(.bt-a-start):not(.bt-a-end):not(.no-handle) .bar-text {
      padding-left: calc(${gap} + (1 - var(--slabton-bt-s)) * (var(--slabton-bt-c) + var(--slabton-hl) / 2));
      padding-right: calc(${gap} + var(--slabton-bt-s) * (${width} - var(--slabton-bt-c) + var(--slabton-hl) / 2));
    }
    .o-v:not(.bt-v-start):not(.bt-v-end):not(.no-handle) .bar-text {
      padding-top: calc(${gap} + (1 - var(--slabton-bt-s)) * (var(--slabton-bt-c) + var(--slabton-hl) / 2));
      padding-bottom: calc(${gap} + var(--slabton-bt-s) * (${width} - var(--slabton-bt-c) + var(--slabton-hl) / 2));
    }`;
}

/** Radius of the fill inside the bar border: the bar's radius less the border (the radius of `.fill-clip`, the double fills and the rounded value end). */
const FILL_RADIUS = "calc(var(--slabton-bar-radius) - var(--slabton-border-width))";

/** Where along the bar (0..1 of the value) the centre of the bar text lies: the default middle, near the low-value or the high-value end. */
const TEXT_EDGE_LOW = 0.1;
const TEXT_EDGE_HIGH = 0.9;
/** The text centre as a CSS value: `--slabton-bt-at` set by the placement classes, else the middle. */
const TEXT_AT = "var(--slabton-bt-at, 0.5)";
/** Distance of the bar text from the bar edge across its placement axis (top / bottom of a horizontal bar, sides of a vertical one), in px. */
const TEXT_EDGE_PAD_PX = 4;
/** Distance of the bar text from the bar end it is pushed to (`start` / `end` along the bar), in px: the text stands at the very end, the handle may cover it. */
const TEXT_END_GAP_PX = 12;

/**
 * Placement of `bar_text` (root classes `bt-a-start|end` = left / right, `bt-v-start|end` = top / bottom; centered has no class).
 * A horizontal text box runs its text along x (justify-content = left / right, align-items = top / bottom). The vertical bar's box is
 * `vertical-rl`: its main axis runs top to bottom (justify-content = top / bottom) and its cross axis from the right to the left
 * (align-items: flex-start = right). A side other than centered keeps a little air to the bar edge across the axis: `padding-block` in the
 * vertical box (its block axis runs left / right), since `padding-inline` there would replace the room kept for the handle along the bar.
 * Along the bar a text at `start` or `end` stands at that very end (`TEXT_END_GAP_PX`): the room kept for the handle goes on that side only,
 * so the handle can cover the text where the value is near that end. Physical sides, because the room is set in physical px by `.o-h` / `.o-v`.
 */
function textPlacementCss() {
  const pad = `${TEXT_EDGE_PAD_PX}px`;
  const end = `${TEXT_END_GAP_PX}px`;
  return `
    .o-h.bt-a-start .bar-text { justify-content: flex-start; padding-left: ${end}; }
    .o-h.bt-a-end .bar-text { justify-content: flex-end; padding-right: ${end}; }
    .o-h.bt-v-start .bar-text { align-items: flex-start; }
    .o-h.bt-v-end .bar-text { align-items: flex-end; }
    .o-h.bt-v-start .bar-text, .o-h.bt-v-end .bar-text { padding-block: ${pad}; }
    .o-v.bt-v-start .bar-text { justify-content: flex-start; padding-top: ${end}; }
    .o-v.bt-v-end .bar-text { justify-content: flex-end; padding-bottom: ${end}; }
    .o-v.bt-a-start .bar-text { align-items: flex-end; }
    .o-v.bt-a-end .bar-text { align-items: flex-start; }
    .o-v.bt-a-start .bar-text, .o-v.bt-a-end .bar-text { padding-block: ${pad}; }`;
}

/**
 * Handle text outside the bar (`handle_text_position: outside`, `.h-out` on the carrier, stage class `ht-out ht-start|ht-end`). The
 * label stands beside the handle on the side of the stage class, clear of the handle's reach out of the bar, and follows the handle (it
 * is a sibling of the handle on the carrier). Its room is stage padding on that side: one line of text above or below a horizontal bar,
 * a few characters (`OUTSIDE_TEXT_CHARS`, the label is cut beyond that) beside a vertical one. Plain bar text size and the text color of
 * the card (not the on-color of the handle). After the scale rules: the same specificity wins by order.
 * `outside-fixed` (`.h-fixed`, a child of the bar, `h-a-start|center|end`): the same side and room, but the label keeps its place along
 * the bar instead of following the handle, `TEXT_END_GAP_PX` from the end it is pushed to (the screen sides, like `bar_text_align`).
 */
function handleTextOutsideCss() {
  const end = `${TEXT_END_GAP_PX}px`;
  const size = `var(--slabton-handle-label-size, var(--slabton-bar-text-size, ${DEFAULT_BAR_TEXT_SIZE}px))`;
  // The room follows the larger text: the handle text, or the larger side of `double:` (unset, both are the handle text size).
  const room = `max(${size}, var(--slabton-double-start-size, ${size}), var(--slabton-double-end-size, ${size}))`;
  const reach = `calc(var(--slabton-border-width) + var(--slabton-cross-extra, 0px) + ${DOUBLE_GAP})`;
  const textWidth = `calc(${room} * ${HANDLE_CHAR_WIDTH_EM} * ${OUTSIDE_TEXT_CHARS})`;
  // A `double:` card keeps room for the larger of the two side gaps (see `outsideHandleTextPx`, which takes the same maximum).
  const doubleGap = `max(${doubleSideGap("start")}, ${doubleSideGap("end")})`;
  const margin = "calc(var(--slabton-cross-extra, 0px) + var(--slabton-gap-cross, 0px)";
  return `
    .h-out {
      position: absolute; padding: 0; line-height: 1; white-space: nowrap; pointer-events: none;
      font-weight: ${HANDLE_LABEL_WEIGHT}; opacity: ${HANDLE_LABEL_OPACITY};
      font-size: ${size};
      color: var(--slabton-handle-label-color, var(--slabton-threshold-text, var(--slabton-text-color, var(--primary-text-color, #212121))));
    }
    .o-h .h-out { left: calc(var(--slabton-hl) / 2); transform: translateX(-50%); }
    .o-h .ht-start .h-out { bottom: 100%; margin-bottom: ${reach}; }
    .o-h .ht-end .h-out { top: 100%; margin-top: ${reach}; }
    .o-v .h-out { top: calc(var(--slabton-hl) / 2); transform: translateY(-50%); max-width: ${textWidth}; overflow: hidden; text-overflow: ellipsis; }
    .o-v .ht-end .h-out { left: 100%; margin-left: ${reach}; }
    .o-v .ht-start .h-out { right: 100%; margin-right: ${reach}; text-align: right; }
    .o-h .h-out.h-fixed { left: 0; right: 0; transform: none; box-sizing: border-box; padding: 0 ${end}; overflow: hidden; text-overflow: ellipsis; }
    .o-h .h-fixed.h-a-center { text-align: center; }
    .o-h .h-fixed.h-a-end { text-align: right; }
    .o-v .h-out.h-fixed { transform: none; }
    .o-v .h-fixed.h-a-start { top: ${end}; }
    .o-v .h-fixed.h-a-center { top: 50%; transform: translateY(-50%); }
    .o-v .h-fixed.h-a-end { top: auto; bottom: ${end}; }
    ${handleTextHitCss()}
    ${handleTextClampCss()}
    .o-h .stage.ht-start { padding-top: ${margin} + ${room} + ${DOUBLE_GAP}); }
    .o-h .stage.ht-end { padding-bottom: ${margin} + ${room} + ${DOUBLE_GAP}); }
    .o-v .stage.ht-start { padding-left: ${margin} + ${textWidth} + ${DOUBLE_GAP}); }
    .o-v .stage.ht-end { padding-right: ${margin} + ${textWidth} + ${DOUBLE_GAP}); }
    .root.dbl.o-h .stage.ht-start { padding-top: ${margin} + ${room} + ${doubleGap}); }
    .root.dbl.o-h .stage.ht-end { padding-bottom: ${margin} + ${room} + ${doubleGap}); }
    .root.dbl.o-v .stage.ht-start { padding-left: ${margin} + ${textWidth} + ${doubleGap}); }
    .root.dbl.o-v .stage.ht-end { padding-right: ${margin} + ${textWidth} + ${doubleGap}); }`;
}

/**
 * `double:` (class `dbl` on the root): two bars on one bar. Each `.d-fill` is the whole bar clipped to its span (`--slabton-d-lo` ..
 * `--slabton-d-hi`, physical fractions from the left / top edge, already mirrored for rtl and the vertical axis). Its outer end (`data-at`
 * "lo" / "hi", also where it does not reach the end of the bar) is round like the bar, the inner end at the zero point is straight.
 * With `bar_track_from_fill` each half of the track takes the color of its side (`--slabton-d-cl` left / top half, `--slabton-d-ch` the other). `.d-zero` marks the zero point (`--slabton-d-zp`). `.d-text` is the
 * value text of a side, over its half of the bar (`--slabton-d-from` .. `--slabton-d-to`): `.d-in` in the bar at its outer end,
 * `.d-out` beside the bar on the side of the stage class `ht-start` / `ht-end` (room: see handleTextOutsideCss). Its size is the
 * bar text size, its color the threshold's `text_color` (`--slabton-d-tc`)
 * unless an explicit text color is set. `.d-hit` is the touch target of a side. The centered `bar_text` stands on the zero point.
 */
function doubleCss() {
  const end = `${TEXT_END_GAP_PX}px`;
  const pad = `${TEXT_EDGE_PAD_PX}px`;
  const size = `var(--slabton-handle-label-size, var(--slabton-bar-text-size, ${DEFAULT_BAR_TEXT_SIZE}px))`;
  const reach = `calc(var(--slabton-border-width) + var(--slabton-cross-extra, 0px) + ${DOUBLE_GAP})`;
  const textWidth = `calc(${size} * ${HANDLE_CHAR_WIDTH_EM} * ${OUTSIDE_TEXT_CHARS})`;
  const sideCss = (key, place, side) => {
    const out = place === "d-out";
    const color = out ? `var(--slabton-handle-label-color, var(--slabton-d-tc, ${base}))` : `var(--slabton-bar-text-color, var(--slabton-d-tc, ${base}))`;
    return `
    .d-text.${place}.${side} {
      font-size: var(--slabton-double-${key}-size, ${size});
      color: var(--slabton-double-${key}-color, ${color});
      font-weight: var(--slabton-double-${key}-weight, ${out ? HANDLE_LABEL_WEIGHT : "600"});
      opacity: var(--slabton-double-${key}-opacity, ${out ? HANDLE_LABEL_OPACITY : "1"});
    }`;
  };
  const room = `max(${size}, var(--slabton-double-start-size, ${size}), var(--slabton-double-end-size, ${size}))`;
  const along = "calc((var(--slabton-d-to, 1) - var(--slabton-d-from, 0)) * 100%)";
  const from = "calc(var(--slabton-d-from, 0) * 100%)";
  const base = "var(--slabton-text-color, var(--primary-text-color, #212121))";
  const round = FILL_RADIUS;
  const mix = (color) => `color-mix(in srgb, ${color} ${TRACK_FROM_FILL_PERCENT}%, var(--card-background-color, #fff))`;
  // Clip of a whole-bar fill to the span of its side (`--slabton-d-lo` .. `--slabton-d-hi`), optionally with rounded corners (`radii`).
  const spanClip = (horizontal, radii = "") => {
    const lo = "calc(var(--slabton-d-lo, 0) * 100%)";
    const hi = "calc((1 - var(--slabton-d-hi, 0)) * 100%)";
    const inset = horizontal ? `0 ${hi} 0 ${lo}` : `${lo} 0 ${hi} 0`;
    return `inset(${inset}${radii ? ` round ${radii}` : ""})`;
  };
  return `
    .d-fill { position: absolute; background: var(--slabton-d-c, var(--slabton-fill-color, var(--primary-color, #03a9f4))); opacity: var(--slabton-fill-opacity, 1); }
    .d-fill.d-e { background: var(--slabton-d-c, var(--accent-color, #ff9800)); }
    .o-h .d-fill { top: 0; bottom: 0; left: calc(var(--slabton-d-lo, 0) * 100%); right: calc((1 - var(--slabton-d-hi, 0)) * 100%); }
    .o-v .d-fill { left: 0; right: 0; top: calc(var(--slabton-d-lo, 0) * 100%); bottom: calc((1 - var(--slabton-d-hi, 0)) * 100%); }
    /* A side with a gradient (.d-grad): its fill is the whole bar cut to its span (clip-path), so the gradient of render.js lies in the
       coordinates of the bar and the color hangs on the value; the rounded outer end is cut by the clip, too. */
    .d-fill.d-grad { background: var(--slabton-d-grad, var(--slabton-d-c, var(--slabton-fill-color, var(--primary-color, #03a9f4)))); }
    .o-h .d-fill.d-grad { left: 0; right: 0; clip-path: ${spanClip(true)}; }
    .o-v .d-fill.d-grad { top: 0; bottom: 0; clip-path: ${spanClip(false)}; }
    .root.fill-round.o-h .d-fill.d-grad[data-at="lo"] { border-radius: 0; clip-path: ${spanClip(true, `${round} 0 0 ${round}`)}; }
    .root.fill-round.o-h .d-fill.d-grad[data-at="hi"] { border-radius: 0; clip-path: ${spanClip(true, `0 ${round} ${round} 0`)}; }
    .root.fill-round.o-v .d-fill.d-grad[data-at="lo"] { border-radius: 0; clip-path: ${spanClip(false, `${round} ${round} 0 0`)}; }
    .root.fill-round.o-v .d-fill.d-grad[data-at="hi"] { border-radius: 0; clip-path: ${spanClip(false, `0 0 ${round} ${round}`)}; }
    .anim-slide .d-fill.d-grad, .anim-shimmer .d-fill.d-grad { transition: clip-path 0.35s cubic-bezier(0.2, 0.8, 0.2, 1); }
    .root.fill-round.o-h .d-fill[data-at="lo"] { border-radius: ${round} 0 0 ${round}; }
    .root.fill-round.o-h .d-fill[data-at="hi"] { border-radius: 0 ${round} ${round} 0; }
    .root.fill-round.o-v .d-fill[data-at="lo"] { border-radius: ${round} ${round} 0 0; }
    .root.fill-round.o-v .d-fill[data-at="hi"] { border-radius: 0 0 ${round} ${round}; }
    .anim-slide .d-fill, .anim-shimmer .d-fill { transition: left 0.35s cubic-bezier(0.2, 0.8, 0.2, 1), right 0.35s cubic-bezier(0.2, 0.8, 0.2, 1), top 0.35s cubic-bezier(0.2, 0.8, 0.2, 1), bottom 0.35s cubic-bezier(0.2, 0.8, 0.2, 1); }
    @supports (background: color-mix(in srgb, red, blue)) {
      .root.dbl.track-fill.o-h .bar { background: linear-gradient(to right, ${mix("var(--slabton-d-cl)")} calc(var(--slabton-d-zp, 0.5) * 100%), ${mix("var(--slabton-d-ch)")} 0); }
      .root.dbl.track-fill.o-v .bar { background: linear-gradient(to bottom, ${mix("var(--slabton-d-cl)")} calc(var(--slabton-d-zp, 0.5) * 100%), ${mix("var(--slabton-d-ch)")} 0); }
    }
    .d-zero { position: absolute; pointer-events: none; background: var(--slabton-d-zero-color, ${base}); opacity: 0.55; }
    .o-h .d-zero { top: 0; bottom: 0; width: 2px; margin-left: -1px; left: calc(var(--slabton-d-zp, 0.5) * 100%); }
    .o-v .d-zero { left: 0; right: 0; height: 2px; margin-top: -1px; top: calc(var(--slabton-d-zp, 0.5) * 100%); }
    .d-text {
      position: absolute; box-sizing: border-box; display: flex; line-height: 1; white-space: nowrap; overflow: hidden;
      pointer-events: none; font-weight: 600; font-size: ${size};
    }
    .d-text[hidden] { display: none; }
    .d-text > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
    .d-text.d-in { color: var(--slabton-bar-text-color, var(--slabton-d-tc, ${base})); }
    .d-text.d-out { color: var(--slabton-handle-label-color, var(--slabton-d-tc, ${base})); }
    ${["d-in", "d-out"].map((place) => `${sideCss("start", place, "d-s")}${sideCss("end", place, "d-e")}`).join("")}
    .o-h .d-text { left: ${from}; width: ${along}; padding: 0 ${end}; align-items: center; }
    .o-h .d-in { top: 0; bottom: 0; }
    .o-h .d-text[data-ax="start"] { justify-content: flex-start; }
    .o-h .d-text[data-ax="center"] { justify-content: center; }
    .o-h .d-text[data-ax="end"] { justify-content: flex-end; }
    .o-h .d-in[data-cx="start"] { align-items: flex-start; padding-block: ${pad}; }
    .o-h .d-in[data-cx="end"] { align-items: flex-end; padding-block: ${pad}; }
    .o-h .ht-start .d-out { bottom: 100%; margin-bottom: ${reach}; }
    .o-h .d-out { height: ${room}; }
    ${["start", "end"].map((key) => {
      const own = `var(--slabton-double-${key}-size, ${size})`;
      const side = key === "start" ? "d-s" : "d-e";
      return `.root.dbl-baseline.o-h .ht-start .d-out.${side} { align-items: flex-end; transform: translateY(calc((${room} - ${own}) * -${Number((1 - TEXT_BASELINE_EM).toFixed(2))})); }
    .root.dbl-baseline.o-h .ht-end .d-out.${side} { align-items: flex-start; transform: translateY(calc((${room} - ${own}) * ${TEXT_BASELINE_EM})); }`;
    }).join(" ")}
    .o-h .ht-end .d-out { top: 100%; margin-top: ${reach}; }
    .o-v .d-text { top: ${from}; height: ${along}; padding: ${end} 0; align-items: center; }
    .o-v .d-in { left: 0; right: 0; justify-content: center; }
    .o-v .d-text[data-ax="start"] { align-items: flex-start; }
    .o-v .d-text[data-ax="center"] { align-items: center; }
    .o-v .d-text[data-ax="end"] { align-items: flex-end; }
    .o-v .d-in[data-cx="start"] { justify-content: flex-start; padding-left: ${pad}; }
    .o-v .d-in[data-cx="end"] { justify-content: flex-end; padding-right: ${pad}; }
    .o-v .d-out { max-width: ${textWidth}; }
    .o-v .ht-end .d-out { left: 100%; margin-left: ${reach}; justify-content: flex-start; }
    .o-v .ht-start .d-out { right: 100%; margin-right: ${reach}; justify-content: flex-end; }
    ${["start", "end"].map((key) => {
      const side = key === "start" ? "d-s" : "d-e";
      const own = `calc(var(--slabton-border-width) + var(--slabton-cross-extra, 0px) + ${doubleSideGap(key)})`;
      return `.o-h .ht-start .d-out.${side} { margin-bottom: ${own}; }
    .o-h .ht-end .d-out.${side} { margin-top: ${own}; }
    .o-v .ht-end .d-out.${side} { margin-left: ${own}; }
    .o-v .ht-start .d-out.${side} { margin-right: ${own}; }`;
    }).join("\n    ")}
    .d-hit { position: absolute; cursor: pointer; background: transparent; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
    .d-text.d-out { overflow: visible; }
    /* The touch target of the text stays inside the half of its side: along the bar it is clipped at the edges of .d-text (overflow clip,
       so it cannot cross the zero point onto the other side), across the bar it reaches away from the bar. */
    .o-h .d-text.d-out { overflow: clip visible; }
    .o-v .d-text.d-out { overflow: visible clip; }
    .d-out > span {
      pointer-events: auto; cursor: pointer; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent;
      --slabton-thit-y: max(0px, calc((${TEXT_HIT_MIN_PX}px - 1em) / 2)); --slabton-thit-x: min(${TEXT_HIT_MIN_PX / 2}px, 25%);
      padding: var(--slabton-thit-y) var(--slabton-thit-x); margin: calc(-1 * var(--slabton-thit-y)) calc(-1 * var(--slabton-thit-x));
    }
    .o-v .d-out > span { --slabton-thit-x: ${TEXT_HIT_MIN_PX / 2}px; }
    /* Without overflow clip (Safari before 16) the text cannot be clipped at the zero point: its touch target then stays inside the text along the bar. */
    @supports not (overflow: clip) {
      .o-h .d-out > span { --slabton-thit-x: 0px; }
      .o-v .d-out > span { --slabton-thit-y: 0px; }
    }
    .d-hit:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: -2px; }
    .o-h .d-hit { top: 0; bottom: 0; left: ${from}; width: ${along}; }
    .o-v .d-hit { left: 0; right: 0; top: ${from}; height: ${along}; }
    .root.dbl.o-h .bar-text { inset: 0 auto 0 calc(var(--slabton-d-zp, 0.5) * 100%); transform: translateX(-50%); padding: 0 ${end}; max-width: 50%; }
    .root.dbl.o-v .bar-text { inset: calc(var(--slabton-d-zp, 0.5) * 100%) 0 auto 0; transform: translateY(-50%); padding: ${end} 0; max-height: 50%; }`;
}

/**
 * `double:` labels (`.d-lbl`, `label_text`): a second text per side that always stands beside the bar, on the bar side of its class `lb-start`
 * (above a horizontal bar, left of a vertical one) or `lb-end`, over the half of its side like the value text (`.d-text`). It copies the
 * rules of the value text beside the bar (`.d-out`, see `doubleCss`) but takes the side from its own class, not from the stage, so
 * the value text and the labels can stand on different sides of the bar; the room is stage padding on the side of the stage class
 * `dl-start` / `dl-end`. Its font is `text.label_start` / `text.label_end` (`--slabton-double-label-<side>-*`), its gap `label_text.gap`
 * (`--slabton-double-label-gap`, per side `--slabton-double-label-<side>-gap`), else the value text's size and the default gap.
 */
function doubleLabelCss() {
  const size = `var(--slabton-handle-label-size, var(--slabton-bar-text-size, ${DEFAULT_BAR_TEXT_SIZE}px))`;
  const base = "var(--slabton-text-color, var(--primary-text-color, #212121))";
  const blockGap = `var(--slabton-double-label-gap, ${OUTSIDE_TEXT_GAP_PX}px)`;
  const sideGap = (key) => `var(--slabton-double-label-${key}-gap, ${blockGap})`;
  const room = `max(${size}, var(--slabton-double-label-start-size, ${size}), var(--slabton-double-label-end-size, ${size}))`;
  const textWidth = `calc(${room} * ${HANDLE_CHAR_WIDTH_EM} * ${OUTSIDE_TEXT_CHARS})`;
  const reach = (key) => `calc(var(--slabton-border-width) + var(--slabton-cross-extra, 0px) + ${sideGap(key)})`;
  const maxGap = `max(${sideGap("start")}, ${sideGap("end")})`;
  const margin = "calc(var(--slabton-cross-extra, 0px) + var(--slabton-gap-cross, 0px)";
  const sideRules = DOUBLE_SIDES.map((key) => {
    const side = key === "start" ? "d-s" : "d-e";
    return `
    .d-text.d-lbl.${side} {
      font-size: var(--slabton-double-label-${key}-size, ${size});
      color: var(--slabton-double-label-${key}-color, var(--slabton-handle-label-color, var(--slabton-d-tc, ${base})));
      font-weight: var(--slabton-double-label-${key}-weight, ${HANDLE_LABEL_WEIGHT});
      opacity: var(--slabton-double-label-${key}-opacity, ${HANDLE_LABEL_OPACITY});
    }
    .o-h .d-lbl.lb-start.${side} { margin-bottom: ${reach(key)}; }
    .o-h .d-lbl.lb-end.${side} { margin-top: ${reach(key)}; }
    .o-v .d-lbl.lb-end.${side} { margin-left: ${reach(key)}; }
    .o-v .d-lbl.lb-start.${side} { margin-right: ${reach(key)}; }`;
  }).join("");
  return `${sideRules}
    /* Like the text beside the bar: not clipped across the bar (its touch target reaches away from it), clipped along the bar at the edges of its half. */
    .d-text.d-lbl { overflow: visible; }
    .o-h .d-text.d-lbl { overflow: clip visible; height: ${room}; }
    .o-h .d-lbl.lb-start { bottom: 100%; }
    .o-h .d-lbl.lb-end { top: 100%; }
    .o-v .d-text.d-lbl { overflow: visible clip; max-width: ${textWidth}; }
    .o-v .d-lbl.lb-end { left: 100%; justify-content: flex-start; }
    .o-v .d-lbl.lb-start { right: 100%; justify-content: flex-end; }
    .d-lbl > span {
      pointer-events: auto; cursor: pointer; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent;
      --slabton-thit-y: max(0px, calc((${TEXT_HIT_MIN_PX}px - 1em) / 2)); --slabton-thit-x: min(${TEXT_HIT_MIN_PX / 2}px, 25%);
      padding: var(--slabton-thit-y) var(--slabton-thit-x); margin: calc(-1 * var(--slabton-thit-y)) calc(-1 * var(--slabton-thit-x));
    }
    .o-v .d-lbl > span { --slabton-thit-x: ${TEXT_HIT_MIN_PX / 2}px; }
    @supports not (overflow: clip) {
      .o-h .d-lbl > span { --slabton-thit-x: 0px; }
      .o-v .d-lbl > span { --slabton-thit-y: 0px; }
    }
    .root.dbl.o-h .stage.dl-start { padding-top: ${margin} + ${room} + ${maxGap}); }
    .root.dbl.o-h .stage.dl-end { padding-bottom: ${margin} + ${room} + ${maxGap}); }
    .root.dbl.o-v .stage.dl-start { padding-left: ${margin} + ${textWidth} + ${maxGap}); }
    .root.dbl.o-v .stage.dl-end { padding-right: ${margin} + ${textWidth} + ${maxGap}); }`;
}

/**
 * Touch target of a handle text outside the bar that has an action (`.h-hit`, an invisible copy of the text with the classes of the text):
 * it takes the place, side and centering of the text from the rules above (same anchor to the bar) and grows to `TEXT_HIT_MIN_PX` in both
 * directions, away from the bar on the cross axis (the anchor stays at the bar side) and symmetric along it. So the visible text and the
 * bar do not move, and the target does not reach over the bar or the handle's reach; where it does, the handle and the bar come later
 * in the DOM and win. `outside-fixed`, horizontal: the text box is the whole bar wide, the target only as wide as its text, at the
 * place of the text (`h-a-*`). The scroll gesture stays free (`touch-action` untouched).
 */
function handleTextHitCss() {
  const end = `${TEXT_END_GAP_PX}px`;
  return `
    .h-hit {
      pointer-events: auto; box-sizing: border-box; min-width: ${TEXT_HIT_MIN_PX}px; min-height: ${TEXT_HIT_MIN_PX}px;
      color: transparent; cursor: pointer; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent;
    }
    .h-hit * { color: transparent; }
    .h-hit[hidden] { display: none; }
    .h-hit:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
    .o-h .h-out.h-fixed.h-hit { left: auto; right: auto; width: fit-content; max-width: calc(100% - 2 * ${end}); padding: 0; }
    .o-h .h-fixed.h-hit.h-a-start { left: ${end}; }
    .o-h .h-fixed.h-hit.h-a-center { left: 50%; transform: translateX(-50%); }
    .o-h .h-fixed.h-hit.h-a-end { right: ${end}; }`;
}

/**
 * Handle text beside a horizontal bar (`.h-out` on the carrier) stays inside the bar ends: its centre is the handle centre `C` (in the
 * padding box of the bar, `pad + hl / 2 + e * (W - 2 * pad - hl)`, the same track as `textDodgeCss`), clamped to `[w / 2, W - w / 2]` for
 * its own width `w`. In `translateX()` a percentage is `w`, so the shift needs no measuring: `-50%` centres the label, `max(0px, 50% - C)`
 * pushes it right where its left half would pass the bar start, `min(0px, W - C - 50%)` left where its right half would pass the bar end.
 * `W` is `100cqw` of the bar, which becomes a size container for that (only `ht-out`, behind `@supports`: without container units
 * the label keeps standing on the handle and the stage clip applies). The fixed text (`.h-fixed`) has its own box and stays out. A label
 * that fits between the bar ends around the handle centre (a text no wider than a handle that lies inside the bar does) has a shift of 0 and does not move.
 */
function handleTextClampCss() {
  const width = "100cqw";
  const centre = `calc(var(--slabton-pad) + var(--slabton-hl) / 2 + var(--slabton-e, 0) * (${width} - 2 * var(--slabton-pad) - var(--slabton-hl)))`;
  const shift = `calc(-50% + max(0px, calc(50% - ${centre})) + min(0px, calc(${width} - ${centre} - 50%)))`;
  return `
    @supports (width: 1cqw) {
      .o-h .stage.ht-out .bar { container-type: inline-size; }
      .o-h .stage.ht-out .h-out:not(.h-fixed) { transform: translateX(${shift}); }
    }`;
}

/** Light or dark tint of the hue of `surface` (relative color syntax), by its lightness: the on-color of a filled container. */
function contrastOn(surface) {
  const light = `clamp(${HANDLE_CONTRAST_DARK_L}, calc((${HANDLE_CONTRAST_SWITCH_L} - l) * 1000), 1)`;
  const chroma = `calc(c * clamp(0, calc((l - ${HANDLE_CONTRAST_SWITCH_L}) * 1000), ${HANDLE_CONTRAST_DARK_CHROMA}))`;
  return `oklch(from ${surface} ${light} ${chroma} h)`;
}

/**
 * Text in the bar (`bar_text`, the timer's `info`): where it sits on the fill it takes the on-color of the fill, like the handle,
 * otherwise (on the track) the theme's text color. `--slabton-over-bar` (1 on the fill, 0 off it) decides: the centered bar text is on
 * the fill from half progress on, the horizontal info sits on the fill when it is not moved to the far end, `bar_state_color` colors the
 * whole bar, a stickshift has no fill. Explicit `text_color`, `bar_text_color` and `info_color` win. Without relative colors: theme text.
 */
function barTextCss() {
  const theme = "var(--primary-text-color, #212121)";
  const mix = (over) => `color-mix(in srgb, ${contrastOn("var(--slabton-fill-surface)")} calc(${over} * 100%), ${theme})`;
  return `
    .root {
      --slabton-fill-surface: var(--slabton-active-color, var(--slabton-fill-color, var(--primary-color, #03a9f4)));
      --slabton-over-bar: clamp(0, calc((var(--slabton-p, 0) - ${TEXT_AT}) * 1000), 1);
    }
    /* Text placed along the bar (bt-a-*, bt-v-*, see textPlacementCss): its centre is no longer at half the bar, so the fill reaches it
       early (on the low-value side) or late (high-value side). The placement is a screen side, the fill grows from the left (rtl: right) or from the bottom (rtl: top). */
    .o-h:not(.rev).bt-a-start, .o-h.rev.bt-a-end, .o-v.rev.bt-v-start, .o-v:not(.rev).bt-v-end { --slabton-bt-at: ${TEXT_EDGE_LOW}; }
    .o-h:not(.rev).bt-a-end, .o-h.rev.bt-a-start, .o-v:not(.rev).bt-v-start, .o-v.rev.bt-v-end { --slabton-bt-at: ${TEXT_EDGE_HIGH}; }
    .bar-state { --slabton-over-bar: 1; --slabton-over-far: 1; }
    .root.sx-on { --slabton-over-bar: 0; --slabton-over-far: 0; }
    @supports (color: oklch(from red l c h)) {
      .bar-text { color: var(--slabton-bar-text-color, var(--slabton-threshold-text, var(--slabton-text-color, ${mix("var(--slabton-over-bar)")}))); }
      .o-h .info { color: var(--slabton-info-color, var(--slabton-text-color, ${mix("var(--slabton-over-info)")})); }
      .o-h .info:not(.info-right) { --slabton-over-info: 1; }
      .o-h .info.info-right { --slabton-over-info: var(--slabton-over-far, 0); }
    }`;
}

/**
 * Handle of every mode (Material 3 filled container): the fill is the handle color, else the state color
 * (`--slabton-handle-fill`, set by render.js), else the primary color. The icon and text take a light or dark color from the
 * lightness of the fill (relative color syntax); without it, and where `button_color` is not set, the theme's text color on primary.
 * `button_color` overrides that pick; `text_color` reaches the handle only together with `handle_color`. An unavailable entity keeps the
 * handle on the card color, because its warning icon has an own color (orange) that would not read on the fill.
 * Outside a stickshift the handle sits on a fill of the same color: a ring in the card color (second shadow) keeps them apart.
 */
function handleFillCss() {
  const contrast = contrastOn("var(--slabton-handle-surface)");
  return `
    .handle {
      --slabton-handle-surface: var(--slabton-handle-color, var(--slabton-handle-fill, var(--primary-color, #03a9f4)));
      background: var(--slabton-handle-surface);
      color: var(--slabton-button-color, var(--slabton-handle-ink, var(--text-primary-color, #fff)));
    }
    .root:not(.sx-on) .handle { box-shadow: 0 0 0 ${HANDLE_RING_PX}px var(--card-background-color, #fff), ${ELEVATION_1}; }
    .root.unavailable .handle { --slabton-handle-surface: var(--slabton-handle-color, var(--card-background-color, #fff)); }
    @supports (color: oklch(from red l c h)) {
      .handle { color: var(--slabton-button-color, var(--slabton-handle-ink, ${contrast})); }
    }`;
}

/**
 * Stickshift layer (`.sx`, on the handle-centre track like the switches): the gate (thin line) and one button per state. The points stay below the handle (DOM order). Sizes, opacity and
 * colors come from `--slabton-sx-*`.
 * Material 3 roles from the theme: an inactive point is a tonal surface (text color over the card color, strength
 * `--slabton-sx-o`, the configured `point_opacity`) with an outline-variant frame; icon and text are the state color
 * (`--slabton-sx-c`, set by render.js) pulled toward the text color, so a dark state color stays readable on a dark
 * card. Hover, focus and press are state layers (an overlay in the content color), not changes of the frame.
 */
function stickshiftCss() {
  const d = "var(--slabton-sx-d, 32px)";
  const gate = "var(--slabton-sx-gate-size, 4px)";
  const ink = "var(--slabton-text-color, var(--primary-text-color, #212121))";
  const opacity = `var(--slabton-sx-opacity, ${STICKSHIFT_DEFAULT_OPACITY})`;
  return `
    .sx { --slabton-sx-pl: ${d}; }
    .sxs-oval { --slabton-sx-pl: calc(${d} * ${OVAL_RATIO}); }
    ${stickshiftGateCss(d, gate, ink)}
    .sx-pt {
      position: absolute; pointer-events: auto; box-sizing: border-box; padding: 0; margin: 0; overflow: hidden;
      width: ${d}; height: ${d}; display: flex; align-items: center; justify-content: center;
      --slabton-sx-o: ${opacity};
      border: 1px solid color-mix(in srgb, ${ink} ${POINT_OUTLINE_PERCENT}%, transparent); border-radius: 999px;
      background: color-mix(in srgb, ${ink} calc(var(--slabton-sx-o) * ${POINT_TONE_PERCENT}%), var(--card-background-color, #fff)); color: ${ink};
      font: inherit; font-weight: 600; font-size: min(var(--slabton-button-size, 14px), calc(${d} * 0.45));
      cursor: pointer; transform: translate(-50%, -50%);
      transition: transform 150ms ease;
    }
    /* State layer: an overlay in the content color (the point's text color, the handle's icon color, the switch's color). */
    .sx-pt::before, .handle::before, .sw::before {
      content: ""; position: absolute; inset: 0; border-radius: inherit; background: currentColor; opacity: 0;
      pointer-events: none; transition: opacity 150ms ease;
    }
    @media (hover: hover) {
      .sx-pt:hover::before, .handle:hover::before, .sw:hover::before { opacity: ${STATE_LAYER_HOVER}; }
    }
    .sx-pt:focus-visible::before, .sx-pt:active::before, .handle:focus-visible::before, .handle:active::before, .sw:focus-visible::before, .sw:active::before { opacity: ${STATE_LAYER_ACTIVE}; }
    .o-h .sx-pt { top: 50%; left: calc(var(--slabton-sx-e, 0) * 100%); }
    .o-v .sx-pt { left: 50%; top: calc(var(--slabton-sx-e, 0) * 100%); }
    .sxs-square .sx-pt { border-radius: calc(${d} * ${SQUARE_HANDLE_RADIUS_RATIO}); }
    .o-h .sxs-oval .sx-pt { width: calc(${d} * ${OVAL_RATIO}); }
    .o-v .sxs-oval .sx-pt { height: calc(${d} * ${OVAL_RATIO}); }
    .sx-pt ha-icon { --mdc-icon-size: calc(${d} * 0.55); }
    .sx-pt .sx-text { padding: 0 3px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    /* Icon and text: the state color (--slabton-sx-c) pulled 40 % toward the text color. */
    .sx-pt ha-icon, .sx-pt .sx-text { color: color-mix(in srgb, var(--slabton-sx-c, ${ink}) 60%, ${ink}); }
    .sx-pt:active { transform: translate(-50%, -50%) scale(0.94); }
    .sx-pt:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
    /* Action point (previous / next track): its handle never moves, so the state layer lights up once after a tap. */
    .sx-pt.flash::before { animation: slabton-sx-flash 350ms ease-out; }
    @keyframes slabton-sx-flash { from { opacity: 0.35; } to { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) {
      .sx-pt { transition: none; }
      .sx-pt.flash::before { animation: none; }
      .sx-pt::before, .handle::before, .sw::before { transition: none; }
      .sx-pt:active { transform: translate(-50%, -50%); }
    }`;
}

/**
 * Segmented bar (`bar.segments`, class `.seg-on`): replaces track and fill by `n` segments across the bar. One layer, no
 * element per segment: a hard-stop gradient colours the first `k` segments (`--slabton-seg-k`, set by render.js) in the
 * on-colour and the rest in the off-colour, and a repeating mask cuts the gaps. The segment width is
 * `(100% - (n - 1) * gap) / n`, so the last segment ends exactly at the end of the bar. The colour edge lies in the
 * middle of a gap (hidden by the mask). The fill grows from the start of the bar like the normal fill: left (rtl: right),
 * vertical from the bottom (rtl: from the top). On-colour: `on_color`, else the fill colour; off-colour: `off_color`, else the track colour.
 */
function segmentsCss() {
  const n = "var(--slabton-seg-n, 10)";
  // The n - 1 gaps take at most half the bar: the segments keep the other half, so a large count with a large gap
  // never leaves a negative segment width (the bar would vanish).
  const gap = `min(var(--slabton-seg-gap, 3px), calc(50% / (${n} - 1)))`;
  const width = `calc((100% - (${n} - 1) * ${gap}) / ${n})`;
  const pitch = `calc(${width} + ${gap})`;
  const edge = `calc(var(--slabton-seg-k, 0) * ${pitch} - ${gap} / 2)`;
  const edgeFrom = `calc(var(--slabton-seg-from, 0) * ${pitch} - ${gap} / 2)`;
  const on = "var(--slabton-seg-on-color, var(--slabton-active-color, var(--slabton-fill-color, var(--primary-color, #03a9f4))))";
  const off = "var(--slabton-seg-off-color, var(--slabton-bar-color, var(--secondary-background-color, #e0e0e0)))";
  const offTone = `var(--slabton-seg-off-color, var(--slabton-bar-color, ${TRACK_TONE}))`;
  const dir = "var(--slabton-seg-dir, to right)";
  const mask = `repeating-linear-gradient(${dir}, #000 0, #000 ${width}, transparent ${width}, transparent ${pitch})`;
  const paint = (offColor) => `linear-gradient(${dir}, ${on} 0, ${on} ${edge}, ${offColor} ${edge}, ${offColor} 100%)`;
  // bar.origin: only the segments between the origin (--slabton-seg-from) and the value (--slabton-seg-k) are on.
  const paintFrom = (offColor) => `linear-gradient(${dir}, ${offColor} 0, ${offColor} ${edgeFrom}, ${on} ${edgeFrom}, ${on} ${edge}, ${offColor} ${edge}, ${offColor} 100%)`;
  // bar.gradient: the off-color covers what is not active, the gradient of render.js (one color per segment) shows through the active part.
  const gradient = `var(--slabton-seg-grad, linear-gradient(${on}, ${on}))`;
  const paintGradient = (offColor) => `linear-gradient(${dir}, transparent 0, transparent ${edge}, ${offColor} ${edge}, ${offColor} 100%), ${gradient}`;
  const paintGradientFrom = (offColor) => `linear-gradient(${dir}, ${offColor} 0, ${offColor} ${edgeFrom}, transparent ${edgeFrom}, transparent ${edge}, ${offColor} ${edge}, ${offColor} 100%), ${gradient}`;
  return `
    .segs {
      /* The pitch of the segments and the full gap (the stops use half of it), for the hard stops of the gradient (render.js writes them as calc() over these). */
      --slabton-seg-gapx: ${gap}; --slabton-seg-pitch: ${pitch};
      position: absolute; inset: 0; overflow: hidden; pointer-events: none;
      border-radius: calc(var(--slabton-bar-radius) - var(--slabton-border-width));
      background: ${paint(off)};
      -webkit-mask-image: ${mask}; mask-image: ${mask};
    }
    .root.org .segs { background: ${paintFrom(off)}; }
    @supports (background: color-mix(in srgb, red, blue)) {
      .segs { background: ${paint(offTone)}; }
      .root.org .segs { background: ${paintFrom(offTone)}; }
    }
    .root.grad .segs { background: ${paintGradient(off)}; }
    .root.grad.org .segs { background: ${paintGradientFrom(off)}; }
    @supports (background: color-mix(in srgb, red, blue)) {
      .root.grad .segs { background: ${paintGradient(offTone)}; }
      .root.grad.org .segs { background: ${paintGradientFrom(offTone)}; }
    }
    .o-h:not(.rev) .segs { --slabton-seg-dir: to right; }
    .o-h.rev .segs { --slabton-seg-dir: to left; }
    .o-v:not(.rev) .segs { --slabton-seg-dir: to top; }
    .o-v.rev .segs { --slabton-seg-dir: to bottom; }
    /* Bar text: contrast against the segment on-color, not the primary color. */
    .root.seg-on { --slabton-fill-surface: ${on}; }
    /* bar_state_color would put the text on the fill everywhere, but the off segments stay grey: back to the progress rule. */
    .root.seg-on.bar-state { --slabton-over-bar: clamp(0, calc((var(--slabton-p, 0) - ${TEXT_AT}) * 1000), 1); --slabton-over-far: 0; }
    /* No track and no fill behind the segments: the gaps show the card. */
    .root.seg-on .fill-clip { display: none; }
    .root.seg-on .bar { background: none; }`;
}

/** Room kept beyond the stage edge along the bar: the expired glow reaches 14 px blur + 4 px spread. */
const CLIP_MARGIN_PX = 18;

export function buildCss() {
  return `
    :host { display: block; }
    ha-card { padding: var(--slabton-card-padding, 12px); box-sizing: border-box; }
    /* card_frame: false: no border, shadow or background (the variables reach the card's own rules, the properties win over a theme). */
    ha-card.no-frame {
      --ha-card-border-width: 0px; --ha-card-border-color: transparent; --ha-card-box-shadow: none; --ha-card-background: transparent;
      border-width: 0; box-shadow: none; background: none;
    }
    /* The unit of a value (%, °C): smaller and weaker than the number, on its baseline. Size is relative to the text, so it follows a shrinking handle text. */
    .unit {
      font-size: calc(1em * var(--slabton-unit-size, ${DEFAULT_UNIT_SIZE}));
      opacity: var(--slabton-unit-opacity, ${DEFAULT_UNIT_OPACITY});
    }
    .root {
      display: flex; flex-direction: column; gap: 8px; align-items: stretch;
      color: var(--slabton-text-color, var(--primary-text-color, #212121));
      /* Fill edge: p of the whole bar, so the bar is empty at the minimum and full at the maximum (the handle stays inside it).
         It lies near, but not exactly under, the handle centre (at most pad + hl/2 off at the ends). 100% is the bar's padding box,
         like for .rail and .scale. The start side of the value range (fill, origin) is the left (rtl: right), vertical the bottom (rtl: top). */
      --slabton-ext: calc(var(--slabton-p, 0) * 100%);
    }
    .header { display: flex; align-items: center; gap: 8px; font-size: var(--slabton-header-size, 14px); font-weight: var(--slabton-header-weight, 500); opacity: var(--slabton-header-opacity, 1); margin-bottom: calc(var(--slabton-header-gap, 8px) - 8px); }
    .header ha-icon { --mdc-icon-size: var(--slabton-header-icon-size, 20px); flex: none; color: var(--slabton-header-icon-color, inherit); }
    .header.icon-right { flex-direction: row-reverse; }
    .header.icon-right .title { flex: 1; min-width: 0; }
    .header.align-center { justify-content: center; }
    .header.align-end { justify-content: flex-end; }
    .header.icon-right.align-center .title, .header.icon-right.align-end .title { flex: 0 1 auto; min-width: 0; }
    .header.icon-right.align-end { justify-content: flex-start; }
    .title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--slabton-header-color, inherit); }
    .stage { display: flex; justify-content: center; }
    /* Along the bar the stage keeps the larger of the handle overhang (plus its gap), the room of the end labels and, for a length in percent, the share of the card left free. */
    .o-h .stage { padding: calc(var(--slabton-cross-extra, 0px) + var(--slabton-gap-cross, 0px)) max(calc(var(--slabton-overhang, 0px) + var(--slabton-gap-along, 0px)), var(--slabton-label-room, 0px), calc((100% - var(--slabton-length-pct, 100) * 1%) / 2)); }
    .o-v .stage { padding: max(calc(var(--slabton-overhang, 0px) + var(--slabton-gap-along, 0px)), var(--slabton-label-room, 0px)) calc(var(--slabton-cross-extra, 0px) + var(--slabton-gap-cross, 0px)); }
    /* The carrier is shifted by its own size times e, so its empty box reaches past the bar and widens the page on
       narrow screens. Clip along the main axis only: the stage padding keeps the handle overhang, the cross axis stays visible.
       The clip margin leaves room for the expired glow (14 px blur + 4 px spread, animations.js) at the bar ends. */
    .o-h .stage { overflow-x: clip; overflow-clip-margin: ${CLIP_MARGIN_PX}px; }
    .o-v .stage { overflow-y: clip; overflow-clip-margin: ${CLIP_MARGIN_PX}px; }
    /* Without overflow clip (Safari before 16) the line above is dropped and the carrier's empty box would widen the page: cut with hidden
       instead. Not for handle text beside the bar (ht-out): hidden has no clip margin and would cut that text, and its clamp needs container units. */
    @supports not (overflow: clip) {
      .o-h .stage:not(.ht-out) { overflow-x: hidden; }
    }
    .bar {
      position: relative; box-sizing: border-box; flex: none;
      background: var(--slabton-bar-color, var(--secondary-background-color, #e0e0e0));
      border: var(--slabton-border-width) solid var(--slabton-border-color, var(--divider-color, transparent));
      border-radius: var(--slabton-bar-radius);
    }
    /* bar_state_color: the whole bar in the color of the current state (none: bar_color or the default). */
    .bar-state .bar { background: var(--slabton-active-color, var(--slabton-bar-color, var(--secondary-background-color, #e0e0e0))); }
    /* The tonal track needs color-mix(); a var() with it would not fall back, so it sits behind @supports. */
    @supports (background: color-mix(in srgb, red, blue)) {
      .bar { background: var(--slabton-bar-color, ${TRACK_TONE}); }
      .bar-state .bar { background: var(--slabton-active-color, var(--slabton-bar-color, ${TRACK_TONE})); }
    }
    ${trackFromFillCss()}
    /* Stickshift: the bar itself is gone (no background, border or fill); the points, the gate and the handle stay on its track. */
    .root.sx-on .bar { background: none; border-color: transparent; }
    .root.sx-on .fill-clip { display: none; }
    .o-h .bar { width: var(--slabton-length); height: var(--slabton-thickness); }
    .o-v .bar { height: var(--slabton-length); width: var(--slabton-thickness); }
    .fill-clip { position: absolute; inset: 0; overflow: hidden; border-radius: calc(var(--slabton-bar-radius) - var(--slabton-border-width)); pointer-events: none; }
    .fill {
      position: absolute; inset: 0;
      background: var(--slabton-active-color, var(--slabton-fill-color, var(--primary-color, #03a9f4)));
      opacity: var(--slabton-fill-opacity, 1);
    }
    /* bar.gradient (root class grad): the fill is one gradient over the whole bar (set by render.js), the clip below shows the part up to the value. */
    .root.grad .fill { background: var(--slabton-grad, var(--slabton-active-color, var(--slabton-fill-color, var(--primary-color, #03a9f4)))); }
    .o-h:not(.rev) .fill { clip-path: inset(0 calc(100% - var(--slabton-ext)) 0 0); }
    .o-h.rev .fill { clip-path: inset(0 0 0 calc(100% - var(--slabton-ext))); }
    .o-v:not(.rev) .fill { clip-path: inset(calc(100% - var(--slabton-ext)) 0 0 0); }
    .o-v.rev .fill { clip-path: inset(0 0 calc(100% - var(--slabton-ext)) 0); }
    /* bar.origin: the fill runs from the origin edge (--slabton-o) to the value edge, whichever lies first. The text sits on the
       origin edge for "center" and lies on the fill only between the two edges: --slabton-over-bar is 1 when the text centre
       (0.5) lies between the origin and the value, else 0. A bar_state_color bar is filled everywhere (1), the info at the bar
       start sits on the track (0) unless the whole bar is colored. */
    .root.org {
      --slabton-ext0: calc(var(--slabton-o, 0) * 100%);
      --slabton-lo: min(var(--slabton-ext), var(--slabton-ext0));
      --slabton-hi: max(var(--slabton-ext), var(--slabton-ext0));
      --slabton-over-bar: clamp(0, calc(min(${TEXT_AT} - min(var(--slabton-p, 0), var(--slabton-o, 0)), max(var(--slabton-p, 0), var(--slabton-o, 0)) - ${TEXT_AT}) * 1000), 1);
    }
    .root.org.bar-state:not(.seg-on) { --slabton-over-bar: 1; }
    .root.org.seg-on.bar-state { --slabton-over-bar: clamp(0, calc(min(${TEXT_AT} - min(var(--slabton-p, 0), var(--slabton-o, 0)), max(var(--slabton-p, 0), var(--slabton-o, 0)) - ${TEXT_AT}) * 1000), 1); }
    .root.org.o-h .info { --slabton-over-info: 0; }
    .root.org.bar-state.o-h .info { --slabton-over-info: 1; }
    .root.org.o-h:not(.rev) .fill { clip-path: inset(0 calc(100% - var(--slabton-hi)) 0 var(--slabton-lo)); }
    .root.org.o-h.rev .fill { clip-path: inset(0 var(--slabton-lo) 0 calc(100% - var(--slabton-hi))); }
    .root.org.o-v:not(.rev) .fill { clip-path: inset(calc(100% - var(--slabton-hi)) 0 var(--slabton-lo) 0); }
    .root.org.o-v.rev .fill { clip-path: inset(var(--slabton-lo) 0 calc(100% - var(--slabton-hi)) 0); }
    /* bar_fill_rounded (root class fill-round): the value end of the fill is round like the bar (the corners at the bar's ends already are,
       through .fill-clip). Not with bar.origin (its origin end stays straight), segments or stickshift. */
    .root.fill-round:not(.org).o-h:not(.rev) .fill { clip-path: inset(0 calc(100% - var(--slabton-ext)) 0 0 round ${FILL_RADIUS}); }
    .root.fill-round:not(.org).o-h.rev .fill { clip-path: inset(0 0 0 calc(100% - var(--slabton-ext)) round ${FILL_RADIUS}); }
    .root.fill-round:not(.org).o-v:not(.rev) .fill { clip-path: inset(calc(100% - var(--slabton-ext)) 0 0 0 round ${FILL_RADIUS}); }
    .root.fill-round:not(.org).o-v.rev .fill { clip-path: inset(0 0 calc(100% - var(--slabton-ext)) 0 round ${FILL_RADIUS}); }

    /* Text in the bar (bar_text) and the timer's extra info; plain text only. */
    .bar-text, .info {
      position: absolute; box-sizing: border-box; display: flex; align-items: center; justify-content: center;
      overflow: hidden; white-space: nowrap; text-overflow: ellipsis; pointer-events: none;
      font-weight: 500;
    }
    .bar-text {
      font-size: var(--slabton-bar-text-size, 13px);
      color: var(--slabton-bar-text-color, var(--slabton-threshold-text, var(--slabton-text-color, var(--primary-text-color, #212121))));
    }
    .info {
      font-size: var(--slabton-info-size, 13px);
      color: var(--slabton-info-color, var(--slabton-text-color, var(--primary-text-color, #212121)));
    }
    .bar-text[hidden], .info[hidden] { display: none; }
    ${barTextCss()}
    .o-h .bar-text { inset: 0; padding: 0 calc(var(--slabton-hl) + 12px); }
    .o-v .bar-text { inset: 0; padding: calc(var(--slabton-hl) + 12px) 0; writing-mode: vertical-rl; }
    ${textPlacementCss()}
    ${textDodgeCss()}
    .o-h .info { top: 0; bottom: 0; left: 0; max-width: 40%; padding: 0 12px; }
    .o-h .info.info-right { left: auto; right: 0; }
    .o-v .stage.has-info { flex-direction: column; align-items: center; gap: 6px; }
    .o-v .info { position: static; max-width: 100%; }

    .rail, .switches, .scale, .sx, .tgt { position: absolute; pointer-events: none; }
    .o-h .rail { left: var(--slabton-pad); top: 0; height: 100%; width: calc(100% - 2 * var(--slabton-pad) - var(--slabton-hl)); }
    .o-v .rail { top: var(--slabton-pad); left: 0; width: 100%; height: calc(100% - 2 * var(--slabton-pad) - var(--slabton-hl)); }
    /* Switches and stickshift points sit on the handle-centre track, so a point is exactly under the handle at its state. */
    .o-h .switches, .o-h .sx { left: calc(var(--slabton-pad) + var(--slabton-hl) / 2); top: 0; height: 100%; width: calc(100% - 2 * var(--slabton-pad) - var(--slabton-hl)); }
    .o-v .switches, .o-v .sx { top: calc(var(--slabton-pad) + var(--slabton-hl) / 2); left: 0; width: 100%; height: calc(100% - 2 * var(--slabton-pad) - var(--slabton-hl)); }
    /* Scale and target mark run over the whole bar (padding box), like the fill edge: the first tick at the start, the last at the end. */
    .o-h .scale, .o-h .tgt { left: 0; top: 0; height: 100%; width: 100%; }
    .o-v .scale, .o-v .tgt { top: 0; left: 0; width: 100%; height: 100%; }
    /* With a stickshift the points sit on the handle-centre track, so scale, labels and target mark take that track too: a label stands over its point. */
    .o-h.sx-on .scale, .o-h.sx-on .tgt { left: calc(var(--slabton-pad) + var(--slabton-hl) / 2); width: calc(100% - 2 * var(--slabton-pad) - var(--slabton-hl)); }
    .o-v.sx-on .scale, .o-v.sx-on .tgt { top: calc(var(--slabton-pad) + var(--slabton-hl) / 2); height: calc(100% - 2 * var(--slabton-pad) - var(--slabton-hl)); }
    .o-h.sx-on .scale-labels, .o-h.sx-on .scale-ticks, .o-h.sx-on .tgt-out { margin-inline: calc(${OUTSIDE_TRACK} + var(--slabton-pad) + var(--slabton-hl) / 2); }
    .o-v.sx-on .scale-labels, .o-v.sx-on .scale-ticks, .o-v.sx-on .tgt-out { margin-block: calc(${OUTSIDE_TRACK} + var(--slabton-pad) + var(--slabton-hl) / 2); }

    /* Scale ticks (scale:): across the bar at the start, centre or end edge. */
    .tick { position: absolute; background: var(--slabton-scale-color, color-mix(in srgb, var(--slabton-text-color, var(--primary-text-color, #212121)) 45%, transparent)); }
    .o-h .tick { left: calc(var(--slabton-tick-e, 0) * 100%); width: 2px; margin-left: -1px; height: var(--slabton-scale-size, ${DEFAULT_SCALE_SIZE}px); }
    .o-v .tick { top: calc(var(--slabton-tick-e, 0) * 100%); height: 2px; margin-top: -1px; width: var(--slabton-scale-size, ${DEFAULT_SCALE_SIZE}px); }
    .o-h .sc-start .tick { top: 0; }
    .o-h .sc-end .tick { bottom: 0; }
    .o-h .sc-center .tick { top: 50%; margin-top: calc(var(--slabton-scale-size, ${DEFAULT_SCALE_SIZE}px) / -2); }
    .o-v .sc-start .tick { left: 0; }
    .o-v .sc-end .tick { right: 0; }
    .o-v .sc-center .tick { left: 50%; margin-left: calc(var(--slabton-scale-size, ${DEFAULT_SCALE_SIZE}px) / -2); }
    ${scaleLabelCss()}
    ${targetCss()}

    .carrier { position: absolute; inset: 0; }
    .o-h .carrier { transform: translateX(calc(var(--slabton-e, 0) * 100%)); }
    .o-v .carrier { transform: translateY(calc(var(--slabton-e, 0) * 100%)); }

    .handle {
      position: absolute; pointer-events: auto; box-sizing: border-box;
      display: flex; align-items: center; justify-content: center; overflow: hidden;
      border-radius: var(--slabton-handle-radius);
      box-shadow: ${ELEVATION_1};
      cursor: grab; user-select: none; -webkit-user-select: none; font-weight: 600;
      /* Text width of the handle is its width on screen (--slabton-hw); a small handle gets a smaller text (45 %: the 40 px default keeps 14 px).
         --slabton-handle-text-size (styles:) replaces the button size and that 45 % cap. A long text (--slabton-chars, set by render.js)
         shrinks it further to fit, down to the smallest font size, then it is cut. */
      font-size: min(var(${HANDLE_TEXT_SIZE_VAR}, min(var(--slabton-button-size, 14px), calc(var(--slabton-hw) * 0.45))),
        max(${MIN_FONT_SIZE}px, calc((var(--slabton-hw) - ${HANDLE_TEXT_SPACE_PX}px) / (var(--slabton-chars, 1) * ${HANDLE_CHAR_WIDTH_EM}))));
    }
    ${handleFillCss()}
    ${handleNoneCss()}
    ${handleTextSizeCss()}
    .o-h .handle { --slabton-hw: var(--slabton-hl); }
    .o-v .handle { --slabton-hw: var(--slabton-hc); }
    .o-h .handle { left: 0; top: 50%; margin-top: calc(var(--slabton-hc) / -2); width: var(--slabton-hl); height: var(--slabton-hc); touch-action: pan-y; }
    .o-v .handle { top: 0; left: 50%; margin-left: calc(var(--slabton-hc) / -2); height: var(--slabton-hl); width: var(--slabton-hc); touch-action: pan-x; }
    .nodrag .handle { cursor: pointer; touch-action: auto; }
    .dragging .handle { cursor: grabbing; }
    .content { display: flex; align-items: center; justify-content: center; max-width: 100%; }
    .content[hidden], .h-icon[hidden], .h-text[hidden] { display: none; }
    .h-icon { --mdc-icon-size: calc(var(--slabton-hc) * 0.55); }
    .h-text { padding: 0 min(4px, calc(var(--slabton-hw) / 10)); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    ${handleTextOutsideCss()}
    ${doubleCss()}
    ${doubleLabelCss()}
    ${dialCss()}
    .handle:focus-visible, .sw:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }

    .sw {
      position: absolute; pointer-events: auto; box-sizing: border-box; padding: 0;
      /* 28 px, but never larger than the inside of the bar (a thin bar would otherwise be overlapped). */
      --slabton-sw-d: var(--slabton-switch-size, max(10px, min(28px, calc(var(--slabton-thickness) - 2 * var(--slabton-border-width)))));
      width: var(--slabton-sw-d); height: var(--slabton-sw-d);
      display: flex; align-items: center; justify-content: center;
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.2)); border-radius: 999px;
      background: var(--card-background-color, #fff); color: var(--secondary-text-color, #727272);
      cursor: pointer; transform: translate(-50%, -50%);
    }
    /* The switches follow handle_shape: round (default), oval (longer along the bar, never longer than the handle that covers it) or square (rounded corners). */
    .shape-square .sw { border-radius: calc(var(--slabton-sw-d) * ${SQUARE_HANDLE_RADIUS_RATIO}); }
    .o-h.shape-oval .sw { width: min(calc(var(--slabton-sw-d) * ${OVAL_RATIO}), max(var(--slabton-sw-d), var(--slabton-hl))); }
    .o-v.shape-oval .sw { height: min(calc(var(--slabton-sw-d) * ${OVAL_RATIO}), max(var(--slabton-sw-d), var(--slabton-hl))); }
    .o-h .sw { top: 50%; left: calc(var(--slabton-sw-e) * 100%); }
    .o-v .sw { left: 50%; top: calc(var(--slabton-sw-e) * 100%); }
    .sw ha-icon { --mdc-icon-size: min(16px, calc(var(--slabton-sw-d) * 0.6)); }
    .sw.active { color: var(--primary-color, #03a9f4); border-color: var(--primary-color, #03a9f4); }
    ${stickshiftCss()}
    ${segmentsCss()}

    .unavailable .bar { opacity: 0.5; }
    /* The lock lives in the card (it blocks every gesture but a tap); the handle stays tappable for more-info. */
    .blocked:not(.allow-actions) .handle { cursor: pointer; touch-action: auto; }
    .unavailable .h-icon { color: var(--slabton-unavailable-color, var(--warning-color, #ffa600)); }
    ${animationCss()}
  `;
}
