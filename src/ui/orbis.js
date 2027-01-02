// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Orbisshift (mode `orbis`): DOM, styles and behaviour of the card. A round handle in the middle, a full ring round it (one place for each
 * option of a select, twelve at most, sharing the whole circle), nothing else: no bar, no arms, no swipe. The markup holds twelve slots; the
 * card draws the first N of them for N options and hides the rest. A tap on a place sends its option (and nudges the handle towards it, it springs back), a tap on the handle the next one
 * (after the last the first), a double tap the previous one, holding the handle runs a hold action (more-info without one). The active place is lit; a LED on the handle
 * points at it. Texts and icons of the user go in with `textContent` / `setAttribute`, never as markup. The card element owns the hass,
 * the action runner and the lifecycle.
 */

import { resolveLanguage, t } from "../core/i18n.js";
import {
  ORBIS_PLACES, PENDING_MS, ignoredOrbisOptions, nextOption, optionView, orbisDiameter, orbisHoldAction, orbisOptions, orbisPlaceCount,
  orbisRing, orbisRingFor, orbisTextWidth, placeAngle, placeOptions, previousOption, turnTo,
} from "../core/orbis.js";
import { fullRingSectors, sectorPath } from "../core/ring.js";
import { RULE_ANIMATIONS } from "../core/rules.js";
import { isUnavailable, warn } from "../core/util.js";
import { setHint } from "./hint.js";
import { createInteraction } from "./interaction.js";
import { headerHtml } from "./render.js";
import { RING_FONT_PX, fitRingText, setIcon, textPath } from "./ring.js";
import { FIRE_MS, knobClass, traverseCss } from "./traverse.js";

export { orbisCardSize, orbisGridOptions } from "../core/orbis.js";

let ringSerial = 0;
/** The LED on the handle: how far from the middle it stands, as a share of the handle. */
const LED_RADIUS_SHARE = 0.34;
/** How far a tap on the ring nudges the handle towards the place, as a share of the handle. */
const NUDGE_SHARE = 0.12;
/** How long the nudge takes (out and back), in ms. */
export const NUDGE_MS = 260;

/** CSS custom properties of the card: the colors of the look options, then the user's `styles:`. */
export function orbisVars(config) {
  const vars = {};
  const colors = { bar_color: "--slabton-bar-color", handle_color: "--slabton-handle-color", text_color: "--slabton-text-color", border_color: "--slabton-border-color" };
  for (const [key, name] of Object.entries(colors)) if (config[key]) vars[name] = config[key];
  return { ...vars, ...config.styles };
}

/**
 * Styles of an orbis (on top of those of the cross card, which brings the card, the header and the handle). The colors can be set with CSS
 * variables (`styles:` or a theme), the same as on the other rings: `--slabton-ring-on-color`, `-off-color`, `-text-color`, `-on-text-color`,
 * `-opacity`, `-separator-color`. The color of an option (`orbis.states`) goes before them.
 */
