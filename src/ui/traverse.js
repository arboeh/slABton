// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Traverseshift (mode `traverse`): DOM, styles and behaviour of the cross card. A cross of four pieces with the handle in the
 * middle; a slide or a tap towards a piece runs the action of that direction, the handle falls back. The card element owns the
 * hass, the action runner and the lifecycle; this module owns everything that is specific to the cross.
 */

import {
  CARD_CHROME_PX, GRID, GRID_COLUMN_GAP_PX, GRID_COLUMN_PX, GRID_MAX_COLUMNS, TRAVERSE_DIRECTIONS,
} from "../core/constants.js";
import { resolveLanguage, t } from "../core/i18n.js";
import { crossSize, crossWidth, knobWidth, pieceLength } from "../core/traverse.js";
import { isUnavailable } from "../core/util.js";
import { setHint } from "./hint.js";
import { createCrossInteraction } from "./interaction.js";
import { headerHtml } from "./render.js";

/** How long a piece and the handle light up after an action, in ms (matches the CSS animation). */
export const FIRE_MS = 350;
/** Height of the header line in px (title or icon), for the card size. */
const HEADER_HEIGHT_PX = 36;
/** Corner radius of a square cross in px. */
export const SQUARE_RADIUS_PX = 8;

/** Does the card show a header (name or icon)? */
const hasHeader = (config) => config.header_position !== "none" && Boolean(config.name || config.icon);

/** Masonry units for `getCardSize`. */
export function traverseCardSize(config, unitPx) {
  return Math.ceil((crossSize(config) + CARD_CHROME_PX + (hasHeader(config) ? HEADER_HEIGHT_PX : 0)) / unitPx);
}

/** Sections grid: columns wide enough for the cross, at least the default. */
export function traverseGridOptions(config) {
  const needed = crossWidth(config) + CARD_CHROME_PX;
  const columns = Math.ceil((needed + GRID_COLUMN_GAP_PX) / (GRID_COLUMN_PX + GRID_COLUMN_GAP_PX));
  const wide = Math.min(GRID_MAX_COLUMNS, Math.max(GRID.vertical.columns, columns));
  return { ...GRID.vertical, columns: wide, min_columns: wide };
}

/** CSS custom properties of the cross: sizes from the config, colors from the look options, then the user's `styles:`. */
export function traverseVars(config) {
  const vars = {
    "--tr-handle": `${config.handle_size}px`,
    "--tr-piece": `${pieceLength(config)}px`,
    "--tr-thickness": `${config.thickness}px`,
    "--tr-knob-w": `${knobWidth(config)}px`,
    "--tr-cross-w": `${crossWidth(config)}px`,
    "--tr-cross-h": `${crossSize(config)}px`,
    "--tr-radius": config.handle_shape === "square" ? `${SQUARE_RADIUS_PX}px` : "9999px",
    "--tr-knob-radius": { square: `${SQUARE_RADIUS_PX}px`, oval: "9999px", round: "50%" }[config.handle_shape],
  };
  const colors = { bar_color: "--slabton-bar-color", handle_color: "--slabton-handle-color", text_color: "--slabton-text-color", border_color: "--slabton-border-color" };
  for (const [key, name] of Object.entries(colors)) if (config[key]) vars[name] = config[key];
  return { ...vars, ...config.styles };
}

/**
 * The raised handle (`handle_effect: raised`): a light spot top left, a shade bottom right and a soft drop shadow (about Material 3 level 2),
 * all in tones of the handle color, so themes and threshold colors carry over. While it is pressed (drag, touch) the handle lies flatter:
 * dimmer light spot, tighter shadow. Only background image and shadow change, no layout property moves.
 */
function raisedCss() {
  return `
    .knob.raised {
      --kr-base: var(--slabton-handle-color, var(--primary-color, #03a9f4));
      background-image: radial-gradient(circle at 32% 26%, color-mix(in srgb, var(--kr-base) 82%, white) 0%, transparent 55%);
      box-shadow: var(--slabton-handle-shadow, inset -1px -2px 4px color-mix(in srgb, var(--kr-base) 80%, black), 0 2px 4px rgba(0, 0, 0, 0.22));
      transition: transform 180ms ease-out, box-shadow 120ms ease-out;
    }
    .knob.raised.dragging, .knob.raised:active {
      background-image: radial-gradient(circle at 32% 26%, color-mix(in srgb, var(--kr-base) 92%, white) 0%, transparent 55%);
      box-shadow: var(--slabton-handle-shadow, inset 0 1px 2px color-mix(in srgb, var(--kr-base) 85%, black), 0 1px 1px rgba(0, 0, 0, 0.2));
    }
    .knob.raised.dragging { transition: box-shadow 120ms ease-out; }`;
}

