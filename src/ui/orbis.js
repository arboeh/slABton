// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Orbisshift (mode `orbis`): DOM, styles and behaviour of the card. A round handle in the middle, a full ring of twelve places round it (one
 * for each option of a select), nothing else: no bar, no arms, no swipe. A tap on a place sends its option, a tap on the handle the next one
 * (after the last the first), a double tap the previous one, holding the handle runs a hold action (more-info without one). The active place is lit; a LED on the handle
 * points at it. Texts and icons of the user go in with `textContent` / `setAttribute`, never as markup. The card element owns the hass,
 * the action runner and the lifecycle.
 */

import { resolveLanguage, t } from "../core/i18n.js";
import {
  ORBIS_PLACES, PENDING_MS, ignoredOrbisOptions, nextOption, optionView, orbisDiameter, orbisHoldAction, orbisOptions, orbisRing, placeAngle,
  placeOptions, previousOption, turnTo,
} from "../core/orbis.js";
import { fullRingSectors, sectorPath } from "../core/ring.js";
import { RULE_ANIMATIONS } from "../core/rules.js";
import { isUnavailable, warn } from "../core/util.js";
import { setHint } from "./hint.js";
import { createInteraction } from "./interaction.js";
import { headerHtml } from "./render.js";
import { RING_FONT_PX, fitRingText, setIcon } from "./ring.js";
import { FIRE_MS, knobClass, traverseCss } from "./traverse.js";

export { orbisCardSize, orbisGridOptions } from "../core/orbis.js";