export function orbisCss() {
  return `${traverseCss()}
    .ob { position: relative; width: var(--ob-size); height: var(--ob-size); margin: 0 auto; flex: none; user-select: none; -webkit-user-select: none;
      --tr-handle: var(--ob-handle); --tr-knob-radius: 50%; }
    .ob-arcs { position: absolute; left: 50%; top: 50%; overflow: visible; pointer-events: none; }
    /* A place: a sector of the ring, faint while its option is off. */
    .ob-seg { fill: var(--slabton-ring-off-color, currentColor); fill-opacity: var(--slabton-ring-opacity, 0.16); pointer-events: auto; cursor: pointer; outline: none;
      stroke: var(--slabton-ring-separator-color, var(--ha-card-background, var(--card-background-color, #fff))); stroke-width: 1px; touch-action: none;
      -webkit-tap-highlight-color: transparent; transition: fill-opacity 160ms ease-out, fill 160ms ease-out, filter 160ms ease-out; }
    .ob-seg:hover { filter: brightness(0.92); }
    .ob-seg:focus-visible { stroke: var(--primary-color, #03a9f4); stroke-width: 2px; }
    .ob-seg.ob-on { fill: var(--slabton-ring-on-color, var(--slabton-handle-color, var(--primary-color, #03a9f4))); fill-opacity: 1; cursor: default; }
    .ob-seg.ob-rule { fill: var(--ob-rc); fill-opacity: 1; }
    .ob-seg.ob-empty { fill-opacity: 0.06; pointer-events: none; }
    /* A slot without an option is not drawn (the ring is shared by the options, there are no empty places). */
    .ob-off { display: none; }
    .root.blocked .ob-seg { fill-opacity: 0.08; cursor: not-allowed; pointer-events: none; }
    .ob-seg.ob-pulse { animation: slabton-ob-pulse 1.6s ease-in-out infinite; }
    .ob-seg.ob-blink { animation: slabton-ob-blink 1s steps(1, end) infinite; }
    @keyframes slabton-ob-pulse { 50% { opacity: 0.45; } }
    @keyframes slabton-ob-blink { 50% { opacity: 0.15; } }
    /* What a place shows: its text on the arc of the ring, turned with the place (the lower half runs the other way round, so it reads upright),
       or its icon, upright whatever the angle of the place. */
    .ob-ph { position: absolute; left: 50%; top: 50%; width: 0; height: 0; transform: rotate(var(--ob-a)); pointer-events: none;
      color: var(--slabton-ring-text-color, currentColor); }
    .ob-ph.ob-lit { color: var(--slabton-ring-on-text-color, var(--slabton-handle-icon-color, var(--text-primary-color, #fff))); }
    .ob-t { position: absolute; left: 0; top: 0; overflow: visible; }
    .ob-ph.ob-icon .ob-t { display: none; }
    .ob-tx { fill: currentColor; font-weight: 600; opacity: 0.9; }
    .ob-ph.ob-lit .ob-tx { opacity: 1; }
    .ob-ic { position: absolute; left: calc(var(--ob-band) / -2); top: calc(-1 * var(--ob-r) - var(--ob-band) / 2); width: var(--ob-band); height: var(--ob-band);
      display: flex; align-items: center; justify-content: center; box-sizing: border-box; --mdc-icon-size: 20px; pointer-events: none;
      transform: rotate(calc(-1 * var(--ob-a))); opacity: 0.9; }
    .ob-ic[hidden], .ob-ic [hidden] { display: none; }
    .ob-ph.ob-lit .ob-ic { opacity: 1; }
    .ob-ph.ob-pulse .ob-ic, .ob-ph.ob-pulse .ob-t { animation: slabton-ob-pulse 1.6s ease-in-out infinite; }
    .ob-ph.ob-blink .ob-ic, .ob-ph.ob-blink .ob-t { animation: slabton-ob-blink 1s steps(1, end) infinite; }
    .root.blocked .ob-ic, .root.blocked .ob-tx { opacity: 0.4; }
    /* The handle in the middle of the ring: round, with the LED that points at the active place and the dot of the middle. */
    .ob .knob { left: 50%; top: 50%; width: var(--ob-handle); height: var(--ob-handle); transform: translate(-50%, -50%); cursor: pointer; z-index: 2; border-radius: 50%; -webkit-tap-highlight-color: transparent; }
    .ob .knob:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
    .ob .k-axis { position: absolute; left: 50%; top: 50%; width: calc(var(--ob-handle) * 0.07); height: calc(var(--ob-handle) * 0.07); transform: translate(-50%, -50%);
      border-radius: 50%; background: currentColor; opacity: 0.9; box-shadow: 0 0 0 calc(var(--ob-handle) * 0.02) rgba(0, 0, 0, 0.18); pointer-events: none; }
    /* A tap on the ring nudges the handle towards the place (--ob-nx, --ob-ny: the way in px) and it springs back. \`translate\` is its own
       property, so the centring in \`transform\` stays as it is. */
    .ob .knob.nudge { animation: slabton-ob-nudge ${NUDGE_MS}ms ease-out; }
    @keyframes slabton-ob-nudge { 0%, 100% { translate: 0 0; } 35% { translate: var(--ob-nx, 0px) var(--ob-ny, 0px); } }
    .k-hand { position: absolute; inset: 0; transform: rotate(var(--ob-led, 0deg)); pointer-events: none; }
    .k-hand[hidden] { display: none; }
    .k-hand.live { transition: transform 180ms ease-out; }
    .k-led { position: absolute; left: 50%; top: ${50 - LED_RADIUS_SHARE * 100}%; width: calc(var(--ob-handle) * 0.1); height: calc(var(--ob-handle) * 0.1);
      transform: translate(-50%, -50%); border-radius: 50%; color: var(--ob-sign-color, currentColor); background: currentColor;
      box-shadow: 0 0 calc(var(--ob-handle) * 0.09) calc(var(--ob-handle) * 0.035) currentColor; }
    .root.blocked .k-led { opacity: 0.4; box-shadow: none; }
    .k-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    @media (prefers-reduced-motion: reduce) { .ob-seg, .ob-ph .ob-ic, .ob-ph .ob-t, .k-hand.live, .ob .knob.nudge { transition: none !important; animation: none !important; } }`;
}

