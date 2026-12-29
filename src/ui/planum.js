// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Planumshift (mode `planum`): what the ring adds to the dial of `rotary.js`: the fixed ring of buttons round the handle (the markup and its
 * styles) and the items on it. The dial, its gestures and the level state live in `mountRotary`; the places are the sectors of two half
 * circles beside the bar. `mountPlanumItems` shows the items of the active level on them and runs their actions through the card
 * (`host.run`). A tap is a plain tap (`createInteraction`): a slide across the bar does
 * nothing, as it does not switch an item. The markup holds no text of the user: names and icons go in with `textContent` / `setAttribute`.
 */

import { resolveLanguage, t } from "../core/i18n.js";
import { ITEM_PLACES, PENDING_MS, RING_TURN, STATUS, expectedStatus, itemActions, itemView, levelColor, placeAngles, planumRing, statusOf } from "../core/planum.js";
import { bandPath, halfRingArcs, halfRingSectors, segmentPath } from "../core/ring.js";
import { RULE_ANIMATIONS } from "../core/rules.js";
import { hintText, setHint } from "./hint.js";
import { createInteraction } from "./interaction.js";
import { RING_FONT_PX, armEnds, fitRingText, ringBridge, ringFrameCss, ringHolderCss, setIcon, underArms } from "./ring.js";

/** Space in px the text of an item keeps free inside the band (left and right together). */
const TEXT_MARGIN_PX = 4;
let ringSerial = 0;

/** Where the arms point on the screen, in degrees clockwise from the top. */
const SCREEN_ANGLES = Object.freeze({ up: 0, right: 90, down: 180, left: 270 });

/**
 * The ring round the handle: two half circles beside the bar, one sector for each place (a button), and the icon or text of each place on
 * top of it. It slides with the handle (`level_ring: follow`) or stays at the rest place of the handle (`fixed`).
 */
export function planumRingHtml(config) {
  const ring = planumRing(config);
  ringSerial += 1;
  const id = `pl${ringSerial}`;
  const turn = RING_TURN[config.orientation];
  const fixed = config.level_ring === "fixed" ? " pl-fixed" : "";
  // An arm that ends inside the ring: the ring closes beyond it and the mask follows its round end.
  const ends = armEnds(config, ring);
  const bridges = Object.keys(ends).map((direction) => `<path class="pl-bridge" data-dir="${direction}" d="${ringBridge(ring, SCREEN_ANGLES[direction] - turn)}"></path>`);
  const across = config.orientation === "horizontal" ? ["up", "down"] : ["left", "right"];
  const mask = bridges.length ? ` style="--pl-cut: '${underArms(ring.band.cut, across, ends)}'"` : "";
  const halves = halfRingArcs().map((arc) => `<path d="${bandPath(ring, arc)}"></path>`).join("") + bridges.join("");
  // Halves and sectors are drawn for a horizontal bar; the group is turned for a vertical one (the clip path turns with it).
  const sectors = halfRingSectors(ring).map(([from, to], slot) => `<path class="pl-seg" data-slot="${slot}" role="button" tabindex="-1" d="${segmentPath(ring, from, to)}"></path>`).join("");
  const spots = placeAngles(ring, config.orientation).map((angle, slot) => `<div class="pl-ph" data-slot="${slot}" style="--pl-a: ${angle.toFixed(1)}deg"><span class="pl-ic" hidden><ha-icon class="pl-i" hidden></ha-icon><span class="pl-tx" hidden></span></span></div>`).join("");
  return `<div class="pl-under"${mask}>`
    + `<div class="pl-ring${fixed}" style="--rf-r: ${ring.radius.toFixed(1)}px; --rf-band: ${config.ring_band}px">`
    + `<svg class="pl-arcs" width="1" height="1"><defs><clipPath id="${id}-c">${halves}</clipPath></defs>`
    + `<g transform="rotate(${turn})"><g clip-path="url(#${id}-c)">${sectors}</g></g></svg>${spots}</div></div>`;
}

/**
 * Styles of a planumshift: the place of the ring and its buttons. The colors can be set with CSS variables (`styles:` or a theme):
 * `--slabton-ring-on-color`, `-off-color`, `-mixed-color`, `-text-color`, `-on-text-color`, `-opacity`, `-mixed-opacity`,
 * `-separator-color`. A fixed `color` of a level or place (or of a rule of a level) goes before these. The badge on the dial that marks a level (`states: ... badge: true`) takes `--slabton-badge-color` unless its rule has a color.
 */