/** Space in px the text of a place keeps free inside the band (left and right together). */
const TEXT_MARGIN_PX = 2;
/** The LED on the handle: how far from the middle it stands, as a share of the handle. */
const LED_RADIUS_SHARE = 0.34;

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
    .root.blocked .ob-seg { fill-opacity: 0.08; cursor: not-allowed; pointer-events: none; }
    .ob-seg.ob-pulse { animation: slabton-ob-pulse 1.6s ease-in-out infinite; }
    .ob-seg.ob-blink { animation: slabton-ob-blink 1s steps(1, end) infinite; }
    @keyframes slabton-ob-pulse { 50% { opacity: 0.45; } }
    @keyframes slabton-ob-blink { 50% { opacity: 0.15; } }
    /* What a place shows: its icon or text, upright whatever the angle of the place. */
    .ob-ph { position: absolute; left: 50%; top: 50%; width: 0; height: 0; transform: rotate(var(--ob-a)); pointer-events: none; }
    .ob-ic { position: absolute; left: calc(var(--ob-band) / -2); top: calc(-1 * var(--ob-r) - var(--ob-band) / 2); width: var(--ob-band); height: var(--ob-band);
      display: flex; align-items: center; justify-content: center; box-sizing: border-box; --mdc-icon-size: 20px; pointer-events: none;
      color: var(--slabton-ring-text-color, currentColor); transform: rotate(calc(-1 * var(--ob-a))); opacity: 0.9; }
    .ob-ic[hidden], .ob-ic [hidden] { display: none; }
    .ob-ph.ob-lit .ob-ic { color: var(--slabton-ring-on-text-color, var(--slabton-handle-icon-color, var(--text-primary-color, #fff))); opacity: 1; }
    .ob-ph.ob-pulse .ob-ic { animation: slabton-ob-pulse 1.6s ease-in-out infinite; }
    .ob-ph.ob-blink .ob-ic { animation: slabton-ob-blink 1s steps(1, end) infinite; }
    .ob-tx { line-height: 1.3; font-weight: 600; white-space: nowrap; }
    .root.blocked .ob-ic { opacity: 0.4; }
    /* The handle in the middle of the ring: round, with the LED that points at the active place and the dot of the middle. */
    .ob .knob { left: 50%; top: 50%; width: var(--ob-handle); height: var(--ob-handle); transform: translate(-50%, -50%); cursor: pointer; z-index: 2; border-radius: 50%; -webkit-tap-highlight-color: transparent; }
    .ob .knob:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
    .ob .k-axis { position: absolute; left: 50%; top: 50%; width: calc(var(--ob-handle) * 0.07); height: calc(var(--ob-handle) * 0.07); transform: translate(-50%, -50%);
      border-radius: 50%; background: currentColor; opacity: 0.9; pointer-events: none; }
    .k-hand { position: absolute; inset: 0; transform: rotate(var(--ob-led, 0deg)); pointer-events: none; }
    .k-hand[hidden] { display: none; }
    .k-hand.live { transition: transform 180ms ease-out; }
    .k-led { position: absolute; left: 50%; top: ${50 - LED_RADIUS_SHARE * 100}%; width: calc(var(--ob-handle) * 0.1); height: calc(var(--ob-handle) * 0.1);
      transform: translate(-50%, -50%); border-radius: 50%; color: var(--ob-sign-color, currentColor); background: currentColor;
      box-shadow: 0 0 calc(var(--ob-handle) * 0.09) calc(var(--ob-handle) * 0.035) currentColor; }
    .root.blocked .k-led { opacity: 0.4; box-shadow: none; }
    .k-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    @media (prefers-reduced-motion: reduce) { .ob-seg, .ob-ph .ob-ic, .k-hand.live { transition: none !important; animation: none !important; } }`;
}

/** The markup of an orbis: the header, the ring (one button for each place, the icon or text of each place on top of it) and the handle. */
export function orbisMarkup(config) {
  const ring = orbisRing(config);
  const left = config.orbis.direction === "left";
  const sectors = fullRingSectors(ring)
    .map(([from, to]) => (left ? [-to, -from] : [from, to]))
    .map(([from, to], slot) => `<path class="ob-seg" data-slot="${slot}" role="button" tabindex="-1" d="${sectorPath(ring, from, to)}"></path>`).join("");
  const spots = ring.places.map((_, slot) => `<div class="ob-ph" data-slot="${slot}" style="--ob-a: ${placeAngle(slot, config.orbis.direction).toFixed(1)}deg"><span class="ob-ic" hidden><ha-icon class="ob-i" hidden></ha-icon><span class="ob-tx" hidden></span></span></div>`).join("");
  const header = headerHtml(config);
  const style = `--ob-size: ${orbisDiameter(config)}px; --ob-handle: ${config.handle_size}px; --ob-r: ${ring.radius.toFixed(1)}px; --ob-band: ${config.ring_band}px${config.orbis.sign_color ? `; --ob-sign-color: ${config.orbis.sign_color}` : ""}`;
  return `<style>${orbisCss()}</style>
    <ha-card${config.card_frame === false ? ' class="no-frame"' : ""}>
      <div class="root">
        ${config.header_position === "bottom" ? "" : header}
        <div class="ob" style="${style}">
          <svg class="ob-arcs" width="1" height="1">${sectors}</svg>${spots}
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

/** The icon or text of a place, the text set to fit; the full label is its hover text when it is only an icon or was cut. */
function paintHolder({ seg, holder }, view, active, textWidth) {
  const box = holder.querySelector(".ob-ic");
  box.hidden = !view || (!view.icon && !view.text);
  setIcon(holder.querySelector(".ob-i"), view?.icon ?? null);
  const label = holder.querySelector(".ob-tx");
  label.hidden = !view?.text;
  const fitted = fitRingText(view?.text ?? "", textWidth, RING_FONT_PX);
  label.textContent = view?.text ? fitted.text : "";
  label.style.fontSize = `${fitted.size.toFixed(1)}px`;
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

  function turnLed(slot, spin) {
    const target = placeAngle(slot, config.orbis.direction);
    // The first position is set as it is; only a change from there on turns.
    if (ledAngle != null) hand.classList.add("live");
    ledAngle = ledAngle == null ? (target > 180 ? target - 360 : target) : turnTo(ledAngle, target, spin);
    hand.style.setProperty("--ob-led", `${ledAngle}deg`);
  }

  /** `slot` is the place of the shown option (-1: none); `spin` the way of the step that led there (0: none). */
  return ({ option, slot, spin, blocked, lang, states }) => {
    const view = slot >= 0 ? optionView(config, option, states) : null;
    hand.hidden = !view;
    if (view) turnLed(slot, spin);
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
  const textWidth = config.ring_band - TEXT_MARGIN_PX;

  function paint({ options, option, spin, blocked, lang, states }) {
    placeOptions(options).forEach((name, slot) => {
      const active = name != null && name === option;
      // The rules of an option count while it is the active one.
      const view = name ? optionView(config, name, active ? states : null) : null;
      paintLook(places[slot].seg, view, active);
      paintAccess(places[slot].seg, view, active, blocked);
      paintHolder(places[slot], view, active, textWidth);
    });
    paintKnob({ option, slot: options.indexOf(option), spin, blocked, lang, states });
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

  /** A tap on the place `slot`: its option, unless it is the active one or the place is empty. */
  function pick(slot) {
    // A handle tap still waiting for a second one would step on from this choice.
    knobGestures.cancel();
    const option = placeOptions(model.options())[slot];
    if (model.blocked() || !option || option === model.current()) return;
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