/** The path a text at `angle` degrees runs on: the lower half runs the other way round, so that the text of a place at more than 90 and less than 270 degrees reads upright. */
const textPathRef = (id, angle) => `#${id}-${angle > 90 && angle < 270 ? "f" : "n"}`;

/** The outlines of the places of a ring of `count` places, one for each slot (with `direction: left` mirrored). */
function sectorPaths(config, count) {
  const ring = orbisRingFor(config, count);
  const left = config.orbis.direction === "left";
  return fullRingSectors(ring)
    .map(([from, to]) => (left ? [-to, -from] : [from, to]))
    .map(([from, to]) => sectorPath(ring, from, to));
}

/** One place's holder: its text on an arc of the ring (see `textPathRef`) and its icon. The card fills them in. */
function spotHtml(slot, angle, id) {
  return `<div class="ob-ph" data-slot="${slot}" style="--ob-a: ${angle.toFixed(1)}deg">`
    + `<svg class="ob-t" width="1" height="1" aria-hidden="true"><text class="ob-tx" text-anchor="middle" dy="0.35em"><textPath href="${textPathRef(id, angle)}" startOffset="50%"></textPath></text></svg>`
    + '<span class="ob-ic" hidden><ha-icon class="ob-i" hidden></ha-icon></span></div>';
}

/** The markup of an orbis: the header, the ring (one button for each place, the icon or text of each place on top of it) and the handle. */
export function orbisMarkup(config) {
  const ring = orbisRing(config);
  ringSerial += 1;
  const id = `ob${ringSerial}`;
  const sectors = sectorPaths(config, ORBIS_PLACES)
    .map((d, slot) => `<path class="ob-seg" data-slot="${slot}" role="button" tabindex="-1" d="${d}"></path>`).join("");
  const paths = `<defs><path id="${id}-n" d="${textPath(ring.radius, false)}"></path><path id="${id}-f" d="${textPath(ring.radius, true)}"></path></defs>`;
  const spots = ring.places.map((_, slot) => spotHtml(slot, placeAngle(slot, config.orbis.direction), id)).join("");
  const header = headerHtml(config);
  const style = `--ob-size: ${orbisDiameter(config)}px; --ob-handle: ${config.handle_size}px; --ob-r: ${ring.radius.toFixed(1)}px; --ob-band: ${config.ring_band}px${config.orbis.sign_color ? `; --ob-sign-color: ${config.orbis.sign_color}` : ""}`;
  return `<style>${orbisCss()}</style>
    <ha-card${config.card_frame === false ? ' class="no-frame"' : ""}>
      <div class="root">
        ${config.header_position === "bottom" ? "" : header}
        <div class="ob" data-ring="${id}" style="${style}">
          <svg class="ob-arcs" width="1" height="1">${paths}${sectors}</svg>${spots}
          <div class="${knobClass(config)}" role="button" tabindex="0">
            <span class="k-sr"></span><i class="k-axis"></i>
            <span class="k-hand" aria-hidden="true" hidden><i class="k-led"></i></span>
          </div>
        </div>
        ${config.header_position === "bottom" ? header : ""}
      </div>
    </ha-card>`;
}