export function planumCss() {
  return `${ringFrameCss()}
    /* The middle of the handle at rest. */
    .tr-p.tr-h { --rt-cx: calc(var(--rt-start) + var(--tr-knob-w) / 2); --rt-cy: 50%; }
    .tr-p.tr-h.tr-full-left { --rt-cx: calc(100% - var(--rt-end) - var(--tr-knob-w) / 2); }
    .tr-p.tr-v { --rt-cx: 50%; --rt-cy: calc(var(--rt-start) + var(--tr-handle) / 2); }
    ${ringHolderCss(".pl-under", ".pl-ring", "pl-fixed")}
    .pl-under[style] { clip-path: path(var(--pl-cut)); }
    .pl-arcs { position: absolute; left: 0; top: 0; overflow: visible; }
    /* A button: a sector of a half ring, faint while its item is off. */
    .pl-seg { fill: var(--pl-tint, var(--slabton-ring-off-color, currentColor)); fill-opacity: var(--slabton-ring-opacity, 0.16); pointer-events: auto; cursor: pointer; outline: none;
      stroke: var(--slabton-ring-separator-color, var(--ha-card-background, var(--card-background-color, #fff))); stroke-width: 1px; touch-action: none;
      -webkit-tap-highlight-color: transparent; transition: fill-opacity 160ms ease-out, fill 160ms ease-out, filter 160ms ease-out; }
    .pl-seg:hover { filter: brightness(0.92); }
    .pl-seg:focus-visible { stroke: var(--primary-color, #03a9f4); stroke-width: 2px; }
    .pl-seg.pl-on { fill: var(--pl-tint, var(--slabton-ring-on-color, var(--slabton-handle-color, var(--primary-color, #03a9f4)))); fill-opacity: 1; }
    .pl-seg.pl-mixed { fill: var(--pl-tint, var(--slabton-ring-mixed-color, var(--slabton-ring-on-color, var(--slabton-handle-color, var(--primary-color, #03a9f4)))));
      fill-opacity: var(--slabton-ring-mixed-opacity, 0.5); }
    .pl-seg.pl-unavail { fill-opacity: 0.08; cursor: default; }
    .pl-seg.pl-empty { fill-opacity: 0.06; pointer-events: none; }
    /* A rule that fits (states:): its color fills the button, whatever the status says; it can fade (pulse) or flash (blink). */
    .pl-seg.pl-rule { fill: var(--pl-rc); fill-opacity: 1; }
    .pl-seg.pl-pulse { animation: slabton-pl-pulse 1.6s ease-in-out infinite; }
    .pl-seg.pl-blink { animation: slabton-pl-blink 1s steps(1, end) infinite; }
    @keyframes slabton-pl-pulse { 50% { opacity: 0.45; } }
    @keyframes slabton-pl-blink { 50% { opacity: 0.15; } }
    /* What a place shows: its icon or text, upright whatever the angle of the place. */
    .pl-ph { position: absolute; left: 0; top: 0; width: 0; height: 0; transform: rotate(var(--pl-a)); pointer-events: none; }
    .pl-ic { position: absolute; left: calc(var(--rf-band) / -2); top: calc(-1 * var(--rf-r) - var(--rf-band) / 2); width: var(--rf-band); height: var(--rf-band);
      display: flex; align-items: center; justify-content: center; box-sizing: border-box; overflow: hidden; --mdc-icon-size: 20px; pointer-events: none;
      color: var(--slabton-ring-text-color, currentColor); transform: rotate(calc(-1 * var(--pl-a))); opacity: 0.9; }
    .pl-ic[hidden], .pl-ic [hidden] { display: none; }
    .pl-ph.pl-lit .pl-ic { color: var(--slabton-ring-on-text-color, var(--slabton-handle-icon-color, var(--text-primary-color, #fff))); opacity: 1; }
    .pl-ph.pl-mix .pl-ic { opacity: 1; }
    .pl-ph.pl-unavail .pl-ic { opacity: 0.4; }
    .pl-ph.pl-ruled .pl-ic { color: var(--slabton-ring-on-text-color, var(--slabton-handle-icon-color, var(--text-primary-color, #fff))); opacity: 1; }
    /* The badge of a level on the dial: a dot between the mark of the level and the middle of the handle, in front of the mark. */
    .k-opt .o-b { position: absolute; left: 50%; top: 50%; width: calc(var(--tr-handle) * 0.065); height: calc(var(--tr-handle) * 0.065); border-radius: 50%;
      background: var(--bd, var(--slabton-badge-color, var(--error-color, #db4437))); box-shadow: 0 0 0 1.5px var(--card-background-color, #fff); pointer-events: none;
      transform: translate(-50%, -50%) translateX(calc(var(--tr-handle) * -0.205)); }
    .k-opt.flip .o-b { transform: translate(-50%, -50%) translateX(calc(var(--tr-handle) * 0.205)); }
    /* The active mark hides all but its sign: the badge stays. */
    .k-opt.on > .o-b:not([hidden]) { display: block; }
    .pl-tx { line-height: 1.3; font-weight: 600; white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: clip; }
    @media (prefers-reduced-motion: reduce) { .pl-ring, .pl-seg { transition: none !important; animation: none !important; } }`;
}