/** Class list of the handle element: `raised` with `handle_effect: raised`. */
export const knobClass = (config) => (config.handle_effect === "raised" ? "knob raised" : "knob");

export function traverseCss() {
  return `
    :host { display: block; }
    ha-card { padding: var(--slabton-card-padding, 12px); box-sizing: border-box; }
    ha-card.no-frame {
      --ha-card-border-width: 0px; --ha-card-border-color: transparent; --ha-card-box-shadow: none; --ha-card-background: transparent;
      border-width: 0; box-shadow: none; background: none;
    }
    .root { display: flex; flex-direction: column; gap: 8px; align-items: stretch; color: var(--slabton-text-color, var(--primary-text-color, #212121)); }
    .header { display: flex; align-items: center; gap: 8px; min-height: 24px; }
    .header.icon-right { flex-direction: row-reverse; justify-content: flex-end; }
    .header.align-center { justify-content: center; }
    .header.align-end { justify-content: flex-end; }
    .title { font-weight: 500; }
    .tr { position: relative; width: var(--tr-cross-w); height: var(--tr-cross-h); margin: 0 auto; flex: none; user-select: none; -webkit-user-select: none; }
    /* The two bars are one group, so the overlap in the middle does not darken. */
    .tr-bg { position: absolute; inset: 0; opacity: var(--slabton-track-opacity, 0.3); pointer-events: none; }
    .tr-bg i { position: absolute; background: var(--slabton-bar-color, var(--primary-text-color, #727272)); border-radius: var(--tr-radius); }
    .tr-bg .h { left: 0; right: 0; top: calc((var(--tr-cross-h) - var(--tr-thickness)) / 2); height: var(--tr-thickness); }
    .tr-bg .v { top: 0; bottom: 0; left: calc((var(--tr-cross-w) - var(--tr-thickness)) / 2); width: var(--tr-thickness); }
    /* The edge of the bar (\`styles: bar-border\`, CSS shorthand like "2px solid red"): its own layer over the arms, since the bars sit in a faded group. */
    .tr-edge { position: absolute; pointer-events: none; box-sizing: border-box; background: none; border: var(--slabton-bar-border, none); border-radius: var(--tr-radius); }
    .tr-edge.h { left: 0; right: 0; top: calc((var(--tr-cross-h) - var(--tr-thickness)) / 2); height: var(--tr-thickness); }
    .tr-edge.v { top: 0; bottom: 0; left: calc((var(--tr-cross-w) - var(--tr-thickness)) / 2); width: var(--tr-thickness); }
    .pc {
      position: absolute; margin: 0; padding: 0; border: 0; background: transparent; cursor: pointer; touch-action: none;
      -webkit-tap-highlight-color: transparent; border-radius: var(--tr-radius); color: inherit; font: inherit;
    }
    .pc-up, .pc-down { width: var(--tr-thickness); left: calc((var(--tr-cross-w) - var(--tr-thickness)) / 2); height: calc(var(--tr-piece) + var(--tr-handle) / 2); }
    .pc-left, .pc-right { height: var(--tr-thickness); top: calc((var(--tr-cross-h) - var(--tr-thickness)) / 2); width: calc(var(--tr-piece) + var(--tr-knob-w) / 2); }
    .pc-up { top: 0; } .pc-down { bottom: 0; } .pc-left { left: 0; } .pc-right { right: 0; }
    .pc:hover { background: rgba(127, 127, 127, 0.16); }
    .pc:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
    .pc.noact { cursor: default; }
    .pc.noact:hover { background: transparent; }
    .pc.fire { animation: slabton-tr-fire ${FIRE_MS}ms ease-out; }
    .knob {
      position: absolute; left: var(--tr-piece); top: var(--tr-piece); width: var(--tr-knob-w); height: var(--tr-handle);
      display: flex; align-items: center; justify-content: center; box-sizing: border-box; border-radius: var(--tr-knob-radius);
      background: var(--slabton-handle-color, var(--primary-color, #03a9f4)); color: var(--slabton-handle-icon-color, var(--text-primary-color, #fff));
      transform: translate(var(--tr-x, 0px), var(--tr-y, 0px)); transition: transform 180ms ease-out; cursor: grab; touch-action: none;
      box-shadow: var(--slabton-handle-shadow, 0 1px 4px rgba(0, 0, 0, 0.3)); --mdc-icon-size: calc(var(--tr-handle) * 0.55);
      border: var(--slabton-handle-border, none);
    }
    .knob.dragging { transition: none; cursor: grabbing; }
    ${raisedCss()}
    .knob.fire { animation: slabton-tr-knob ${FIRE_MS}ms ease-out; }
    .knob ha-icon[hidden], .knob .k-text[hidden], .pc-c [hidden] { display: none; }
    .knob { flex-direction: column; gap: 1px; }
    .k-text { font-size: calc(var(--tr-handle) * 0.3); font-weight: 500; line-height: 1.3; white-space: nowrap; max-width: 100%; overflow: hidden; }
    /* What an arm shows of its direction: in the free part of the arm, beside the handle. Text may run wider than the arm. */
    .pc-c {
      position: absolute; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; pointer-events: none;
      font-size: calc(var(--tr-thickness) * 0.5); font-weight: 500; line-height: 1; white-space: nowrap; --mdc-icon-size: calc(var(--tr-thickness) * 0.65);
    }
    .pc-up .pc-c, .pc-down .pc-c { left: 0; right: 0; height: var(--tr-piece); }
    .pc-up .pc-c { top: 0; } .pc-down .pc-c { bottom: 0; }
    .pc-left .pc-c, .pc-right .pc-c { top: 0; bottom: 0; width: var(--tr-piece); }
    .pc-left .pc-c { left: 0; } .pc-right .pc-c { right: 0; }
    .root.blocked .knob, .root.blocked .pc { opacity: 0.5; cursor: not-allowed; }
    @keyframes slabton-tr-fire { from { background: rgba(127, 127, 127, 0.4); } to { background: transparent; } }
    @keyframes slabton-tr-knob { from { filter: brightness(1.35); } to { filter: brightness(1); } }
    @media (prefers-reduced-motion: reduce) {
      .knob, .knob.raised, .knob.raised.dragging { transition: none; }
      .pc.fire, .knob.fire { animation: none; }
    }`;
}