/** A short flash on `el`; its timer goes into `timers`, so the card can stop it. */
function flash(el, timers) {
  el.classList.remove("fire");
  void el.offsetWidth; // restart the animation on a quick second tap
  el.classList.add("fire");
  const timer = setTimeout(() => {
    el.classList.remove("fire");
    timers.delete(timer);
  }, FIRE_MS);
  timers.add(timer);
}

/**
 * The nudge of the handle: `nudge(angle)` pushes it towards `angle` (degrees, 0 on top, clockwise) and lets it spring back. Its timer goes
 * into `timers`, so the card can stop it; a quick second tap starts the nudge over.
 */
function createNudger(knob, handleSize, timers) {
  let timer = null;
  const px = (share) => `${+(share * handleSize * NUDGE_SHARE).toFixed(2)}px`;
  return (angle) => {
    const rad = (angle * Math.PI) / 180;
    knob.style.setProperty("--ob-nx", px(Math.sin(rad)));
    knob.style.setProperty("--ob-ny", px(-Math.cos(rad)));
    clearTimeout(timer);
    timers.delete(timer);
    knob.classList.remove("nudge");
    void knob.offsetWidth; // restart the animation on a quick second tap
    knob.classList.add("nudge");
    timer = setTimeout(() => {
      knob.classList.remove("nudge");
      timers.delete(timer);
    }, NUDGE_MS);
    timers.add(timer);
  };
}

/** The icon or text of a place, the text set to fit; the full label is its hover text when it is only an icon or was cut. */
function paintHolder({ seg, holder }, view, active, textWidth) {
  holder.querySelector(".ob-ic").hidden = !view?.icon;
  setIcon(holder.querySelector(".ob-i"), view?.icon ?? null);
  holder.classList.toggle("ob-icon", Boolean(view?.icon));
  const label = holder.querySelector(".ob-tx");
  const fitted = fitRingText(view?.text ?? "", textWidth, RING_FONT_PX);
  holder.querySelector("textPath").textContent = view?.text ? fitted.text : "";
  label.setAttribute("font-size", fitted.size.toFixed(1));
  // The size the text was fitted to is its largest: a smaller `--slabton-ring-font-size` is kept.
  label.style.setProperty("font-size", `min(var(--slabton-ring-font-size, ${fitted.size.toFixed(1)}px), ${fitted.size.toFixed(1)}px)`);
  holder.classList.toggle("ob-lit", active);
  for (const name of RULE_ANIMATIONS) holder.classList.toggle(`ob-${name}`, active && view?.animation === name);
  const cut = Boolean(view?.text) && fitted.text !== view.text;
  setHint(seg, view && (view.icon || cut) ? view.label : null);
}

/** The classes and the color of a place. The color and the animation of an option count while it is the active one. */
function paintLook(seg, view, active) {
  seg.classList.toggle("ob-empty", !view);
  seg.classList.toggle("ob-on", active);
  const color = active ? view?.color ?? null : null;
  seg.classList.toggle("ob-rule", color != null);
  if (color) seg.style.setProperty("--ob-rc", color);
  else seg.style.removeProperty("--ob-rc");
  for (const name of RULE_ANIMATIONS) seg.classList.toggle(`ob-${name}`, active && view?.animation === name);
}

/** What a place tells a screen reader and whether it can be tapped or reached with the keyboard. */
function paintAccess(seg, view, active, blocked) {
  if (view) {
    seg.setAttribute("aria-label", view.label);
    seg.setAttribute("aria-pressed", String(active));
    seg.removeAttribute("aria-hidden");
  } else {
    seg.removeAttribute("aria-label");
    seg.removeAttribute("aria-pressed");
    seg.setAttribute("aria-hidden", "true");
  }
  const usable = Boolean(view) && !blocked;
  if (usable) seg.removeAttribute("aria-disabled");
  else seg.setAttribute("aria-disabled", "true");
  seg.setAttribute("tabindex", usable && !active ? "0" : "-1");
}

/**
 * The handle: the LED points at the place of the active option, the handle takes its color. The painter keeps the angle of the LED,
 * so that a change turns on from there.
 */