/** What a place shows: its sector in the state of the item, its icon or text on top. */
function paintSector(el, holder, view, textWidth) {
  const status = view?.status;
  el.classList.toggle("pl-on", status === STATUS.ON);
  el.classList.toggle("pl-mixed", status === STATUS.MIXED);
  el.classList.toggle("pl-unavail", status === STATUS.UNAVAILABLE);
  el.classList.toggle("pl-empty", !view);
  holder.classList.toggle("pl-lit", status === STATUS.ON);
  holder.classList.toggle("pl-mix", status === STATUS.MIXED);
  holder.classList.toggle("pl-unavail", status === STATUS.UNAVAILABLE);
  const box = holder.querySelector(".pl-ic");
  box.hidden = !view || (!view.icon && !view.text);
  setIcon(holder.querySelector(".pl-i"), view?.icon ?? null);
  const label = holder.querySelector(".pl-tx");
  label.hidden = !view?.text;
  const fitted = fitRingText(view?.text ?? "", textWidth, RING_FONT_PX);
  label.textContent = view?.text ? fitted.text : "";
  label.style.fontSize = `${fitted.size.toFixed(1)}px`;
}

/** A rule that fits (`states:`): its color fills the sector and lights the icon, its animation runs on the sector. */
function paintRule(el, holder, view) {
  const color = view?.color ?? null;
  el.classList.toggle("pl-rule", color != null);
  if (color) el.style.setProperty("--pl-rc", color);
  else el.style.removeProperty("--pl-rc");
  holder.classList.toggle("pl-ruled", color != null);
  for (const name of RULE_ANIMATIONS) el.classList.toggle(`pl-${name}`, view?.animation === name);
}

/**
 * Hover text of a place that shows an icon and no text: "Name: state", the state as Home Assistant shows it. A group, a status still expected
 * after a tap and an older Home Assistant take the words of the card.
 */
function hintOf(view, item, expected, hass, lang) {
  if (!view?.icon) return null;
  const stateObj = !item.group && !expected ? hass?.states?.[item.entity] : null;
  const shown = stateObj ? hass.formatEntityState?.(stateObj) : null;
  return hintText(view.name, shown ?? (view.kind === "switch" ? t(lang, `hint.${view.status}`) : view.state));
}

/** The color of a place while it is not ruled, as `--pl-tint` (on, off and mixed keep their strength). */
function paintTint(el, tint) {
  if (tint) el.style.setProperty("--pl-tint", tint);
  else el.style.removeProperty("--pl-tint");
}

/** Name, state and focus of the button of a place, for screen readers and the keyboard. */
function paintAccess(el, view) {
  const usable = Boolean(view) && view.status !== STATUS.UNAVAILABLE;
  if (view) el.setAttribute("aria-label", view.name);
  else el.removeAttribute("aria-label");
  // A place without an item is no button for a screen reader: it has no name and does nothing.
  if (view) el.removeAttribute("aria-hidden");
  else el.setAttribute("aria-hidden", "true");
  if (view?.kind === "switch") el.setAttribute("aria-pressed", view.status === STATUS.MIXED ? "mixed" : String(view.status === STATUS.ON));
  else el.removeAttribute("aria-pressed");
  if (usable) el.removeAttribute("aria-disabled");
  else el.setAttribute("aria-disabled", "true");
  el.setAttribute("tabindex", usable ? "0" : "-1");
}