/** Piece buttons, in focus order. */
const piecesHtml = () => TRAVERSE_DIRECTIONS.map((direction) => (
  `<button type="button" class="pc pc-${direction}" data-dir="${direction}"><span class="pc-c"><ha-icon class="pc-i" hidden></ha-icon><span class="pc-t" hidden></span></span></button>`
)).join("");

/** What holding a direction does: its own hold action once, else the tap action repeated, else nothing. */
export function holdModeOf(config, direction) {
  const own = config.traverse[direction];
  if (own.hold_action) return "once";
  return own.tap_action ? "repeat" : "none";
}

/**
 * Build the cross inside `shadow` and bind its gestures.
 * @param {ShadowRoot} shadow
 * @param {object} config - normalized traverse config
 * @param {{ run: (action: object) => void }} host - runs an action (the card's action runner)
 * @returns {{ update: (hass: object) => void, destroy: () => void }}
 */
export function mountTraverse(shadow, config, host) {
  shadow.innerHTML = `
    <style>${traverseCss()}</style>
    <ha-card${config.card_frame === false ? ' class="no-frame"' : ""}>
      <div class="root">
        ${headerHtml(config)}
        <div class="tr">
          <div class="tr-bg"><i class="h"></i><i class="v"></i></div>
          ${piecesHtml()}
          <i class="tr-edge h"></i><i class="tr-edge v"></i>
          <div class="${knobClass(config)}"><ha-icon class="k-icon" hidden></ha-icon><span class="k-text" hidden></span></div>
        </div>
      </div>
    </ha-card>`;
  const root = shadow.querySelector(".root");
  const knob = shadow.querySelector(".knob");
  const kIcon = shadow.querySelector(".k-icon");
  const kText = shadow.querySelector(".k-text");
  const pieces = Object.fromEntries(TRAVERSE_DIRECTIONS.map((direction) => [direction, shadow.querySelector(`.pc-${direction}`)]));
  const headerIcon = shadow.querySelector(".header-icon");
  if (headerIcon && config.icon) headerIcon.setAttribute("icon", config.icon);

  const reach = pieceLength(config);
  let blocked = false;
  let lang = "en";
  const timers = new Set();

  const setIcon = (el, icon) => {
    el.hidden = !icon;
    if (icon) el.setAttribute("icon", icon);
    else el.removeAttribute("icon");
  };
  const setText = (el, text) => {
    el.hidden = !text;
    el.textContent = text ?? "";
  };
  /** The handle shows an icon or a text, never both: the card's own at rest (the text wins), the direction's while it moves (`traverseshift.knob`). */
  const showKnob = (direction) => {
    const own = direction ? config.traverse[direction] : null;
    // A direction without a text keeps its icon, so the handle never goes empty for lack of one.
    const text = own ? (config.traverse_knob === "text" ? own.text : null) : config.handle_text;
    setText(kText, text);
    setIcon(kIcon, text ? null : (own ? own.icon : config.icon));
  };
  showKnob(null);
  // The arms that show an icon and no text: they say what they do when the mouse rests on them.
  const iconOnly = {};
  for (const direction of TRAVERSE_DIRECTIONS) {
    const own = config.traverse[direction];
    const arm = pieces[direction];
    // An arm shows the text of its direction, or its icon: a text-arm without a text shows its icon, so no arm stays empty.
    const text = config.traverse_arms === "text" ? own.text : null;
    const icon = config.traverse_arms !== "none" && !text ? own.icon : null;
    setIcon(arm.querySelector(".pc-i"), icon);
    setText(arm.querySelector(".pc-t"), text);
    iconOnly[direction] = Boolean(icon);
  }

  const labelPieces = () => {
    for (const direction of TRAVERSE_DIRECTIONS) {
      const label = config.traverse[direction].name ?? t(lang, `traverse.${direction}`);
      pieces[direction].setAttribute("aria-label", label);
      setHint(pieces[direction], iconOnly[direction] ? label : null);
      const noact = !config.traverse[direction].tap_action && !config.traverse[direction].hold_action;
      pieces[direction].classList.toggle("noact", noact);
      // A piece without action or on an unavailable entity is announced as disabled, not as a working button.
      if (noact || blocked) pieces[direction].setAttribute("aria-disabled", "true");
      else pieces[direction].removeAttribute("aria-disabled");
    }
  };
  labelPieces();

  function flash(el) {
    el.classList.remove("fire");
    void el.offsetWidth; // restart the animation on a quick second action
    el.classList.add("fire");
    const timer = setTimeout(() => {
      el.classList.remove("fire");
      timers.delete(timer);
    }, FIRE_MS);
    timers.add(timer);
  }

  function runAction(direction, kind) {
    const action = config.traverse[direction][kind];
    if (blocked || !action) return;
    flash(pieces[direction]);
    flash(knob);
    host.run(action);
  }

  /** The handle follows `direction`: by the finger (`dx`, `dy`) or, for a press on a piece, all the way. Null: back in the middle. */
  function preview(direction, dx, dy) {
    const follows = Boolean(direction) && (dx !== 0 || dy !== 0);
    knob.classList.toggle("dragging", follows);
    let x = 0;
    let y = 0;
    if (direction) {
      const horizontal = direction === "left" || direction === "right";
      const sign = direction === "right" || direction === "down" ? 1 : -1;
      const along = follows ? Math.min(reach, Math.abs(horizontal ? dx : dy)) : reach;
      if (horizontal) x = sign * along;
      else y = sign * along;
    }
    knob.style.setProperty("--tr-x", `${x}px`);
    knob.style.setProperty("--tr-y", `${y}px`);
    showKnob(direction);
  }

  const interaction = createCrossInteraction({
    handle: knob,
    pieces,
    root,
    holdMode: (direction) => (blocked ? "none" : holdModeOf(config, direction)),
    onPreview: preview,
    onFire: (direction) => runAction(direction, "tap_action"),
    onHold: (direction) => runAction(direction, "hold_action"),
  });

  return {
    update(hass) {
      lang = resolveLanguage(hass);
      blocked = Boolean(config.entity) && !config.allow_unavailable_actions && isUnavailable(hass?.states?.[config.entity]);
      root.classList.toggle("blocked", blocked);
      labelPieces();
    },
    cancel: () => interaction.cancel(),
    destroy() {
      interaction.destroy();
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
    },
  };
}
