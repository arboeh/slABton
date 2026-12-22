// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Predefined bar animations. Selected through the `animation` option and
 * applied as a class on the root element. Reduced motion disables all of them.
 */

import { ANIMATIONS, CHARGE_FLOW, CHARGING_STATES, DEFAULT_ANIMATION, DISCHARGING_STATES } from "../core/constants.js";

/** Animations that replay a keyframe when the displayed state changes. */
const CHANGE_ANIMATIONS = ["fade", "pulse"];

/** Root classes of the charge flow (`bar.charging_entity`), per flow. */
const CHARGE_CLASSES = Object.freeze({ [CHARGE_FLOW.CHARGING]: "chg", [CHARGE_FLOW.DISCHARGING]: "dchg" });
/** One run of the flow band over the fill, in seconds. */
const CHARGE_FLOW_SECONDS = 1.8;
/** Light band of the flow: white, so it reads on every fill color. */
const CHARGE_FLOW_COLOR = "rgba(255, 255, 255, 0.4)";

/**
 * Flow of the battery from the state of its charging entity: `CHARGE_FLOW.CHARGING`, `CHARGE_FLOW.DISCHARGING`, or null
 * (calm: any other state, unavailable, unknown, no entity). Upper and lower case are the same.
 * @param {{state?: unknown}|null|undefined} stateObj - state object of the charging entity
 * @returns {string|null}
 */
export function chargeFlow(stateObj) {
  const state = typeof stateObj?.state === "string" ? stateObj.state.trim().toLowerCase() : "";
  if (CHARGING_STATES.includes(state)) return CHARGE_FLOW.CHARGING;
  if (DISCHARGING_STATES.includes(state)) return CHARGE_FLOW.DISCHARGING;
  return null;
}

/** Root class that runs the flow (`chg` or `dchg`), or null for no flow. */
export function chargeClass(flow) {
  return CHARGE_CLASSES[flow] ?? null;
}

export function animationClass(name) {
  return `anim-${ANIMATIONS.includes(name) ? name : DEFAULT_ANIMATION}`;
}

export function playsOnChange(name) {
  return CHANGE_ANIMATIONS.includes(name);
}

/** Restart the CSS keyframe animation bound to the `changed` class. */
export function restartAnimation(el) {
  el.classList.remove("changed");
  void el.offsetWidth;
  el.classList.add("changed");
}

const FLOW_LAYERS = [".fill", ".segs"];

/** Selectors of the flow band (`::before` of the given `layers`, default fill and segment layer) under `root` in the given flow `states`. */
function flowBand(root, layers = FLOW_LAYERS, states = ["chg", "dchg"]) {
  return states.flatMap((state) => layers.map((layer) => `${root}.${state} ${layer}::before`)).join(", ");
}

/**
 * Charge flow (`bar.charging_entity`, root class `chg` or `dchg`): a light band runs over the filled part of the bar.
 * The band is the `::before` of the fill (clipped to the fill by its clip-path, so it follows `bar.origin`) and, with
 * `bar.segments`, of the segment layer (cut by its mask, so it stays out of the gaps); `::after` stays free for the
 * shimmer. It covers the filled part: `--slabton-fa` is where that part starts, `--slabton-fl` how long it is, both
 * measured from the start edge of the bar (the same edge the fill grows from). It runs from one end of that part to the
 * other: in the direction of rising values for `chg`, backwards for `dchg`. On the fill it moves with `transform` and the
 * fill's clip-path cuts it. The segment layer has no such clip, so there the box itself is the filled part and only its
 * paint moves (`background-position`, band on a double-size image), which keeps the band off the unlit segments. Without
 * a running animation (reduced motion) the band rests outside the filled part, so it is not seen.
 */