function createKnobPainter(root, knob, config) {
  const hand = knob.querySelector(".k-hand");
  // Where the LED points (degrees, counting full turns).
  let ledAngle = null;

  function turnLed(slot, spin, count) {
    const target = placeAngle(slot, config.orbis.direction, count);
    // The first position is set as it is; only a change from there on turns.
    if (ledAngle != null) hand.classList.add("live");
    ledAngle = ledAngle == null ? (target > 180 ? target - 360 : target) : turnTo(ledAngle, target, spin);
    hand.style.setProperty("--ob-led", `${ledAngle}deg`);
  }

  /** `slot` is the place of the shown option (-1: none) on a ring of `count` places; `spin` the way of the step that led there (0: none). */
  return ({ option, slot, count, spin, blocked, lang, states }) => {
    const view = slot >= 0 ? optionView(config, option, states) : null;
    hand.hidden = !view;
    if (view) turnLed(slot, spin, count);
    if (view?.color) root.style.setProperty("--slabton-handle-color", view.color);
    else root.style.removeProperty("--slabton-handle-color");
    const label = view?.label ?? option;
    knob.querySelector(".k-sr").textContent = label;
    knob.setAttribute("aria-label", t(lang, "orbis.handle", { option: label }));
    if (blocked) knob.setAttribute("aria-disabled", "true");
    else knob.removeAttribute("aria-disabled");
  };
}

/** The elements of an orbis inside `shadow` and how they show the select. */
function createView(shadow, config) {
  const root = shadow.querySelector(".root");
  const knob = shadow.querySelector(".knob");
  const places = Array.from({ length: ORBIS_PLACES }, (_, slot) => ({
    seg: shadow.querySelector(`.ob-seg[data-slot="${slot}"]`),
    holder: shadow.querySelector(`.ob-ph[data-slot="${slot}"]`),
  }));
  const headerIcon = shadow.querySelector(".header-icon");
  if (headerIcon && config.icon) headerIcon.setAttribute("icon", config.icon);
  const paintKnob = createKnobPainter(root, knob, config);
  const ringId = shadow.querySelector(".ob").dataset.ring;
  // The markup is drawn for twelve places; the places are laid out again when the number of options is another.
  let drawn = ORBIS_PLACES;

  /** Share the ring between `count` places: their outlines, angles and text paths; the slots beyond are not drawn. */
  function layout(count) {
    if (count === drawn) return;
    drawn = count;
    const outlines = sectorPaths(config, count);
    places.forEach(({ seg, holder }, slot) => {
      const shown = slot < count;
      seg.classList.toggle("ob-off", !shown);
      holder.classList.toggle("ob-off", !shown);
      if (!shown) return;
      const angle = placeAngle(slot, config.orbis.direction, count);
      seg.setAttribute("d", outlines[slot]);
      holder.style.setProperty("--ob-a", `${angle.toFixed(1)}deg`);
      holder.querySelector("textPath").setAttribute("href", textPathRef(ringId, angle));
    });
  }

  function paint({ options, option, spin, blocked, lang, states }) {
    const count = orbisPlaceCount(options);
    const textWidth = orbisTextWidth(config, count);
    layout(count);
    placeOptions(options).forEach((name, slot) => {
      const active = name != null && name === option;
      // The rules of an option count while it is the active one.
      const view = name ? optionView(config, name, active ? states : null) : null;
      paintLook(places[slot].seg, view, active);
      paintAccess(places[slot].seg, view, active, blocked);
      paintHolder(places[slot], view, active, textWidth);
    });
    paintKnob({ option, slot: options.indexOf(option), count, spin, blocked, lang, states });
    root.classList.toggle("blocked", blocked);
  }

  return { knob, segments: places.map((place) => place.seg), paint };
}

/** The action that sends `option` to the select of the card. */
const selectAction = (entity, option) => ({
  action: "perform-action",
  perform_action: `${entity.split(".")[0]}.select_option`,
  data: { option },
  target: { entity_id: entity },
});

/** Whether the ring can be used: an available select (or one the config allows anyway) with options. */
const isBlocked = (config, stateObj) =>
  (!config.allow_unavailable_actions && isUnavailable(stateObj)) || orbisOptions(stateObj).length === 0;