/**
 * The status each place expects after a tap: it stands in for the state until the state says so, or `PENDING_MS` have passed (then
 * `onExpire` shows the place again).
 */
function createExpectations(onExpire) {
  const pending = new Map();
  const clear = (slot) => {
    const entry = pending.get(slot);
    if (!entry) return;
    clearTimeout(entry.timer);
    pending.delete(slot);
  };
  return {
    has: (slot) => pending.has(slot),
    statusOf: (slot) => pending.get(slot)?.status ?? null,
    slots: () => [...pending.keys()],
    clear,
    clearAll: () => [...pending.keys()].forEach(clear),
    set(slot, status) {
      clear(slot);
      const timer = setTimeout(() => {
        if (pending.get(slot)?.timer !== timer) return;
        pending.delete(slot);
        onExpire(slot);
      }, PENDING_MS);
      pending.set(slot, { status, timer });
      onExpire(slot);
    },
  };
}

/**
 * Show the items of the active level on the places of the ring, and run their actions. The state of the items comes with `update(hass)`, the
 * level with `setLevel(index)` (the dial of the card owns the level).
 * @param {ShadowRoot} shadow - the card's shadow root with the markup of `rotaryMarkup`
 * @param {object} config - the normalized config of a planumshift
 * @param {{ run: (action: object) => void }} host - runs an action of the card
 */
export function mountPlanumItems(shadow, config, host) {
  const levels = config.levels;
  const places = Array.from({ length: ITEM_PLACES }, (_, slot) => shadow.querySelector(`.pl-seg[data-slot="${slot}"]`));
  const holders = places.map((_, slot) => shadow.querySelector(`.pl-ph[data-slot="${slot}"]`));
  let levelIndex = config.start_level;
  let hass = null;
  let lang = "en";
  const pending = createExpectations((slot) => paint(slot));

  const itemAt = (slot) => levels[levelIndex].items[slot];
  const shownStatus = (slot, item) => pending.statusOf(slot) ?? statusOf(item, hass?.states);

  function paint(slot) {
    const el = places[slot];
    const item = itemAt(slot);
    const view = item ? itemView(item, hass?.states, pending.statusOf(slot)) : null;
    paintSector(el, holders[slot], view, config.ring_band - TEXT_MARGIN_PX);
    paintRule(el, holders[slot], view);
    paintTint(el, item?.color ?? levelColor(levels[levelIndex], hass?.states));
    paintAccess(el, view);
    setHint(el, hintOf(view, item, pending.has(slot), hass, lang));
  }

  const paintAll = () => places.forEach((_, slot) => paint(slot));

  /** The state of the item arrived as expected: it no longer stands in. */
  function settle() {
    for (const slot of pending.slots()) {
      const item = itemAt(slot);
      if (!item || statusOf(item, hass?.states) === pending.statusOf(slot)) pending.clear(slot);
    }
  }

  function actionsOf(slot) {
    const item = itemAt(slot);
    return item ? itemActions(item, hass?.states, shownStatus(slot, item)) : { tap: null, hold: null };
  }

  function tap(slot) {
    const item = itemAt(slot);
    const { tap: action } = actionsOf(slot);
    if (!item || !action) return;
    const expected = expectedStatus(item, shownStatus(slot, item));
    host.run(action);
    if (expected) pending.set(slot, expected);
  }

  function hold(slot) {
    const { hold: action } = actionsOf(slot);
    if (action) host.run(action);
  }

  const interactions = places.map((el, slot) => createInteraction({
    handle: el,
    hasHold: () => Boolean(actionsOf(slot).hold),
    onTap: () => tap(slot),
    onHold: () => hold(slot),
  }));

  paintAll();

  return {
    /** The states changed: show them (an item that expected a state and got it stops standing in). */
    update(next) {
      hass = next;
      lang = resolveLanguage(next);
      settle();
      paintAll();
    },
    /** The dial moved to another level: its items take the places; what an item of the old level expected is forgotten. */
    setLevel(index) {
      levelIndex = index;
      pending.clearAll();
      paintAll();
    },
    destroy() {
      pending.clearAll();
      for (const interaction of interactions) interaction.destroy();
    },
  };
}