function chargeFlowCss() {
  const band = (to) => `linear-gradient(${to}, transparent, var(--slabton-flow-color, ${CHARGE_FLOW_COLOR}), transparent)`;
  // Segment layer: the band takes the first half of an image twice the box size, so it can start and end outside the box.
  const segBand = (to) => `linear-gradient(${to}, transparent 0, var(--slabton-flow-color, ${CHARGE_FLOW_COLOR}) 25%, transparent 50%, transparent 100%)`;
  const run = (axis) => `slabton-flow-${axis} ${CHARGE_FLOW_SECONDS}s linear infinite`;
  const fill = [".fill"];
  const segs = [".segs"];
  const reversed = [
    flowBand(".o-h:not(.rev)", FLOW_LAYERS, ["dchg"]), flowBand(".o-h.rev", FLOW_LAYERS, ["chg"]),
    flowBand(".o-v:not(.rev)", FLOW_LAYERS, ["chg"]), flowBand(".o-v.rev", FLOW_LAYERS, ["dchg"]),
  ].join(", ");
  return `
    .root.chg .fill, .root.dchg .fill { --slabton-fa: 0px; --slabton-fl: var(--slabton-ext); }
    .root.org.chg .fill, .root.org.dchg .fill { --slabton-fa: var(--slabton-lo); --slabton-fl: calc(var(--slabton-hi) - var(--slabton-lo)); }
    .root.chg .segs, .root.dchg .segs {
      --slabton-fa: calc(var(--slabton-seg-from, 0) / var(--slabton-seg-n, 10) * 100%);
      --slabton-fl: calc((var(--slabton-seg-k, 0) - var(--slabton-seg-from, 0)) / var(--slabton-seg-n, 10) * 100%);
    }
    ${flowBand(".o-h", fill)} {
      content: ""; position: absolute; pointer-events: none; top: 0; bottom: 0; left: var(--slabton-fa); width: var(--slabton-fl);
      background: ${band("to right")}; transform: translateX(-100%); animation: ${run("x")};
    }
    ${flowBand(".o-h", segs)} {
      content: ""; position: absolute; pointer-events: none; top: 0; bottom: 0; left: var(--slabton-fa); width: var(--slabton-fl);
      background: ${segBand("to right")} no-repeat; background-size: 200% 100%; background-position: 100% 0; animation: ${run("seg-x")};
    }
    ${flowBand(".o-h.rev")} { left: auto; right: var(--slabton-fa); }
    ${flowBand(".o-v", fill)} {
      content: ""; position: absolute; pointer-events: none; left: 0; right: 0; bottom: var(--slabton-fa); height: var(--slabton-fl);
      background: ${band("to bottom")}; transform: translateY(-100%); animation: ${run("y")};
    }
    ${flowBand(".o-v", segs)} {
      content: ""; position: absolute; pointer-events: none; left: 0; right: 0; bottom: var(--slabton-fa); height: var(--slabton-fl);
      background: ${segBand("to bottom")} no-repeat; background-size: 100% 200%; background-position: 0 100%; animation: ${run("seg-y")};
    }
    ${flowBand(".o-v.rev")} { bottom: auto; top: var(--slabton-fa); }
    ${reversed} { animation-direction: reverse; }
    @keyframes slabton-flow-x { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
    @keyframes slabton-flow-y { from { transform: translateY(-100%); } to { transform: translateY(100%); } }
    @keyframes slabton-flow-seg-x { from { background-position: 100% 0; } to { background-position: -100% 0; } }
    @keyframes slabton-flow-seg-y { from { background-position: 0 100%; } to { background-position: 0 -100%; } }`;
}

export function animationCss() {
  return `
    .anim-slide .carrier, .anim-shimmer .carrier,
    .anim-slide .fill, .anim-shimmer .fill {
      transition: transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1), clip-path 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
    }
    /* The clamped handle text (see handleTextClampCss) shifts with the value too: it follows the carrier's slide instead of jumping. */
    .anim-slide .h-out:not(.h-fixed), .anim-shimmer .h-out:not(.h-fixed) { transition: transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1); }
    .dragging .carrier, .dragging .fill, .dragging .h-out { transition: none !important; }
    .anim-fade .content.changed { animation: slabton-fade 0.45s ease; }
    .anim-pulse .handle.changed { animation: slabton-pulse 0.45s ease; }
    .anim-shimmer .fill::after {
      content: ""; position: absolute; inset: 0;
      background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.35), transparent);
      transform: translateX(-100%);
      animation: slabton-shimmer 2.2s linear infinite;
    }
    .o-v.anim-shimmer .fill::after {
      background: linear-gradient(0deg, transparent, rgba(255, 255, 255, 0.35), transparent);
      transform: translateY(100%);
      animation-name: slabton-shimmer-v;
    }
    .root.expired .bar {
      box-shadow: 0 0 0 2px var(--slabton-expired-color, var(--warning-color, #ffa600));
      animation: slabton-expire 1s ease-in-out infinite;
    }
    @keyframes slabton-expire {
      0%, 100% { opacity: 1; box-shadow: 0 0 0 2px var(--slabton-expired-color, var(--warning-color, #ffa600)); }
      50% { opacity: 0.7; box-shadow: 0 0 14px 4px var(--slabton-expired-color, var(--warning-color, #ffa600)); }
    }
    @keyframes slabton-fade { from { opacity: 0; } to { opacity: 1; } }
    @keyframes slabton-pulse { 0% { transform: scale(1); } 40% { transform: scale(1.18); } 100% { transform: scale(1); } }
    @keyframes slabton-shimmer { to { transform: translateX(100%); } }
    @keyframes slabton-shimmer-v { to { transform: translateY(-100%); } }
    ${chargeFlowCss()}
    @media (prefers-reduced-motion: reduce) {
      .root *, .root *::before, .root *::after { animation: none !important; transition: none !important; }
    }
  `;
}