/**
 * What the card knows of its select: the options, the option to show and whether the ring can be used. `send` sends an option,
 * which stands in for the state until that reports it back (`onChange` shows it, and the state again when it never comes).
 */
function createSelection(config, host, timers, onChange) {
  let states;
  let stateObj;
  let pending = null;
  let warnedIgnored = false;
  const current = () => pending?.option ?? stateObj?.state ?? "";

  function send(option) {
    const mine = { option };
    pending = mine;
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (pending !== mine) return;
      pending = null;
      onChange();
    }, PENDING_MS);
    timers.add(timer);
    host.run(selectAction(config.entity, option));
    onChange();
  }

  /** Read the select from `hass`; say once that it has options that do not fit. */
  function sync(hass) {
    states = hass?.states;
    stateObj = states?.[config.entity];
    if (pending && stateObj?.state === pending.option) pending = null;
    if (warnedIgnored || ignoredOrbisOptions(stateObj) === 0) return;
    warnedIgnored = true;
    warn(`${config.entity} has more options than an orbis shows: the first ${ORBIS_PLACES} are used, ${ignoredOrbisOptions(stateObj)} ignored`);
  }

  return { current, send, sync, states: () => states, options: () => orbisOptions(stateObj), blocked: () => isBlocked(config, stateObj) };
}

/**
 * Build the orbis inside `shadow` and bind its gestures.
 * @param {ShadowRoot} shadow
 * @param {object} config - normalized orbis config
 * @param {{ run: (action: object) => void }} host - runs an action (the card's action runner)
 * @returns {{ update: (hass: object) => void, cancel: () => void, destroy: () => void }}
 */
export function mountOrbis(shadow, config, host) {
  shadow.innerHTML = orbisMarkup(config);
  const view = createView(shadow, config);
  const turn = config.orbis.direction === "left" ? -1 : 1;
  const timers = new Set();
  let lang = "en";
  // The way of the step on its way to the LED.
  let spin = 0;

  function render() {
    view.paint({ options: model.options(), option: model.current(), spin, blocked: model.blocked(), lang, states: model.states() });
    spin = 0;
  }
  const model = createSelection(config, host, timers, render);

  const nudgeKnob = createNudger(view.knob, config.handle_size, timers);

  /** A tap on the place `slot`: the handle nudges towards it, and its option is sent, unless it is the active one; an empty place does nothing. */
  function pick(slot) {
    // A handle tap still waiting for a second one would step on from this choice.
    knobGestures.cancel();
    const options = model.options();
    const option = placeOptions(options)[slot];
    if (model.blocked() || !option) return;
    nudgeKnob(placeAngle(slot, config.orbis.direction, orbisPlaceCount(options)));
    if (option === model.current()) return;
    model.send(option);
  }

  /** Next (`+1`) or previous (`-1`) option, from the one the card sent last, so quick steps do not wait for the state. */
  function step(delta) {
    if (model.blocked()) return;
    const current = model.current();
    const target = delta > 0 ? nextOption(model.options(), current) : previousOption(model.options(), current);
    if (target == null || target === current) return;
    flash(view.knob, timers);
    spin = delta * turn;
    model.send(target);
  }

  /** Holding the handle runs the hold action of the shown option (not while the card is blocked). */
  function hold() {
    if (model.blocked()) return;
    flash(view.knob, timers);
    host.run(orbisHoldAction(config, model.current()));
  }

  const knobGestures = createInteraction({
    handle: view.knob,
    reversed: turn < 0,
    holdDropsTap: true,
    hasHold: () => !model.blocked(),
    hasDoubleTap: () => !model.blocked(),
    onTap: () => step(1),
    onDoubleTap: () => step(-1),
    onHold: hold,
    onStep: step,
  });
  const interactions = [knobGestures, ...view.segments.map((seg, slot) => createInteraction({ handle: seg, onTap: () => pick(slot) }))];

  render();

  return {
    update(hass) {
      lang = resolveLanguage(hass);
      model.sync(hass);
      render();
    },
    cancel() {
      for (const interaction of interactions) interaction.cancel();
    },
    destroy() {
      for (const interaction of interactions) interaction.destroy();
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
    },
  };
}
